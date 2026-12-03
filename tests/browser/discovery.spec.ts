import { test, expect } from "@playwright/test";
import type { Page, Locator } from "@playwright/test";

const root="/brew-and-bother/";
const forbidden=/Night Vision|Great Memory|Pocket Rain|Lucky Clover|lantern-eyes|floating-notes|pocket-rain|clover-shower|effect-night-vision|effect-great-memory|effect-rainmaker|effect-luck/i;
async function act(el:Locator,touch:boolean){if(touch)await el.tap();else await el.click();}
async function capture(page:Page,size:string,state:string,target?:Locator){
  if(target)await target.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0));
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.screenshot({path:"artifacts/screenshots/"+size+"-discovery-"+state+".png",scale:"css",animations:"disabled"});
}
async function open(page:Page){await page.goto(root+"#discovery");await expect(page.getByRole("heading",{name:"Pip’s Discovery Workshop"})).toBeVisible();}
async function hidden(page:Page){expect(await page.locator("main").evaluate(el=>el.outerHTML)).not.toMatch(forbidden);}
async function press(page:Page,id:string,touch:boolean){await act(page.getByTestId(id),touch);}
async function confirm(page:Page,touch:boolean){await expect(page.getByRole("dialog")).toBeVisible();await press(page,"discovery-confirm",touch);await expect(page.getByRole("dialog")).toHaveCount(0);}
async function pour(page:Page,touch:boolean,id:string,ticks:number){
  await press(page,"ingredient-"+id,touch);
  if(ticks>=2){await press(page,"discovery-scoop",touch);while(ticks>=2){await press(page,"discovery-pour",touch);ticks-=2;}}
  if(ticks){await press(page,"discovery-dropper",touch);await press(page,"discovery-pour",touch);}
}
async function bottle(page:Page,touch:boolean,parts:readonly [string,number][]){
  for(const [id,n] of parts)await pour(page,touch,id,n);
  await press(page,"discovery-bottle",touch);
}
async function fresh(page:Page,touch:boolean){await press(page,"discovery-new",touch);await confirm(page,touch);}
const night:readonly [string,number][]=[["moondew-nectar",1],["starfall-syrup",2],["elephant-breath",3]];

test("trusted note and sealed folio, keyboard navigation and isolation",async({page},info)=>{
  test.setTimeout(90_000);
  const touch=!!info.project.use.hasTouch;
  await page.goto(root+"#shop");
  const entry=page.getByRole("link",{name:"Measuring station — discovery workshop"});
  await expect(entry).toBeVisible();await act(entry,touch);
  await expect(page.getByRole("heading",{name:"Pip’s Discovery Workshop"})).toBeFocused();
  await hidden(page);await capture(page,info.project.name,"bench");
  const journal=page.getByTestId("discovery-journal-tab");await journal.focus();await page.keyboard.press("Enter");
  await expect(page.getByTestId("discovery-page").locator("option")).toHaveCount(3);
  await expect(page.getByTestId("discovery-folio-art")).toHaveCount(0);await hidden(page);
  await capture(page,info.project.name,"initial-journal");
  await press(page,"discovery-clue",touch);
  await expect(page.locator(".discovery-folio-title")).toHaveText("Night Vision");
  await expect(page.getByTestId("discovery-ratio")).toHaveText("1 : 2 : 3");
  await expect(page.getByTestId("discovery-folio-art")).toHaveCount(0);
  expect(await page.locator("main").evaluate(el=>el.outerHTML)).not.toMatch(/Great Memory|Pocket Rain|Lucky Clover|effect-night-vision|lantern-eyes/i);
  await capture(page,info.project.name,"clue",page.locator(".discovery-folio-title"));
  await page.getByRole("link",{name:"← Shop interior"}).click();
  await expect(entry).toBeFocused();
  await page.goto(root+"#book");await hidden(page);await expect(page.getByTestId("recipe-page").locator("option")).toHaveCount(6);
  await page.goto(root+"#lesson/master-alchemist-6");await hidden(page);
  await page.goto(root+"#discovery");await expect(page.getByTestId("discovery-order").locator("option")).toHaveCount(4);
});

test("committed canonical test, cancel, reload, daily limit and safe day transition",async({page},info)=>{
  test.setTimeout(90_000);const touch=!!info.project.use.hasTouch;
  await open(page);await bottle(page,touch,night);
  await expect(page.getByTestId("discovery-total")).toHaveText("6 mL / 30 mL");await hidden(page);
  await capture(page,info.project.name,"bottled",page.getByTestId("discovery-test"));
  await press(page,"discovery-test",touch);await capture(page,info.project.name,"confirmation",page.getByRole("dialog"));
  await page.keyboard.press("Escape");await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByTestId("discovery-test")).toBeFocused();await hidden(page);
  await press(page,"discovery-test",touch);await confirm(page,touch);
  await expect(page.getByTestId("discovery-reaction")).toContainText("Night Vision");
  await expect(page.getByTestId("discovery-day")).toContainText("Pip test used today");
  await expect(page.getByTestId("discovery-test")).toBeDisabled();
  await capture(page,info.project.name,"observed-result",page.getByTestId("discovery-reaction"));
  await press(page,"discovery-journal-tab",touch);await page.getByTestId("discovery-page").selectOption("night-vision");
  await expect(page.getByTestId("discovery-level")).toHaveText("Observed effect");
  await expect(page.getByTestId("discovery-folio-art")).toBeVisible();
  await capture(page,info.project.name,"observed-folio",page.getByTestId("discovery-folio-art"));
  await page.reload();await expect(page.getByTestId("discovery-day")).toContainText("Pip test used today");await expect(page.getByTestId("discovery-reaction")).toContainText("Night Vision");
  await fresh(page,touch);await bottle(page,touch,night.map(([id,n])=>[id,n*2]));
  await expect(page.getByTestId("discovery-test")).toBeDisabled();await expect(page.getByTestId("discovery-saved-test")).toContainText("6 mL");
  await press(page,"discovery-serve",touch);await confirm(page,touch);
  await expect(page.getByTestId("discovery-reaction")).toContainText("A different effect appeared");
  await expect(page.getByTestId("discovery-saved-test")).toContainText("6 mL");
  await capture(page,info.project.name,"alternate",page.getByTestId("discovery-reaction"));
  await press(page,"discovery-next-day",touch);await confirm(page,touch);
  await expect(page.getByTestId("discovery-day")).toContainText("Preview day 2");await expect(page.getByTestId("discovery-day")).toContainText("Pip test available");
  await capture(page,info.project.name,"next-day",page.getByTestId("discovery-day"));
  await press(page,"discovery-journal-tab",touch);await expect(page.locator(".discovery-records li")).toHaveCount(2);
  await expect(page.getByTestId("discovery-page").locator("option")).toHaveCount(4);
});

test("unknown chemistry, wrong size and independent serving, reduced motion",async({page},info)=>{
  test.setTimeout(90_000);const touch=!!info.project.use.hasTouch;
  await page.emulateMedia({reducedMotion:"reduce"});
  await open(page);await bottle(page,touch,[["echo-jelly",1]]);
  await press(page,"discovery-test",touch);await confirm(page,touch);
  await expect(page.getByTestId("discovery-reaction")).toContainText("Unidentified mixture");await hidden(page);
  await capture(page,info.project.name,"unknown",page.getByTestId("discovery-reaction"));
  await fresh(page,touch);await bottle(page,touch,[["elephant-breath",2],["echo-jelly",3]]);
  await press(page,"discovery-serve",touch);await confirm(page,touch);await expect(page.getByTestId("discovery-reaction")).toContainText("serving volume was incorrect");
  await capture(page,info.project.name,"wrong-volume",page.getByTestId("discovery-reaction"));
  await fresh(page,touch);await bottle(page,touch,[["elephant-breath",4],["echo-jelly",6]]);
  await press(page,"discovery-serve",touch);await confirm(page,touch);await expect(page.getByTestId("discovery-reaction")).toContainText("Order accepted");
  await press(page,"discovery-journal-tab",touch);await expect(page.getByTestId("discovery-level")).toHaveText("Independently brewed");await expect(page.locator(".discovery-records li")).toHaveCount(3);
  await capture(page,info.project.name,"independent",page.getByTestId("discovery-level"));
  await page.goto(root+"#brew");await expect(page.locator(".discovery-scene")).toHaveCount(0);await hidden(page);
});
test("malformed tab journal fails closed without affecting practice",async({page},info)=>{
  test.setTimeout(60_000);
  await open(page);
  await page.evaluate(()=>sessionStorage.setItem("brew-and-bother.discovery-preview.v1",JSON.stringify({version:1,events:[{type:"test",revision:0,confirmed:true}]})));
  await page.reload();
  await expect(page.getByTestId("discovery-status")).toContainText("unavailable or invalid");await expect(page.getByTestId("discovery-pour")).toBeDisabled();await hidden(page);
  await capture(page,info.project.name,"storage-blocked");
  await page.goto(root+"#book");await expect(page.getByTestId("recipe-page").locator("option")).toHaveCount(6);await hidden(page);
});
