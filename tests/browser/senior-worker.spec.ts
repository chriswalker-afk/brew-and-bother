import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { SENIOR_WORKER_WITNESSES, SENIOR_WORKER_ALTERNATES } from "../fixtures/senior-worker-witnesses.ts";
import type { SeniorWorkerAction } from "../fixtures/senior-worker-witnesses.ts";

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
async function capture(page: Page, viewport: string, state: string): Promise<void> {
  await page.waitForFunction(() => Array.from(document.images).every((img) =>
    img.complete && img.naturalWidth > 0));
  await page.screenshot({
    path: "artifacts/screenshots/" + viewport + "-senior-worker-" + state + ".png",
    scale: "css", animations: "disabled",
  });
}
async function selector(page: Page, touch: boolean): Promise<void> {
  await page.goto(ROOT);
  await act(page.getByRole("link", { name: /Alchemy Academy.*Junior Crafter/ }), touch);
  await act(page.getByRole("link", { name: "Senior Potion Worker · three-part adjustments" }), touch);
  await expect(page).toHaveURL(/#academy\/senior-potion-worker$/);
  await expect(page.getByRole("region", { name: "Alchemy Academy Senior Potion Worker challenge selector" })).toBeVisible();
  await expect(page.locator(".academy-card")).toHaveCount(7);
  await expect(page.getByRole("link", { name: "Senior Apprentice · 3 restricted parts" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Potion Worker · additive adjustments" })).toBeVisible();
  await expect(page.locator(".academy-rank-link")).toHaveCount(6);
}
async function enter(page: Page, id: string, touch: boolean): Promise<void> {
  await act(page.locator('[data-academy-id="' + id + '"]'), touch);
  await expect(page).toHaveURL(new RegExp("#lesson/" + id + "$"));
  await expect(page.locator(".brew-scene")).toHaveClass(/brew-senior-worker/);
  await expect(page.locator(".ingredient-jar")).toHaveCount(3);
  await expect(page.getByTestId("starting-mixture")).toBeVisible();
  await expect(control(page,"seal")).toBeDisabled();
  await expect(page.getByRole("region", { name: "Physical brewing workbench" })).toBeVisible();
  await expect(control(page, "premix")).toHaveCount(0);
  await expect(control(page, "tool-dropper")).toHaveCount(0);
}
async function measure(page: Page, touch: boolean, step: SeniorWorkerAction): Promise<void> {
  await act(control(page, "jar-" + step.ingredientId), touch);
  await act(control(page, "tool-" + step.toolId), touch);
  for (let n = 1; n < step.uses; n++) await act(control(page, "plus"), touch);
  await expect(page.getByTestId("prepared-amount")).toHaveText(
    step.uses * (step.toolId === "dropper" ? 1 : step.toolId === "scoop3" ? 3 : step.toolId === "press4" ? 4 : 2) + " mL ready");
  await act(control(page, "pour"), touch);
}
async function serve(page: Page, touch: boolean, steps: readonly SeniorWorkerAction[]): Promise<void> {
  for (const step of steps) await measure(page, touch, step);
  await act(control(page, "seal"), touch);
  await expect(control(page, "serve")).toBeEnabled();
  await act(control(page, "serve"), touch);
  await expect(page.getByTestId("outcome")).toBeInViewport();
}
async function backToSeniorWorker(page: Page, touch: boolean): Promise<void> {
  await act(page.getByRole("link", { name: "← Academy scrolls" }), touch);
  await expect(page).toHaveURL(/#academy\/senior-potion-worker$/);
}
async function inspect(page: Page, portrait: boolean): Promise<void> {
  await page.waitForFunction(() => Array.from(document.images).every((img) =>
    img.complete && img.naturalWidth > 0));
  const g = await page.evaluate(() => {
    const controlSet = Array.from(document.querySelectorAll<HTMLElement>(
      ".brew-senior-worker button:not(:disabled), .brew-senior-worker .academy-return, " +
      ".academy-rank-senior-potion-worker .academy-card, .academy-rank-senior-potion-worker .academy-rank-link"))
      .filter((el) => el.getClientRects().length > 0);
    const critical = Array.from(document.querySelectorAll<HTMLElement>(
      ".brew-senior-worker .ingredient-jar, .brew-senior-worker .actual-line," +
      ".brew-senior-worker .seal-button, .brew-senior-worker .tool-button," +
      ".brew-senior-worker .seed-label, .brew-senior-worker .order-starting," +
      ".brew-senior-worker .pour-button, .brew-senior-worker .count-button," +
      ".brew-senior-worker .brew-right .reaction-heading," +
      ".brew-senior-worker .brew-right .reaction-description," +
      ".brew-senior-worker .brew-right .skip-button," +
      ".brew-senior-worker .brew-right .order-title," +
      ".brew-senior-worker .brew-right .book-button," +
      ".brew-senior-worker .brew-right .pip-button"))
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





test("six-rank selector, all seven advanced three-part physical adjustments and isolated mastery",async({page},info)=>{
  test.setTimeout(160_000);
  const touch=Boolean(info.project.use.hasTouch);
  const portrait=info.project.name==="390x844";
  const errors:string[]=[];
  page.on("pageerror", e=>errors.push(e.message));
  await selector(page,touch);
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "0 of 6 independent badges · 0 of 7 tasks completed");
  await inspect(page,portrait);
  await capture(page,info.project.name,"selector");
  await page.locator('[data-academy-id="senior-worker-tutorial"]').focus();
  await expect(page.locator('[data-academy-id="senior-worker-tutorial"]')).toBeFocused();
  await capture(page,info.project.name,"selector-focus");
  const initialTotals=[9,10,7,7,5,13,5];
  for (const [i,witness] of SENIOR_WORKER_WITNESSES.entries()){
    await enter(page,witness.id,touch);
    await expect(page.getByTestId("cauldron-total")).toHaveText(initialTotals[i]+" mL");
    await expect(page.getByTestId("starting-mixture")).toContainText(
      "Already mixed · "+initialTotals[i]+" mL");
    await expect(page.getByTestId("outcome")).toHaveCount(0);
    await inspect(page,portrait);
    if(i===0){
      await expect(page.getByText("2 : 3 : 4",{exact:true})).toBeVisible();
      await expect(page.getByTestId("actual-elephant-breath")).toHaveText("Elephant's Breath: 2 mL");
      await expect(page.getByTestId("actual-echo-jelly")).toHaveText("Echo Jelly: 3 mL");
      await expect(page.getByTestId("actual-starfall-syrup")).toHaveText("Starfall Syrup: 4 mL");
      await capture(page,info.project.name,"tutorial");
      await capture(page,info.project.name,"seeded");
      await act(control(page,"book"),touch);
      await expect(page.getByRole("dialog",{name:"The peculiar recipe book"})).toContainText(
        "Already in cauldron");
      await capture(page,info.project.name,"book-start");
      await page.keyboard.press("Escape");
      await act(control(page,"pip"),touch);
      await expect(page.getByRole("dialog",{name:"Pip's pocket guide"})).toContainText(
        "starting stage 4 of 4");
      await capture(page,info.project.name,"tutorial-pip");
      await page.keyboard.press("Escape");
    }
    if(witness.id==="senior-worker-1"){
      await act(control(page,"jar-elephant-breath"),touch);
      await expect(control(page,"tool-pair")).toBeVisible();
      await expect(control(page,"tool-scoop3")).toHaveCount(0);
      await act(control(page,"tool-pair"),touch);
      await capture(page,info.project.name,"paired-tool");
      await act(control(page,"jar-echo-jelly"),touch);
      await expect(control(page,"tool-scoop3")).toBeVisible();
      await expect(control(page,"tool-scoop")).toBeVisible();
      await expect(control(page,"tool-pair")).toHaveCount(0);
    }
    if(witness.id==="senior-worker-3"){
      await act(control(page,"jar-starfall-syrup"),touch);
      await expect(control(page,"tool-press4")).toBeVisible();
      await expect(control(page,"tool-star-spoon")).toHaveCount(0);
      await act(control(page,"tool-press4"),touch);
      await capture(page,info.project.name,"press-tool");
    }
    if(witness.id==="senior-worker-4"){
      await expect(page.getByTestId("actual-starfall-syrup")).toHaveText("Starfall Syrup: 0 mL");
      const sourceLabel=await page.getByTestId("starting-mixture").getAttribute("aria-label");
      expect(sourceLabel).toContain("Elephant's Breath 2 millilitres");
      expect(sourceLabel).toContain("Echo Jelly 3 millilitres");
      expect(sourceLabel).not.toContain("Starfall Syrup");
      await capture(page,info.project.name,"missing-starfall");
    }
    const steps=witness.id==="senior-worker-2" ?
      SENIOR_WORKER_ALTERNATES.find(x=>x.id==="senior-worker-2")!.actions:witness.actions;
    await serve(page,touch,steps);
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","success");
    await expect(page.getByTestId("outcome")).toContainText(i===0 ?
      "Tutorial complete" : "Independent mastery!");
    await inspect(page,portrait);
    if(i===6) await capture(page,info.project.name,"lesson-independent");
    await backToSeniorWorker(page,touch);
    await expect(page.getByTestId("academy-progress")).toContainText(
      (i===0?0:i)+" of 6 independent badges");
    await expect(page.locator('[data-academy-id="'+witness.id+'"]')).toContainText(
      i===0?"Tutorial complete":"Independent mastery");
  }
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "6 of 6 independent badges · 7 of 7 tasks completed");
  await capture(page,info.project.name,"mastered-selector");
  for(const [name,url] of [
    ["Junior · 2 parts",/#academy$/],
    ["Crafter · 3 parts",/#academy\/crafter$/],
    ["Apprentice · pairs & scoops",/#academy\/apprentice$/],
    ["Senior Apprentice · 3 restricted parts",/#academy\/senior-apprentice$/],
    ["Potion Worker · additive adjustments",/#academy\/potion-worker$/],
  ] as const){
    await act(page.getByRole("link",{name}),touch);
    await expect(page).toHaveURL(url);
    await expect(page.getByTestId("academy-progress")).toHaveText(
      "0 of 6 independent badges · 0 of 7 tasks completed");
    await inspect(page,portrait);
    await act(page.getByRole("link",{name:"Senior Potion Worker · three-part adjustments"}),touch);
  }
  expect(errors).toEqual([]);
});

test("Senior Worker four no-answer hints, separately confirmed additions, assisted retry and mastery",async({page},info)=>{
  test.setTimeout(105_000);
  const touch=Boolean(info.project.use.hasTouch);
  await page.goto(ROOT+"#academy/senior-potion-worker");
  await enter(page,"senior-worker-5",touch);
  const before=await page.locator(".brew-scene").evaluate(el=>el.textContent??"");
  expect(before).not.toContain("Add Elephant's Breath: 6 mL");
  expect(before).not.toContain("Add Echo Jelly: 7 mL");
  expect(before).not.toContain("Add Starfall Syrup: 4 mL");
  await act(control(page,"pip"),touch);
  const pip=page.getByRole("dialog",{name:"Pip's pocket guide"});
  await expect(pip).toContainText("Independent work · help on request");
  await expect(pip).not.toContainText("Assisted solution");
  for(let step=1;step<=4;step++){
    await act(control(page,"pip-next"),touch);
    await expect(pip).toContainText("A hint has been requested: this attempt is assisted.");
    await expect(page.getByTestId("academy-solution")).toHaveCount(0);
    if(step===1) await capture(page,info.project.name,"hint-1");
    if(step===4){
      await expect(pip).toContainText("DIFFERENT three-ingredient example");
      await expect(pip).toContainText("20 mL at 2:3:5");
      await capture(page,info.project.name,"hint-4");
      const fits=await pip.evaluate(el=>{
        const modal=el.getBoundingClientRect();
        const close=el.querySelector('[data-brew-id="pip-close"]')?.getBoundingClientRect();
        return Boolean(close && close.bottom<=modal.bottom-2 && close.bottom<=innerHeight-2);
      });
      expect(fits).toBe(true);
    }
  }
  await act(control(page,"pip-request"),touch);
  await expect(pip).toContainText("This is an assisted solution");
  await expect(page.getByTestId("academy-solution")).toHaveCount(0);
  await capture(page,info.project.name,"answer-confirm");
  await act(control(page,"pip-cancel"),touch);
  await expect(page.getByTestId("academy-solution")).toHaveCount(0);
  await act(control(page,"pip-request"),touch);
  await act(control(page,"pip-confirm"),touch);
  await expect(page.getByTestId("academy-solution")).toContainText("Add Elephant's Breath: 6 mL");
  await expect(page.getByTestId("academy-solution")).toContainText("Add Echo Jelly: 7 mL");
  await expect(page.getByTestId("academy-solution")).toContainText("Add Starfall Syrup: 4 mL");
  await capture(page,info.project.name,"revealed");
  await page.keyboard.press("Escape");
  await expect(pip).not.toBeVisible();
  const witness=SENIOR_WORKER_WITNESSES.find(x=>x.id==="senior-worker-5")!;
  await serve(page,touch,witness.actions);
  await expect(page.getByTestId("outcome")).toContainText("Assisted completion");
  await inspect(page,info.project.name==="390x844");
  await capture(page,info.project.name,"assisted");
  await backToSeniorWorker(page,touch);
  await expect(page.getByTestId("academy-progress")).toContainText("0 of 6 independent badges");
  await enter(page,"senior-worker-5",touch);
  await act(control(page,"reset"),touch);
  await expect(page.getByRole("alertdialog",{name:"Confirm restarting Academy scroll"})).toBeVisible();
  await capture(page,info.project.name,"retry");
  await act(control(page,"confirm"),touch);
  await expect(page.getByTestId("cauldron-total")).toHaveText("13 mL");
  await expect(control(page,"pip")).toContainText("optional");
  await serve(page,touch,witness.actions);
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await backToSeniorWorker(page,touch);
  await expect(page.getByTestId("academy-progress")).toContainText("1 of 6 independent badges");
});

test("unknown effect, alternative known effect and right ratio at wrong volume cannot earn mastery",async({page},info)=>{
  test.setTimeout(90_000);
  const touch=Boolean(info.project.use.hasTouch);
  await page.goto(ROOT+"#academy/senior-potion-worker");
  await enter(page,"senior-worker-tutorial",touch);
  await serve(page,touch,[{ingredientId:"elephant-breath",toolId:"pair",uses:1}]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","unknown-effect");
  await capture(page,info.project.name,"unknown");
  await backToSeniorWorker(page,touch);
  await enter(page,"senior-worker-1",touch);
  await serve(page,touch,[{ingredientId:"starfall-syrup",toolId:"star-spoon",uses:1}]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","alternate-effect");
  await capture(page,info.project.name,"alternate");
  await backToSeniorWorker(page,touch);
  await enter(page,"senior-worker-tutorial",touch);
  await act(control(page,"reset"),touch);
  await act(control(page,"confirm"),touch);
  await serve(page,touch,[
    {ingredientId:"elephant-breath",toolId:"pair",uses:2},
    {ingredientId:"echo-jelly",toolId:"scoop3",uses:2},
    {ingredientId:"starfall-syrup",toolId:"press4",uses:2},
  ]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","wrong-volume");
  await capture(page,info.project.name,"wrong-volume");
  await backToSeniorWorker(page,touch);
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "0 of 6 independent badges · 0 of 7 tasks completed");
  await expect(page.locator('[data-academy-id="senior-worker-tutorial"]')).toContainText("Try again");
  await expect(page.locator('[data-academy-id="senior-worker-1"]')).toContainText("Try again");
});

test("keyboard/touch, overcapacity atomicity, 20mL glass, tools, cauldron and history/reload",async({page},info)=>{
  test.setTimeout(115_000);
  await page.goto(ROOT+"#academy/senior-potion-worker");
  const tab=page.getByRole("link",{name:"Senior Potion Worker · three-part adjustments"});
  await tab.focus();
  await expect(tab).toHaveCSS("outline-style","solid");
  await page.locator('[data-academy-id="senior-worker-5"]').focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#lesson\/senior-worker-5$/);
  await expect(page.getByTestId("cauldron-total")).toHaveText("13 mL");
  await expect(control(page,"seal")).toBeDisabled();
  await inspect(page,info.project.name==="390x844");
  await key(page,"jar-elephant-breath");
  await expect(control(page,"tool-pair")).toBeVisible();
  await expect(control(page,"tool-press4")).toHaveCount(0);
  await expect(control(page,"tool-scoop3")).toHaveCount(0);
  await key(page,"jar-echo-jelly");
  await expect(control(page,"tool-scoop3")).toBeVisible();
  await expect(control(page,"tool-scoop")).toBeVisible();
  await expect(control(page,"tool-pair")).toHaveCount(0);
  await key(page,"jar-starfall-syrup");
  await expect(control(page,"tool-press4")).toBeVisible();
  await expect(control(page,"tool-star-spoon")).toBeVisible();
  await expect(control(page,"tool-scoop3")).toHaveCount(0);
  await capture(page,info.project.name,"mixed-tools");
  await key(page,"tool-press4");
  for(let i=0;i<4;i++)await key(page,"plus");
  await expect(page.getByTestId("prepared-amount")).toHaveText("20 mL ready");
  await expect(page.locator(".brewing-glass")).toHaveAttribute("aria-label",
    /marks every 1 mL from 0 to 20 mL.*Prepared: 20 mL/);
  const ticks=await page.locator(".brewing-glass").evaluate(el=>el.querySelectorAll("line").length);
  expect(ticks).toBe(21);
  await inspect(page,info.project.name==="390x844");
  await capture(page,info.project.name,"prepared-20");
  await key(page,"pour");
  await expect(page.getByTestId("cauldron-total")).toHaveText("13 mL");
  await expect(page.getByTestId("brew-feedback")).toContainText("at most 30 mL");
  await capture(page,info.project.name,"overflow");
  await key(page,"reset");
  await expect(page.getByRole("alertdialog",{name:"Confirm restarting Academy scroll"})).toBeVisible();
  await key(page,"confirm");
  await expect(page.getByTestId("cauldron-total")).toHaveText("13 mL");
  await expect(control(page,"seal")).toBeDisabled();
  await key(page,"jar-starfall-syrup");
  await key(page,"tool-star-spoon");
  await key(page,"plus");
  await expect(page.getByTestId("prepared-amount")).toHaveText("4 mL ready");
  await inspect(page,info.project.name==="390x844");
  await capture(page,info.project.name,"star-spoon");
  await key(page,"pour");
  await expect(page.getByTestId("cauldron-total")).toHaveText("17 mL");
  await key(page,"jar-echo-jelly");
  await key(page,"tool-scoop3");
  await key(page,"pour");
  await key(page,"jar-echo-jelly");
  await key(page,"tool-scoop");
  await key(page,"plus");
  await key(page,"pour");
  await key(page,"jar-elephant-breath");
  await key(page,"tool-pair");
  for(let i=0;i<2;i++)await key(page,"plus");
  await key(page,"pour");
  await expect(page.getByTestId("cauldron-total")).toHaveText("30 mL");
  await expect(page.getByTestId("actual-elephant-breath")).toHaveText("Elephant's Breath: 8 mL");
  await expect(page.getByTestId("actual-echo-jelly")).toHaveText("Echo Jelly: 10 mL");
  await expect(page.getByTestId("actual-starfall-syrup")).toHaveText("Starfall Syrup: 12 mL");
  await key(page,"seal");
  await key(page,"serve");
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","success");
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await inspect(page,info.project.name==="390x844");
  await page.getByRole("link",{name:"← Academy scrolls"}).click();
  await expect(page).toHaveURL(/#academy\/senior-potion-worker$/);
  await page.goBack();
  await expect(page).toHaveURL(/#lesson\/senior-worker-5$/);
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.reload();
  await expect(page.getByTestId("cauldron-total")).toHaveText("13 mL");
  await expect(page.getByTestId("outcome")).toHaveCount(0);
  await expect(control(page,"seal")).toBeDisabled();
  await page.goto(ROOT+"#lesson/senior-worker-invalid");
  await expect(page.getByRole("region",{name:"Alchemy Academy Junior Crafter challenge selector"})).toBeVisible();
  await page.goto(ROOT+"#unrecognised");
  await expect(page.getByRole("region",{name:"Illustrated storefront"})).toBeVisible();
});
