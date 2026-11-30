import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { ACADEMY_ALTERNATE, ACADEMY_WITNESSES } from "../fixtures/academy-witnesses.ts";
import type { AcademyAction } from "../fixtures/academy-witnesses.ts";

const ROOT = "/brew-and-bother/";
function control(page: Page, id: string): Locator {
  return page.locator('[data-brew-id="' + id + '"]');
}
async function activate(control: Locator, page: Page): Promise<void> {
  if (page.viewportSize()?.width === 844 || page.viewportSize()?.width === 390 ||
      page.viewportSize()?.width === 1024) await control.tap();
  else await control.click();
}
async function screenshot(page: Page, viewport: string, name: string): Promise<void> {
  await page.waitForFunction(() =>
    Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0));
  await page.screenshot({
    path: "artifacts/screenshots/" + viewport + "-academy-" + name + ".png",
    animations: "disabled", scale: "css",
  });
}
async function enter(page: Page, id: string): Promise<void> {
  await activate(page.locator('[data-academy-id="' + id + '"]'), page);
  await expect(page).toHaveURL(new RegExp("#lesson/" + id + "$"));
  await expect(page.getByRole("region", { name: "Physical brewing workbench" })).toBeVisible();
}
async function measure(page: Page, action: AcademyAction): Promise<void> {
  await activate(control(page, "jar-" + action.ingredientId), page);
  await activate(control(page, "tool-" + action.toolId), page);
  for (let i = 1; i < action.uses; i++) await activate(control(page, "plus"), page);
  await activate(control(page, "pour"), page);
}
async function brew(page: Page, actions: readonly AcademyAction[]): Promise<void> {
  for (const action of actions) await measure(page, action);
  await activate(control(page, "seal"), page);
  await expect(control(page, "serve")).toBeEnabled();
  await activate(control(page, "serve"), page);
}
async function goToSelector(page: Page): Promise<void> {
  await activate(page.getByRole("link", { name: "← Academy scrolls" }), page);
  await expect(page).toHaveURL(/#academy$/);
}
async function inspect(page: Page, compact: boolean): Promise<void> {
  const geometry = await page.evaluate(() => {
    const stage = document.querySelector(".academy-scene, .brew-scene")?.getBoundingClientRect();
    const buttons = Array.from(document.querySelectorAll<HTMLElement>(
      ".academy-scene a, .brew-scene button:not(:disabled), .brew-scene .academy-return"))
      .filter((el) => el.getClientRects().length);
    const escapes = buttons.filter((el) => {
      const b = el.getBoundingClientRect();
      return b.left < -1 || b.right > innerWidth + 1;
    }).map((el) => el.textContent);
    const smallest = buttons.reduce((min, el) =>
      Math.min(min, el.getBoundingClientRect().height, el.getBoundingClientRect().width), Infinity);
    const essential = Array.from(document.querySelectorAll<HTMLElement>(
      ".preview-lesson .brew-right .reaction-heading, .preview-lesson .brew-right .reaction-description, " +
      ".preview-lesson .brew-right .skip-button, .preview-lesson .brew-right .order-title, " +
      ".preview-lesson .brew-right .book-button, .preview-lesson .brew-right .pip-button"))
      .filter((el) => el.getClientRects().length && getComputedStyle(el).display !== "none");
    const clippedEssentials = essential.filter((el) => {
      const zone = el.closest(".brew-zone")?.getBoundingClientRect();
      if (!zone) return true;
      const b = el.getBoundingClientRect();
      return b.top < zone.top - 1 || b.bottom > zone.bottom + 1;
    }).map((el) => el.className + ": " + el.textContent);
    return {
      width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight, stage: stage?.toJSON(),
      smallest, escapes, clippedEssentials,
      missingArt: Array.from(document.images).filter((img) => !img.complete || img.naturalWidth === 0).length,
    };
  });
  expect(geometry.width).toBeGreaterThanOrEqual(390);
  expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.width + 1);
  if (compact) expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.height + 1);
  expect(geometry.stage?.left).toBeGreaterThanOrEqual(0);
  expect(geometry.stage?.right).toBeLessThanOrEqual(geometry.width + 1);
  expect(geometry.smallest).toBeGreaterThanOrEqual(44);
  expect(geometry.escapes).toEqual([]);
  expect(geometry.clippedEssentials).toEqual([]);
  expect(geometry.missingArt).toBe(0);
}

test("illustrated Academy entrance, all seven legal customer scrolls and independent medals", async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(ROOT);
  await expect(page.getByRole("link", { name: /Alchemy Academy.*Junior Crafter/ })).toBeVisible();
  await activate(page.getByRole("link", { name: /Alchemy Academy.*Junior Crafter/ }), page);
  await expect(page).toHaveURL(/#academy$/);
  await expect(page.locator(".academy-card")).toHaveCount(7);
  await expect(page.getByTestId("academy-progress")).toHaveText("0 of 6 independent badges · 0 of 7 tasks completed");
  await inspect(page, info.project.name !== "390x844");
  await screenshot(page, info.project.name, "selector");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(page.locator(".academy-card").first()).toBeFocused();
  await expect(page.locator(".academy-card").first()).toHaveCSS("outline-style", "solid");
  await screenshot(page, info.project.name, "selector-focus");
  for (const [index, witness] of ACADEMY_WITNESSES.entries()) {
    await enter(page, witness.id);
    const bench = page.getByRole("region", { name: "Physical brewing workbench" });
    await expect(bench).toBeVisible();
    await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
    await expect(page.getByTestId("outcome")).toHaveCount(0);
    if (index === 0) {
      await inspect(page, info.project.name !== "390x844");
      await screenshot(page, info.project.name, "tutorial");
      await activate(control(page, "pip"), page);
      await expect(page.getByRole("dialog", { name: "Pip's pocket guide" })).toBeVisible();
      await expect(page.getByRole("dialog", { name: "Pip's pocket guide" }))
        .toContainText("starting stage 4 of 4");
      await screenshot(page, info.project.name, "tutorial-pip");
      await page.keyboard.press("Escape");
      await expect(control(page, "pip")).toBeFocused();
    }
    const actions = witness.id === "junior-2" ? ACADEMY_ALTERNATE.actions : witness.actions;
    await brew(page, actions);
    await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "success");
    await expect(page.getByTestId("outcome")).toContainText(
      index === 0 ? "Tutorial complete" : "Independent mastery!");
    if (index === 6) {
      await inspect(page, info.project.name !== "390x844");
      await screenshot(page, info.project.name, "lesson-independent");
    }
    await goToSelector(page);
    const expectedMastery = index === 0 ? 0 : index;
    await expect(page.getByTestId("academy-progress")).toContainText(expectedMastery + " of 6 independent badges");
    await expect(page.locator('[data-academy-id="' + witness.id + '"]')).toContainText(
      index === 0 ? "Tutorial complete" : "Independent mastery");
  }
  await expect(page.getByTestId("academy-progress")).toHaveText("6 of 6 independent badges · 7 of 7 tasks completed");
  await screenshot(page, info.project.name, "mastered-selector");
  expect(errors).toEqual([]);
});

test("fading Pip support, opt-in hint ladder, cancelled answer and explicit assisted reveal", async ({ page }, info) => {
  test.setTimeout(65_000);
  await page.goto(ROOT + "#academy");
  await enter(page, "junior-5");
  await expect(page.getByTestId("academy-solution")).toHaveCount(0);
  await expect(page.getByTestId("outcome")).toHaveCount(0);
  const before = await page.locator(".brew-scene").evaluate((el) => el.textContent ?? "");
  expect(before).not.toMatch(/Elephant's Breath: 6 mL[\s\S]*Echo Jelly: 8 mL/);
  await activate(control(page, "pip"), page);
  const pip = page.getByRole("dialog", { name: "Pip's pocket guide" });
  await expect(pip).toContainText("Independent work · help on request");
  await expect(pip).not.toContainText("Assisted solution");
  for (let step = 1; step <= 4; step++) {
    await activate(control(page, "pip-next"), page);
    await expect(pip).toContainText("A hint has been requested: this attempt is assisted.");
    if (step === 1) await screenshot(page, info.project.name, "hint-1");
    if (step === 4) {
      await expect(pip).toContainText("Different example: for 18 mL at 1:5");
      await screenshot(page, info.project.name, "hint-4");
      const fitting = await pip.evaluate((dialog) => {
        const bounds = dialog.getBoundingClientRect();
        const close = dialog.querySelector('[data-brew-id="pip-close"]')?.getBoundingClientRect();
        return {
          closeVisible: Boolean(close && close.top >= bounds.top &&
            close.bottom <= bounds.bottom - 3 && close.bottom <= innerHeight - 3),
          dialogVisible: bounds.top >= 0 && bounds.bottom <= innerHeight,
        };
      });
      expect(fitting.closeVisible).toBe(true);
      expect(fitting.dialogVisible).toBe(true);
    }
  }
  await expect(page.getByTestId("academy-solution")).toHaveCount(0);
  await activate(control(page, "pip-request"), page);
  await expect(pip).toContainText("This is an assisted solution");
  await screenshot(page, info.project.name, "answer-confirm");
  await activate(control(page, "pip-cancel"), page);
  await expect(page.getByTestId("academy-solution")).toHaveCount(0);
  await activate(control(page, "pip-request"), page);
  await activate(control(page, "pip-confirm"), page);
  await expect(page.getByTestId("academy-solution")).toContainText("Elephant's Breath: 6 mL");
  await expect(page.getByTestId("academy-solution")).toContainText("Echo Jelly: 8 mL");
  await screenshot(page, info.project.name, "revealed");
  await page.keyboard.press("Escape");
  await expect(pip).not.toBeVisible();
  const witness = ACADEMY_WITNESSES.find((item) => item.id === "junior-5")!;
  await brew(page, witness.actions);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "success");
  await expect(page.getByTestId("outcome")).toContainText("Assisted completion");
  await inspect(page, info.project.name !== "390x844");
  await screenshot(page, info.project.name, "assisted");
  await goToSelector(page);
  await expect(page.locator('[data-academy-id="junior-5"]')).toContainText("Assisted completion");
  await expect(page.getByTestId("academy-progress")).toContainText("0 of 6 independent badges");
  await enter(page, "junior-5");
  await activate(control(page, "reset"), page);
  const confirm = page.getByRole("alertdialog", { name: "Confirm restarting Academy scroll" });
  await expect(confirm).toBeVisible();
  await screenshot(page, info.project.name, "retry");
  await activate(control(page, "confirm"), page);
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await expect(control(page, "pip")).toContainText("optional");
  await brew(page, witness.actions);
  await expect(page.getByTestId("outcome")).toContainText("Independent mastery!");
  await goToSelector(page);
  await expect(page.locator('[data-academy-id="junior-5"]')).toContainText("Independent mastery");
  await expect(page.getByTestId("academy-progress")).toContainText("1 of 6 independent badges");
});

test("known alternative, wrong volume and unknown ratio fail without granting mastery", async ({ page }, info) => {
  test.setTimeout(60_000);
  await page.goto(ROOT + "#academy");
  await enter(page, "junior-1");
  await brew(page, [{ ingredientId: "elephant-breath", toolId: "dropper", uses: 1 }]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "unknown-effect");
  await screenshot(page, info.project.name, "unknown");
  await activate(control(page, "reset"), page);
  await activate(control(page, "confirm"), page);
  await brew(page, [
    { ingredientId: "elephant-breath", toolId: "scoop", uses: 1 },
    { ingredientId: "echo-jelly", toolId: "scoop", uses: 2 },
  ]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "wrong-volume");
  await screenshot(page, info.project.name, "wrong-volume");
  await activate(control(page, "reset"), page);
  await activate(control(page, "confirm"), page);
  await brew(page, [
    { ingredientId: "elephant-breath", toolId: "scoop", uses: 1 },
    { ingredientId: "echo-jelly", toolId: "scoop", uses: 1 },
  ]);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "alternate-effect");
  await screenshot(page, info.project.name, "alternate");
  await goToSelector(page);
  await expect(page.getByTestId("academy-progress")).toHaveText("0 of 6 independent badges · 0 of 7 tasks completed");
  await expect(page.locator('[data-academy-id="junior-1"]')).toContainText("Try again");
});

test("keyboard-only Academy focus, draft restoration, direct reload and reduced-motion parity", async ({ page }) => {
  await page.goto(ROOT);
  await page.keyboard.press("Tab"); // Original storefront door remains first.
  await page.keyboard.press("Tab"); // New wooden Academy sign.
  const sign = page.getByRole("link", { name: /Alchemy Academy.*Junior Crafter/ });
  await expect(sign).toBeFocused();
  await expect(sign).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#academy$/);
  await expect(page.locator('[data-academy-id="tutorial"]')).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator('[data-academy-id="junior-1"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#lesson\/junior-1$/);
  await control(page, "jar-elephant-breath").focus();
  await page.keyboard.press("Enter");
  await control(page, "tool-dropper").focus();
  await page.keyboard.press("Enter");
  await control(page, "pour").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("cauldron-total")).toHaveText("1 mL");
  await activate(page.getByRole("link", { name: "← Academy scrolls" }), page);
  await expect(page).toHaveURL(/#academy$/);
  await page.goBack();
  await expect(page).toHaveURL(/#lesson\/junior-1$/);
  await expect(page.getByTestId("cauldron-total")).toHaveText("1 mL");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await page.goto(ROOT + "#lesson/not-a-real-encounter");
  await expect(page.getByRole("region", { name: "Alchemy Academy Junior Crafter challenge selector" })).toBeVisible();
  await page.goto(ROOT + "#unknown");
  await expect(page.getByRole("region", { name: "Illustrated storefront" })).toBeVisible();
});
