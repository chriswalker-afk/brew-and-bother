import { test, expect } from "@playwright/test";
import type { Page, Locator } from "@playwright/test";
import { startGeneratedPreview, advanceGenerated, acceptedCount, currentGeneratedOrder } from "../../src/app/generated-session.ts";
import type { GeneratedSession, PreviewConfig } from "../../src/app/generated-session.ts";
import { proveOrder } from "../../src/app/generator.ts";
import { COMPLETE_LIBRARY } from "../../src/data/reserved-recipes.ts";
import type { Order } from "../../src/domain/catalogue.ts";
import type { Result } from "../../src/domain/exact.ts";

const root="/brew-and-bother/";
const clue={type:"note",revision:0,noteId:"courier-letter"};
const secret=/Night Vision|Great Memory|Pocket Rain|Lucky Clover|lantern-eyes|floating-notes|pocket-rain|clover-shower|effect-night-vision|effect-great-memory|effect-rainmaker|effect-luck/i;
const secretExceptClue=/Great Memory|Pocket Rain|Lucky Clover|lantern-eyes|floating-notes|pocket-rain|clover-shower|effect-great-memory|effect-rainmaker|effect-luck/i;
function ok<T>(r:Result<T>):T{if(!r.ok)throw Error(r.error.code+": "+r.error.message);return r.value;}
function apply(s:GeneratedSession,type:string,extra:Record<string,unknown>={}):GeneratedSession{return ok(advanceGenerated(s,{type,revision:s.revision,...extra}));}
async function act(el:Locator,touch:boolean){if(touch)await el.tap();else await el.click();}
async function press(page:Page,id:string,touch:boolean){await act(page.getByTestId("generated-"+id),touch);}
async function capture(page:Page,size:string,state:string,target?:Locator){
  if(target)await target.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0));
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+1)).toBe(true);
  await page.screenshot({path:"artifacts/screenshots/"+size+"-generated-"+state+".png",scale:"css",animations:"disabled"});
}
async function open(page:Page){await page.goto(root+"#generated");await expect(page.getByRole("heading",{name:"Generated Customer Trials"})).toBeVisible();}
async function setup(page:Page,c:PreviewConfig,touch:boolean){
  // All native option labels must fit their closed control, not wrap or clip.
  for(const id of ["generated-day","generated-preset"]){
    const control=page.getByTestId(id);
    expect(await control.evaluate(node=>{
      const select=node as HTMLSelectElement,style=getComputedStyle(select),ctx=document.createElement("canvas").getContext("2d")!;
      ctx.font=style.fontWeight+" "+style.fontSize+" "+style.fontFamily;
      const available=select.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-24;
      return [...select.options].every(o=>ctx.measureText(o.textContent??"").width<=available)&&select.clientHeight>=40;
    })).toBe(true);
  }
  await page.getByTestId("generated-seed").fill(String(c.seed));await page.getByTestId("generated-day").selectOption(String(c.day));
  await page.getByTestId("generated-preset").selectOption(c.preset);await press(page,"start",touch);
  await expect(page.getByTestId("generated-request")).toBeVisible();
}
async function confirm(page:Page,touch:boolean){
  await expect(page.getByRole("dialog")).toBeVisible();await press(page,"confirm",touch);await expect(page.getByRole("dialog")).toHaveCount(0);
}
async function hidden(page:Page,pattern=secret){expect(await page.locator("main").evaluate(el=>el.outerHTML)).not.toMatch(pattern);}
async function request(page:Page,s:GeneratedSession){
  const o=currentGeneratedOrder(s)!;
  const label=COMPLETE_LIBRARY.recipes.find(r=>r.id===o.recipeId)!.label;
  await expect(page.getByTestId("generated-target")).toHaveText(label+" · "+o.requestedTotalTicks+" mL");
  await expect(page.getByTestId("generated-request")).toContainText(o.patron);
  await expect(page.getByTestId("generated-progress")).toContainText(acceptedCount(s)+"/"+s.generated.quota+" accepted");
  await expect(page.getByTestId("generated-live-volume")).toHaveText("Brew "+s.workbench.mixture.totalTicks+" mL · request "+o.requestedTotalTicks+" mL");
  await expect(page.getByTestId("generated-live-volume")).toBeInViewport({ratio:1});
}
async function pour(page:Page,s:GeneratedSession,touch:boolean,ingredientId:string,toolId:string,ticks:number){
  const jar=page.getByTestId("generated-ingredient-"+ingredientId),tool=page.getByTestId("generated-tool-"+toolId);
  if(await jar.getAttribute("aria-pressed")!=="true")await act(jar,touch);
  if(await tool.getAttribute("aria-pressed")!=="true")await act(tool,touch);
  await press(page,"pour",touch);
  const next=apply(s,"pour",{ingredientId,toolId,ticks});
  await expect(page.getByTestId("generated-total")).toHaveText(next.workbench.mixture.totalTicks+" mL / 30 mL");
  await expect(page.getByTestId("generated-live-volume")).toHaveText("Brew "+next.workbench.mixture.totalTicks+" mL · request "+currentGeneratedOrder(next)!.requestedTotalTicks+" mL");
  await expect(page.getByTestId("generated-live-volume")).toBeInViewport({ratio:1});
  return next;
}
async function brew(page:Page,s:GeneratedSession,touch:boolean,order:Order=currentGeneratedOrder(s)!){
  for(const m of ok(proveOrder(s.workbench,order)).measures)s=await pour(page,s,touch,m.ingredientId,m.toolId,m.ticks);
  await press(page,"bottle",touch);return apply(s,"bottle");
}
async function serve(page:Page,s:GeneratedSession,touch:boolean){await press(page,"serve",touch);await confirm(page,touch);return apply(s,"serve",{confirmed:true});}
async function next(page:Page,s:GeneratedSession,touch:boolean){await press(page,"next",touch);return apply(s,"next",{confirmed:true});}
async function skip(page:Page,s:GeneratedSession,touch:boolean){await press(page,"skip",touch);await confirm(page,touch);return apply(s,"skip",{confirmed:true});}
async function finish(page:Page,s:GeneratedSession,touch:boolean){
  while(s.phase!=="finished"){
    await request(page,s);
    const proof=proveOrder(s.workbench,currentGeneratedOrder(s)!);
    if(proof.ok){
      s=await brew(page,s,touch);s=await serve(page,s,touch);
      await expect(page.getByTestId("generated-result")).toContainText("Order accepted");
      s=await next(page,s,touch);
    }else{s=await skip(page,s,touch);}
  }
  await expect(page.getByTestId("generated-finished")).toContainText(acceptedCount(s)+" accepted of "+s.generated.quota+" required");
  return s;
}
const standard:PreviewConfig={seed:19,day:1,preset:"standard",sourceRevision:0};

test("PR15 standard complete generated day, exact order, keyboard folio and stable reload",async({page},info)=>{
  test.setTimeout(180_000);const touch=!!info.project.use.hasTouch;
  await page.goto(root+"#discovery");await expect(page.getByRole("heading",{name:"Pip’s Discovery Workshop"})).toBeVisible();
  await act(page.getByTestId("generated-entry"),touch);
  await expect(page.getByRole("heading",{name:"Generated Customer Trials"})).toBeFocused();
  await capture(page,info.project.name,"setup");
  let s=ok(startGeneratedPreview(standard,[]));await setup(page,standard,touch);await request(page,s);await hidden(page);
  await capture(page,info.project.name,"request",page.getByTestId("generated-request"));
  await press(page,"tab-queue",touch);await expect(page.getByTestId("generated-queue").locator("li")).toHaveCount(s.generated.orders.length);await hidden(page);
  await capture(page,info.project.name,"queue",page.getByTestId("generated-queue"));
  await press(page,"tab-bench",touch);
  const ratio=page.getByTestId("generated-ratio-toggle");await ratio.focus();await page.keyboard.press("Enter");await expect(page.getByTestId("generated-ratio")).toBeVisible();
  await capture(page,info.project.name,"ratio",page.getByTestId("generated-ratio"));
  const witness=ok(proveOrder(s.workbench,currentGeneratedOrder(s)!)).measures;
  const first=witness[0]!;s=await pour(page,s,touch,first.ingredientId,first.toolId,first.ticks);
  await capture(page,info.project.name,"measuring",page.getByTestId("generated-pour"));
  for(const m of witness.slice(1))s=await pour(page,s,touch,m.ingredientId,m.toolId,m.ticks);
  await press(page,"bottle",touch);s=apply(s,"bottle");await capture(page,info.project.name,"bottled",page.getByTestId("generated-serve"));
  await press(page,"serve",touch);await capture(page,info.project.name,"confirmation",page.getByRole("dialog"));
  await page.keyboard.press("Escape");await expect(page.getByRole("dialog")).toHaveCount(0);await expect(page.getByTestId("generated-serve")).toBeFocused();
  s=await serve(page,s,touch);await expect(page.getByTestId("generated-result")).toContainText("Order accepted");
  await capture(page,info.project.name,"success",page.getByTestId("generated-result"));
  await page.reload();await expect(page.getByTestId("generated-result")).toContainText("Order accepted");
  await expect(page.getByTestId("generated-serve")).toBeDisabled();await expect(page.getByTestId("generated-progress")).toContainText("1/"+s.generated.quota);
  s=await next(page,s,touch);s=await finish(page,s,touch);expect(acceptedCount(s)).toBeGreaterThanOrEqual(s.generated.quota);
  await capture(page,info.project.name,"complete",page.getByTestId("generated-finished"));
  await page.getByRole("link",{name:"← Discovery workshop"}).click();await expect(page.getByTestId("generated-entry")).toBeFocused();
  await expect(page.getByTestId("discovery-day")).toContainText("Pip test available");
  await page.goto(root+"#book");await expect(page.getByTestId("recipe-page").locator("option")).toHaveCount(6);await hidden(page);
  await open(page);await expect(page.getByTestId("generated-finished")).toBeVisible();
});

test("PR15 restricted complete generated day with trusted clue, one test and no forced experiment",async({page},info)=>{
  test.setTimeout(240_000);const touch=!!info.project.use.hasTouch;await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(root+"#discovery");await expect(page.getByRole("heading",{name:"Pip’s Discovery Workshop"})).toBeVisible();
  await act(page.getByTestId("discovery-journal-tab"),touch);await act(page.getByTestId("discovery-clue"),touch);
  const c:PreviewConfig={seed:0,day:8,preset:"standard",sourceRevision:1};
  let s=ok(startGeneratedPreview(c,[clue]));
  for(let seed=1;!s.generated.orders.slice(0,s.generated.quota).some(o=>o.recipeId==="night-vision")&&seed<256;seed++)s=ok(startGeneratedPreview({...c,seed},[clue]));
  expect(s.generated.orders.slice(0,s.generated.quota).some(o=>o.recipeId==="night-vision")).toBe(true);
  await act(page.getByTestId("generated-entry"),touch);await setup(page,s.config,touch);
  await expect(page.getByTestId("generated-tool-dropper")).toHaveCount(0);await expect(page.getByTestId("generated-tool-press")).toBeVisible();
  await capture(page,info.project.name,"restricted",page.getByTestId("generated-tool-press"));
  await press(page,"tab-journal",touch);await page.getByTestId("generated-folio").selectOption("night-vision");
  await expect(page.getByText("Effect illustration sealed until observed.")).toBeVisible();await hidden(page,secretExceptClue);
  expect(await page.locator("main").evaluate(el=>el.outerHTML)).not.toMatch(/effect-night-vision|lantern-eyes/i);
  await capture(page,info.project.name,"clued",page.getByTestId("generated-folio"));
  await press(page,"tab-bench",touch);
  s=await pour(page,s,touch,"echo-jelly","scoop",2);await press(page,"bottle",touch);s=apply(s,"bottle");
  await press(page,"test",touch);await confirm(page,touch);s=apply(s,"test",{confirmed:true});
  await expect(page.getByTestId("generated-result")).toContainText("Unidentified mixture");await expect(page.getByTestId("generated-progress")).toContainText("0/"+s.generated.quota);
  await capture(page,info.project.name,"test",page.getByTestId("generated-result"));
  await page.reload();await expect(page.getByTestId("generated-progress")).toContainText("Pip test used");await expect(page.getByTestId("generated-test")).toBeDisabled();
  await press(page,"discard",touch);await confirm(page,touch);s=apply(s,"discard",{confirmed:true});
  s=await finish(page,s,touch);expect(acceptedCount(s)).toBeGreaterThanOrEqual(s.generated.quota);
  await page.goto(root+"#discovery");await expect(page.getByTestId("discovery-day")).toContainText("Pip test available");
  await page.goto(root+"#lesson/master-alchemist-6");await hidden(page);
});

test("PR15 complete limited-stock fallback day depletes stock and preserves fixed quota across reload",async({page},info)=>{
  test.setTimeout(180_000);const touch=!!info.project.use.hasTouch;
  const c:PreviewConfig={seed:7,day:12,preset:"limited",sourceRevision:0};let s=ok(startGeneratedPreview(c,[]));
  await open(page);await setup(page,c,touch);await expect(page.getByTestId("generated-status")).toContainText("Fixed queue prepared");
  await page.reload();await expect(page.getByTestId("generated-status")).toContainText("Validated authored fallback");
  await capture(page,info.project.name,"fallback",page.getByTestId("generated-request"));
  while(s.index<s.generated.quota){
    await request(page,s);s=await brew(page,s,touch);s=await serve(page,s,touch);await expect(page.getByTestId("generated-result")).toContainText("Order accepted");s=await next(page,s,touch);
  }
  await expect(page.getByTestId("generated-stock-elephant-breath")).toHaveText("0 mL · empty");await expect(page.getByTestId("generated-pour")).toBeDisabled();
  await capture(page,info.project.name,"depleted",page.getByTestId("generated-stock-elephant-breath"));
  await page.reload();await expect(page.getByTestId("generated-stock-echo-jelly")).toHaveText("0 mL · empty");
  while(s.phase!=="finished")s=await skip(page,s,touch);
  await expect(page.getByTestId("generated-finished")).toContainText("Trial quota reached");
  expect(acceptedCount(s)).toBe(s.generated.quota);await capture(page,info.project.name,"quota",page.getByTestId("generated-finished"));
});

test("PR15 wrong-volume, alternate and unknown serving consume attempts, not quota credit",async({page},info)=>{
  test.setTimeout(150_000);const touch=!!info.project.use.hasTouch;let s=ok(startGeneratedPreview(standard,[]));await open(page);await setup(page,standard,touch);
  const first=currentGeneratedOrder(s)!,recipe=COMPLETE_LIBRARY.recipes.find(r=>r.id===first.recipeId)!;
  s=await brew(page,s,touch,{id:first.id,recipeId:first.recipeId,requestedTotalTicks:recipe.parts.reduce((n,p)=>n+p.parts,0)});
  s=await serve(page,s,touch);await expect(page.getByTestId("generated-result")).toContainText("wrong serving volume");await capture(page,info.project.name,"wrong-volume",page.getByTestId("generated-result"));s=await next(page,s,touch);
  const second=currentGeneratedOrder(s)!,alternate=COMPLETE_LIBRARY.recipes.find(r=>["hearing","lightness","moonlight"].includes(r.id)&&r.id!==second.recipeId)!;
  s=await brew(page,s,touch,{id:second.id,recipeId:alternate.id,requestedTotalTicks:alternate.practiceTotal});s=await serve(page,s,touch);
  await expect(page.getByTestId("generated-result")).toContainText("different effect");await capture(page,info.project.name,"alternate",page.getByTestId("generated-result"));s=await next(page,s,touch);
  s=await pour(page,s,touch,"elephant-breath","dropper",1);await press(page,"bottle",touch);s=apply(s,"bottle");s=await serve(page,s,touch);
  await expect(page.getByTestId("generated-result")).toContainText("Unidentified mixture");await capture(page,info.project.name,"unknown",page.getByTestId("generated-result"));s=await next(page,s,touch);
  while(s.phase!=="finished")s=await skip(page,s,touch);await expect(page.getByTestId("generated-finished")).toContainText("Trial quota not reached");
  expect(acceptedCount(s)).toBe(0);await capture(page,info.project.name,"failed",page.getByTestId("generated-finished"));
});

test("PR15 infeasible generation and malformed trial journal fail closed without touching practice",async({page},info)=>{
  test.setTimeout(90_000);const touch=!!info.project.use.hasTouch;
  await open(page);await page.getByTestId("generated-preset").selectOption("empty");await press(page,"start",touch);
  await expect(page.getByTestId("generated-status")).toContainText("No validated route");
  await expect(page.getByTestId("generated-request")).toHaveCount(0);expect(await page.evaluate(()=>sessionStorage.getItem("brew-and-bother.generated-preview.v1"))).toBeNull();
  await capture(page,info.project.name,"infeasible");
  await setup(page,standard,touch);
  await page.evaluate(()=>sessionStorage.setItem("brew-and-bother.generated-preview.v1",JSON.stringify({version:1,config:{seed:19,day:1,preset:"standard",sourceRevision:0},events:[{type:"serve",revision:0,confirmed:true}]})));
  await page.reload();await expect(page.getByTestId("generated-status")).toContainText("unavailable or invalid");await expect(page.getByTestId("generated-start")).toBeDisabled();
  await capture(page,info.project.name,"blocked");await page.goto(root+"#book");await expect(page.getByTestId("recipe-page").locator("option")).toHaveCount(6);await hidden(page);
});
