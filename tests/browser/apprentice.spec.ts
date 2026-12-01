import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { APPRENTICE_WITNESSES, APPRENTICE_ALTERNATES } from "../fixtures/apprentice-witnesses.ts";
import type { ApprenticeAction } from "../fixtures/apprentice-witnesses.ts";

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
    path: "artifacts/screenshots/" + viewport + "-apprentice-" + state + ".png",
    scale: "css", animations: "disabled",
  });
}
async function selector(page: Page, touch: boolean): Promise<void> {
  await page.goto(ROOT);
  await act(page.getByRole("link", { name: /Alchemy Academy.*Junior Crafter/ }), touch);
  await act(page.getByRole("link", { name: "Apprentice · pairs & scoops" }), touch);
  await expect(page).toHaveURL(/#academy\/apprentice$/);
  await expect(page.getByRole("region", { name: "Alchemy Academy Apprentice challenge selector" })).toBeVisible();
  await expect(page.locator(".academy-card")).toHaveCount(7);
  await expect(page.getByRole("link", { name: "Crafter · 3 parts" })).toBeVisible();
}
async function enter(page: Page, id: string, touch: boolean): Promise<void> {
  await act(page.locator('[data-academy-id="' + id + '"]'), touch);
  await expect(page).toHaveURL(new RegExp("#lesson/" + id + "$"));
  await expect(page.locator(".brew-scene")).toHaveClass(/brew-apprentice/);
  await expect(page.locator(".ingredient-jar")).toHaveCount(2);
  await expect(page.getByRole("region", { name: "Physical brewing workbench" })).toBeVisible();
  await expect(control(page, "premix")).toHaveCount(0);
  await expect(control(page, "tool-dropper")).toHaveCount(0);
}
async function measure(page: Page, touch: boolean, step: ApprenticeAction): Promise<void> {
  await act(control(page, "jar-" + step.ingredientId), touch);
  await act(control(page, "tool-" + step.toolId), touch);
  for (let n = 1; n < step.uses; n++) await act(control(page, "plus"), touch);
  await expect(page.getByTestId("prepared-amount")).toHaveText(
    step.uses * (step.toolId === "scoop3" ? 3 : 2) + " mL ready");
  await act(control(page, "pour"), touch);
}
async function serve(page: Page, touch: boolean, steps: readonly ApprenticeAction[]): Promise<void> {
  for (const step of steps) await measure(page, touch, step);
  await act(control(page, "seal"), touch);
  await expect(control(page, "serve")).toBeEnabled();
  await act(control(page, "serve"), touch);
  await expect(page.getByTestId("outcome")).toBeInViewport();
}
async function backToApprentice(page: Page, touch: boolean): Promise<void> {
  await act(page.getByRole("link", { name: "← Academy scrolls" }), touch);
  await expect(page).toHaveURL(/#academy\/apprentice$/);
}
async function inspect(page: Page, portrait: boolean): Promise<void> {
  await page.waitForFunction(() => Array.from(document.images).every((img) =>
    img.complete && img.naturalWidth > 0));
  const g = await page.evaluate(() => {
    const controlSet = Array.from(document.querySelectorAll<HTMLElement>(
      ".brew-apprentice button:not(:disabled), .brew-apprentice .academy-return, " +
      ".academy-rank-apprentice .academy-card, .academy-rank-apprentice .academy-rank-link"))
      .filter((el) => el.getClientRects().length > 0);
    const critical = Array.from(document.querySelectorAll<HTMLElement>(
      ".brew-apprentice .ingredient-jar, .brew-apprentice .actual-line," +
      ".brew-apprentice .seal-button, .brew-apprentice .tool-button," +
      ".brew-apprentice .brew-right .reaction-heading," +
      ".brew-apprentice .brew-right .reaction-description," +
      ".brew-apprentice .brew-right .skip-button," +
      ".brew-apprentice .brew-right .order-title," +
      ".brew-apprentice .brew-right .book-button," +
      ".brew-apprentice .brew-right .pip-button"))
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

test("Academy three-rank selector, seven constructive Apprentice outcomes and isolated badges", async ({ page }, info) => {
  test.setTimeout(125_000);
  const touch = Boolean(info.project.use.hasTouch);
  const portrait = info.project.name === "390x844";
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await selector(page, touch);
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "0 of 6 independent badges · 0 of 7 tasks completed");
  await inspect(page, portrait);
  await capture(page, info.project.name, "selector");
  await page.locator('[data-academy-id="apprentice-tutorial"]').focus();
  await expect(page.locator('[data-academy-id="apprentice-tutorial"]')).toBeFocused();
  await capture(page, info.project.name, "selector-focus");
  for (const [i, witness] of APPRENTICE_WITNESSES.entries()) {
    await enter(page, witness.id, touch);
    await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
    await expect(page.getByTestId("outcome")).toHaveCount(0);
    await inspect(page, portrait);
    if (i === 0) {
      await expect(page.getByText("1 : 3", { exact: true })).toBeVisible();
      await capture(page, info.project.name, "tutorial");
      await act(control(page, "pip"), touch);
      await expect(page.getByRole("dialog", { name: "Pip's pocket guide" })).toContainText(
        "starting stage 4 of 4");
      await capture(page, info.project.name, "tutorial-pip");
      await page.keyboard.press("Escape");
      await expect(control(page, "pip")).toBeFocused();
      await act(control(page, "jar-elephant-breath"), touch);
      await expect(control(page, "tool-pair")).toBeVisible();
      await expect(control(page, "tool-scoop3")).toHaveCount(0);
      await act(control(page, "tool-pair"), touch);
      await expect(page.locator(".tool-illustration")).toBeVisible();
      await capture(page, info.project.name, "pair-tool");
    }
    const steps = witness.id === "apprentice-2" ?
      APPRENTICE_ALTERNATES[0]!.actions : witness.actions;
    await serve(page, touch, steps);
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "success");
    await expect(page.getByTestId("outcome")).toContainText(i === 0 ?
      "Tutorial complete" : "Independent mastery!");
    await expect(control(page, "serve")).toHaveCount(0);
    await inspect(page, portrait);
    if (i === 6) await capture(page, info.project.name, "lesson-independent");
    await backToApprentice(page, touch);
    await expect(page.getByTestId("academy-progress")).toContainText(
      (i === 0 ? 0 : i) + " of 6 independent badges");
    await expect(page.locator('[data-academy-id="' + witness.id + '"]')).toContainText(
      i === 0 ? "Tutorial complete" : "Independent mastery");
  }
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "6 of 6 independent badges · 7 of 7 tasks completed");
  await capture(page, info.project.name, "mastered-selector");
  await act(page.getByRole("link", { name: "Junior · 2 parts" }), touch);
  await expect(page.getByRole("region", { name: "Alchemy Academy Junior Crafter challenge selector" })).toBeVisible();
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "0 of 6 independent badges · 0 of 7 tasks completed");
  await inspect(page, portrait);
  await act(page.getByRole("link", { name: "Crafter · 3 parts" }), touch);
  await expect(page.getByRole("region", { name: "Alchemy Academy Crafter challenge selector" })).toBeVisible();
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "0 of 6 independent badges · 0 of 7 tasks completed");
  await inspect(page, portrait);
  expect(errors).toEqual([]);
});

test("restricted Pip levels, no early component answer, separate confirmation and assisted replay", async ({ page }, info) => {
  test.setTimeout(80_000);
  const touch = Boolean(info.project.use.hasTouch);
  await page.goto(ROOT + "#academy/apprentice");
  await enter(page, "apprentice-6", touch);
  const before = await page.locator(".brew-scene").evaluate((el) => el.textContent ?? "");
  expect(before).not.toContain("Elephant's Breath: 10 mL");
  expect(before).not.toContain("Echo Jelly: 6 mL");
  await act(control(page, "pip"), touch);
  const pip = page.getByRole("dialog", { name: "Pip's pocket guide" });
  await expect(pip).toContainText("Independent work · help on request");
  await expect(pip).not.toContainText("Assisted solution");
  for (let step = 1; step <= 4; step++) {
    await act(control(page, "pip-next"), touch);
    await expect(pip).toContainText("A hint has been requested: this attempt is assisted.");
    if (step === 1) await capture(page, info.project.name, "hint-1");
    if (step === 4) {
      await expect(pip).toContainText("Different restricted example");
      await expect(pip).toContainText("26 mL at 4:9");
      await capture(page, info.project.name, "hint-4");
      const fits = await pip.evaluate((el) => {
        const modal = el.getBoundingClientRect();
        const close = el.querySelector('[data-brew-id="pip-close"]')?.getBoundingClientRect();
        return Boolean(close && close.bottom <= modal.bottom - 2 &&
          close.bottom <= innerHeight - 2);
      });
      expect(fits).toBe(true);
    }
  }
  await expect(page.getByTestId("academy-solution")).toHaveCount(0);
  await act(control(page, "pip-request"), touch);
  await expect(pip).toContainText("This is an assisted solution");
  await capture(page, info.project.name, "answer-confirm");
  await act(control(page, "pip-cancel"), touch);
  await expect(page.getByTestId("academy-solution")).toHaveCount(0);
  await act(control(page, "pip-request"), touch);
  await act(control(page, "pip-confirm"), touch);
  await expect(page.getByTestId("academy-solution")).toContainText("Elephant's Breath: 10 mL");
  await expect(page.getByTestId("academy-solution")).toContainText("Echo Jelly: 6 mL");
  await capture(page, info.project.name, "revealed");
  await page.keyboard.press("Escape");
  await expect(pip).not.toBeVisible();
  const witness = APPRENTICE_WITNESSES.find((x) => x.id === "apprentice-6")!;
  await serve(page, touch, witness.actions);
  await expect(page.getByTestId("outcome")).toContainText("Assisted completion");
  await inspect(page, info.project.name === "390x844");
  await capture(page, info.project.name, "assisted");
  await backToApprentice(page, touch);
  await expect(page.locator('[data-academy-id="apprentice-6"]')).toContainText("Assisted completion");
  await expect(page.getByTestId("academy-progress")).toContainText("0 of 6 independent badges");
  await enter(page, "apprentice-6", touch);
  await act(control(page, "reset"), touch);
  await expect(page.getByRole("alertdialog", { name: "Confirm restarting Academy scroll" })).toBeVisible();
  await capture(page, info.project.name, "retry");
  await act(control(page, "confirm"), touch);
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await expect(control(page, "pip")).toContainText("optional");
  await serve(page, touch, witness.actions);
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await backToApprentice(page, touch);
  await expect(page.getByTestId("academy-progress")).toContainText("1 of 6 independent badges");
});

test("wrong ratio, valid wrong volume and alternative known effect do not give Apprentice credit", async ({ page }, info) => {
  test.setTimeout(65_000);
  const touch = Boolean(info.project.use.hasTouch);
  await page.goto(ROOT + "#academy/apprentice");
  await enter(page, "apprentice-4", touch);
  await serve(page, touch, [{ ingredientId: "elephant-breath", toolId: "pair", uses: 1 }]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "unknown-effect");
  await capture(page, info.project.name, "unknown");
  await act(control(page, "reset"), touch);
  await act(control(page, "confirm"), touch);
  await serve(page, touch, [
    { ingredientId: "elephant-breath", toolId: "pair", uses: 1 },
    { ingredientId: "echo-jelly", toolId: "scoop", uses: 1 },
  ]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "alternate-effect");
  await capture(page, info.project.name, "alternate");
  await backToApprentice(page, touch);
  await enter(page, "apprentice-2", touch);
  await serve(page, touch, [
    { ingredientId: "elephant-breath", toolId: "pair", uses: 4 },
    { ingredientId: "echo-jelly", toolId: "scoop3", uses: 4 },
  ]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "wrong-volume");
  await capture(page, info.project.name, "wrong-volume");
  await backToApprentice(page, touch);
  await expect(page.getByTestId("academy-progress")).toHaveText(
    "0 of 6 independent badges · 0 of 7 tasks completed");
  await expect(page.locator('[data-academy-id="apprentice-4"]')).toContainText("Try again");
  await expect(page.locator('[data-academy-id="apprentice-2"]')).toContainText("Try again");
});

test("pair-only keyboard and touch parity, 15 mL scale, alternative scoops, history and reduced-motion reload", async ({ page }, info) => {
  test.setTimeout(80_000);
  await page.goto(ROOT + "#academy/apprentice");
  const rank = page.getByRole("link", { name: "Apprentice · pairs & scoops" });
  await rank.focus();
  await expect(rank).toHaveCSS("outline-style", "solid");
  await page.locator('[data-academy-id="apprentice-2"]').focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#lesson\/apprentice-2$/);
  await key(page, "jar-elephant-breath");
  await expect(control(page, "tool-pair")).toBeVisible();
  await expect(control(page, "tool-scoop3")).toHaveCount(0);
  await expect(control(page, "tool-dropper")).toHaveCount(0);
  await key(page, "tool-pair");
  await expect(page.getByTestId("prepared-amount")).toHaveText("2 mL ready");
  await key(page, "pour");
  await expect(page.getByTestId("actual-elephant-breath")).toHaveText("Elephant's Breath: 2 mL");
  await key(page, "jar-echo-jelly");
  await expect(control(page, "tool-pair")).toHaveCount(0);
  await expect(control(page, "tool-scoop3")).toBeVisible();
  await expect(control(page, "tool-scoop")).toBeVisible();
  await key(page, "tool-scoop3");
  await capture(page, info.project.name, "three-scoop");
  for (let i = 0; i < 4; i++) await key(page, "plus");
  await expect(page.getByTestId("prepared-amount")).toHaveText("15 mL ready");
  await expect(page.locator(".brewing-glass")).toHaveAttribute(
    "aria-label", /marks every 1 mL from 0 to 15 mL.*Prepared: 15 mL/);
  const ticks = await page.locator(".brewing-glass").evaluate((el) =>
    el.querySelectorAll("line").length);
  expect(ticks).toBe(16);
  await capture(page, info.project.name, "glass-15");
  await key(page, "reset");
  await expect(page.getByRole("alertdialog", { name: "Confirm restarting Academy scroll" })).toBeVisible();
  await key(page, "confirm");
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await key(page, "jar-echo-jelly");
  await key(page, "tool-scoop");
  await expect(page.getByTestId("prepared-amount")).toHaveText("2 mL ready");
  await capture(page, info.project.name, "mixed-scoop");
  for (let i = 0; i < 2; i++) await key(page, "plus");
  await key(page, "pour");
  await expect(page.getByTestId("actual-echo-jelly")).toHaveText("Echo Jelly: 6 mL");
  await key(page, "jar-elephant-breath");
  await key(page, "tool-pair");
  await key(page, "plus");
  await key(page, "pour");
  await expect(page.getByTestId("cauldron-total")).toHaveText("10 mL");
  await key(page, "seal");
  await key(page, "serve");
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "success");
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await page.getByRole("link", { name: "← Academy scrolls" }).click();
  await expect(page).toHaveURL(/#academy\/apprentice$/);
  await page.goBack();
  await expect(page).toHaveURL(/#lesson\/apprentice-2$/);
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await expect(page.getByTestId("outcome")).toHaveCount(0);
  await page.goto(ROOT + "#lesson/apprentice-invalid");
  await expect(page.getByRole("region", { name: "Alchemy Academy Junior Crafter challenge selector" })).toBeVisible();
  await page.goto(ROOT + "#unrecognised");
  await expect(page.getByRole("region", { name: "Illustrated storefront" })).toBeVisible();
});
