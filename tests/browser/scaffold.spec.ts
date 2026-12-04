import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

type Scene = "storefront" | "shop";

async function inspect(page: Page, scene: Scene): Promise<void> {
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Brew & Bother", exact: true })).toBeVisible();
  await expect(page.getByText("Development preview · PR16", { exact: true })).toBeVisible();
  await expect(page.getByText(/Practice brewing, nine Academy ranks and the recipe book are open/)).toBeVisible();
  await expect(page.getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("link")).toHaveCount(scene === "shop" ? 5 : 3);
  await expect(page.getByRole("link", { name: scene === "shop" ? "← Back outside" : "Peek inside the shop" })).toBeVisible();
  if (scene === "shop") {
    await expect(page.getByRole("link", { name: /Cauldron.*practice brew/ })).toBeVisible();
    await expect(page.getByRole("link",{name:"Pip’s lectern — open the recipe book"})).toBeVisible();
    await expect(page.getByRole("link",{name:"Bottles & bell — Open for Business campaign"})).toBeVisible();
  }
  await expect(page.getByRole("region", { name: scene === "shop" ? "Illustrated shop interior" : "Illustrated storefront" })).toBeVisible();
  if (scene === "shop") {
    for (const label of ["Ingredient shelves", "Customer window", "Pip & recipe book", "Measuring station", "Cauldron", "Bottles & bell"]) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }
  } else {
    await expect(page.getByRole("link",{name:"Recipe book — known practice recipes"})).toBeVisible();
    await expect(page.getByRole("link", { name: /Alchemy Academy.*Junior Crafter/ })).toBeVisible();
  }
  await page.waitForFunction(() => Array.from(document.images).every(img => img.complete && img.naturalWidth > 0));
  const geometry = await page.evaluate(() => {
    const article = document.querySelector("article");
    const anchor = document.querySelector("a");
    if (!article || !anchor) throw new Error("Missing preview elements");
    const panel = article.getBoundingClientRect();
    const rect = anchor.getBoundingClientRect();
    const elements = Array.from(document.querySelectorAll<HTMLElement>(".title, .subtitle, .status, .message, .tagline, .future-sign, .prop-label, .scene-link"));
    return {
      width: innerWidth, height: innerHeight,
      scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight,
      panelLeft: panel.left, panelRight: panel.right, panelTop: panel.top, panelBottom: panel.bottom,
      images: document.images.length,
      fontSize: parseFloat(getComputedStyle(article.querySelector(".message")!).fontSize),
      targetWidth: rect.width, targetHeight: rect.height,
      clipped: elements.filter(el => {
        const b = el.getBoundingClientRect();
        const parent = el.closest(".scene")?.getBoundingClientRect();
        return b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1 || (parent && (b.left < parent.left || b.right > parent.right || b.top < parent.top || b.bottom > parent.bottom));
      }).map(el => el.textContent),
    };
  });
  expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.width + 1);
  expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.height + 1);
  expect(geometry.panelLeft).toBeGreaterThanOrEqual(0);
  expect(geometry.panelRight).toBeLessThanOrEqual(geometry.width + 1);
  expect(geometry.panelTop).toBeGreaterThanOrEqual(0);
  expect(geometry.panelBottom).toBeLessThanOrEqual(geometry.height + 1);
  expect(geometry.images).toBe(scene === "shop" ? 6 : 2);
  expect(geometry.fontSize).toBeGreaterThanOrEqual(16);
  expect(geometry.targetWidth).toBeGreaterThanOrEqual(44);
  expect(geometry.targetHeight).toBeGreaterThanOrEqual(44);
  expect(geometry.clipped).toEqual([]);
}

test("both scenes support root, Pages subpath and direct reload", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("requestfailed", request => errors.push(request.url()));
  page.on("response", response => { if (response.status() >= 400) errors.push(response.url()); });
  for (const path of ["/", "/brew-and-bother/"]) {
    for (const scene of ["storefront", "shop"] as const) {
      await page.goto(path + "#" + scene);
      await inspect(page, scene);
      await page.reload();
      await inspect(page, scene);
      if (path !== "/") {
        await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-${scene}.png`, animations: "disabled", scale: "css" });
      }
    }
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await inspect(page, "shop");
  await page.goto("/brew-and-bother/#unknown");
  await inspect(page, "storefront");
  expect(errors).toEqual([]);
});

test("keyboard, pointer or touch navigation, focus and browser history", async ({ page }, info) => {
  await page.goto("/brew-and-bother/");
  await inspect(page, "storefront");
  await page.keyboard.press("Tab");
  const entrance = page.getByRole("link", { name: "Peek inside the shop" });
  await expect(entrance).toBeFocused();
  await expect(entrance).toHaveCSS("outline-style", "solid");
  await expect(entrance).toHaveCSS("outline-width", "3px");
  await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-storefront-focus.png`, animations: "disabled", scale: "css" });
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#shop$/);
  await inspect(page, "shop");
  const exit = page.getByRole("link", { name: "← Back outside" });
  await expect(exit).toBeFocused();
  await expect(exit).toHaveCSS("outline-style", "solid");
  await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-shop-focus.png`, animations: "disabled", scale: "css" });
  await page.keyboard.press("Enter");
  await inspect(page, "storefront");
  await expect(entrance).toBeFocused();
  await page.goBack();
  await inspect(page, "shop");
  await expect(exit).toBeFocused();
  await page.goForward();
  await inspect(page, "storefront");
  await expect(entrance).toBeFocused();
  if (info.project.use.hasTouch) {
    await entrance.tap();
    await inspect(page, "shop");
    await exit.tap();
  } else {
    await entrance.hover();
    await expect(entrance).toHaveCSS("border-top-color", "rgb(255, 220, 145)");
    await entrance.click();
    await inspect(page, "shop");
    await exit.hover();
    await expect(exit).toHaveCSS("border-top-color", "rgb(255, 220, 145)");
    await exit.click();
  }
  await inspect(page, "storefront");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await entrance.click();
  await inspect(page, "shop");
});
