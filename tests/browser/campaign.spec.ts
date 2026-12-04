import { test, expect } from "@playwright/test";
import type { Page, Locator } from "@playwright/test";
import { advanceCampaign, campaignFingerprint, newCampaign } from "../../src/app/campaign.ts";
import type { Campaign } from "../../src/app/campaign.ts";
import { acceptedCount, currentGeneratedOrder } from "../../src/app/generated-session.ts";
import { proveOrder } from "../../src/app/generator.ts";
import { COMPLETE_LIBRARY } from "../../src/data/reserved-recipes.ts";
import type { Order } from "../../src/domain/catalogue.ts";
import type { Result } from "../../src/domain/exact.ts";

const root="/brew-and-bother/";
const key="brew-and-bother.campaign-tab.v1";
const secrets=/Night Vision|Great Memory|Pocket Rain|Lucky Clover|lantern-eyes|floating-notes|pocket-rain|clover-shower|effect-night-vision|effect-great-memory|effect-rainmaker|effect-luck/i;
function ok<T>(r:Result<T>):T{if(!r.ok)throw Error(r.error.code+": "+r.error.message);return r.value;}
function phase(c:Campaign,type:string):Campaign{return ok(advanceCampaign(c,{type,revision:c.revision,confirmed:true}));}
function brewEvent(c:Campaign,type:string,extra:Record<string,unknown>={}):Campaign{return ok(advanceCampaign(c,{type:"brew",revision:c.revision,action:{type,revision:c.trial.revision,...extra}}));}
async function act(el:Locator,touch:boolean){if(touch)await el.tap();else await el.click();}
async function press(page:Page,id:string,touch:boolean){await act(page.getByTestId(id),touch);}
async function capture(page:Page,size:string,state:string,target?:Locator){
  if(target)await target.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0));
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+1)).toBe(true);
  await page.screenshot({path:"artifacts/screenshots/"+size+"-campaign-"+state+".png",scale:"css",animations:"disabled"});
}
async function open(page:Page){await page.goto(root+"#campaign");await expect(page.getByRole("heading",{name:"Open for Business"})).toBeVisible();}
async function start(page:Page,seed:number,touch:boolean){
  await page.getByTestId("campaign-seed").fill(String(seed));await press(page,"campaign-start",touch);
  await expect(page.getByTestId("campaign-briefing")).toContainText("Day 1 of 12");
  return ok(newCampaign(seed));
}
async function openDay(page:Page,c:Campaign,touch:boolean){
  await expect(page.getByTestId("campaign-briefing")).toContainText("Day "+c.trial.config.day+" of 12");
  await press(page,"campaign-open",touch);return phase(c,"open");
}
async function confirm(page:Page,touch:boolean){
  await expect(page.getByRole("dialog")).toBeVisible();await press(page,"generated-confirm",touch);await expect(page.getByRole("dialog")).toHaveCount(0);
}
async function seasonAction(page:Page,c:Campaign,type:string,id:string,touch:boolean){
  await press(page,"campaign-"+id,touch);await confirm(page,touch);return phase(c,type);
}
async function request(page:Page,c:Campaign){
  const o=currentGeneratedOrder(c.trial)!;
  const recipe=COMPLETE_LIBRARY.recipes.find(r=>r.id===o.recipeId)!;
  await expect(page.getByTestId("generated-target")).toHaveText(recipe.label+" · "+o.requestedTotalTicks+" mL");
  await expect(page.getByTestId("generated-request")).toContainText(o.patron);
  await expect(page.getByTestId("generated-progress")).toContainText(acceptedCount(c.trial)+"/"+c.trial.generated.quota+" accepted");
  await expect(page.getByTestId("generated-live-volume")).toHaveText("Brew "+c.trial.workbench.mixture.totalTicks+" mL · request "+o.requestedTotalTicks+" mL");
  await expect(page.getByTestId("generated-live-volume")).toBeInViewport({ratio:1});
}
async function pour(page:Page,c:Campaign,touch:boolean,ingredientId:string,toolId:string,ticks:number){
  const jar=page.getByTestId("generated-ingredient-"+ingredientId),tool=page.getByTestId("generated-tool-"+toolId);
  if(await jar.getAttribute("aria-pressed")!=="true")await act(jar,touch);
  if(await tool.getAttribute("aria-pressed")!=="true")await act(tool,touch);
  await press(page,"generated-pour",touch);
  const next=brewEvent(c,"pour",{ingredientId,toolId,ticks});
  await expect(page.getByTestId("generated-total")).toHaveText(next.trial.workbench.mixture.totalTicks+" mL / 30 mL");
  await expect(page.getByTestId("generated-live-volume")).toHaveText("Brew "+next.trial.workbench.mixture.totalTicks+" mL · request "+currentGeneratedOrder(next.trial)!.requestedTotalTicks+" mL");
  await expect(page.getByTestId("generated-live-volume")).toBeInViewport({ratio:1});
  return next;
}
async function mix(page:Page,c:Campaign,touch:boolean,order:Order=currentGeneratedOrder(c.trial)!){
  for(const m of ok(proveOrder(c.trial.workbench,order)).measures)c=await pour(page,c,touch,m.ingredientId,m.toolId,m.ticks);
  await press(page,"generated-bottle",touch);return brewEvent(c,"bottle");
}
async function commit(page:Page,c:Campaign,type:string,touch:boolean){
  await press(page,"generated-"+type,touch);await confirm(page,touch);return brewEvent(c,type,{confirmed:true});
}
async function nextCustomer(page:Page,c:Campaign,touch:boolean){
  await press(page,"generated-next",touch);return brewEvent(c,"next",{confirmed:true});
}
async function serve(page:Page,c:Campaign,touch:boolean){
  c=await mix(page,c,touch);c=await commit(page,c,"serve",touch);
  await expect(page.getByTestId("generated-result")).toContainText("Order accepted");
  return nextCustomer(page,c,touch);
}
async function quota(page:Page,c:Campaign,touch:boolean){
  while(acceptedCount(c.trial)<c.trial.generated.quota){await request(page,c);c=await serve(page,c,touch);}
  return c;
}
async function closeDay(page:Page,c:Campaign,touch:boolean){
  c=await seasonAction(page,c,"close","close",touch);
  await expect(page.getByTestId("campaign-closing")).toContainText(acceptedCount(c.trial)+" / "+c.trial.generated.quota+" accepted");
  return c;
}
async function skipAll(page:Page,c:Campaign,touch:boolean){
  while(c.trial.phase!=="finished")c=await commit(page,c,"skip",touch);
  return c;
}

test("PR16 full twelve-day season uses actual exact pours, all difficulty tiers and terminal seals",async({page},info)=>{
  test.setTimeout(720_000);const touch=!!info.project.use.hasTouch;
  await page.goto(root+"#shop");
  const entry=page.getByRole("link",{name:"Bottles & bell — Open for Business campaign"});
  await expect(entry).toBeVisible();await capture(page,info.project.name,"entry",entry);
  await act(entry,touch);await expect(page.getByRole("heading",{name:"Open for Business"})).toBeFocused();
  await expect(page.getByTestId("campaign-start")).toBeInViewport({ratio:1});
  await capture(page,info.project.name,"setup");
  let c=await start(page,19,touch);
  await capture(page,info.project.name,"briefing");
  for(let day=1;day<=12;day++){
    if(day===2)await capture(page,info.project.name,"advanced");
    if(day===4){await expect(page.getByTestId("campaign-clues")).toContainText("Night Vision");await capture(page,info.project.name,"clues",page.getByTestId("campaign-clues"));}
    c=await openDay(page,c,touch);await request(page,c);
    if(day===1){
      const tabs=await page.locator(".campaign-scene .discovery-tabs button").evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {top:r.top,width:r.width,height:r.height,left:r.left,right:r.right};}));
      expect(tabs).toHaveLength(4);expect(new Set(tabs.map(t=>t.top)).size).toBe(1);
      expect(tabs.every(t=>t.width>=44&&t.height>=44&&t.left>=0&&t.right<=Number(info.project.name.split("x")[0]))).toBe(true);
      await capture(page,info.project.name,"request",page.getByTestId("generated-request"));
      await press(page,"generated-tab-queue",touch);await expect(page.getByTestId("generated-queue").locator("li")).toHaveCount(c.trial.generated.orders.length);
      await capture(page,info.project.name,"queue",page.getByTestId("generated-queue"));await press(page,"generated-tab-bench",touch);
      await page.getByTestId("generated-ratio-toggle").focus();await page.keyboard.press("Enter");
      await capture(page,info.project.name,"ratio",page.getByTestId("generated-ratio"));
      const witness=ok(proveOrder(c.trial.workbench,currentGeneratedOrder(c.trial)!)).measures;
      const first=witness[0]!;c=await pour(page,c,touch,first.ingredientId,first.toolId,first.ticks);
      await capture(page,info.project.name,"measuring",page.getByTestId("generated-pour"));
      for(const m of witness.slice(1))c=await pour(page,c,touch,m.ingredientId,m.toolId,m.ticks);
      await press(page,"generated-bottle",touch);c=brewEvent(c,"bottle");await capture(page,info.project.name,"bottled",page.getByTestId("generated-serve"));
      await press(page,"generated-serve",touch);await capture(page,info.project.name,"confirmation",page.getByRole("dialog"));
      await confirm(page,touch);c=brewEvent(c,"serve",{confirmed:true});await capture(page,info.project.name,"success",page.getByTestId("generated-result"));
      await page.reload();await expect(page.getByTestId("generated-result")).toContainText("Order accepted");c=await nextCustomer(page,c,touch);
    }
    if(day===7){
      await expect(page.getByTestId("generated-tool-dropper")).toHaveCount(0);await expect(page.getByTestId("generated-tool-press")).toBeVisible();
      await capture(page,info.project.name,"restricted",page.getByTestId("generated-tool-press"));
    }
    if(day===10){
      const o=currentGeneratedOrder(c.trial)!;expect(COMPLETE_LIBRARY.recipes.find(r=>r.id===o.recipeId)!.parts.length).toBe(4);
      await press(page,"generated-ratio-toggle",touch);await capture(page,info.project.name,"four-part",page.getByTestId("generated-ratio"));
    }
    c=await quota(page,c,touch);
    if(day===1){
      await press(page,"campaign-close",touch);await capture(page,info.project.name,"close-confirm",page.getByRole("dialog"));
      await page.keyboard.press("Escape");await expect(page.getByTestId("campaign-close")).toBeFocused();
    }
    c=await closeDay(page,c,touch);
    if(day===1){await expect(page.getByTestId("campaign-advance")).toBeInViewport({ratio:1});await capture(page,info.project.name,"passed",page.getByTestId("campaign-closing"));}
    c=await seasonAction(page,c,"advance","advance",touch);
  }
  expect(c.phase).toBe("complete");await expect(page.getByTestId("campaign-complete")).toContainText("12 / 12 day seals");
  await expect(page.getByTestId("campaign-rewards").locator(".earned")).toHaveCount(12);
  await capture(page,info.project.name,"complete",page.getByTestId("campaign-rewards"));
  await page.reload();await expect(page.getByTestId("campaign-complete")).toContainText("12 / 12 day seals");
  await expect(page.getByTestId("campaign-history").locator("li")).toHaveCount(12);
});

test("PR16 failed attempt, actual discovery, replay and next-day allowance preserve fixed queue and history",async({page},info)=>{
  test.setTimeout(240_000);const touch=!!info.project.use.hasTouch;await open(page);let c=await start(page,19,touch);
  const fp=campaignFingerprint(c);c=await openDay(page,c,touch);
  await press(page,"generated-tab-queue",touch);const queue=await page.getByTestId("generated-queue").innerText();
  await press(page,"generated-tab-journal",touch);await page.getByTestId("generated-folio").selectOption("hearing");
  await expect(page.getByText("Effect illustration sealed until observed.")).toBeVisible();
  await capture(page,info.project.name,"clued",page.getByTestId("generated-folio"));
  await press(page,"generated-tab-bench",touch);
  c=await mix(page,c,touch,{id:"experiment",recipeId:"twisty",requestedTotalTicks:4});c=await commit(page,c,"test",touch);
  await expect(page.getByTestId("generated-result")).toContainText("Twisty Ears");await expect(page.getByTestId("generated-progress")).toContainText("0/3 accepted");
  await capture(page,info.project.name,"test",page.getByTestId("generated-result"));
  await press(page,"generated-tab-journal",touch);await page.getByTestId("generated-folio").selectOption("twisty");
  await expect(page.locator(".discovery-folio-art")).toBeVisible();await capture(page,info.project.name,"observed",page.locator(".discovery-folio-art"));
  await page.reload();await expect(page.getByTestId("generated-progress")).toContainText("Pip test used");
  await expect(page.getByTestId("generated-test")).toBeDisabled();c=await commit(page,c,"discard",touch);
  c=await serve(page,c,touch);c=await skipAll(page,c,touch);c=await closeDay(page,c,touch);
  await expect(page.getByTestId("campaign-closing")).toContainText("Daily quota not reached");await capture(page,info.project.name,"failed");
  c=await seasonAction(page,c,"retry","retry",touch);expect(campaignFingerprint(c)).toBe(fp);
  await expect(page.getByTestId("campaign-briefing")).toContainText("ATTEMPT 2");await capture(page,info.project.name,"replay",page.getByTestId("campaign-open"));
  c=await openDay(page,c,touch);await press(page,"generated-tab-queue",touch);
  // Compare the same rendered text representation, including line boundaries, before and after replay.
  await expect(page.getByTestId("generated-queue")).toHaveText(queue,{useInnerText:true});
  expect(await page.getByTestId("generated-queue").innerText()).toBe(queue);
  await press(page,"generated-tab-bench",touch);
  for(const stock of c.trial.workbench.stock)await expect(page.getByTestId("generated-stock-"+stock.ingredientId)).toHaveText("90 mL");
  await expect(page.getByTestId("generated-progress")).toContainText("Pip test used");
  c=await quota(page,c,touch);c=await closeDay(page,c,touch);c=await seasonAction(page,c,"advance","advance",touch);c=await openDay(page,c,touch);
  await expect(page.getByTestId("generated-progress")).toContainText("Pip test available");
  await press(page,"generated-tab-journal",touch);await page.getByTestId("generated-folio").selectOption("twisty");
  await expect(page.getByTestId("campaign-observations")).toContainText("Day 1 · attempt 1");
  await expect(page.getByTestId("campaign-observations").getByText(/Pip’s test recorded/)).toHaveCount(1);
  await press(page,"generated-tab-season",touch);await expect(page.getByTestId("campaign-history").locator("li")).toHaveCount(2);
  await capture(page,info.project.name,"history",page.getByTestId("campaign-history"));
  await page.getByTestId("campaign-seed").fill("23");await press(page,"campaign-replace",touch);
  await capture(page,info.project.name,"replace-confirm",page.getByRole("dialog"));await page.keyboard.press("Escape");
  await expect(page.getByTestId("campaign-history").locator("li")).toHaveCount(2);await expect(page.getByTestId("campaign-replace")).toBeFocused();
  await press(page,"campaign-replace",touch);await confirm(page,touch);await expect(page.getByTestId("campaign-briefing")).toContainText("Day 1 of 12");
  await press(page,"campaign-open",touch);await press(page,"generated-tab-journal",touch);await expect(page.getByTestId("generated-folio").locator("option")).toHaveCount(3);
});

test("PR16 exact wrong-volume, alternate and unknown orders cannot credit quota; closing requires empty bench",async({page},info)=>{
  test.setTimeout(180_000);const touch=!!info.project.use.hasTouch;await open(page);let c=await start(page,19,touch);c=await openDay(page,c,touch);
  await expect(page.getByTestId("campaign-close")).toBeDisabled();
  const o=currentGeneratedOrder(c.trial)!;const r=COMPLETE_LIBRARY.recipes.find(x=>x.id===o.recipeId)!;
  c=await mix(page,c,touch,{...o,requestedTotalTicks:r.parts.reduce((n,p)=>n+p.parts,0)});
  c=await commit(page,c,"serve",touch);await expect(page.getByTestId("generated-result")).toContainText("wrong serving volume");
  c=await nextCustomer(page,c,touch);
  c=await mix(page,c,touch,{id:"other",recipeId:"twisty",requestedTotalTicks:4});c=await commit(page,c,"serve",touch);
  await expect(page.getByTestId("generated-result")).toContainText("different effect");c=await nextCustomer(page,c,touch);
  c=await pour(page,c,touch,"echo-jelly","dropper",1);await press(page,"generated-bottle",touch);c=brewEvent(c,"bottle");c=await commit(page,c,"serve",touch);
  await expect(page.getByTestId("generated-result")).toContainText("Unidentified mixture");await expect(page.getByTestId("generated-progress")).toContainText("0/3 accepted");
  c=await nextCustomer(page,c,touch);c=await skipAll(page,c,touch);c=await closeDay(page,c,touch);
  await expect(page.getByTestId("campaign-closing")).toContainText("3 incorrect");
  c=await seasonAction(page,c,"retry","retry",touch);c=await openDay(page,c,touch);c=await quota(page,c,touch);
  c=await pour(page,c,touch,"echo-jelly","dropper",1);await expect(page.getByTestId("campaign-close")).toBeDisabled();
  c=await commit(page,c,"discard",touch);await press(page,"campaign-close",touch);await press(page,"generated-cancel",touch);
  await expect(page.getByTestId("generated-request")).toBeVisible();c=await closeDay(page,c,touch);
  await expect(page.getByTestId("campaign-closing")).toContainText("Daily quota achieved!");
});

test("PR16 campaign storage failure is atomic and corrupted tab journal fails closed",async({page},info)=>{
  const touch=!!info.project.use.hasTouch;await open(page);let c=await start(page,19,touch);c=await openDay(page,c,touch);
  c=await pour(page,c,touch,"echo-jelly","dropper",1);
  const saved=await page.evaluate(k=>sessionStorage.getItem(k),key);
  await page.evaluate(k=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(name,value){if(name===k)throw new DOMException("quota","QuotaExceededError");return original.call(this,name,value);};},key);
  await press(page,"generated-pour",touch);await expect(page.getByTestId("generated-status")).toContainText("storage is unavailable");
  await expect(page.getByTestId("generated-total")).toHaveText("1 mL / 30 mL");await expect(page.getByTestId("generated-pour")).toBeDisabled();
  expect(await page.evaluate(k=>sessionStorage.getItem(k),key)).toBe(saved);
  await capture(page,info.project.name,"storage-blocked",page.getByTestId("generated-pour"));
  await page.reload();await expect(page.getByTestId("generated-total")).toHaveText("1 mL / 30 mL");
  await request(page,c);
  await page.evaluate(k=>sessionStorage.setItem(k,'{"version":2,"seed":19,"events":[]}'),key);
  await page.reload();await expect(page.getByTestId("generated-status")).toContainText("unavailable or invalid");
  await expect(page.getByTestId("campaign-start")).toBeDisabled();
  expect(await page.evaluate(k=>sessionStorage.getItem(k),key)).toContain('"version":2');
  await page.goto(root+"#book");await expect(page.getByTestId("recipe-page").locator("option")).toHaveCount(6);
});

test("PR16 campaign and preview journals isolated, keyboard entry and reduced motion parity",async({page},info)=>{
  test.setTimeout(180_000);const touch=!!info.project.use.hasTouch;await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(root+"#discovery");await expect(page.getByRole("heading",{name:"Pip’s Discovery Workshop"})).toBeVisible();
  await press(page,"discovery-journal-tab",touch);await press(page,"discovery-clue",touch);
  const before=await page.evaluate(()=>sessionStorage.getItem("brew-and-bother.discovery-preview.v1"));
  await page.goto(root+"#shop");const entry=page.getByRole("link",{name:"Bottles & bell — Open for Business campaign"});await entry.focus();await page.keyboard.press("Enter");
  await expect(page.getByRole("heading",{name:"Open for Business"})).toBeFocused();
  let c=await start(page,19,touch);await page.getByTestId("campaign-open").focus();await page.keyboard.press("Enter");c=phase(c,"open");
  expect(await page.locator("main").evaluate(el=>el.outerHTML)).not.toMatch(secrets);
  await press(page,"generated-tab-journal",touch);await expect(page.getByTestId("generated-folio").locator("option")).toHaveCount(3);
  await press(page,"generated-tab-bench",touch);
  c=await mix(page,c,touch,{id:"experiment",recipeId:"twisty",requestedTotalTicks:4});c=await commit(page,c,"test",touch);
  const stored=await page.evaluate(k=>sessionStorage.getItem(k),key);expect(stored).not.toBeNull();
  await page.getByRole("link",{name:"← Shop interior"}).click();await expect(entry).toBeFocused();
  await page.goto(root+"#generated");await expect(page.getByRole("heading",{name:"Generated Customer Trials"})).toBeVisible();
  await expect(page.getByTestId("generated-start")).toBeVisible();
  await page.goto(root+"#discovery");await expect(page.getByTestId("discovery-day")).toContainText("Pip test available");
  expect(await page.evaluate(()=>sessionStorage.getItem("brew-and-bother.discovery-preview.v1"))).toBe(before);
  await page.goto(root+"#lesson/master-alchemist-6");expect(await page.locator("main").evaluate(el=>el.outerHTML)).not.toMatch(secrets);
  await page.goto(root+"#book");await expect(page.getByTestId("recipe-page").locator("option")).toHaveCount(6);
  await open(page);await expect(page.getByTestId("generated-result")).toContainText("Twisty Ears");await expect(page.getByTestId("generated-progress")).toContainText("Pip test used");
  expect(await page.evaluate(k=>sessionStorage.getItem(k),key)).toBe(stored);
  expect(c.trial.testRecord).not.toBeNull();
});
