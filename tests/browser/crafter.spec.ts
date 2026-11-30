import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { CRAFTER_ALTERNATE, CRAFTER_WITNESSES } from "../fixtures/crafter-witnesses.ts";
import type { CrafterAction } from "../fixtures/crafter-witnesses.ts";

const ROOT = "/brew-and-bother/";
function control(page: Page, id: string): Locator {
  return page.locator('[data-brew-id="' + id + '"]');
}
async function act(locator: Locator, touch: boolean): Promise<void> {
  if (touch) await locator.tap(); else await locator.click();
}
async function capture(page: Page, project: string, state: string): Promise<void> {
  await page.waitForFunction(() => Array.from(document.images).every((img) =>
    img.complete && img.naturalWidth > 0));
  await page.screenshot({
    path: "artifacts/screenshots/" + project + "-crafter-" + state + ".png",
    animations: "disabled", scale: "css",
  });
}
async function selector(page: Page, touch: boolean): Promise<void> {
  await page.goto(ROOT);
  await act(page.getByRole("link", { name: /Alchemy Academy.*Junior Crafter/ }), touch);
  await expect(page).toHaveURL(/#academy$/);
  await act(page.getByRole("link", { name: "Crafter · 3 parts" }), touch);
  await expect(page).toHaveURL(/#academy\/crafter$/);
  await expect(page.getByRole("region", { name: "Alchemy Academy Crafter challenge selector" })).toBeVisible();
  await expect(page.locator(".academy-card")).toHaveCount(7);
}
async function enter(page: Page, id: string, touch: boolean): Promise<void> {
  await act(page.locator('[data-academy-id="' + id + '"]'), touch);
  await expect(page).toHaveURL(new RegExp("#lesson/" + id + "$"));
  await expect(page.locator(".brew-scene")).toHaveClass(/brew-three/);
  await expect(page.locator(".brew-three .ingredient-jar")).toHaveCount(3);
  await expect(control(page, "jar-starfall-syrup")).toBeVisible();
  await expect(page.locator(".starfall-art")).toBeVisible();
  await expect(page.getByTestId("actual-starfall-syrup")).toBeVisible();
  await expect(control(page, "premix")).toHaveCount(0);
}
async function measure(page: Page, touch: boolean, action: CrafterAction): Promise<void> {
  await act(control(page, "jar-" + action.ingredientId), touch);
  await act(control(page, "tool-" + action.toolId), touch);
  for (let count = 1; count < action.uses; count++) await act(control(page, "plus"), touch);
  await act(control(page, "pour"), touch);
}
async function serve(page: Page, touch: boolean, actions: readonly CrafterAction[]): Promise<void> {
  for (const action of actions) await measure(page, touch, action);
  await act(control(page, "seal"), touch);
  await expect(control(page, "serve")).toBeEnabled();
  await act(control(page, "serve"), touch);
  await expect(page.getByTestId("outcome")).toBeInViewport();
}
async function backToCrafter(page: Page, touch: boolean): Promise<void> {
  await act(page.getByRole("link", { name: "← Academy scrolls" }), touch);
  await expect(page).toHaveURL(/#academy\/crafter$/);
}
async function layout(page: Page, portrait: boolean): Promise<void> {
  await page.waitForFunction(() => Array.from(document.images).every((img) =>
    img.complete && img.naturalWidth > 0));
  const geometry = await page.evaluate(() => {
    const shelf = document.querySelector(".brew-three .brew-jars")?.getBoundingClientRect();
    const tools = Array.from(document.querySelectorAll<HTMLElement>(
      ".brew-three button:not(:disabled), .brew-three .academy-return, .academy-rank-crafter .academy-card, .academy-rank-crafter .academy-rank-link"))
      .filter((el) => el.getClientRects().length > 0);
    const essentials = Array.from(document.querySelectorAll<HTMLElement>(
      ".brew-three .ingredient-jar, .brew-three .actual-line, .brew-three .seal-button," +
      ".brew-three .brew-right .reaction-heading, .brew-three .brew-right .reaction-description," +
      ".brew-three .brew-right .skip-button, .brew-three .brew-right .order-title," +
      ".brew-three .brew-right .book-button, .brew-three .brew-right .pip-button"))
      .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).display !== "none");
    const clipped = essentials.filter((el) => {
      const zone = el.closest(".brew-zone")?.getBoundingClientRect();
      if (!zone) return false;
      const box = el.getBoundingClientRect();
      return box.top < zone.top - 1 || box.bottom > zone.bottom + 1 ||
        box.left < zone.left - 1 || box.right > zone.right + 1;
    }).map((el) => el.className + " " + el.textContent?.slice(0, 32));
    const offscreen = tools.filter((el) => {
      const box = el.getBoundingClientRect();
      return box.left < -1 || box.right > innerWidth + 1;
    }).map((el) => el.className);
    return {
      screen: [innerWidth,innerHeight],
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      jars: shelf ? Array.from(document.querySelectorAll(".brew-three .ingredient-jar")).map((el) => el.getBoundingClientRect().toJSON()) : [],
      smallest: tools.reduce((min,el) => Math.min(min, el.getBoundingClientRect().width, el.getBoundingClientRect().height), Infinity),
      clipped, offscreen,
      brokenImages: Array.from(document.images).filter((img) => !img.complete || !img.naturalWidth).length,
    };
  });
  expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.screen[0]! + 1);
  if (!portrait) expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.screen[1]! + 1);
  expect(geometry.smallest).toBeGreaterThanOrEqual(44);
  expect(geometry.clipped).toEqual([]);
  expect(geometry.offscreen).toEqual([]);
  expect(geometry.brokenImages).toBe(0);
}
test("Crafter rank selector, seven independently playable authored three-part recipes and distinct mastery", async ({ page }, info) => {
  test.setTimeout(125_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const touch = Boolean(info.project.use.hasTouch);
  const portrait = info.project.name === "390x844";
  await selector(page, touch);
  await expect(page.getByTestId("academy-progress")).toHaveText("0 of 6 independent badges · 0 of 7 tasks completed");
  await layout(page, portrait);
  await capture(page, info.project.name, "selector");
  await page.locator('[data-academy-id="crafter-tutorial"]').focus();
  await expect(page.locator('[data-academy-id="crafter-tutorial"]')).toBeFocused();
  await capture(page, info.project.name, "selector-focus");
  for (const [i, witness] of CRAFTER_WITNESSES.entries()) {
    await enter(page, witness.id, touch);
    await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
    await expect(page.getByTestId("outcome")).toHaveCount(0);
    await layout(page, portrait);
    if (i === 0) {
      await expect(page.getByText("1 : 2 : 3", { exact: true })).toBeVisible();
      await capture(page, info.project.name, "tutorial");
      await act(control(page, "pip"), touch);
      await expect(page.getByRole("dialog", { name: "Pip's pocket guide" })).toContainText("starting stage 4 of 4");
      await capture(page, info.project.name, "tutorial-pip");
      await page.keyboard.press("Escape");
      await expect(control(page, "pip")).toBeFocused();
    }
    const actions = witness.id === "crafter-2" ? CRAFTER_ALTERNATE.actions : witness.actions;
    await serve(page, touch, actions);
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "success");
    await expect(page.getByTestId("outcome")).toContainText(i === 0 ? "Tutorial complete" : "Independent mastery!");
    await expect(control(page, "serve")).toHaveCount(0);
    await layout(page, portrait);
    if (i === 6) await capture(page, info.project.name, "lesson-independent");
    await backToCrafter(page, touch);
    await expect(page.getByTestId("academy-progress")).toContainText(
      (i === 0 ? 0 : i) + " of 6 independent badges");
    await expect(page.locator('[data-academy-id="' + witness.id + '"]')).toContainText(
      i === 0 ? "Tutorial complete" : "Independent mastery");
  }
  await expect(page.getByTestId("academy-progress")).toHaveText("6 of 6 independent badges · 7 of 7 tasks completed");
  await capture(page, info.project.name, "mastered-selector");
  await act(page.getByRole("link", { name: "Junior · 2 parts" }), touch);
  await expect(page).toHaveURL(/#academy$/);
  await expect(page.getByTestId("academy-progress")).toHaveText("0 of 6 independent badges · 0 of 7 tasks completed");
  expect(errors).toEqual([]);
});

test("three-part optional Pip hints, confirmed reveal, assisted completion and unaided retry", async ({ page }, info) => {
  test.setTimeout(70_000);
  const touch = Boolean(info.project.use.hasTouch);
  await page.goto(ROOT + "#academy/crafter");
  await enter(page, "crafter-5", touch);
  const before = await page.locator(".brew-scene").evaluate((el) => el.textContent ?? "");
  expect(before).not.toMatch(/Starfall Syrup: 12 mL/);
  await act(control(page, "pip"), touch);
  const pip = page.getByRole("dialog", { name: "Pip's pocket guide" });
  await expect(pip).toContainText("Independent work · help on request");
  await expect(pip).not.toContainText("Assisted solution");
  for (let step = 1; step <= 4; step++) {
    await act(control(page, "pip-next"), touch);
    await expect(pip).toContainText("A hint has been requested: this attempt is assisted.");
    if (step === 1) await capture(page, info.project.name, "hint-1");
    if (step === 4) {
      await expect(pip).toContainText("Different three-part example");
      await expect(pip).toContainText("4, 4 and 12 mL");
      await capture(page, info.project.name, "hint-4");
      const fits = await pip.evaluate((el) => {
        const modal = el.getBoundingClientRect();
        const close = el.querySelector('[data-brew-id="pip-close"]')?.getBoundingClientRect();
        return Boolean(close && close.bottom <= modal.bottom - 2 && close.bottom <= innerHeight - 2);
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
  await expect(page.getByTestId("academy-solution")).toContainText("Elephant's Breath: 3 mL");
  await expect(page.getByTestId("academy-solution")).toContainText("Echo Jelly: 6 mL");
  await expect(page.getByTestId("academy-solution")).toContainText("Starfall Syrup: 12 mL");
  await capture(page, info.project.name, "revealed");
  await page.keyboard.press("Escape");
  await expect(pip).not.toBeVisible();
  const witness = CRAFTER_WITNESSES.find((item) => item.id === "crafter-5")!;
  await serve(page, touch, witness.actions);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "success");
  await expect(page.getByTestId("outcome")).toContainText("Assisted completion");
  await layout(page, info.project.name === "390x844");
  await capture(page, info.project.name, "assisted");
  await backToCrafter(page, touch);
  await expect(page.locator('[data-academy-id="crafter-5"]')).toContainText("Assisted completion");
  await expect(page.getByTestId("academy-progress")).toContainText("0 of 6 independent badges");
  await enter(page, "crafter-5", touch);
  await act(control(page, "reset"), touch);
  await expect(page.getByRole("alertdialog", { name: "Confirm restarting Academy scroll" })).toBeVisible();
  await capture(page, info.project.name, "retry");
  await act(control(page, "confirm"), touch);
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await expect(control(page, "pip")).toContainText("optional");
  await serve(page, touch, witness.actions);
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await backToCrafter(page, touch);
  await expect(page.getByTestId("academy-progress")).toContainText("1 of 6 independent badges");
});

test("wrong-volume, alternate-effect and unknown three-part recipe never grant credit", async ({ page }, info) => {
  test.setTimeout(60_000);
  const touch = Boolean(info.project.use.hasTouch);
  await page.goto(ROOT + "#academy/crafter");
  await enter(page, "crafter-1", touch);
  await serve(page, touch, [{ ingredientId: "starfall-syrup", toolId: "dropper", uses: 1 }]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "unknown-effect");
  await capture(page, info.project.name, "unknown");
  await act(control(page, "reset"), touch);
  await act(control(page, "confirm"), touch);
  await serve(page, touch, [
    { ingredientId: "elephant-breath", toolId: "scoop", uses: 1 },
    { ingredientId: "echo-jelly", toolId: "dropper", uses: 1 },
    { ingredientId: "starfall-syrup", toolId: "dropper", uses: 3 },
  ]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "wrong-volume");
  await capture(page, info.project.name, "wrong-volume");
  await act(control(page, "reset"), touch);
  await act(control(page, "confirm"), touch);
  await serve(page, touch, [
    { ingredientId: "elephant-breath", toolId: "dropper", uses: 1 },
    { ingredientId: "echo-jelly", toolId: "dropper", uses: 1 },
    { ingredientId: "starfall-syrup", toolId: "dropper", uses: 1 },
  ]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "alternate-effect");
  await capture(page, info.project.name, "alternate");
  await backToCrafter(page, touch);
  await expect(page.getByTestId("academy-progress")).toHaveText("0 of 6 independent badges · 0 of 7 tasks completed");
  await expect(page.locator('[data-academy-id="crafter-1"]')).toContainText("Try again");
});

test("rank-specific keyboard routes, third jar focus, history and reload; no double credit", async ({ page }) => {
  await page.goto(ROOT + "#academy/crafter");
  const tab = page.getByRole("link", { name: "Crafter · 3 parts" });
  await tab.focus();
  await expect(tab).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Tab");
  // Rank selector remains keyboard reachable and all seven scrolls are direct links.
  await page.locator('[data-academy-id="crafter-1"]').focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#lesson\/crafter-1$/);
  await control(page, "jar-starfall-syrup").focus();
  await page.keyboard.press("Enter");
  await expect(control(page, "jar-starfall-syrup")).toHaveAttribute("aria-pressed", "true");
  await control(page, "tool-dropper").focus();
  await page.keyboard.press("Enter");
  await control(page, "pour").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("actual-starfall-syrup")).toHaveText("Starfall Syrup: 1 mL");
  await page.getByRole("link", { name: "← Academy scrolls" }).click();
  await expect(page).toHaveURL(/#academy\/crafter$/);
  await page.goBack();
  await expect(page).toHaveURL(/#lesson\/crafter-1$/);
  await expect(page.getByTestId("cauldron-total")).toHaveText("1 mL");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await page.goto(ROOT + "#lesson/crafter-999");
  await expect(page.getByRole("region", { name: "Alchemy Academy Junior Crafter challenge selector" })).toBeVisible();
  await page.goto(ROOT + "#unknown");
  await expect(page.getByRole("region", { name: "Illustrated storefront" })).toBeVisible();
});
