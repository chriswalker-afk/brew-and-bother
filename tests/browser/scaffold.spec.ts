import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

async function inspect(page: Page): Promise<void> {
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Brew & Bother", exact: true })).toBeVisible();
  await expect(page.getByText("Development preview · PR00", { exact: true })).toBeVisible();
  await expect(page.getByText(/game modes are not available yet/)).toBeVisible();
  await expect(page.getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("link")).toHaveCount(0);
  const geometry = await page.evaluate(() => {
    const main = document.querySelector("main");
    const article = document.querySelector("article");
    const img = document.querySelector("img");
    if (!main || !article || !img) throw new Error("Missing preview elements");
    const panel = article.getBoundingClientRect();
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      panelLeft: panel.left,
      panelRight: panel.right,
      panelTop: panel.top,
      panelBottom: panel.bottom,
      emblemLoaded: img.complete && img.naturalWidth > 0,
      fontSize: parseFloat(getComputedStyle(article.querySelector(".message")!).fontSize),
    };
  });
  expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.width + 1);
  expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.height + 1);
  expect(geometry.panelLeft).toBeGreaterThanOrEqual(0);
  expect(geometry.panelRight).toBeLessThanOrEqual(geometry.width + 1);
  expect(geometry.panelTop).toBeGreaterThanOrEqual(0);
  expect(geometry.panelBottom).toBeLessThanOrEqual(geometry.height + 1);
  expect(geometry.emblemLoaded).toBe(true);
  expect(geometry.fontSize).toBeGreaterThanOrEqual(16);
}

test("root, Pages subpath and direct reload show honest preview", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("requestfailed", (request) => errors.push(request.url()));
  page.on("response", (response) => { if (response.status() >= 400) errors.push(response.url()); });
  for (const path of ["/", "/brew-and-bother/"]) {
    await page.goto(path);
    await inspect(page);
    await page.reload();
    await inspect(page);
    if (path !== "/") {
      await page.screenshot({ path: `artifacts/screenshots/${info.project.name}.png`, animations: "disabled", scale: "css" });
    }
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await inspect(page);
  expect(errors).toEqual([]);
});
