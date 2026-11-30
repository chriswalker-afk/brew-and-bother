/** Hash navigation keeps the two original illustrated scenes and a new practice bench. */
export const preview = Object.freeze({
  title: "Brew & Bother",
  subtitle: "A most peculiar potion shop",
  status: "Development preview · PR03",
  message: "One practice brew is ready; Academy and campaign are coming later.",
  tagline: "Measure carefully. Brew boldly. Expect the unexpected.",
  next: "Next: further authored brewing encounters.",
});
export type Scene = "storefront" | "shop" | "brew";

export function sceneFromHash(hash: string): Scene {
  if (hash === "#shop") return "shop";
  if (hash === "#brew") return "brew";
  return "storefront";
}
export function sceneHref(scene: Scene): string {
  return "#" + scene;
}
