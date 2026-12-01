import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { MASTER_WITNESSES } from "../fixtures/master-witnesses.ts";
import type { MasterPath } from "../fixtures/master-witnesses.ts";

const ROOT="/brew-and-bother/", RANK="#academy/master-alchemist";
function control(page:Page,id:string):Locator{return page.locator('[data-brew-id="'+id+'"]');}
async function act(locator:Locator,touch:boolean){if(touch)await locator.tap();else await locator.click();}
async function key(page:Page,id:string){await control(page,id).focus();await page.keyboard.press("Enter");}
async function total(page:Page){return Number((await page.getByTestId("cauldron-total").innerText()).split(" ")[0]);}
async function capture(page:Page,size:string,state:string,motion=false){
  await page.waitForFunction(()=>Array.from(document.images).every(img=>img.complete&&img.naturalWidth>0));
  await page.screenshot({path:"artifacts/screenshots/"+size+"-master-"+state+".png",scale:"css",animations:motion?"allow":"disabled"});
}
async function inspect(page:Page){
  await page.waitForFunction(()=>Array.from(document.images).every(img=>img.complete&&img.naturalWidth>0));
  const g=await page.evaluate(()=>{
    const visible=(el:HTMLElement)=>el.getClientRects().length>0&&getComputedStyle(el).visibility!=="hidden";
    const controls=Array.from(document.querySelectorAll<HTMLElement>(".brew-master button:not(:disabled),.brew-master .academy-return,.academy-scene .academy-card,.academy-scene .academy-rank-link")).filter(visible);
    const selectors=".premix-bottle,.premix-bottle-name,.premix-bottle-parts,.premix-bottle-total,.premix-bottle-status,.premix-rack-help,.premix-inspection-component,.master-shelf,.ingredient-jar,.jar-name,.jar-amount,.prepared-amount,.tool-button,.tool-label,.count-button,.count-output,.pour-button,.premix-pour,.seal-button,.actual-line,.order-slip,.order-title,.order-ingredients,.order-ratio,.order-volume,.order-starting,.book-button,.pip-button,.serve-button,.reaction-heading,.reaction-description,.skip-button";
    const critical=Array.from(document.querySelectorAll<HTMLElement>(".brew-master :is("+selectors+")")).filter(visible);
    const clipped=critical.filter(el=>{
      const box=el.getBoundingClientRect(),zone=el.closest(".brew-zone")?.getBoundingClientRect();
      const card=el.matches(".premix-bottle-name,.premix-bottle-parts,.premix-bottle-total,.premix-bottle-status")?el.closest(".premix-bottle")?.getBoundingClientRect():
        el.matches(".jar-name,.jar-amount")?el.closest(".ingredient-jar")?.getBoundingClientRect():
        el.matches(".tool-label")?el.closest(".tool-button")?.getBoundingClientRect():undefined;
      return [zone,card].some(r=>r&&(box.top<r.top-1||box.bottom>r.bottom+1||box.left<r.left-1||box.right>r.right+1))||
        (el.clientWidth>0&&el.scrollWidth>el.clientWidth+1);
    }).map(el=>el.className+": "+el.textContent?.slice(0,35));
    const selector=Array.from(document.querySelectorAll<HTMLElement>(".academy-scene .academy-rank-link,.academy-scene .academy-count,.academy-scene .academy-card")).filter(visible);
    const badSelector=selector.filter(el=>{
      const box=el.getBoundingClientRect(),r=el.closest(".academy-intro,.academy-entries")?.getBoundingClientRect();
      return r&&(box.top<r.top-1||box.bottom>r.bottom+1||box.left<r.left-1||box.right>r.right+1);
    }).map(el=>el.textContent);
    const badge=document.querySelector<HTMLElement>(".brew-master .prepared-amount");
    const badgeOverlap=badge&&visible(badge)?Array.from(document.querySelectorAll<HTMLElement>(".brew-master .tool-button,.brew-master .count-button,.brew-master .pour-button")).filter(visible).filter(el=>{
      const a=badge.getBoundingClientRect(),b=el.getBoundingClientRect();
      return Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
    }).map(el=>el.textContent):[];
    return {badgeOverlap,width:innerWidth,height:innerHeight,scrollW:document.documentElement.scrollWidth,scrollH:document.documentElement.scrollHeight,
      minimum:controls.reduce((min,el)=>Math.min(min,el.getBoundingClientRect().width,el.getBoundingClientRect().height),Infinity),
      offscreen:controls.filter(el=>{const r=el.getBoundingClientRect();return r.left<-1||r.right>innerWidth+1;}).map(el=>el.textContent),
      clipped,badSelector};
  });
  expect(g.scrollW).toBeLessThanOrEqual(g.width+1);
  if(g.width>=600)expect(g.scrollH).toBeLessThanOrEqual(g.height+1);
  expect(g.minimum).toBeGreaterThanOrEqual(44);
  expect(g.offscreen).toEqual([]);
  expect(g.clipped).toEqual([]);
  expect(g.badgeOverlap).toEqual([]);
  expect(g.badSelector).toEqual([]);
}
async function selectRank(page:Page,touch:boolean){
  await page.goto(ROOT);
  await act(page.getByRole("link",{name:/Alchemy Academy.*Junior Crafter/}),touch);
  await act(page.getByRole("link",{name:"Master Alchemist · mixed sources"}),touch);
  await expect(page).toHaveURL(/#academy\/master-alchemist$/);
  await expect(page.getByRole("region",{name:"Alchemy Academy Master Alchemist challenge selector"})).toBeVisible();
  await expect(page.locator(".academy-rank-link")).toHaveCount(9);
  await expect(page.locator(".academy-card")).toHaveCount(7);
  await inspect(page);
}
async function shelf(page:Page,touch:boolean,kind:"bottles"|"raw"){
  const before=await total(page);
  await act(control(page,"shelf-"+kind),touch);
  await expect(control(page,"shelf-"+kind)).toHaveAttribute("aria-pressed","true");
  await expect(page.getByTestId("cauldron-total")).toHaveText(before+" mL");
  if(kind==="raw")await expect(page.locator(".premix-bottle")).toHaveCount(0);
  else await expect(page.locator(".premix-bottle")).toHaveCount(4);
}
async function enter(page:Page,touch:boolean,id:string,fresh=true){
  await act(page.locator('[data-academy-id="'+id+'"]'),touch);
  await expect(page).toHaveURL(new RegExp("#lesson/"+id+"$"));
  await expect(page.locator(".brew-scene")).toHaveClass(/brew-master/);
  if(fresh){
    await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
    await expect(page.locator(".premix-bottle:not(:disabled)")).toHaveCount(4);
    await expect(control(page,"seal")).toBeDisabled();
    await expect(control(page,"pour-premix")).toBeDisabled();
    await expect(page.getByTestId("academy-solution")).toHaveCount(0);
    await expect(page.locator(".premix-bottle[aria-pressed=true]")).toHaveCount(0);
    for(const card of await page.locator(".premix-bottle").all()){
      await expect(card).toHaveAttribute("aria-label",/Elephant.*Echo Jelly/);
      await expect(card.locator(".premix-bottle-parts")).toHaveText(/E\d+ · J\d+/);
    }
  }
  await inspect(page);
}
async function back(page:Page,touch:boolean){
  await act(page.getByRole("link",{name:"← Academy scrolls"}),touch);
  await expect(page).toHaveURL(/#academy\/master-alchemist$/);
}
async function transfer(page:Page,touch:boolean,id:string,onSelected?:()=>Promise<void>,onPoured?:()=>Promise<void>){
  await shelf(page,touch,"bottles");
  const before=await total(page),vial=control(page,"bottle-"+id);
  const label=await vial.getAttribute("aria-label"),amount=Number(label?.match(/, (\d+) millilitres/)?.[1]);
  expect(amount).toBeGreaterThan(0);
  await act(vial,touch);
  await expect(vial).toHaveAttribute("aria-pressed","true");
  await expect(page.getByTestId("premix-inspector")).toContainText("Selected");
  await expect(page.getByTestId("cauldron-total")).toHaveText(before+" mL");
  await inspect(page);
  if(onSelected)await onSelected();
  await act(control(page,"pour-premix"),touch);
  if(onPoured)await onPoured();
  await expect(vial).toBeDisabled();
  await expect(vial).toContainText("Poured");
  await expect(page.getByTestId("cauldron-total")).toHaveText((before+amount)+" mL");
}
async function measure(page:Page,touch:boolean,step:MasterPath["raw"][number],onPrepared?:()=>Promise<void>){
  await shelf(page,touch,"raw");
  const before=await total(page),jar=control(page,"jar-"+step.ingredientId);
  const initialStock=Number((await jar.locator(".jar-amount").innerText()).match(/^(\d+) mL/)?.[1]);
  await act(jar,touch);
  await expect(jar).toHaveAttribute("aria-pressed","true");
  await expect(page.locator(".tool-button")).toHaveCount(1);
  await act(control(page,"tool-"+step.toolId),touch);
  for(let n=1;n<step.uses;n++)await act(control(page,"plus"),touch);
  const amount=Number((await page.getByTestId("prepared-amount").innerText()).match(/^(\d+) mL/)?.[1]);
  expect(amount).toBeGreaterThan(0);
  await expect(page.getByTestId("cauldron-total")).toHaveText(before+" mL");
  await inspect(page);
  if(onPrepared)await onPrepared();
  await act(control(page,"pour"),touch);
  await expect(page.getByTestId("prepared-amount")).toHaveText("0 mL ready");
  await expect(jar.locator(".jar-amount")).toContainText((initialStock-amount)+" mL left");
  await expect(page.getByTestId("cauldron-total")).toHaveText((before+amount)+" mL");
  await inspect(page);
}
async function serve(page:Page,touch:boolean){
  await act(control(page,"seal"),touch);
  await act(control(page,"serve"),touch);
  await expect(page.getByTestId("outcome")).toBeInViewport();
}
async function execute(page:Page,touch:boolean,path:MasterPath,rawFirst=false){
  const bottles=async()=>{for(const id of path.bottles)await transfer(page,touch,id);};
  const raws=async()=>{for(const step of path.raw)await measure(page,touch,step);};
  if(rawFirst){await raws();await bottles();}else{await bottles();await raws();}
}
async function reset(page:Page,touch:boolean){
  await act(control(page,"reset"),touch);
  await expect(page.getByRole("alertdialog",{name:"Confirm restarting Academy scroll"})).toBeVisible();
  await act(control(page,"confirm"),touch);
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await expect(page.locator(".premix-bottle:not(:disabled)")).toHaveCount(4);
}

test("Master Alchemist seven mixed-source scrolls, alternate paths, four ingredients and nine isolated ranks",async({page},info)=>{
  test.setTimeout(240_000);
  const touch=Boolean(info.project.use.hasTouch),size=info.project.name;
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await selectRank(page,touch);
  await capture(page,size,"selector");
  await page.locator('[data-academy-id="master-alchemist-tutorial"]').focus();
  await capture(page,size,"selector-focus");
  for(const [i,w] of MASTER_WITNESSES.entries()){
    await enter(page,touch,w.id);
    if(i===0){
      await capture(page,size,"tutorial-rack");
      await act(control(page,"book"),touch);
      await expect(page.getByRole("dialog",{name:"The peculiar recipe book"})).toContainText("whole sealed bottles + permitted raw measures");
      await capture(page,size,"book");await page.keyboard.press("Escape");
      await act(control(page,"pip"),touch);
      await expect(page.getByRole("dialog",{name:"Pip's pocket guide"})).toContainText("starting stage 4 of 4");
      await capture(page,size,"tutorial-pip");await page.keyboard.press("Escape");
      await transfer(page,touch,w.primary.bottles[0]!,async()=>{
        await capture(page,size,"selected-bottle");
      },async()=>{
        const motion=page.getByTestId("premix-pour-motion");
        await expect(motion).toHaveCount(1);
        await motion.evaluate(el=>{for(const animation of el.getAnimations({subtree:true})){animation.pause();animation.currentTime=400;}});
        await capture(page,size,"pouring",true);
        await motion.evaluate(el=>{for(const animation of el.getAnimations({subtree:true}))animation.play();});
        await expect(motion).toHaveCount(0);
        await capture(page,size,"poured-bottle");
      });
      await shelf(page,touch,"raw");await capture(page,size,"raw-shelf");
      await measure(page,touch,w.primary.raw[0]!,async()=>{await capture(page,size,"prepared-pair");});
      await capture(page,size,"raw-poured");
      await measure(page,touch,w.primary.raw[1]!,async()=>{await capture(page,size,"prepared-scoop");});
    }else if(i===3){
      await transfer(page,touch,w.primary.bottles[0]!,async()=>{
        await expect(page.getByTestId("premix-inspector")).toContainText("Starfall Syrup · 0 mL (absent)");
        await capture(page,size,"missing-component");
      });
      await measure(page,touch,w.primary.raw[0]!,async()=>{await capture(page,size,"prepared-press");});
    }else if(i===4){
      await expect(page.getByTestId("actual-moondew-nectar")).toHaveText("Moondew Nectar: 0 mL");
      await expect(page.locator(".premix-rack-help")).toContainText("M = Moondew Nectar");
      await capture(page,size,"four-part-rack");
      for(const id of w.primary.bottles)await transfer(page,touch,id);
      await shelf(page,touch,"raw");
      await expect(page.locator(".ingredient-jar")).toHaveCount(4);
      await capture(page,size,"four-part-raw");
      for(const step of w.primary.raw)await measure(page,touch,step,step.toolId==="moon-spoon"?async()=>{await capture(page,size,"prepared-moon-spoon");}:undefined);
    }else if(i===6){
      await expect(page.locator(".order-ratio")).toHaveText("10 : 4 : 6 : 8");
      for(const [j,id] of w.primary.bottles.entries()){
        await transfer(page,touch,id);
        if(j===1)await capture(page,size,"multi-source");
      }
      for(const step of w.primary.raw)await measure(page,touch,step);
    }else await execute(page,touch,i===1?w.alternate:w.primary,i===2||i===5);
    await serve(page,touch);
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","success");
    await expect(page.getByTestId("outcome")).toContainText(i===0?"Tutorial complete":"Independent mastery!");
    await inspect(page);
    if(i===0)await capture(page,size,"tutorial-success");
    if(i===1)await capture(page,size,"alternative-solution");
    if(i===6)await capture(page,size,"lesson-independent");
    await back(page,touch);
    await expect(page.getByTestId("academy-progress")).toContainText((i===0?0:i)+" of 6 independent badges");
  }
  await expect(page.getByTestId("academy-progress")).toHaveText("6 of 6 independent badges · 7 of 7 tasks completed");
  await capture(page,size,"mastered-selector");
  const hrefs=["#academy","#academy/crafter","#academy/apprentice","#academy/senior-apprentice","#academy/potion-worker","#academy/senior-potion-worker","#academy/potionologist","#academy/senior-potionologist"];
  for(const href of hrefs){
    await act(page.locator('.academy-rank-link[href="'+href+'"]'),touch);
    await expect(page.getByTestId("academy-progress")).toHaveText("0 of 6 independent badges · 0 of 7 tasks completed");
    await inspect(page);
    await act(page.getByRole("link",{name:"Master Alchemist · mixed sources"}),touch);
    await expect(page.getByTestId("academy-progress")).toHaveText("6 of 6 independent badges · 7 of 7 tasks completed");
  }
  expect(errors).toEqual([]);
});
test("Master Alchemist optional non-answer hints, cancelled and confirmed mixed plan, assisted retry",async({page},info)=>{
  test.setTimeout(150_000);
  const touch=Boolean(info.project.use.hasTouch),size=info.project.name,w=MASTER_WITNESSES[6]!;
  await page.goto(ROOT+RANK);await enter(page,touch,w.id);
  await act(control(page,"pip"),touch);
  const pip=page.getByRole("dialog",{name:"Pip's pocket guide"});
  await expect(pip).toContainText("Independent work · help on request");
  for(let n=1;n<=4;n++){
    await act(control(page,"pip-next"),touch);
    await expect(pip).toContainText("A hint has been requested: this attempt is assisted.");
    await expect(page.getByTestId("academy-solution")).toHaveCount(0);
    expect(await pip.innerText()).not.toMatch(/\b(Zinc|Aster|Beryl|Coral)\b/);
    if(n===1)await capture(page,size,"hint-1");
    if(n===4){await expect(pip).toContainText("DIFFERENT example: 15 mL at 2:3");await capture(page,size,"hint-4");}
  }
  await act(control(page,"pip-request"),touch);
  await capture(page,size,"answer-confirm");
  await expect(page.getByTestId("academy-solution")).toHaveCount(0);
  await act(control(page,"pip-cancel"),touch);
  await expect(page.getByTestId("academy-solution")).toHaveCount(0);
  await act(control(page,"pip-request"),touch);await act(control(page,"pip-confirm"),touch);
  await expect(page.getByTestId("academy-solution")).toContainText("One legal plan from a fresh rack:");
  await expect(page.getByTestId("academy-solution")).toContainText("Whole bottles:");
  await expect(page.getByTestId("academy-solution")).toContainText("Raw ");
  await capture(page,size,"revealed");
  await page.keyboard.press("Escape");
  await execute(page,touch,w.primary);await serve(page,touch);
  await expect(page.getByTestId("outcome")).toContainText("Assisted completion");
  await capture(page,size,"assisted");
  await back(page,touch);await expect(page.getByTestId("academy-progress")).toContainText("0 of 6 independent badges");
  await enter(page,touch,w.id,false);
  await act(control(page,"reset"),touch);
  await expect(page.getByRole("alertdialog",{name:"Confirm restarting Academy scroll"})).toBeVisible();
  await capture(page,size,"retry");
  await act(control(page,"keep"),touch);
  await expect(page.getByTestId("outcome")).toContainText("Assisted completion");
  await reset(page,touch);await capture(page,size,"reset-restored");
  await execute(page,touch,w.alternate,true);await serve(page,touch);
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await back(page,touch);await expect(page.getByTestId("academy-progress")).toContainText("1 of 6 independent badges");
});
test("Master Alchemist known and unknown effects, wrong exact volume and exact-total wrong ratio",async({page},info)=>{
  test.setTimeout(120_000);
  const touch=Boolean(info.project.use.hasTouch),size=info.project.name,w=MASTER_WITNESSES[0]!;
  await page.goto(ROOT+RANK);await enter(page,touch,w.id);
  const cases=[
    {id:w.known,reason:"alternate-effect",state:"known-effect"},
    {id:"master-vial-0-birch",reason:"unknown-effect",state:"unknown-effect"},
    {id:w.wrongVolume,reason:"wrong-volume",state:"wrong-volume"},
  ];
  for(const [i,c] of cases.entries()){
    if(i>0)await reset(page,touch);
    await transfer(page,touch,c.id);await serve(page,touch);
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason",c.reason);
    await capture(page,size,c.state);
  }
  await reset(page,touch);
  await transfer(page,touch,"master-vial-0-birch");
  await measure(page,touch,{ingredientId:"echo-jelly",toolId:"scoop3",uses:1});
  await expect(page.getByTestId("cauldron-total")).toHaveText("10 mL");
  await serve(page,touch);await expect(page.getByTestId("outcome")).not.toHaveAttribute("data-reason","success");
  await capture(page,size,"wrong-ratio-exact-total");
  await back(page,touch);
  await expect(page.getByTestId("academy-progress")).toHaveText("0 of 6 independent badges · 0 of 7 tasks completed");
});
test("Master Alchemist keyboard and touch parity, shelf switching, atomic overstock and both capacity limits, reload",async({page},info)=>{
  test.setTimeout(180_000);
  const touch=Boolean(info.project.use.hasTouch),size=info.project.name,w=MASTER_WITNESSES[6]!;
  await page.goto(ROOT+RANK);
  const card=page.locator('[data-academy-id="'+w.id+'"]');await card.focus();await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#lesson\/master-alchemist-6$/);
  await key(page,"shelf-raw");await expect(control(page,"shelf-raw")).toBeFocused();
  await key(page,"jar-elephant-breath");await key(page,"tool-pair");await key(page,"plus");await key(page,"plus");
  await expect(page.getByTestId("prepared-amount")).toHaveText("6 mL ready");
  await key(page,"pour");await expect(page.getByTestId("brew-feedback")).toContainText("Insufficient raw ingredient stock");
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await expect(control(page,"jar-elephant-breath")).toContainText("4 mL left");await capture(page,size,"overstock");
  await key(page,"shelf-bottles");await key(page,"bottle-master-vial-6-zinc");
  await expect(control(page,"bottle-master-vial-6-zinc")).toBeFocused();await capture(page,size,"keyboard-selected");
  await key(page,"pour-premix");await expect(page.getByTestId("cauldron-total")).toHaveText("14 mL");
  await key(page,"shelf-raw");await expect(page.getByTestId("prepared-amount")).toHaveText("0 mL ready");
  await key(page,"shelf-bottles");await expect(control(page,"bottle-master-vial-6-zinc")).toBeDisabled();
  await reset(page,touch);
  await page.emulateMedia({reducedMotion:"reduce"});
  await execute(page,touch,w.primary);
  await expect(page.getByTestId("premix-pour-motion")).toHaveCount(0);
  await expect(page.getByTestId("cauldron-total")).toHaveText("28 mL");
  await capture(page,size,"reduced-motion");
  await shelf(page,touch,"raw");
  await act(control(page,"jar-echo-jelly"),touch);await act(control(page,"tool-scoop3"),touch);
  await act(control(page,"pour"),touch);
  await expect(page.getByTestId("cauldron-total")).toHaveText("28 mL");
  await expect(control(page,"jar-echo-jelly")).toContainText("6 mL left");
  await expect(page.getByTestId("brew-feedback")).toContainText("30 mL");
  await capture(page,size,"raw-overfill");
  await shelf(page,touch,"bottles");
  await act(control(page,"bottle-master-vial-6-coral"),touch);await act(control(page,"pour-premix"),touch);
  await expect(page.getByTestId("cauldron-total")).toHaveText("28 mL");
  await expect(control(page,"bottle-master-vial-6-coral")).toBeEnabled();
  await expect(page.getByTestId("brew-feedback")).toContainText("30 mL");
  await expect(page.getByTestId("premix-pour-motion")).toHaveCount(0);
  await capture(page,size,"bottle-overfill");
  await serve(page,touch);await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await back(page,touch);await page.goBack();
  await expect(page).toHaveURL(/#lesson\/master-alchemist-6$/);
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await page.reload();
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await expect(page.locator(".premix-bottle:not(:disabled)")).toHaveCount(4);
  await shelf(page,touch,"raw");await expect(control(page,"jar-echo-jelly")).toContainText("6 mL left");
});
