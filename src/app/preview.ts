/** Preview navigation only; not a campaign or save-state model. */
export const preview = Object.freeze({
  title: "Brew & Bother",
  subtitle: "A most peculiar potion shop",
  status: "Development preview · PR01",
  message: "Potion crafting and game modes are not available yet.",
  tagline: "Measure carefully. Brew boldly. Expect the unexpected.",
  next: "Next: mathematical engine.",
});

export type Scene = "storefront" | "shop";

export function sceneFromHash(hash: string): Scene {
  return hash === "#shop" ? "shop" : "storefront";
}

export function sceneHref(scene: Scene): string {
  return "#" + scene;
}
