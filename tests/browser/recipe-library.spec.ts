import { expect,test } from "@playwright/test";
import type { Locator,Page } from "@playwright/test";
const ROOT="/brew-and-bother/";
const cases=[
  {id:"hearing",label:"Keen Hearing",ratio:"2 : 3",total:10,parts:[["elephant-breath",4],["echo-jelly",6]],effect:"hearing"},
  {id:"twisty",label:"Twisty Ears",ratio:"1 : 1",total:8,parts:[["elephant-breath",4],["echo-jelly",4]],effect:"twisty"},
  {id:"lightness",label:"Lightness",ratio:"3 : 1",total:12,parts:[["cloud-fluff",9],["bottled-sneeze",3]],effect:"lightness"},
  {id:"moonlight",label:"Moonlight Halo",ratio:"1 : 2",total:12,parts:[["starfall-syrup",4],["moondew-nectar",8]],effect:"moonlight"},
  {id:"clear-speech",label:"Clear Speech",ratio:"2 : 1 : 1",total:16,parts:[["echo-jelly",8],["cloud-fluff",4],["bottled-sneeze",4]],effect:"clear-speech"},
  {id:"aurora",label:"Aurora Cape",ratio:"1 : 2 : 1 : 2",total:18,parts:[["elephant-breath",3],["echo-jelly",6],["starfall-syrup",3],["moondew-nectar",6]],effect:"aurora"},
] as const;
const forbidden=/Night Vision|Great Memory|Pocket Rain|Lucky Clover|lantern-eyes|floating-notes|pocket-rain|clover-shower/;
function control(page:Page,id:string):Locator{return page.locator('[data-brew-id="'+id+'"]');}
async function act(locator:Locator,touch:boolean){if(touch)await locator.tap();else await locator.click();}
async function key(page:Page,locator:Locator){await locator.focus();await page.keyboard.press("Enter");}
async function capture(page:Page,size:string,state:string){
  await page.waitForFunction(()=>Array.from(document.images).every(img=>img.complete&&img.naturalWidth>0));
  await page.screenshot({path:"artifacts/screenshots/"+size+"-library-"+state+".png",scale:"css",animations:"disabled"});
}
async function noReserved(page:Page){
  expect(await page.locator("main").innerText()).not.toMatch(forbidden);
  expect(await page.locator("main").evaluate(el=>el.outerHTML)).not.toMatch(forbidden);
}
async function inspectBook(page:Page){
  await page.waitForFunction(()=>Array.from(document.images).every(img=>img.complete&&img.naturalWidth>0));
  const g=await page.evaluate(()=>{
    const scene=document.querySelector<HTMLElement>(".recipe-book-scene")!;
    const nodes=Array.from(scene.querySelectorAll<HTMLElement>(".recipe-leaf,.recipe-name,.recipe-effect-description,.recipe-ingredient,.recipe-ingredient-name,.recipe-part-number,.recipe-unit-note,.recipe-practice-slip,.recipe-practice-link,.recipe-book-footer,.recipe-navigation,.recipe-select,.recipe-paging button"));
    const controls=Array.from(scene.querySelectorAll<HTMLElement>("a,button,select"));
    const spill=nodes.filter(el=>{
      const r=el.getBoundingClientRect(),s=scene.getBoundingClientRect(),parent=el.closest(".recipe-leaf")?.getBoundingClientRect();
      return r.left<s.left-1||r.right>s.right+1||(parent&&(r.left<parent.left-1||r.right>parent.right+1||r.top<parent.top-1||r.bottom>parent.bottom+1))||
        (el.clientWidth>0&&el.scrollWidth>el.clientWidth+1);
    }).map(el=>el.className+":"+el.textContent?.slice(0,40));
    return {spill,width:innerWidth,height:innerHeight,scrollW:document.documentElement.scrollWidth,scrollH:document.documentElement.scrollHeight,
      smallest:Math.min(...controls.map(el=>Math.min(el.getBoundingClientRect().width,el.getBoundingClientRect().height)))};
  });
  expect(g.scrollW).toBeLessThanOrEqual(g.width+1);
  if(g.width>=600)expect(g.scrollH).toBeLessThanOrEqual(g.height+1);
  expect(g.spill).toEqual([]);
  expect(g.smallest).toBeGreaterThanOrEqual(44);
  await noReserved(page);
}
async function inspectPractice(page:Page){
  await page.waitForFunction(()=>Array.from(document.images).every(img=>img.complete&&img.naturalWidth>0));
  const g=await page.evaluate(()=>{
    const selectors=".brew-zone .ingredient-jar,.brew-zone .jar-name,.brew-zone .jar-amount,.brew-zone .actual-line,.brew-zone .order-slip,.brew-zone .order-title,.brew-zone .order-ingredients,.brew-zone .order-ratio,.brew-zone .order-volume,.brew-zone .tool-button,.brew-zone .count-button,.brew-zone .prepared-amount,.brew-zone .pour-button,.brew-zone .seal-button,.brew-zone .book-button,.brew-zone .serve-button,.brew-zone .reaction-description,.brew-zone .library-reaction-art,.brew-zone .skip-button";
    const critical=Array.from(document.querySelectorAll<HTMLElement>(selectors)).filter(el=>el.getClientRects().length>0);
    const spill=critical.filter(el=>{
      const r=el.getBoundingClientRect(),zone=el.closest(".brew-zone")?.getBoundingClientRect(),card=el.matches(".jar-name,.jar-amount")?el.closest(".ingredient-jar")?.getBoundingClientRect():undefined;
      return [zone,card].some(p=>p&&(r.left<p.left-1||r.right>p.right+1||r.top<p.top-1||r.bottom>p.bottom+1))||
        (el.clientWidth>0&&el.scrollWidth>el.clientWidth+1);
    }).map(el=>el.className+":"+el.textContent?.slice(0,40));
    const controls=Array.from(document.querySelectorAll<HTMLElement>(".brew-zone button:not(:disabled),.brew-actions button:not(:disabled)")).filter(el=>el.getClientRects().length>0);
    return {spill,width:innerWidth,height:innerHeight,scrollW:document.documentElement.scrollWidth,scrollH:document.documentElement.scrollHeight,
      smallest:Math.min(...controls.map(el=>Math.min(el.getBoundingClientRect().width,el.getBoundingClientRect().height)))};
  });
  expect(g.scrollW).toBeLessThanOrEqual(g.width+1);
  if(g.width>=600)expect(g.scrollH).toBeLessThanOrEqual(g.height+1);
  expect(g.spill).toEqual([]);expect(g.smallest).toBeGreaterThanOrEqual(44);
  await noReserved(page);
}
async function choose(page:Page,id:string){
  await page.getByTestId("recipe-filter").selectOption("0");
  await page.getByTestId("recipe-page").selectOption(id);
}
async function measure(page:Page,touch:boolean,id:string,ticks:number){
  let remaining=ticks;
  while(remaining>0){
    const inc=remaining===1?1:2,uses=Math.min(5,Math.floor(remaining/inc));
    const before=Number((await page.getByTestId("cauldron-total").innerText()).split(" ")[0]);
    await act(control(page,"jar-"+id),touch);
    await act(control(page,inc===1?"tool-dropper":"tool-scoop"),touch);
    for(let n=1;n<uses;n++)await act(control(page,"plus"),touch);
    await expect(page.getByTestId("prepared-amount")).toHaveText(inc*uses+" mL ready");
    await act(control(page,"pour"),touch);
    await expect(page.getByTestId("cauldron-total")).toHaveText((before+inc*uses)+" mL");
    remaining-=inc*uses;
  }
}
async function serve(page:Page,touch:boolean,reason:string,art:string){
  await act(control(page,"seal"),touch);
  await act(control(page,"serve"),touch);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason",reason);
  await expect(page.getByTestId("practice-effect-art")).toHaveAttribute("src",new RegExp("effect-"+art+"\\.svg$"));
  await expect(page.getByTestId("outcome")).toBeVisible();
  await expect(page.getByTestId("practice-effect-art")).toBeInViewport({ratio:1});
  if((page.viewportSize()?.width??0)<600)await expect(page.getByTestId("outcome")).toBeFocused();
}
async function reset(page:Page,touch:boolean){
  await act(control(page,"reset"),touch);await act(control(page,"confirm"),touch);
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
}
test("illustrated recipe book, all six public folios, filters, navigation and real storefront and lectern entries",async({page},info)=>{
  test.setTimeout(90000);
  const touch=Boolean(info.project.use.hasTouch),size=info.project.name;
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(ROOT);
  const entry=page.getByRole("link",{name:"Recipe book — known practice recipes"});
  await expect(entry).toBeVisible();await entry.focus();await capture(page,size,"entry-home");
  await key(page,entry);
  await expect(page).toHaveURL(/#book$/);
  await expect(page.getByRole("region",{name:"Illustrated practice recipe book"})).toBeVisible();
  await expect(page.locator(".recipe-book-heading")).toBeFocused();
  await expect(page.getByTestId("recipe-page").locator("option")).toHaveCount(6);
  await expect(page.getByTestId("recipe-previous")).toBeDisabled();
  for(const [i,c] of cases.entries()){
    await expect(page.getByTestId("recipe-title")).toHaveText(c.label);
    await expect(page.getByTestId("recipe-ratio")).toHaveText(c.ratio);
    await expect(page.getByTestId("recipe-effect-illustration")).toHaveAttribute("src",new RegExp("effect-"+c.effect+"\\.svg$"));
    await expect(page.locator(".recipe-ingredient")).toHaveCount(c.parts.length);
    await expect(page.locator(".recipe-practice-total")).toHaveText("Practice order · "+c.total+" mL total");
    await expect(page.getByTestId("recipe-page-status")).toHaveText("Page "+(i+1)+" of 6 · "+c.label);
    await inspectBook(page);await capture(page,size,"book-"+c.id);
    if(i<cases.length-1)await act(page.getByTestId("recipe-next"),touch);
  }
  await expect(page.getByTestId("recipe-next")).toBeDisabled();
  await key(page,page.getByTestId("recipe-previous"));
  await expect(page.getByTestId("recipe-title")).toHaveText("Clear Speech");
  await expect(page.getByTestId("recipe-previous")).toBeFocused();
  await capture(page,size,"book-keyboard-focus");
  for(const [n,id,count] of [[2,"hearing",4],[3,"clear-speech",1],[4,"aurora",1]] as const){
    await page.getByTestId("recipe-filter").selectOption(String(n));
    await expect(page.getByTestId("recipe-page").locator("option")).toHaveCount(count);
    await expect(page.getByTestId("recipe-page")).toHaveValue(id);
    await inspectBook(page);await capture(page,size,"filter-"+n);
  }
  await page.goBack();await expect(entry).toBeFocused();
  await page.getByRole("link",{name:"Peek inside the shop"}).click();
  const lectern=page.getByRole("link",{name:"Pip’s lectern — open the recipe book"});
  await expect(lectern).toBeVisible();await lectern.focus();await capture(page,size,"entry-shop");
  await act(lectern,touch);await expect(page).toHaveURL(/#book$/);
  await act(page.getByRole("link",{name:"← Shop interior"}),touch);await expect(lectern).toBeFocused();
  await page.goto(ROOT+"#book");await page.reload();
  await expect(page.getByTestId("recipe-page").locator("option")).toHaveCount(6);
  for(const reserved of ["night-vision","great-memory","rainmaker","luck","not-a-real-recipe"]){
    await page.goto(ROOT+"#practice/"+reserved);
    await expect(page.getByRole("region",{name:"Illustrated practice recipe book"})).toBeVisible();
    await expect(page.locator(".brew-scene")).toHaveCount(0);await noReserved(page);
  }
  expect(errors).toEqual([]);
});
test("all six named practice recipes use genuine physical exact measures and distinct served illustrations",async({page},info)=>{
  test.setTimeout(180000);
  const touch=Boolean(info.project.use.hasTouch),size=info.project.name;
  await page.goto(ROOT+"#book");
  for(const c of cases){
    await choose(page,c.id);
    await act(page.getByTestId("recipe-practice-link"),touch);
    await expect(page).toHaveURL(new RegExp(c.id==="hearing"?"#brew$":"#practice/"+c.id+"$"));
    await expect(page.locator(".order-title")).toHaveText(c.label);
    await expect(page.locator(".order-ratio")).toHaveText(c.ratio);
    await expect(page.locator(".order-volume")).toHaveText(c.total+" mL total");
    await expect(page.locator(".ingredient-jar")).toHaveCount(c.parts.length);
    await expect(page.getByTestId("practice-effect-art")).toHaveCount(0);
    await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
    await inspectPractice(page);await capture(page,size,"practice-"+c.id+"-bench");
    for(const [id,ticks] of c.parts)await measure(page,touch,id,ticks);
    await expect(page.getByTestId("cauldron-total")).toHaveText(c.total+" mL");
    await serve(page,touch,"success",c.effect);
    await expect(page.getByTestId("outcome")).toContainText("Perfect potion and exact "+c.total+" mL order");
    await inspectPractice(page);await capture(page,size,"practice-"+c.id+"-result");
    await act(control(page,"skip"),touch);
    await expect(page.getByTestId("outcome")).toHaveClass(/reaction-still/);
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","success");
    if(c.id==="hearing"){await page.goto(ROOT+"#book");}
    else{await act(page.getByRole("link",{name:"← Recipe book"}),touch);}
  }
});
test("read-only public browsing preserves unfinished quantities and tool preparation, wrong volume and alternate effects stay distinct",async({page},info)=>{
  test.setTimeout(120000);
  const touch=Boolean(info.project.use.hasTouch),size=info.project.name;
  await page.goto(ROOT+"#practice/lightness");
  await measure(page,touch,"cloud-fluff",3);
  await act(control(page,"jar-bottled-sneeze"),touch);await act(control(page,"tool-dropper"),touch);
  await expect(page.getByTestId("prepared-amount")).toHaveText("1 mL ready");
  await key(page,control(page,"book"));
  const dialog=page.getByRole("dialog",{name:"The peculiar recipe book"});
  await expect(dialog).toContainText("3 parts : 1 parts");
  await expect(dialog).toContainText("12 mL total");
  await capture(page,size,"practice-draft-book");
  await page.keyboard.press("Escape");await expect(control(page,"book")).toBeFocused();
  await key(page,control(page,"book"));await act(dialog.getByRole("link",{name:"Browse known practice recipes"}),touch);
  await expect(page).toHaveURL(/#book$/);await expect(page.getByTestId("recipe-page")).toHaveValue("lightness");
  await choose(page,"aurora");await capture(page,size,"practice-draft-browse");
  await page.goBack();await expect(page).toHaveURL(/#practice\/lightness$/);
  await expect(control(page,"book")).toBeFocused();
  await expect(page.getByTestId("cauldron-total")).toHaveText("3 mL");
  await expect(page.getByTestId("prepared-amount")).toHaveText("1 mL ready");
  await expect(control(page,"jar-cloud-fluff")).toContainText("17 mL left");
  await capture(page,size,"practice-draft-return");
  await act(control(page,"pour"),touch);
  await serve(page,touch,"wrong-volume","lightness");await inspectPractice(page);await capture(page,size,"wrong-volume");
  await expect(page.getByTestId("outcome")).toContainText("Lightness worked");
  await reset(page,touch);await expect(control(page,"jar-cloud-fluff")).toBeFocused();
  await expect(control(page,"jar-cloud-fluff")).toContainText("20 mL left");
  await measure(page,touch,"cloud-fluff",1);await serve(page,touch,"unknown-effect","unknown");
  await inspectPractice(page);await capture(page,size,"unknown-effect");
  await page.goto(ROOT+"#practice/aurora");await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await measure(page,touch,"elephant-breath",4);await measure(page,touch,"echo-jelly",6);
  await serve(page,touch,"alternate-effect","hearing");await inspectPractice(page);await capture(page,size,"alternate-effect");
  await page.emulateMedia({reducedMotion:"reduce"});await reset(page,touch);
  for(const [id,ticks] of cases[5].parts)await measure(page,touch,id,ticks);
  await serve(page,touch,"success","aurora");
  await expect(page.getByTestId("practice-effect-art")).toHaveCSS("animation-name","none");
  await capture(page,size,"reduced-motion");
  await page.reload();await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
});
test("public recipe book never exposes other recipes or reserved pages within any of the nine Academy ranks",async({page},info)=>{
  test.setTimeout(90000);
  const touch=Boolean(info.project.use.hasTouch),size=info.project.name;
  const ranks=["tutorial","crafter-tutorial","apprentice-tutorial","senior-tutorial","worker-tutorial","senior-worker-tutorial","potionologist-tutorial","senior-potionologist-tutorial","master-alchemist-tutorial"];
  for(const [i,id] of ranks.entries()){
    await page.goto(ROOT+"#lesson/"+id);
    await expect(page.locator(".brew-scene")).toBeVisible();
    const title=await page.locator(".order-title").innerText();
    const total=await page.locator(".order-volume").innerText();
    await act(control(page,"book"),touch);
    const dialog=page.getByRole("dialog",{name:"The peculiar recipe book"});
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("h3")).toHaveText(title);
    await expect(dialog).toContainText(total);
    await expect(dialog.getByRole("link",{name:"Browse known practice recipes"})).toHaveCount(0);
    await expect(page.locator(".recipe-book-scene")).toHaveCount(0);
    await expect(page.getByTestId("practice-effect-art")).toHaveCount(0);
    await expect(page.getByTestId("academy-solution")).toHaveCount(0);
    await noReserved(page);
    if(i===0||i===8)await capture(page,size,i===0?"academy-junior-isolated":"academy-master-isolated");
    await page.keyboard.press("Escape");await expect(control(page,"book")).toBeFocused();
    await expect(page.locator(".phase-caption")).not.toContainText("Assisted");
    await act(page.getByRole("link",{name:"← Academy scrolls"}),touch);
    await expect(page.getByTestId("academy-progress")).toHaveText("0 of 6 independent badges · 0 of 7 tasks completed");
  }
});
