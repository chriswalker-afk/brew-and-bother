/** Original hash navigation plus PR04 Academy; no account or persistent save. */
import { getAcademyEncounter } from "../data/academy.ts";
import type { AcademyRank } from "../data/academy.ts";

export const preview = Object.freeze({
  title: "Brew & Bother",
  subtitle: "A most peculiar potion shop",
  status: "Development preview · PR07",
  message: "Practice brewing and four Academy ranks are open; campaign coming later.",
  tagline: "Measure carefully. Brew boldly. Expect the unexpected.",
  next: "Next: add-only adjustment lessons in Potion Worker.",
});
export type Scene = "storefront" | "shop" | "brew" | "academy" | "lesson";
export function academyRankHref(rank: AcademyRank): string {
  return rank === "senior-apprentice" ? "#academy/senior-apprentice" :
    rank === "apprentice" ? "#academy/apprentice" : rank === "crafter" ? "#academy/crafter" : "#academy";
}
export function academyRankFromHash(hash: string): AcademyRank {
  return hash === "#academy/senior-apprentice" ? "senior-apprentice" :
    hash === "#academy/apprentice" ? "apprentice" : hash === "#academy/crafter" ? "crafter" : "junior";
}


export function academyEncounterFromHash(hash: string): string | null {
  if (!hash.startsWith("#lesson/")) return null;
  const id = hash.slice("#lesson/".length);
  return getAcademyEncounter(id)?.id ?? null;
}
export function sceneFromHash(hash: string): Scene {
  if (hash === "#shop") return "shop";
  if (hash === "#brew") return "brew";
  if (hash === "#academy" || hash === "#academy/crafter" || hash === "#academy/apprentice" ||
      hash === "#academy/senior-apprentice" ||
      (hash.startsWith("#lesson/") && !academyEncounterFromHash(hash))) {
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
