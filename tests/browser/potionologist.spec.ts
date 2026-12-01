import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { POTIONOLOGIST_WITNESSES } from "../fixtures/potionologist-witnesses.ts";

const ROOT = "/brew-and-bother/";
function control(page: Page, id: string): Locator {
  return page.locator('[data-brew-id="' + id + '"]');
}
async function act(locator: Locator, touch: boolean): Promise<void> {
  if (touch) await locator.tap(); else await locator.click();
}
async function key(page: Page, id: string): Promise<void> {
  const btn = control(page, id);
  await btn.focus();
  await page.keyboard.press("Enter");
}
async function capture(page: Page, viewport: string, state: string, motion = false): Promise<void> {
  await page.waitForFunction(() => Array.from(document.images).every((img) =>
    img.complete && img.naturalWidth > 0));
  await page.screenshot({
    path: "artifacts/screenshots/" + viewport + "-potionologist-" + state + ".png",
    scale: "css", animations: motion ? "allow" : "disabled",
  });
}
async function selector(page: Page, touch: boolean): Promise<void> {
  await page.goto(ROOT);
  await act(page.getByRole("link", { name: /Alchemy Academy.*Junior Crafter/ }), touch);
  await act(page.getByRole("link", { name: "Potionologist · whole-bottle premixes" }), touch);
  await expect(page).toHaveURL(/#academy\/potionologist$/);
  await expect(page.getByRole("region", { name: "Alchemy Academy Potionologist challenge selector" })).toBeVisible();
  await expect(page.locator(".academy-card")).toHaveCount(7);
  await expect(page.getByRole("link", { name: "Senior Apprentice · 3 restricted parts" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Potion Worker · additive adjustments" })).toBeVisible();
  await expect(page.locator(".academy-rank-link")).toHaveCount(9);
}

async function enter(page:Page,id:string,touch:boolean,fresh=true):Promise<void>{
  await act(page.locator('[data-academy-id="'+id+'"]'),touch);
  await expect(page).toHaveURL(new RegExp("#lesson/"+id+"$"));
  await expect(page.locator(".brew-scene")).toHaveClass(/brew-potionologist/);
  await expect(page.getByRole("region",{name:"Physical brewing workbench"})).toBeVisible();
  await expect(page.locator(".premix-bottle")).toHaveCount(6);
  await expect(page.locator(".premix-rack-help")).toBeVisible();
  await expect(page.locator(".premix-rack-help")).toHaveText("E = Elephant’s Breath · J = Echo Jelly");
  if(fresh){
    await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
    await expect(control(page,"seal")).toBeDisabled();
    await expect(control(page,"pour-premix")).toBeDisabled();
  }
  await expect(page.locator(".ingredient-jar")).toHaveCount(0);
  await expect(page.locator(".brewing-glass")).toHaveCount(0);
  await expect(control(page,"premix")).toHaveCount(0);
}
async function transfer(page:Page,touch:boolean,id:string):Promise<void>{
  const vial=control(page,"bottle-"+id);
  await act(vial,touch);
  await expect(vial).toHaveAttribute("aria-pressed","true");
  const label=await vial.getAttribute("aria-label");
  expect(label).toContain("millilitres");
  await expect(page.getByTestId("premix-inspector")).toContainText("Selected");
  await expect(control(page,"pour-premix")).toBeEnabled();
  await act(control(page,"pour-premix"),touch);
  await expect(vial).toBeDisabled();
  await expect(vial).toContainText("Poured");
}
async function serve(page:Page,touch:boolean,ids:readonly string[]):Promise<void>{
  for(const id of ids)await transfer(page,touch,id);
  await act(control(page,"seal"),touch);
  await expect(control(page,"serve")).toBeEnabled();
  await act(control(page,"serve"),touch);
  await expect(page.getByTestId("outcome")).toBeInViewport();
}
async function backToPotionologist(page:Page,touch:boolean):Promise<void>{
  await act(page.getByRole("link",{name:"← Academy scrolls"}),touch);
  await expect(page).toHaveURL(/#academy\/potionologist$/);
}
async function inspect(page: Page, portrait: boolean): Promise<void> {
  await page.waitForFunction(() => Array.from(document.images).every((img) =>
    img.complete && img.naturalWidth > 0));
  const g = await page.evaluate(() => {
    const controlSet = Array.from(document.querySelectorAll<HTMLElement>(
      ".brew-potionologist button:not(:disabled), .brew-potionologist .academy-return, " +
      ".academy-rank-potionologist .academy-card, .academy-rank-potionologist .academy-rank-link"))
      .filter((el) => el.getClientRects().length > 0);
    const critical = Array.from(document.querySelectorAll<HTMLElement>(
      ".brew-potionologist .premix-bottle, .brew-potionologist .premix-bottle-name," +
      ".brew-potionologist .premix-bottle-quantity, .brew-potionologist .premix-pour," +
      ".brew-potionologist .premix-rack-help," +
      ".brew-potionologist .premix-inspection-component, .brew-potionologist .actual-line," +
      ".brew-potionologist .seal-button, .brew-potionologist .tool-button," +
      ".brew-potionologist .seed-label, .brew-potionologist .order-starting," +
      ".brew-potionologist .pour-button, .brew-potionologist .count-button," +
      ".brew-potionologist .brew-right .reaction-heading," +
      ".brew-potionologist .brew-right .reaction-description," +
      ".brew-potionologist .brew-right .skip-button," +
      ".brew-potionologist .brew-right .order-title," +
      ".brew-potionologist .brew-right .book-button," +
      ".brew-potionologist .brew-right .pip-button"))
      .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).display !== "none");
    const clipped = critical.filter((el) => {
      const zone = el.closest(".brew-zone")?.getBoundingClientRect();
      if (!zone) return false;
      const rect = el.getBoundingClientRect();
      return rect.top < zone.top - 1 || rect.bottom > zone.bottom + 1 ||
        rect.left < zone.left - 1 || rect.right > zone.right + 1;
    }).map((el) => el.className + ": " + el.textContent?.slice(0, 28));
    const offscreen = controlSet.filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.left < -1 || rect.right > innerWidth + 1;
    }).map((el) => el.className);
    const selector = document.querySelector(".academy-scene");
    const cards = selector ? Array.from(selector.querySelectorAll<HTMLElement>(".academy-card,.academy-rank-link")) : [];
    const outOfSelector = cards.filter((el) => {
      const zone = el.closest(".academy-board")?.getBoundingClientRect();
      if (!zone) return false;
      const rect = el.getBoundingClientRect();
      return rect.top < zone.top - 1 || rect.bottom > zone.bottom + 1;
    }).map((el) => el.className + ": " + el.textContent?.slice(0, 25));
    const introduction = selector?.querySelector(".academy-intro")?.getBoundingClientRect();
    const progress = selector?.querySelector(".academy-count")?.getBoundingClientRect();
    const clippedProgress = Boolean(introduction && progress &&
      (progress.top < introduction.top - 1 || progress.bottom > introduction.bottom - 1 ||
        progress.right > introduction.right - 1 || progress.left < introduction.left - 1));
    return {
      size: [innerWidth,innerHeight], scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      smallest: controlSet.reduce((min, el) =>
        Math.min(min, el.getBoundingClientRect().width, el.getBoundingClientRect().height), Infinity),
      clipped, offscreen, outOfSelector, clippedProgress,
      brokenImages: Array.from(document.images).filter((img) => !img.complete || !img.naturalWidth).length,
    };
  });
  expect(g.scrollWidth).toBeLessThanOrEqual(g.size[0]! + 1);
  if (!portrait) expect(g.scrollHeight).toBeLessThanOrEqual(g.size[1]! + 1);
  expect(g.smallest).toBeGreaterThanOrEqual(44);
  expect(g.clipped).toEqual([]);
  expect(g.offscreen).toEqual([]);
  expect(g.outOfSelector).toEqual([]);
  expect(g.clippedProgress).toBe(false);
  expect(g.brokenImages).toBe(0);
}






test("seven illustrated full-bottle scrolls, alternate correct pair and six other isolated ranks",async({page},info)=>{
  test.setTimeout(170_000);
  const touch=Boolean(info.project.use.hasTouch);
  const portrait=info.project.name==="390x844";
  const errors:string[]=[];
  page.on("pageerror",err=>errors.push(err.message));
  await selector(page,touch);
  await expect(page.locator(".academy-rank-link")).toHaveCount(9);
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "0 of 6 independent badges · 0 of 7 tasks completed");
  await inspect(page,portrait);
  await capture(page,info.project.name,"selector");
  await page.locator('[data-academy-id="potionologist-tutorial"]').focus();
  await expect(page.locator('[data-academy-id="potionologist-tutorial"]')).toBeFocused();
  await capture(page,info.project.name,"selector-focus");
  for(const [i,witness] of POTIONOLOGIST_WITNESSES.entries()){
    await enter(page,witness.id,touch);
    await inspect(page,portrait);
    if(i===0){
      await capture(page,info.project.name,"tutorial");
      await capture(page,info.project.name,"rack-sealed");
      await expect(page.getByText("2 : 3",{exact:true})).toBeVisible();
      const all=page.locator(".premix-bottle");
      await expect(all).toHaveCount(6);
      await expect(all.first()).toContainText("Cedar");
      await expect(all.first()).toContainText("3 mL");
      await act(control(page,"book"),touch);
      await expect(page.getByRole("dialog",{name:"The peculiar recipe book"})).toContainText("combine only whole sealed premixes");
      await capture(page,info.project.name,"book");
      await page.keyboard.press("Escape");
      await act(control(page,"pip"),touch);
      await expect(page.getByRole("dialog",{name:"Pip's pocket guide"})).toContainText("starting stage 4 of 4");
      await capture(page,info.project.name,"tutorial-pip");
      await page.keyboard.press("Escape");
      const first=witness.primary[0]!;
      await act(control(page,"bottle-"+first),touch);
      await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
      await expect(page.getByTestId("premix-inspector")).toContainText("Elephant's Breath · 1 mL");
      await expect(page.getByTestId("premix-inspector")).toContainText("Echo Jelly · 2 mL");
      await capture(page,info.project.name,"selected-bottle");
      await act(control(page,"pour-premix"),touch);
      await expect(page.getByTestId("cauldron-total")).toHaveText("3 mL");
      await expect(control(page,"bottle-"+first)).toBeDisabled();
      const motion=page.getByTestId("premix-pour-motion");
      await expect(motion).toHaveCount(1);
      await expect(motion).toHaveAttribute("aria-hidden","true");
      await motion.evaluate(el=>{
        for(const animation of el.getAnimations({subtree:true})){
          animation.pause();
          animation.currentTime=400;
        }
      });
      await capture(page,info.project.name,"pouring",true);
      await motion.evaluate(el=>{
        for(const animation of el.getAnimations({subtree:true}))animation.play();
      });
      await expect(motion).toHaveCount(0);
      await expect(page.getByTestId("cauldron-total")).toHaveText("3 mL");
      await capture(page,info.project.name,"poured-bottle");
      await transfer(page,touch,witness.primary[1]!);
    }else{
      const ids=i===2?witness.alternate:witness.primary;
      await serve(page,touch,ids);
    }
    if(i===0){
      await act(control(page,"seal"),touch);
      await act(control(page,"serve"),touch);
      await expect(page.getByTestId("outcome")).toBeInViewport();
    }
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","success");
    await expect(page.getByTestId("outcome")).toContainText(i===0?"Tutorial complete":"Independent mastery!");
    await inspect(page,portrait);
    if(i===2)await capture(page,info.project.name,"alternative-solution");
    if(i===6)await capture(page,info.project.name,"lesson-independent");
    await backToPotionologist(page,touch);
    await expect(page.getByTestId("academy-progress")).toContainText((i===0?0:i)+" of 6 independent badges");
    await expect(page.locator('[data-academy-id="'+witness.id+'"]')).toContainText(
      i===0?"Tutorial complete":"Independent mastery");
  }
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "6 of 6 independent badges · 7 of 7 tasks completed");
  await capture(page,info.project.name,"mastered-selector");
  for(const [label,url] of [
    ["Junior · 2 parts",/#academy$/],
    ["Crafter · 3 parts",/#academy\/crafter$/],
    ["Apprentice · pairs & scoops",/#academy\/apprentice$/],
    ["Senior Apprentice · 3 restricted parts",/#academy\/senior-apprentice$/],
    ["Potion Worker · additive adjustments",/#academy\/potion-worker$/],
    ["Senior Potion Worker · three-part adjustments",/#academy\/senior-potion-worker$/],
  ] as const){
    await act(page.getByRole("link",{name:label}),touch);
    await expect(page).toHaveURL(url);
    await expect(page.getByTestId("academy-progress")).toHaveText(
      "0 of 6 independent badges · 0 of 7 tasks completed");
    await inspect(page,portrait);
    await act(page.getByRole("link",{name:"Potionologist · whole-bottle premixes"}),touch);
  }
  expect(errors).toEqual([]);
});

test("Pip hint progression, cancel without answers, confirmed legal bottle pair, assisted retry",async({page},info)=>{
  test.setTimeout(110_000);
  const touch=Boolean(info.project.use.hasTouch);
  await page.goto(ROOT+"#academy/potionologist");
  await enter(page,"potionologist-1",touch);
  const before=await page.locator(".brew-scene").evaluate(el=>el.textContent??"");
  expect(before).not.toContain("One legal complete-bottle pair:");
  await act(control(page,"pip"),touch);
  const pip=page.getByRole("dialog",{name:"Pip's pocket guide"});
  await expect(pip).toContainText("Fading guidance · starting stage 3 of 4");
  for(let step=1;step<=4;step++){
    await act(control(page,"pip-next"),touch);
    await expect(pip).toContainText("A hint has been requested: this attempt is assisted.");
    await expect(page.getByTestId("academy-solution")).toHaveCount(0);
    if(step===1)await capture(page,info.project.name,"hint-1");
    if(step===4){
      await expect(pip).toContainText("DIFFERENT sealed-bottle example");
      await expect(pip).toContainText("10 mL order at 4:1");
      await capture(page,info.project.name,"hint-4");
    }
  }
  await act(control(page,"pip-request"),touch);
  await expect(page.getByTestId("academy-solution")).toHaveCount(0);
  await capture(page,info.project.name,"answer-confirm");
  await act(control(page,"pip-cancel"),touch);
  await expect(page.getByTestId("academy-solution")).toHaveCount(0);
  await act(control(page,"pip-request"),touch);
  await act(control(page,"pip-confirm"),touch);
  await expect(page.getByTestId("academy-solution")).toContainText("One legal complete-bottle pair:");
  await capture(page,info.project.name,"revealed");
  await page.keyboard.press("Escape");
  await expect(pip).not.toBeVisible();
  await serve(page,touch,POTIONOLOGIST_WITNESSES[1]!.primary);
  await expect(page.getByTestId("outcome")).toContainText("Assisted completion");
  await capture(page,info.project.name,"assisted");
  await backToPotionologist(page,touch);
  await expect(page.getByTestId("academy-progress")).toContainText("0 of 6 independent badges");
  await enter(page,"potionologist-1",touch,false);
  await act(control(page,"reset"),touch);
  await expect(page.getByRole("alertdialog",{name:"Confirm restarting Academy scroll"})).toBeVisible();
  await capture(page,info.project.name,"retry");
  await act(control(page,"confirm"),touch);
  await expect(page.locator(".premix-bottle:not(:disabled)")).toHaveCount(6);
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await capture(page,info.project.name,"reset-restored");
  await serve(page,touch,POTIONOLOGIST_WITNESSES[1]!.alternate);
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await backToPotionologist(page,touch);
  await expect(page.getByTestId("academy-progress")).toContainText("1 of 6 independent badges");
});

test("known alternate effect, unknown effect and exact-ratio wrong total are all unsuccessful",async({page},info)=>{
  test.setTimeout(105_000);
  const touch=Boolean(info.project.use.hasTouch);
  await page.goto(ROOT+"#academy/potionologist");
  const witness=POTIONOLOGIST_WITNESSES[0]!;
  await enter(page,witness.id,touch);
  await serve(page,touch,[witness.primary[0]!]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","unknown-effect");
  await capture(page,info.project.name,"unknown-effect");
  await backToPotionologist(page,touch);
  await enter(page,witness.id,touch,false);
  await act(control(page,"reset"),touch);
  await act(control(page,"confirm"),touch);
  await serve(page,touch,[witness.known]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","alternate-effect");
  await capture(page,info.project.name,"known-effect");
  await backToPotionologist(page,touch);
  await enter(page,witness.id,touch,false);
  await act(control(page,"reset"),touch);
  await act(control(page,"confirm"),touch);
  await serve(page,touch,[witness.wrongVolume]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","wrong-volume");
  await capture(page,info.project.name,"wrong-volume");
  await backToPotionologist(page,touch);
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "0 of 6 independent badges · 0 of 7 tasks completed");
  await expect(page.locator('[data-academy-id="potionologist-tutorial"]')).toContainText("Try again");
});

test("keyboard and touch selection, atomic overfill, reused-vial disabled, history, reload and reduced motion",async({page},info)=>{
  test.setTimeout(110_000);
  await page.goto(ROOT+"#academy/potionologist");
  const tab=page.getByRole("link",{name:"Potionologist · whole-bottle premixes"});
  await tab.focus();
  await expect(tab).toHaveCSS("outline-style","solid");
  await page.locator('[data-academy-id="potionologist-6"]').focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#lesson\/potionologist-6$/);
  await expect(page.locator(".premix-bottle")).toHaveCount(6);
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await inspect(page,info.project.name==="390x844");
  await key(page,"bottle-vial-6-clover");
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await capture(page,info.project.name,"keyboard-selected");
  await key(page,"pour-premix");
  await expect(page.getByTestId("cauldron-total")).toHaveText("9 mL");
  await expect(control(page,"bottle-vial-6-clover")).toBeDisabled();
  await capture(page,info.project.name,"keyboard-poured");
  await key(page,"bottle-vial-6-thyme");
  await key(page,"pour-premix");
  await expect(page.getByTestId("cauldron-total")).toHaveText("21 mL");
  await key(page,"bottle-vial-6-briar");
  await key(page,"pour-premix");
  await expect(page.getByTestId("cauldron-total")).toHaveText("25 mL");
  await key(page,"bottle-vial-6-jet");
  await key(page,"pour-premix");
  await expect(page.getByTestId("cauldron-total")).toHaveText("25 mL");
  await expect(page.getByTestId("premix-pour-motion")).toHaveCount(0);
  await expect(control(page,"bottle-vial-6-jet")).toBeEnabled();
  await expect(page.getByTestId("brew-feedback")).toContainText("30 mL");
  await capture(page,info.project.name,"overfull-rejected");
  await key(page,"reset");
  await expect(page.getByRole("alertdialog",{name:"Confirm restarting Academy scroll"})).toBeVisible();
  await key(page,"confirm");
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await expect(page.locator(".premix-bottle:not(:disabled)")).toHaveCount(6);
  await page.emulateMedia({reducedMotion:"reduce"});
  for(const id of POTIONOLOGIST_WITNESSES[6]!.primary){
    await transfer(page,false,id);
    await expect(page.getByTestId("premix-pour-motion")).toHaveCount(0);
  }
  await act(control(page,"seal"),false);
  await act(control(page,"serve"),false);
  await expect(page.getByTestId("outcome")).toBeInViewport();
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","success");
  await inspect(page,info.project.name==="390x844");
  await page.getByRole("link",{name:"← Academy scrolls"}).click();
  await expect(page).toHaveURL(/#academy\/potionologist$/);
  await page.goBack();
  await expect(page).toHaveURL(/#lesson\/potionologist-6$/);
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await page.reload();
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await expect(page.locator(".premix-bottle:not(:disabled)")).toHaveCount(6);
  await expect(page.getByTestId("outcome")).toHaveCount(0);
  await page.goto(ROOT+"#lesson/potionologist-not-found");
  await expect(page.getByRole("region",{name:"Alchemy Academy Junior Crafter challenge selector"})).toBeVisible();
  await page.goto(ROOT+"#unrecognised");
  await expect(page.getByRole("region",{name:"Illustrated storefront"})).toBeVisible();
});
