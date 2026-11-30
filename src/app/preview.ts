/** Original hash navigation plus PR04 Academy; no account or persistent save. */
import { getAcademyEncounter } from "../data/academy.ts";

export const preview = Object.freeze({
  title: "Brew & Bother",
  subtitle: "A most peculiar potion shop",
  status: "Development preview · PR04",
  message: "One practice brew is ready; Junior Crafter Academy now open; campaign coming later.",
  tagline: "Measure carefully. Brew boldly. Expect the unexpected.",
  next: "Next: more authored brewing encounters.",
});
export type Scene = "storefront" | "shop" | "brew" | "academy" | "lesson";

export function academyEncounterFromHash(hash: string): string | null {
  if (!hash.startsWith("#lesson/")) return null;
  const id = hash.slice("#lesson/".length);
  return getAcademyEncounter(id)?.id ?? null;
}
export function sceneFromHash(hash: string): Scene {
  if (hash === "#shop") return "shop";
  if (hash === "#brew") return "brew";
  if (hash === "#academy" || (hash.startsWith("#lesson/") && !academyEncounterFromHash(hash))) {
    return "academy";
  }
  if (academyEncounterFromHash(hash)) return "lesson";
  return "storefront";
}
export function sceneHref(scene: Scene): string {
  return scene === "lesson" ? lessonHref("tutorial") : "#" + scene;
}
export function lessonHref(id: string): string {
  if (!getAcademyEncounter(id)) throw new Error("Unknown Academy encounter route.");
  return "#lesson/" + id;
}
