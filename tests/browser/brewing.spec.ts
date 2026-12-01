import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

async function activate(locator: Locator, touch: boolean): Promise<void> {
  if (touch) await locator.tap();
  else await locator.click();
}
function control(page: Page, id: string): Locator {
  return page.locator('[data-brew-id="' + id + '"]');
}
async function enterBench(page: Page): Promise<void> {
  await page.goto("/brew-and-bother/#shop");
  await page.getByRole("link", { name: /Cauldron.*start a practice brew/ }).click();
  await expect(page).toHaveURL(/#brew$/);
  await expect(page.getByRole("region", { name: "Physical brewing workbench" })).toBeVisible();
}
async function measure(page: Page, touch: boolean, ingredient: "elephant-breath" | "echo-jelly",
  tool: "dropper" | "scoop", uses: number): Promise<void> {
  await activate(control(page, "jar-" + ingredient), touch);
  await activate(control(page, "tool-" + tool), touch);
  for (let index = 1; index < uses; index++) await activate(control(page, "plus"), touch);
  await activate(control(page, "pour"), touch);
}
async function capture(page: Page, viewport: string, state: string): Promise<void> {
  await page.waitForFunction(()=>Array.from(document.images).every(img=>img.complete&&img.naturalWidth>0));
  await page.screenshot({
    path: "artifacts/screenshots/" + viewport + "-brew-" + state + ".png",
    animations: "disabled", scale: "css",
  });
}
async function inspectBench(page: Page, expectNoScroll: boolean): Promise<void> {
  const layout = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".brew-scene button"))
      .filter((element) => element.getClientRects().length > 0);
    const scene = document.querySelector(".brew-scene")?.getBoundingClientRect();
    const zones = Array.from(document.querySelectorAll(".brew-zone")).map((element) =>
      ({ name: element.className, box: element.getBoundingClientRect().toJSON() }));
    const spill = Array.from(document.querySelectorAll<HTMLElement>(".brew-zone .zone-heading, .brew-zone button, .brew-zone .order-slip"))
      .filter((element) => {
        const box = element.getBoundingClientRect();
        return box.left < -1 || box.right > innerWidth + 1;
      }).map((element) => element.className);
    return {
      viewport: { width: innerWidth, height: innerHeight },
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      scene: scene?.toJSON(), zones,
      smallestButton: buttons.reduce((min, element) =>
        Math.min(min, element.getBoundingClientRect().width, element.getBoundingClientRect().height), Infinity),
      spill,
      missingArt: Array.from(document.images).filter((img) => !img.complete || !img.naturalWidth).length,
    };
  });
  expect(layout.scene).toBeTruthy();
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewport.width + 1);
  if (expectNoScroll) {
    expect(layout.scrollHeight).toBeLessThanOrEqual(layout.viewport.height + 1);
    expect(layout.scene!.bottom).toBeLessThanOrEqual(layout.viewport.height + 1);
    expect(layout.zones.every((zone) => zone.box.bottom <= layout.viewport.height + 1)).toBe(true);
  }
  expect(layout.scene!.left).toBeGreaterThanOrEqual(0);
  expect(layout.scene!.right).toBeLessThanOrEqual(layout.viewport.width + 1);
  expect(layout.smallestButton).toBeGreaterThanOrEqual(44);
  expect(layout.spill).toEqual([]);
  expect(layout.missingArt).toBe(0);
}

test("real entrance, empty glass, focus, book, measurements, bottling and correct serving", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await enterBench(page);
  const compact = info.project.name !== "390x844";
  await inspectBench(page, compact);
  await expect(page.getByText("2 : 3", { exact: true })).toBeVisible();
  await expect(page.getByText("10 mL total", { exact: true })).toBeVisible();
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await expect(control(page, "pour")).toBeDisabled();
  await expect(control(page, "tool-dropper")).toBeDisabled();
  await expect(page.getByTestId("outcome")).toHaveCount(0);
  const svg = await page.locator(".brewing-glass").evaluate((element) => ({
    lines: element.querySelectorAll("line").length,
    labels: Array.from(element.querySelectorAll("text")).map((label) => label.textContent),
    viewBox: element.getAttribute("viewBox"),
    aria: element.getAttribute("aria-label"),
  }));
  expect(svg.lines).toBe(11);
  expect(svg.labels).toEqual(["0", "2", "4", "6", "8", "10", "mL"]);
  expect(svg.viewBox).toBe("0 0 125 182");
  expect(svg.aria).toContain("Prepared: 0 mL");
  await capture(page, info.project.name, "empty");
  await page.keyboard.press("Tab");
  await expect(control(page, "jar-elephant-breath")).toBeFocused();
  await expect(control(page, "jar-elephant-breath")).toHaveCSS("outline-style", "solid");
  await capture(page, info.project.name, "focus");

  await control(page, "book").focus();
  await page.keyboard.press("Enter");
  const book = page.getByRole("dialog", { name: "The peculiar recipe book" });
  await expect(book).toBeVisible();
  await expect(book.getByText("2 parts : 3 parts")).toBeVisible();
  await capture(page, info.project.name, "book");
  await page.keyboard.press("Escape");
  await expect(book).not.toBeVisible();
  await expect(control(page, "book")).toBeFocused();
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");

  const touch = Boolean(info.project.use.hasTouch);
  await activate(control(page, "jar-elephant-breath"), touch);
  await activate(control(page, "tool-scoop"), touch);
  await activate(control(page, "plus"), touch);
  await expect(page.getByTestId("prepared-amount")).toHaveText("4 mL ready");
  const fill = await page.locator(".brewing-glass rect").evaluate((rect) => ({
    y: rect.getAttribute("y"), height: rect.getAttribute("height"),
  }));
  expect(fill).toEqual({ y: "106", height: "52" });
  await capture(page, info.project.name, "prepared-4");
  await activate(control(page, "pour"), touch);
  await expect(page.getByTestId("cauldron-total")).toHaveText("4 mL");
  await expect(page.getByTestId("actual-elephant-breath")).toHaveText("Elephant's Breath: 4 mL");
  await expect(page.getByTestId("outcome")).toHaveCount(0);
  await capture(page, info.project.name, "measured");
  await measure(page, touch, "echo-jelly", "scoop", 3);
  await expect(page.getByTestId("cauldron-total")).toHaveText("10 mL");
  await expect(page.getByTestId("actual-echo-jelly")).toHaveText("Echo Jelly: 6 mL");
  await activate(control(page, "seal"), Boolean(info.project.use.hasTouch));
  await expect(page.getByText("Bottle sealed · 10 mL. Ready for the customer?", { exact: true })).toBeVisible();
  await expect(control(page, "pour")).toBeDisabled();
  await capture(page, info.project.name, "bottled");
  await activate(control(page, "serve"), Boolean(info.project.use.hasTouch));
  const outcome = page.getByTestId("outcome");
  await expect(outcome).toHaveAttribute("data-reason", "success");
  await expect(outcome).toContainText("Perfect potion and exact 10 mL order");
  await expect(control(page, "serve")).toHaveCount(0);
  await capture(page, info.project.name, "success");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await activate(control(page, "skip"), Boolean(info.project.use.hasTouch));
  await expect(outcome).toHaveAttribute("data-reason", "success");
  await expect(outcome).toHaveClass(/reaction-still/);
  expect(errors).toEqual([]);
});

test("exact ratio at wrong volume still fails; no early answer or correctness signals", async ({ page }, info) => {
  await page.goto("/brew-and-bother/#brew");
  await expect(page.getByTestId("outcome")).toHaveCount(0);
  const preAttempt = await page.locator(".brew-scene").evaluate((element) => element.textContent ?? "");
  expect(preAttempt).not.toMatch(/perfect potion|correct amount|4 mL Elephant|6 mL Echo/i);
  expect(preAttempt).toContain("2 : 3");
  const touch = Boolean(info.project.use.hasTouch);
  await activate(control(page, "jar-elephant-breath"), touch);
  await activate(control(page, "tool-scoop"), touch);
  for (let index = 1; index < 5; index++) await activate(control(page, "plus"), touch);
  await expect(page.getByTestId("prepared-amount")).toHaveText("10 mL ready");
  const full = await page.locator(".brewing-glass rect").evaluate((rect) => ({
    y: rect.getAttribute("y"), height: rect.getAttribute("height"),
  }));
  expect(full).toEqual({ y: "28", height: "130" });
  await capture(page, info.project.name, "prepared-10");
  await measure(page, touch, "elephant-breath", "scoop", 1);
  await measure(page, touch, "echo-jelly", "dropper", 3);
  await activate(control(page, "seal"), touch);
  await activate(control(page, "serve"), touch);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "wrong-volume");
  await expect(page.getByTestId("outcome")).toContainText("Keen Hearing worked");
  await expect(page.getByTestId("outcome")).toContainText("5 mL");
  await capture(page, info.project.name, "wrong-volume");
});

test("whole-bottle premix gives an alternate effect, not an accidental partial transfer", async ({ page }, info) => {
  await page.goto("/brew-and-bother/#brew");
  const touch = Boolean(info.project.use.hasTouch);
  const premix = control(page, "premix");
  await expect(premix).toHaveAccessibleName("Pour entire 4 millilitre premixed sample, 1 to 1 ratio");
  await activate(premix, touch);
  await expect(page.getByTestId("cauldron-total")).toHaveText("4 mL");
  await expect(premix).toBeDisabled();
  await expect(page.getByTestId("actual-elephant-breath")).toHaveText("Elephant's Breath: 2 mL");
  await expect(page.getByTestId("actual-echo-jelly")).toHaveText("Echo Jelly: 2 mL");
  await activate(control(page, "seal"), touch);
  await activate(control(page, "serve"), touch);
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-reason", "alternate-effect");
  await expect(page.getByTestId("outcome")).toContainText("twisty, dancing ears");
  await capture(page, info.project.name, "alternate");
});

test("keyboard, safe reset, in-memory back navigation and direct reload", async ({ page }, info) => {
  await page.goto("/brew-and-bother/#brew");
  await control(page, "jar-echo-jelly").focus();
  await page.keyboard.press("Enter");
  await control(page, "tool-dropper").focus();
  await page.keyboard.press("Enter");
  await control(page, "plus").focus();
  await page.keyboard.press("Enter");
  await control(page, "pour").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("cauldron-total")).toHaveText("2 mL");
  await activate(control(page, "reset"), Boolean(info.project.use.hasTouch));
  const reset = page.getByRole("alertdialog", { name: "Confirm starting a fresh practice brew" });
  await expect(reset).toBeVisible();
  await expect(control(page, "keep")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(control(page, "confirm")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(control(page, "keep")).toBeFocused();
  await capture(page, info.project.name, "reset-confirm");
  await expect(page.getByTestId("cauldron-total")).toHaveText("2 mL");
  await page.keyboard.press("Escape");
  await expect(reset).not.toBeVisible();
  await expect(control(page, "reset")).toBeFocused();
  await expect(page.getByTestId("cauldron-total")).toHaveText("2 mL");
  await activate(control(page, "reset"), Boolean(info.project.use.hasTouch));
  await activate(control(page, "keep"), Boolean(info.project.use.hasTouch));
  await expect(reset).not.toBeVisible();
  await expect(page.getByTestId("cauldron-total")).toHaveText("2 mL");
  await activate(control(page, "reset"), Boolean(info.project.use.hasTouch));
  await activate(control(page, "confirm"), Boolean(info.project.use.hasTouch));
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await expect(control(page, "premix")).toBeEnabled();
  await measure(page, Boolean(info.project.use.hasTouch), "echo-jelly", "dropper", 1);
  await activate(page.getByRole("link", { name: "← Shop interior" }), Boolean(info.project.use.hasTouch));
  await expect(page).toHaveURL(/#shop$/);
  await page.goBack();
  await expect(page).toHaveURL(/#brew$/);
  await expect(page.getByTestId("cauldron-total")).toHaveText("1 mL");
  await page.reload();
  await expect(page.getByTestId("cauldron-total")).toHaveText("0 mL");
  await page.goto("/brew-and-bother/#not-a-real-route");
  await expect(page.getByRole("region", { name: "Illustrated storefront" })).toBeVisible();
});
