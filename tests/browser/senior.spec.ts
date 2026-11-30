import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { SENIOR_WITNESSES, SENIOR_ALTERNATES } from "../fixtures/senior-witnesses.ts";
import type { SeniorAction } from "../fixtures/senior-witnesses.ts";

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
    path: "artifacts/screenshots/" + viewport + "-senior-" + state + ".png",
    scale: "css", animations: "disabled",
  });
}
async function selector(page: Page, touch: boolean): Promise<void> {
  await page.goto(ROOT);
  await act(page.getByRole("link", { name: /Alchemy Academy.*Junior Crafter/ }), touch);
  await act(page.getByRole("link", { name: "Senior Apprentice · 3 restricted parts" }), touch);
  await expect(page).toHaveURL(/#academy\/senior-apprentice$/);
  await expect(page.getByRole("region", { name: "Alchemy Academy Senior Apprentice challenge selector" })).toBeVisible();
  await expect(page.locator(".academy-card")).toHaveCount(7);
  await expect(page.getByRole("link", { name: "Apprentice · pairs & scoops" })).toBeVisible();
}
async function enter(page: Page, id: string, touch: boolean): Promise<void> {
  await act(page.locator('[data-academy-id="' + id + '"]'), touch);
  await expect(page).toHaveURL(new RegExp("#lesson/" + id + "$"));
  await expect(page.locator(".brew-scene")).toHaveClass(/brew-senior/);
  await expect(page.locator(".ingredient-jar")).toHaveCount(3);
  await expect(page.getByRole("region", { name: "Physical brewing workbench" })).toBeVisible();
  await expect(control(page, "premix")).toHaveCount(0);
  await expect(control(page, "tool-dropper")).toHaveCount(0);
}
async function measure(page: Page, touch: boolean, step: SeniorAction): Promise<void> {
  await act(control(page, "jar-" + step.ingredientId), touch);
  await act(control(page, "tool-" + step.toolId), touch);
  for (let n = 1; n < step.uses; n++) await act(control(page, "plus"), touch);
  await expect(page.getByTestId("prepared-amount")).toHaveText(
    step.uses * (step.toolId === "scoop3" ? 3 : step.toolId === "press4" ? 4 : 2) + " mL ready");
  await act(control(page, "pour"), touch);
}
async function serve(page: Page, touch: boolean, steps: readonly SeniorAction[]): Promise<void> {
  for (const step of steps) await measure(page, touch, step);
  await act(control(page, "seal"), touch);
  await expect(control(page, "serve")).toBeEnabled();
  await act(control(page, "serve"), touch);
  await expect(page.getByTestId("outcome")).toBeInViewport();
}
async function backToSenior(page: Page, touch: boolean): Promise<void> {
  await act(page.getByRole("link", { name: "← Academy scrolls" }), touch);
  await expect(page).toHaveURL(/#academy\/senior-apprentice$/);
}
async function inspect(page: Page, portrait: boolean): Promise<void> {
  await page.waitForFunction(() => Array.from(document.images).every((img) =>
    img.complete && img.naturalWidth > 0));
  const g = await page.evaluate(() => {
    const controlSet = Array.from(document.querySelectorAll<HTMLElement>(
      ".brew-senior button:not(:disabled), .brew-senior .academy-return, " +
      ".academy-rank-senior-apprentice .academy-card, .academy-rank-senior-apprentice .academy-rank-link"))
      .filter((el) => el.getClientRects().length > 0);
    const critical = Array.from(document.querySelectorAll<HTMLElement>(
      ".brew-senior .ingredient-jar, .brew-senior .actual-line," +
      ".brew-senior .seal-button, .brew-senior .tool-button," +
      ".brew-senior .pour-button, .brew-senior .count-button," +
      ".brew-senior .brew-right .reaction-heading," +
      ".brew-senior .brew-right .reaction-description," +
      ".brew-senior .brew-right .skip-button," +
      ".brew-senior .brew-right .order-title," +
      ".brew-senior .brew-right .book-button," +
      ".brew-senior .brew-right .pip-button"))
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


test("four-rank selector, seven reachable Senior encounters, alternate legal path and isolated mastery", async ({ page }, info) => {
  test.setTimeout(150_000);
  const touch = Boolean(info.project.use.hasTouch);
  const portrait = info.project.name === "390x844";
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await selector(page, touch);
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "0 of 6 independent badges · 0 of 7 tasks completed");
  await inspect(page, portrait);
  await capture(page, info.project.name, "selector");
  await page.locator('[data-academy-id="senior-tutorial"]').focus();
  await expect(page.locator('[data-academy-id="senior-tutorial"]')).toBeFocused();
  await capture(page, info.project.name, "selector-focus");
  for (const [i, witness] of SENIOR_WITNESSES.entries()) {
    await enter(page, witness.id, touch);
    await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
    await expect(page.getByTestId("outcome")).toHaveCount(0);
    await inspect(page, portrait);
    if (i === 0) {
      await expect(page.getByText("2 : 3 : 4", { exact: true })).toBeVisible();
      await capture(page, info.project.name, "tutorial");
      await act(control(page, "pip"), touch);
      await expect(page.getByRole("dialog", { name: "Pip's pocket guide" })).toContainText(
        "starting stage 4 of 4");
      await capture(page, info.project.name, "tutorial-pip");
      await page.keyboard.press("Escape");
      await expect(control(page, "pip")).toBeFocused();
      await act(control(page,"jar-elephant-breath"),touch);
      await expect(control(page,"tool-pair")).toBeVisible();
      await expect(control(page,"tool-scoop3")).toHaveCount(0);
      await expect(control(page,"tool-press4")).toHaveCount(0);
      await act(control(page,"tool-pair"),touch);
      await capture(page,info.project.name,"pair-tool");
      await act(control(page,"jar-starfall-syrup"),touch);
      await expect(control(page,"tool-press4")).toBeVisible();
      await expect(control(page,"tool-pair")).toHaveCount(0);
      await expect(control(page,"tool-scoop3")).toHaveCount(0);
      await act(control(page,"tool-press4"),touch);
      await expect(page.locator(".brew-senior .tool-illustration")).toBeVisible();
      await capture(page,info.project.name,"press-tool");
    }
    const steps=witness.id==="senior-2" ? SENIOR_ALTERNATES[0]!.actions : witness.actions;
    await serve(page,touch,steps);
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","success");
    await expect(page.getByTestId("outcome")).toContainText(i===0 ?
      "Tutorial complete" : "Independent mastery!");
    await inspect(page,portrait);
    if(i===6) await capture(page,info.project.name,"lesson-independent");
    await backToSenior(page,touch);
    await expect(page.getByTestId("academy-progress")).toContainText(
      (i===0?0:i) + " of 6 independent badges");
    await expect(page.locator('[data-academy-id="'+witness.id+'"]')).toContainText(
      i===0 ? "Tutorial complete" : "Independent mastery");
  }
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "6 of 6 independent badges · 7 of 7 tasks completed");
  await capture(page,info.project.name,"mastered-selector");
  for (const [name,url] of [
    ["Junior · 2 parts",/#academy$/],
    ["Crafter · 3 parts",/#academy\/crafter$/],
    ["Apprentice · pairs & scoops",/#academy\/apprentice$/],
  ] as const) {
    await act(page.getByRole("link",{name}),touch);
    await expect(page).toHaveURL(url);
    await expect(page.getByTestId("academy-progress")).toHaveText(
      "0 of 6 independent badges · 0 of 7 tasks completed");
    await inspect(page,portrait);
    await act(page.getByRole("link",{name:"Senior Apprentice · 3 restricted parts"}),touch);
    await expect(page).toHaveURL(/#academy\/senior-apprentice$/);
  }
  expect(errors).toEqual([]);
});

test("Senior optional Pip four-hint ladder, no live answer, confirmed reveal and unassisted retry",async ({page},info)=>{
  test.setTimeout(90_000);
  const touch=Boolean(info.project.use.hasTouch);
  await page.goto(ROOT+"#academy/senior-apprentice");
  await enter(page,"senior-6",touch);
  const before=await page.locator(".brew-scene").evaluate(el=>el.textContent??"");
  expect(before).not.toContain("Elephant's Breath: 10 mL");
  expect(before).not.toContain("Echo Jelly: 6 mL");
  expect(before).not.toContain("Starfall Syrup: 8 mL");
  await act(control(page,"pip"),touch);
  const pip=page.getByRole("dialog",{name:"Pip's pocket guide"});
  await expect(pip).toContainText("Independent work · help on request");
  await expect(pip).not.toContainText("Assisted solution");
  for(let step=1;step<=4;step++){
    await act(control(page,"pip-next"),touch);
    await expect(pip).toContainText("A hint has been requested: this attempt is assisted.");
    if(step===1) await capture(page,info.project.name,"hint-1");
    if(step===4){
      await expect(pip).toContainText("Different three-tool example");
      await expect(pip).toContainText("21 mL at 4:9:8");
      await capture(page,info.project.name,"hint-4");
      const fits=await pip.evaluate(el=>{
        const modal=el.getBoundingClientRect();
        const close=el.querySelector('[data-brew-id="pip-close"]')?.getBoundingClientRect();
        return Boolean(close && close.bottom <= modal.bottom-2 && close.bottom <= innerHeight-2);
      });
      expect(fits).toBe(true);
    }
  }
  await expect(page.getByTestId("academy-solution")).toHaveCount(0);
  await act(control(page,"pip-request"),touch);
  await expect(pip).toContainText("This is an assisted solution");
  await capture(page,info.project.name,"answer-confirm");
  await act(control(page,"pip-cancel"),touch);
  await expect(page.getByTestId("academy-solution")).toHaveCount(0);
  await act(control(page,"pip-request"),touch);
  await act(control(page,"pip-confirm"),touch);
  await expect(page.getByTestId("academy-solution")).toContainText("Elephant's Breath: 10 mL");
  await expect(page.getByTestId("academy-solution")).toContainText("Echo Jelly: 6 mL");
  await expect(page.getByTestId("academy-solution")).toContainText("Starfall Syrup: 8 mL");
  await capture(page,info.project.name,"revealed");
  await page.keyboard.press("Escape");
  await expect(pip).not.toBeVisible();
  const witness=SENIOR_WITNESSES.find(x=>x.id==="senior-6")!;
  await serve(page,touch,witness.actions);
  await expect(page.getByTestId("outcome")).toContainText("Assisted completion");
  await inspect(page,info.project.name==="390x844");
  await capture(page,info.project.name,"assisted");
  await backToSenior(page,touch);
  await expect(page.getByTestId("academy-progress")).toContainText("0 of 6 independent badges");
  await enter(page,"senior-6",touch);
  await act(control(page,"reset"),touch);
  await expect(page.getByRole("alertdialog",{name:"Confirm restarting Academy scroll"})).toBeVisible();
  await capture(page,info.project.name,"retry");
  await act(control(page,"confirm"),touch);
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await expect(control(page,"pip")).toContainText("optional");
  await serve(page,touch,witness.actions);
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await backToSenior(page,touch);
  await expect(page.getByTestId("academy-progress")).toContainText("1 of 6 independent badges");
});

test("wrong ratio/effect/total and partial ingredient cannot earn Senior mastery",async ({page},info)=>{
  test.setTimeout(90_000);
  const touch=Boolean(info.project.use.hasTouch);
  await page.goto(ROOT+"#academy/senior-apprentice");
  await enter(page,"senior-1",touch);
  await serve(page,touch,[{ingredientId:"elephant-breath",toolId:"pair",uses:1}]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","unknown-effect");
  await capture(page,info.project.name,"unknown");
  await backToSenior(page,touch);
  await enter(page,"senior-2",touch);
  await serve(page,touch,[
    {ingredientId:"elephant-breath",toolId:"pair",uses:2},
    {ingredientId:"echo-jelly",toolId:"scoop",uses:2},
    {ingredientId:"starfall-syrup",toolId:"press4",uses:1},
  ]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","alternate-effect");
  await capture(page,info.project.name,"alternate");
  await backToSenior(page,touch);
  await enter(page,"senior-1",touch);
  await act(control(page,"reset"),touch);
  await act(control(page,"confirm"),touch);
  await serve(page,touch,[
    {ingredientId:"elephant-breath",toolId:"pair",uses:4},
    {ingredientId:"echo-jelly",toolId:"scoop3",uses:4},
    {ingredientId:"starfall-syrup",toolId:"press4",uses:2},
  ]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","wrong-volume");
  await capture(page,info.project.name,"wrong-volume");
  await backToSenior(page,touch);
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "0 of 6 independent badges · 0 of 7 tasks completed");
  await expect(page.locator('[data-academy-id="senior-1"]')).toContainText("Try again");
  await expect(page.locator('[data-academy-id="senior-2"]')).toContainText("Try again");
});

test("keyboard and touch: 4 mL press, 20 mL glass, optional spoon, reset, history and reload",async ({page},info)=>{
  test.setTimeout(95_000);
  await page.goto(ROOT+"#academy/senior-apprentice");
  const tab=page.getByRole("link",{name:"Senior Apprentice · 3 restricted parts"});
  await tab.focus();
  await expect(tab).toHaveCSS("outline-style","solid");
  await page.locator('[data-academy-id="senior-5"]').focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#lesson\/senior-5$/);
  await key(page,"jar-elephant-breath");
  await expect(control(page,"tool-pair")).toBeVisible();
  await expect(control(page,"tool-press4")).toHaveCount(0);
  await expect(control(page,"tool-scoop3")).toHaveCount(0);
  await expect(control(page,"tool-dropper")).toHaveCount(0);
  await key(page,"jar-echo-jelly");
  await expect(control(page,"tool-pair")).toHaveCount(0);
  await expect(control(page,"tool-scoop3")).toBeVisible();
  await expect(control(page,"tool-scoop")).toBeVisible();
  await key(page,"tool-scoop3");
  await capture(page,info.project.name,"three-scoop");
  await key(page,"jar-starfall-syrup");
  await expect(control(page,"tool-pair")).toHaveCount(0);
  await expect(control(page,"tool-scoop3")).toHaveCount(0);
  await expect(control(page,"tool-press4")).toBeVisible();
  await expect(control(page,"tool-star-spoon")).toBeVisible();
  await key(page,"tool-press4");
  for(let i=0;i<4;i++) await key(page,"plus");
  await expect(page.getByTestId("prepared-amount")).toHaveText("20 mL ready");
  await expect(page.locator(".brewing-glass")).toHaveAttribute("aria-label",
    /marks every 1 mL from 0 to 20 mL.*Prepared: 20 mL/);
  const ticks=await page.locator(".brewing-glass").evaluate(el=>el.querySelectorAll("line").length);
  expect(ticks).toBe(21);
  await inspect(page,info.project.name==="390x844");
  await capture(page,info.project.name,"glass-20");
  await key(page,"reset");
  await expect(page.getByRole("alertdialog",{name:"Confirm restarting Academy scroll"})).toBeVisible();
  await key(page,"confirm");
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await key(page,"jar-starfall-syrup");
  await key(page,"tool-star-spoon");
  await expect(page.getByTestId("prepared-amount")).toHaveText("2 mL ready");
  await inspect(page,info.project.name==="390x844");
  await capture(page,info.project.name,"star-spoon");
  for(let i=0;i<2;i++) await key(page,"plus");
  await key(page,"pour"); // C=6 mL
  await expect(page.getByTestId("actual-starfall-syrup")).toHaveText("Starfall Syrup: 6 mL");
  await key(page,"jar-echo-jelly");
  await key(page,"tool-scoop");
  await key(page,"plus");
  await key(page,"pour"); // B=4 mL
  await key(page,"jar-echo-jelly");
  await key(page,"tool-scoop3");
  await key(page,"pour"); // B=7 mL
  await key(page,"jar-elephant-breath");
  await key(page,"tool-pair");
  for(let i=0;i<3;i++) await key(page,"plus");
  await key(page,"pour"); // A=8 mL
  await expect(page.getByTestId("cauldron-total")).toHaveText("21 mL");
  await key(page,"seal");
  await key(page,"serve");
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason","success");
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await page.getByRole("link",{name:"← Academy scrolls"}).click();
  await expect(page).toHaveURL(/#academy\/senior-apprentice$/);
  await page.goBack();
  await expect(page).toHaveURL(/#lesson\/senior-5$/);
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.reload();
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await expect(page.getByTestId("outcome")).toHaveCount(0);
  await page.goto(ROOT+"#lesson/senior-invalid");
  await expect(page.getByRole("region",{name:"Alchemy Academy Junior Crafter challenge selector"})).toBeVisible();
  await page.goto(ROOT+"#unrecognised");
  await expect(page.getByRole("region",{name:"Illustrated storefront"})).toBeVisible();
});
