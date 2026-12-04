/** Original hash navigation plus PR04 Academy; no account or persistent save. */
import { getAcademyEncounter } from "../data/academy.ts";
import type { AcademyRank } from "../data/academy.ts";
import { knownPracticeRecipe } from "../data/recipe-library.ts";

export const preview = Object.freeze({
  title: "Brew & Bother",
  subtitle: "A most peculiar potion shop",
  status: "Development preview · PR16",
  message: "Practice brewing, nine Academy ranks and the recipe book are open. Pip’s tests and the first campaign season are open.",
  tagline: "Measure carefully. Brew boldly. Expect the unexpected.",
  next: "Next: persistent campaign saves.",
});
export type Scene = "storefront" | "shop" | "brew" | "academy" | "lesson" | "book" | "discovery" | "generated" | "campaign";
export function academyRankHref(rank: AcademyRank): string {
  return rank === "master-alchemist" ? "#academy/master-alchemist" :
    rank === "senior-potionologist" ? "#academy/senior-potionologist" :
    rank === "potionologist" ? "#academy/potionologist" :
    rank === "senior-potion-worker" ? "#academy/senior-potion-worker" :
    rank === "potion-worker" ? "#academy/potion-worker" :
    rank === "senior-apprentice" ? "#academy/senior-apprentice" :
    rank === "apprentice" ? "#academy/apprentice" : rank === "crafter" ? "#academy/crafter" : "#academy";
}
export function academyRankFromHash(hash: string): AcademyRank {
  return hash === "#academy/master-alchemist" ? "master-alchemist" :
    hash === "#academy/senior-potionologist" ? "senior-potionologist" :
    hash === "#academy/potionologist" ? "potionologist" :
    hash === "#academy/senior-potion-worker" ? "senior-potion-worker" :
    hash === "#academy/potion-worker" ? "potion-worker" :
    hash === "#academy/senior-apprentice" ? "senior-apprentice" :
    hash === "#academy/apprentice" ? "apprentice" : hash === "#academy/crafter" ? "crafter" : "junior";
}


export function academyEncounterFromHash(hash: string): string | null {
  if (!hash.startsWith("#lesson/")) return null;
  const id = hash.slice("#lesson/".length);
  return getAcademyEncounter(id)?.id ?? null;
}
export function practiceRecipeFromHash(hash:string):string|null{
  if(hash==="#brew")return "hearing";
  if(!hash.startsWith("#practice/"))return null;
  return knownPracticeRecipe(hash.slice("#practice/".length))?.id??null;
}
export function practiceRecipeHref(id:string):string{
  if(!knownPracticeRecipe(id))throw Error("Unknown practice recipe.");
  return id==="hearing"?"#brew":"#practice/"+id;
}
export function sceneFromHash(hash: string): Scene {
  if (hash === "#shop") return "shop";
  if (hash === "#discovery") return "discovery";
  if (hash === "#generated") return "generated";
  if (hash === "#campaign") return "campaign";
  if (hash === "#book") return "book";
  if (practiceRecipeFromHash(hash)) return "brew";
  if (hash.startsWith("#practice/")) return "book";
  if (hash === "#academy" || hash === "#academy/crafter" || hash === "#academy/apprentice" ||
      hash === "#academy/senior-apprentice" || hash === "#academy/potion-worker" ||
      hash === "#academy/senior-potion-worker" || hash === "#academy/potionologist" || hash === "#academy/senior-potionologist" || hash === "#academy/master-alchemist" ||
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
