/**
 * PR04 Junior Crafter authoring data only: prompts, ratios, totals, and hints.
 * NO component quantities, intended tool sequences or scoring witnesses here.
 * Legal constructive witnesses live solely in tests/fixtures/academy-witnesses.ts.
 */
import { addMixtures, canonicalRatio, createMixture, exactShare, failure, isId, isRecord, isTicks, requiredAdditions, sameMixture, success } from "../domain/exact.ts";
import type { Component, Mixture, RatioPart, Result } from "../domain/exact.ts";
import { newWorkbench, planToolUses } from "../domain/equipment.ts";
import { mixedPlans } from "../domain/mixed.ts";
import type { ToolSpec, StockEntry } from "../domain/equipment.ts";
import { wholeBottleSets } from "../domain/premix.ts";

export const ACADEMY_A = "elephant-breath";
export const ACADEMY_B = "echo-jelly";
export const ACADEMY_C = "starfall-syrup";
export const ACADEMY_D = "moondew-nectar";
export type AcademyRank = "junior" | "crafter" | "apprentice" | "senior-apprentice" | "potion-worker" | "senior-potion-worker" | "potionologist" | "senior-potionologist" | "master-alchemist";
export type WorkerEquipment = "fine" | "paired" | "press" | "mixed";
export type SeniorEquipment = "triple-press" | "triple-echo" | "triple-mixed";
export type ApprenticeEquipment = "paired-three" | "paired-mixed";
export const INGREDIENT_NAMES = Object.freeze({
  [ACADEMY_A]: "Elephant's Breath",
  [ACADEMY_B]: "Echo Jelly",
  [ACADEMY_C]: "Starfall Syrup",
  [ACADEMY_D]: "Moondew Nectar",
});
export type AcademyKind = "tutorial" | "challenge";
export interface AcademyEncounter {
  readonly rank?: AcademyRank; // Omitted on accepted PR04 Junior records.
  readonly equipment?: ApprenticeEquipment | SeniorEquipment | WorkerEquipment; // Absent on Junior/Crafter.
  readonly rawStock?: readonly StockEntry[]; // PR12 bounded raw ingredients.
  readonly startingParts?: readonly Component[]; // PR08 conserved pre-existing liquid.
  readonly premixBottles?: readonly PremixBottleDefinition[]; // PR10 sealed bottle source data, no witness paths.
  readonly id: string;
  readonly index: number;
  readonly kind: AcademyKind;
  readonly title: string;
  readonly customer: string;
  readonly prompt: string;
  readonly parts: readonly RatioPart[];
  readonly targetTicks: number;
  readonly starterLevel: number;
  readonly starterLine: string;
}
const INPUT: readonly unknown[] = [
  {
    id: "tutorial", index: 0, kind: "tutorial", title: "Pip's First Potion",
    customer: "A mouse who hears everything except the dinner bell",
    prompt: "Follow Pip's introduction to parts and exact measures.",
    parts: [{ ingredientId: ACADEMY_A, parts: 2 }, { ingredientId: ACADEMY_B, parts: 3 }],
    targetTicks: 10, starterLevel: 4,
    starterLine: "Pip: A different potion at 1:5, total 18 mL, would need 3 and 15 mL. Try this one yourself!",
  },
  {
    id: "junior-1", index: 1, kind: "challenge", title: "The Humming Hedgehog",
    customer: "A hedgehog tuning a very small orchestra",
    prompt: "A beginner's two-part recipe. Make exactly the order shown.",
    parts: [{ ingredientId: ACADEMY_A, parts: 1 }, { ingredientId: ACADEMY_B, parts: 2 }],
    targetTicks: 12, starterLevel: 3,
    starterLine: "Pip: Add the parts, divide the order total, then measure each share.",
  },
  {
    id: "junior-2", index: 2, kind: "challenge", title: "The Midnight Moth",
    customer: "A moth with one eye on the moon and one on the lantern",
    prompt: "A different equivalent ratio: measure carefully.",
    parts: [{ ingredientId: ACADEMY_A, parts: 3 }, { ingredientId: ACADEMY_B, parts: 2 }],
    targetTicks: 10, starterLevel: 2,
    starterLine: "Pip: Check the names above the ratio before reaching for the scoop.",
  },
  {
    id: "junior-3", index: 3, kind: "challenge", title: "The Backwards Badger",
    customer: "A badger who insists everything is written backwards",
    prompt: "The ingredient order is reversed. Follow the names, not the jar positions.",
    parts: [{ ingredientId: ACADEMY_B, parts: 3 }, { ingredientId: ACADEMY_A, parts: 1 }],
    targetTicks: 12, starterLevel: 1,
    starterLine: "Pip: In a ratio, order matters.",
  },
  {
    id: "junior-4", index: 4, kind: "challenge", title: "The Giant's Teacup",
    customer: "A giant with a teacup the size of a thimble",
    prompt: "A recipe written using equivalent ratio parts.",
    parts: [{ ingredientId: ACADEMY_A, parts: 4 }, { ingredientId: ACADEMY_B, parts: 10 }],
    targetTicks: 14, starterLevel: 0,
    starterLine: "Pip is available if you need help.",
  },
  {
    id: "junior-5", index: 5, kind: "challenge", title: "The Invisible Violin",
    customer: "A musician whose violin disappears on Tuesdays",
    prompt: "Work independently with an unfamiliar combination of parts.",
    parts: [{ ingredientId: ACADEMY_A, parts: 3 }, { ingredientId: ACADEMY_B, parts: 4 }],
    targetTicks: 14, starterLevel: 0,
    starterLine: "Pip is available if you need help.",
  },
  {
    id: "junior-6", index: 6, kind: "challenge", title: "The Grand Cauldron",
    customer: "A goblin judge with a magnificent silver monocle",
    prompt: "Your first independent Junior Crafter assessment.",
    parts: [{ ingredientId: ACADEMY_A, parts: 5 }, { ingredientId: ACADEMY_B, parts: 2 }],
    targetTicks: 14, starterLevel: 0,
    starterLine: "Pip is available if you need help.",
  },
];

function hasFields(raw: Record<string, unknown>, expected: readonly string[]): boolean {
  return Object.keys(raw).length === expected.length &&
    expected.every((key) => Object.hasOwn(raw, key));
}
function shortLabel(raw: unknown): raw is string {
  return typeof raw === "string" && raw.trim() === raw && raw.length > 0 && raw.length <= 140;
}
export function validateAcademyEncounter(raw: unknown): Result<AcademyEncounter> {
  if (!isRecord(raw) || !hasFields(raw, [
    "id", "index", "kind", "title", "customer", "prompt", "parts",
    "targetTicks", "starterLevel", "starterLine",
  ]) || !isId(raw.id) || !Number.isSafeInteger(raw.index) ||
    (raw.kind !== "tutorial" && raw.kind !== "challenge") ||
    !shortLabel(raw.title) || !shortLabel(raw.customer) || !shortLabel(raw.prompt) ||
    !shortLabel(raw.starterLine) || !Number.isSafeInteger(raw.starterLevel) ||
    (raw.starterLevel as number) < 0 || (raw.starterLevel as number) > 4 ||
    !isTicks(raw.targetTicks, false)) {
    return failure("MALFORMED", "Academy encounter fields, quantities or labels are invalid.");
  }
  if (!Array.isArray(raw.parts) || raw.parts.length !== 2 ||
    raw.parts.some((part: unknown) => !isRecord(part) ||
      !hasFields(part, ["ingredientId", "parts"]) ||
      (part.ingredientId !== ACADEMY_A && part.ingredientId !== ACADEMY_B) ||
      !isTicks(part.parts, false) || part.parts > 20)) {
    return failure("MALFORMED", "Junior Crafter recipes must use two positive named parts.");
  }
  const ratio = canonicalRatio("ml", raw.parts);
  if (!ratio.ok) return ratio;
  const shared = exactShare(ratio.value, raw.targetTicks);
  if (!shared.ok) return shared;
  if (shared.value.totalTicks > 30 ||
    shared.value.components.some((item) => item.ticks > 20)) {
    return failure("UNATTAINABLE", "Academy order exceeds the physical bench capacity.");
  }
  return success(Object.freeze({
    id: raw.id, index: raw.index as number, kind: raw.kind,
    title: raw.title, customer: raw.customer, prompt: raw.prompt,
    parts: Object.freeze(raw.parts.map((p: RatioPart) =>
      Object.freeze({ ingredientId: p.ingredientId, parts: p.parts }))),
    targetTicks: raw.targetTicks, starterLevel: raw.starterLevel as number,
    starterLine: raw.starterLine,
  }));
}
export function validateAcademyCollection(raw: unknown): Result<readonly AcademyEncounter[]> {
  if (!Array.isArray(raw) || raw.length !== 7) {
    return failure("MALFORMED", "Junior Crafter needs one tutorial and six challenges.");
  }
  const result: AcademyEncounter[] = [];
  const ids = new Set<string>();
  const ratioKeys = new Set<string>();
  for (let index = 0; index < raw.length; index++) {
    const valid = validateAcademyEncounter(raw[index]);
    if (!valid.ok) return valid;
    const item = valid.value;
    if (item.index !== index || item.kind !== (index === 0 ? "tutorial" : "challenge")) {
      return failure("MALFORMED", "Encounter indices and tutorial/challenge types must be ordered.");
    }
    if (ids.has(item.id)) return failure("DUPLICATE_ID", "Academy encounter IDs must be unique.");
    ids.add(item.id);
    const ratio = canonicalRatio("ml", item.parts);
    if (!ratio.ok) return ratio;
    if (ratioKeys.has(ratio.value.key)) {
      return failure("AMBIGUOUS_RECIPE", "Two Junior Crafter encounters have indistinguishable recipes.");
    }
    ratioKeys.add(ratio.value.key);
    result.push(item);
  }
  if (result[0]?.starterLevel !== 4 ||
    result.slice(1).some((item, index) => item.starterLevel > (result[index]?.starterLevel ?? -1))) {
    return failure("MALFORMED", "Automatic Pip scaffolding must fade rather than intensify.");
  }
  return success(Object.freeze(result));
}
function authoredData(): readonly AcademyEncounter[] {
  const valid = validateAcademyCollection(INPUT);
  if (!valid.ok) throw new Error("Invalid Academy data: " + valid.error.message);
  return valid.value;
}
export const ACADEMY_ENCOUNTERS = authoredData();
/**
 * PR05 authoring for the second rank. No student answer amounts or witness
 * action sequences are authored in this runtime module.
 */
const CRAFTER_INPUT: readonly unknown[] = [
  {
    rank: "crafter", id: "crafter-tutorial", index: 0, kind: "tutorial",
    title: "The Threefold Spark", customer: "A tiny dragon preparing its first birthday lanterns",
    prompt: "Three ingredients, three part counts. Work out each share before measuring.",
    parts: [
      { ingredientId: ACADEMY_A, parts: 1 }, { ingredientId: ACADEMY_B, parts: 2 },
      { ingredientId: ACADEMY_C, parts: 3 },
    ], targetTicks: 12, starterLevel: 4,
    starterLine: "Pip: For a DIFFERENT 1:1:2 potion with 16 mL total, four parts mean 4, 4 and 8 mL. Your threefold order is different.",
  },
  {
    rank: "crafter", id: "crafter-1", index: 1, kind: "challenge",
    title: "Clockwork Kettle", customer: "A clockmaker whose teapot rings every thirteen minutes",
    prompt: "Share three exact liquid portions into the requested ratio.",
    parts: [
      { ingredientId: ACADEMY_A, parts: 2 }, { ingredientId: ACADEMY_B, parts: 1 },
      { ingredientId: ACADEMY_C, parts: 3 },
    ], targetTicks: 12, starterLevel: 3,
    starterLine: "Pip: Three ingredients means adding all three part counts first.",
  },
  {
    rank: "crafter", id: "crafter-2", index: 2, kind: "challenge",
    title: "Moonlit Library", customer: "An owl librarian who has misplaced the letter Q",
    prompt: "Keep the ingredient order shown in the recipe book.",
    parts: [
      { ingredientId: ACADEMY_A, parts: 3 }, { ingredientId: ACADEMY_B, parts: 2 },
      { ingredientId: ACADEMY_C, parts: 1 },
    ], targetTicks: 12, starterLevel: 2,
    starterLine: "Pip: Read the named parts carefully; the jar positions are not the ratio.",
  },
  {
    rank: "crafter", id: "crafter-3", index: 3, kind: "challenge",
    title: "Raven's Reversal", customer: "A raven who reads spellbooks from the back cover",
    prompt: "The names have changed order! Keep their matching parts together.",
    parts: [
      { ingredientId: ACADEMY_C, parts: 2 }, { ingredientId: ACADEMY_A, parts: 3 },
      { ingredientId: ACADEMY_B, parts: 1 },
    ], targetTicks: 18, starterLevel: 1,
    starterLine: "Pip: Keep the same order as the labels on this scroll.",
  },
  {
    rank: "crafter", id: "crafter-4", index: 4, kind: "challenge",
    title: "Equivalent Eclipse", customer: "A shy astronomer who collects bottled eclipses",
    prompt: "This ratio has a common factor. Equivalent parts still count.",
    parts: [
      { ingredientId: ACADEMY_A, parts: 4 }, { ingredientId: ACADEMY_B, parts: 6 },
      { ingredientId: ACADEMY_C, parts: 2 },
    ], targetTicks: 24, starterLevel: 0,
    starterLine: "Pip is available if you need help.",
  },
  {
    rank: "crafter", id: "crafter-5", index: 5, kind: "challenge",
    title: "The Singing Sphinx", customer: "A sphinx whose riddles always rhyme",
    prompt: "Independent three-part sharing; no fixed order of pours.",
    parts: [
      { ingredientId: ACADEMY_A, parts: 1 }, { ingredientId: ACADEMY_C, parts: 4 },
      { ingredientId: ACADEMY_B, parts: 2 },
    ], targetTicks: 21, starterLevel: 0,
    starterLine: "Pip is available if you need help.",
  },
  {
    rank: "crafter", id: "crafter-6", index: 6, kind: "challenge",
    title: "The Triple Triumph", customer: "A goblin examiner with three silver spoons",
    prompt: "A full Crafter assessment: share, measure and serve unaided.",
    parts: [
      { ingredientId: ACADEMY_B, parts: 5 }, { ingredientId: ACADEMY_C, parts: 2 },
      { ingredientId: ACADEMY_A, parts: 3 },
    ], targetTicks: 20, starterLevel: 0,
    starterLine: "Pip is available if you need help.",
  },
];

export interface CrafterEncounter extends AcademyEncounter {
  readonly rank: "crafter";
}
/** Strict schema prevents accidental witness fields reaching the browser. */
export function validateCrafterEncounter(raw: unknown): Result<CrafterEncounter> {
  if (!isRecord(raw) || !hasFields(raw, [
    "rank", "id", "index", "kind", "title", "customer", "prompt", "parts",
    "targetTicks", "starterLevel", "starterLine",
  ]) || raw.rank !== "crafter" || !isId(raw.id) ||
    !raw.id.startsWith("crafter-") || !Number.isSafeInteger(raw.index) ||
    (raw.kind !== "tutorial" && raw.kind !== "challenge") ||
    !shortLabel(raw.title) || !shortLabel(raw.customer) || !shortLabel(raw.prompt) ||
    !shortLabel(raw.starterLine) || !Number.isSafeInteger(raw.starterLevel) ||
    (raw.starterLevel as number) < 0 || (raw.starterLevel as number) > 4 ||
    !isTicks(raw.targetTicks, false)) {
    return failure("MALFORMED", "Crafter authoring fields, units or labels are invalid.");
  }
  if (!Array.isArray(raw.parts) || raw.parts.length !== 3 ||
    raw.parts.some((part: unknown) => !isRecord(part) ||
      !hasFields(part, ["ingredientId", "parts"]) ||
      ![ACADEMY_A, ACADEMY_B, ACADEMY_C].includes(String(part.ingredientId)) ||
      !isTicks(part.parts, false) || part.parts > 20)) {
    return failure("MALFORMED", "Crafter orders need three positive named ingredient parts.");
  }
  const ids = new Set(raw.parts.map((p: RatioPart) => p.ingredientId));
  if (ids.size !== 3 || ![ACADEMY_A, ACADEMY_B, ACADEMY_C].every((id) => ids.has(id))) {
    return failure("DUPLICATE_ID", "Each of the three ingredients must occur exactly once.");
  }
  const ratio = canonicalRatio("ml", raw.parts);
  if (!ratio.ok) return ratio;
  const shared = exactShare(ratio.value, raw.targetTicks);
  if (!shared.ok) return shared;
  if (shared.value.totalTicks > 30 ||
    shared.value.components.length !== 3 ||
    shared.value.components.some((component) => component.ticks > 20)) {
    return failure("UNATTAINABLE", "Crafter order exceeds the legal physical jar stock or volume.");
  }
  return success(Object.freeze({
    rank: "crafter", id: raw.id, index: raw.index as number,
    kind: raw.kind, title: raw.title, customer: raw.customer,
    prompt: raw.prompt, targetTicks: raw.targetTicks,
    starterLevel: raw.starterLevel as number, starterLine: raw.starterLine,
    parts: Object.freeze(raw.parts.map((p: RatioPart) =>
      Object.freeze({ ingredientId: p.ingredientId, parts: p.parts }))),
  }));
}
export function validateCrafterCollection(raw: unknown): Result<readonly CrafterEncounter[]> {
  if (!Array.isArray(raw) || raw.length !== 7) {
    return failure("MALFORMED", "Crafter requires one tutorial and six independent challenges.");
  }
  const list: CrafterEncounter[] = [];
  const ids = new Set<string>();
  const ratioKeys = new Set<string>();
  for (let index = 0; index < raw.length; index++) {
    const valid = validateCrafterEncounter(raw[index]);
    if (!valid.ok) return valid;
    const item = valid.value;
    if (item.index !== index || item.kind !== (index === 0 ? "tutorial" : "challenge")) {
      return failure("MALFORMED", "Crafter encounter indices and types must be ordered.");
    }
    if (ids.has(item.id)) return failure("DUPLICATE_ID", "Crafter encounter IDs must be unique.");
    ids.add(item.id);
    const canon = canonicalRatio("ml", item.parts);
    if (!canon.ok) return canon;
    if (ratioKeys.has(canon.value.key)) return failure("AMBIGUOUS_RECIPE", "Two Crafter recipes are canonically identical.");
    ratioKeys.add(canon.value.key);
    list.push(item);
  }
  if (list[0]?.starterLevel !== 4 ||
    list.slice(1).some((item, i) => item.starterLevel > (list[i]?.starterLevel ?? -1))) {
    return failure("MALFORMED", "Crafter starter support must gradually fade.");
  }
  return success(Object.freeze(list));
}
const validatedCrafter = validateCrafterCollection(CRAFTER_INPUT);
if (!validatedCrafter.ok) throw new Error("Invalid PR05 Crafter encounters: " + validatedCrafter.error.message);
export const CRAFTER_ENCOUNTERS = validatedCrafter.value;

/**
 * PR06: A is supplied only as two sealed 1 mL ampoules (2 mL/pair).
 * B is dispensed using a labelled 3 mL scoop; later exercises provide
 * an optional 2 mL scoop. A NEVER receives a 1 mL dropper or a scoop.
 * The returned equipment config is the exact PR02 domain tool set.
 */
const PAIR_TOOL: ToolSpec = Object.freeze({
  id: "pair", dimensionId: "ml", incrementTicks: 2,
  allowedIngredientIds: Object.freeze([ACADEMY_A]),
});
const THREE_SCOOP: ToolSpec = Object.freeze({
  id: "scoop3", dimensionId: "ml", incrementTicks: 3,
  allowedIngredientIds: Object.freeze([ACADEMY_B]),
});
const TWO_SCOOP: ToolSpec = Object.freeze({
  id: "scoop", dimensionId: "ml", incrementTicks: 2,
  allowedIngredientIds: Object.freeze([ACADEMY_B]),
});
const PAIRED_THREE: readonly ToolSpec[] = Object.freeze([PAIR_TOOL, THREE_SCOOP]);
const PAIRED_MIXED: readonly ToolSpec[] = Object.freeze([PAIR_TOOL, THREE_SCOOP, TWO_SCOOP]);
export function apprenticeEquipment(profile: ApprenticeEquipment): readonly ToolSpec[] {
  if (profile !== "paired-three" && profile !== "paired-mixed") {
    throw new Error("Unrecognised Apprentice tool profile.");
  }
  return profile === "paired-three" ? PAIRED_THREE : PAIRED_MIXED;
}
/**
 * NO target component amounts or witness sequences belong in this module.
 * Constructive paths appear ONLY in tests/fixtures/apprentice-witnesses.ts.
 */
const APPRENTICE_INPUT: readonly unknown[] = [
  {
    rank: "apprentice", equipment: "paired-three",
    id: "apprentice-tutorial", index: 0, kind: "tutorial",
    title: "The Double-and-Triple Lesson",
    customer: "A clockwork dormouse whose socks come in inseparable pairs",
    prompt: "The pair rack dispenses two 1 mL ampoules together. Echo Jelly needs whole 3 mL scoops.",
    parts: [{ ingredientId: ACADEMY_A, parts: 1 }, { ingredientId: ACADEMY_B, parts: 3 }],
    targetTicks: 8, starterLevel: 4,
    starterLine: "Pip: A pair gives 2 mL; a deep scoop gives 3 mL. A DIFFERENT 4:9 order of 26 mL could use 8 and 18 mL. Now solve this one.",
  },
  {
    rank: "apprentice", equipment: "paired-three",
    id: "apprentice-1", index: 1, kind: "challenge",
    title: "The Twin-Tailed Newt",
    customer: "A newt whose twin tails must be polished together",
    prompt: "A paired ingredient cannot be split. Measure the specified full-size potion.",
    parts: [{ ingredientId: ACADEMY_A, parts: 1 }, { ingredientId: ACADEMY_B, parts: 6 }],
    targetTicks: 14, starterLevel: 3,
    starterLine: "Pip: Solve the proportions first, then check they can be made with pairs and full scoops.",
  },
  {
    rank: "apprentice", equipment: "paired-mixed",
    id: "apprentice-2", index: 2, kind: "challenge",
    title: "The Copper Canary",
    customer: "A canary making tiny brass bells for its friends",
    prompt: "Two Echo Jelly scoops are available. Choose any legal combination.",
    parts: [{ ingredientId: ACADEMY_B, parts: 3 }, { ingredientId: ACADEMY_A, parts: 2 }],
    targetTicks: 10, starterLevel: 2,
    starterLine: "Pip: A 2 mL scoop and a 3 mL scoop are both available for Echo Jelly; the pairs remain sealed.",
  },
  {
    rank: "apprentice", equipment: "paired-three",
    id: "apprentice-3", index: 3, kind: "challenge",
    title: "The Upside-Down Aurochs",
    customer: "An aurochs who insists the potion names be written backwards",
    prompt: "The ingredient order is reversed, but the paired dispenser still serves only its own jar.",
    parts: [{ ingredientId: ACADEMY_B, parts: 3 }, { ingredientId: ACADEMY_A, parts: 4 }],
    targetTicks: 14, starterLevel: 1,
    starterLine: "Pip: The ratio's labels matter more than the positions of the jars.",
  },
  {
    rank: "apprentice", equipment: "paired-mixed",
    id: "apprentice-4", index: 4, kind: "challenge",
    title: "The Unsplit Paradox",
    customer: "A bookbinder whose enchanted bookmarks come in twos",
    prompt: "The 3 mL scoop cannot make every quantity; select a legal alternative tool when needed.",
    parts: [{ ingredientId: ACADEMY_A, parts: 3 }, { ingredientId: ACADEMY_B, parts: 1 }],
    targetTicks: 8, starterLevel: 0,
    starterLine: "Pip is available if you need help.",
  },
  {
    rank: "apprentice", equipment: "paired-three",
    id: "apprentice-5", index: 5, kind: "challenge",
    title: "The Enchanted Pair Parade",
    customer: "A pixie parade marshal with a collection of identical gloves",
    prompt: "Make the full measured order without splitting a single pair.",
    parts: [{ ingredientId: ACADEMY_B, parts: 6 }, { ingredientId: ACADEMY_A, parts: 5 }],
    targetTicks: 22, starterLevel: 0,
    starterLine: "Pip is available if you need help.",
  },
  {
    rank: "apprentice", equipment: "paired-mixed",
    id: "apprentice-6", index: 6, kind: "challenge",
    title: "The Apprentice's Brass Medal",
    customer: "A goblin examiner clutching an extremely shiny medal",
    prompt: "An unreduced ratio and mixed scoop choices. Work independently.",
    parts: [{ ingredientId: ACADEMY_A, parts: 10 }, { ingredientId: ACADEMY_B, parts: 6 }],
    targetTicks: 16, starterLevel: 0,
    starterLine: "Pip is available if you need help.",
  },
];
export interface ApprenticeEncounter extends AcademyEncounter {
  readonly rank: "apprentice";
  readonly equipment: ApprenticeEquipment;
}
export function validateApprenticeEncounter(raw: unknown): Result<ApprenticeEncounter> {
  if (!isRecord(raw) || !hasFields(raw, [
    "rank", "equipment", "id", "index", "kind", "title", "customer", "prompt",
    "parts", "targetTicks", "starterLevel", "starterLine",
  ]) || raw.rank !== "apprentice" || !isId(raw.id) ||
    !raw.id.startsWith("apprentice-") || !Number.isSafeInteger(raw.index) ||
    (raw.kind !== "tutorial" && raw.kind !== "challenge") ||
    (raw.equipment !== "paired-three" && raw.equipment !== "paired-mixed") ||
    !shortLabel(raw.title) || !shortLabel(raw.customer) ||
    !shortLabel(raw.prompt) || !shortLabel(raw.starterLine) ||
    !Number.isSafeInteger(raw.starterLevel) ||
    (raw.starterLevel as number) < 0 || (raw.starterLevel as number) > 4 ||
    !isTicks(raw.targetTicks, false)) {
    return failure("MALFORMED", "Apprentice authoring fields, restrictions or amounts are invalid.");
  }
  if (!Array.isArray(raw.parts) || raw.parts.length !== 2 ||
    raw.parts.some((p: unknown) => !isRecord(p) ||
      !hasFields(p, ["ingredientId", "parts"]) ||
      (p.ingredientId !== ACADEMY_A && p.ingredientId !== ACADEMY_B) ||
      !isTicks(p.parts, false) || p.parts > 20)) {
    return failure("MALFORMED", "Apprentice recipes require two positive named liquid parts.");
  }
  if (new Set(raw.parts.map((p: RatioPart) => p.ingredientId)).size !== 2) {
    return failure("DUPLICATE_ID", "Each restricted ingredient must occur only once.");
  }
  const ratio = canonicalRatio("ml", raw.parts);
  if (!ratio.ok) return ratio;
  const shared = exactShare(ratio.value, raw.targetTicks);
  if (!shared.ok) return shared;
  if (shared.value.totalTicks > 30 ||
    shared.value.components.some((entry) => entry.ticks > 20)) {
    return failure("UNATTAINABLE", "Apprentice order exceeds the total or ingredient stock.");
  }
  const equipment = raw.equipment as ApprenticeEquipment;
  // PR02 shortest-residue constructive search (not a gcd-only shortcut):
  // with 2 mL and 3 mL tools, 1 mL remains impossible despite gcd=1.
  const tools = apprenticeEquipment(equipment);
  for (const component of shared.value.components) {
    const plan = planToolUses(component.ticks, tools, component.ingredientId);
    if (!plan.ok) return plan;
    const assembled = plan.value.reduce((sum, item) => {
      const tool = tools.find((t) => t.id === item.toolId)!;
      return sum + item.uses * tool.incrementTicks;
    }, 0);
    if (assembled !== component.ticks) {
      return failure("UNATTAINABLE", "Tool plan could not construct the exact requested amount.");
    }
  }
  return success(Object.freeze({
    rank: "apprentice", equipment, id: raw.id, index: raw.index as number,
    kind: raw.kind, title: raw.title, customer: raw.customer,
    prompt: raw.prompt, targetTicks: raw.targetTicks,
    starterLevel: raw.starterLevel as number, starterLine: raw.starterLine,
    parts: Object.freeze(raw.parts.map((p: RatioPart) =>
      Object.freeze({ ingredientId: p.ingredientId, parts: p.parts }))),
  }));
}
export function validateApprenticeCollection(raw: unknown): Result<readonly ApprenticeEncounter[]> {
  if (!Array.isArray(raw) || raw.length !== 7) {
    return failure("MALFORMED", "Apprentice requires one tutorial and six independent challenges.");
  }
  const list: ApprenticeEncounter[] = [];
  const ids = new Set<string>();
  const keys = new Set<string>();
  for (let index = 0; index < raw.length; index++) {
    const checked = validateApprenticeEncounter(raw[index]);
    if (!checked.ok) return checked;
    const item = checked.value;
    if (item.index !== index ||
      item.kind !== (index === 0 ? "tutorial" : "challenge")) {
      return failure("MALFORMED", "Apprentice indices and types must be ordered.");
    }
    if (ids.has(item.id)) return failure("DUPLICATE_ID", "Duplicate Apprentice lesson ID.");
    ids.add(item.id);
    const ratio = canonicalRatio("ml", item.parts);
    if (!ratio.ok) return ratio;
    if (keys.has(ratio.value.key)) {
      return failure("AMBIGUOUS_RECIPE", "Two Apprentice recipes have indistinguishable ratios.");
    }
    keys.add(ratio.value.key);
    list.push(item);
  }
  if (list[0]?.starterLevel !== 4 ||
    list.slice(1).some((item, i) => item.starterLevel > (list[i]?.starterLevel ?? -1))) {
    return failure("MALFORMED", "Apprentice starter guidance must fade.");
  }
  return success(Object.freeze(list));
}
const validatedApprentice = validateApprenticeCollection(APPRENTICE_INPUT);
if (!validatedApprentice.ok) {
  throw new Error("Invalid PR06 Apprentice data: " + validatedApprentice.error.message);
}
export const APPRENTICE_ENCOUNTERS = validatedApprentice.value;


/**
 * PR07: the same PR06 2 mL paired ampoules and Echo Jelly scoops are
 * used with an original, exactly 4 mL Starfall press. Optional 2 mL
 * scoops remain isolated by ingredient, never a shared unrestricted tool.
 */
const STAR_PRESS: ToolSpec = Object.freeze({
  id: "press4", dimensionId: "ml", incrementTicks: 4,
  allowedIngredientIds: Object.freeze([ACADEMY_C]),
});
const STAR_SPOON: ToolSpec = Object.freeze({
  id: "star-spoon", dimensionId: "ml", incrementTicks: 2,
  allowedIngredientIds: Object.freeze([ACADEMY_C]),
});
const TRIPLE_PRESS: readonly ToolSpec[] = Object.freeze([PAIR_TOOL, THREE_SCOOP, STAR_PRESS]);
const TRIPLE_ECHO: readonly ToolSpec[] = Object.freeze([PAIR_TOOL, THREE_SCOOP, TWO_SCOOP, STAR_PRESS]);
const TRIPLE_MIXED: readonly ToolSpec[] = Object.freeze([PAIR_TOOL, THREE_SCOOP, TWO_SCOOP, STAR_PRESS, STAR_SPOON]);
export function seniorEquipment(profile: SeniorEquipment): readonly ToolSpec[] {
  switch (profile) {
    case "triple-press": return TRIPLE_PRESS;
    case "triple-echo": return TRIPLE_ECHO;
    case "triple-mixed": return TRIPLE_MIXED;
    default: throw new Error("Unknown Senior Apprentice equipment profile.");
  }
}
/**
 * Authoring contains only the order, equipment, and optional general
 * support. No answer amounts, intended presses or witness paths are
 * imported into the running game.
 */
const SENIOR_INPUT: readonly unknown[] = [
  {
    rank: "senior-apprentice", equipment: "triple-press",
    id: "senior-tutorial", index: 0, kind: "tutorial",
    title: "Pip's Three-Tool Lesson",
    customer: "A sleepy griffin collecting matching thimbles",
    prompt: "Three jars, three restrictions: intact pairs, a 3 mL scoop and a 4 mL Starfall press.",
    parts: [{ ingredientId: ACADEMY_A, parts: 2 }, { ingredientId: ACADEMY_B, parts: 3 }, { ingredientId: ACADEMY_C, parts: 4 }],
    targetTicks: 9, starterLevel: 4,
    starterLine: "Pip: Count all three ratio parts. Check whole pairs, whole 3 mL scoops and complete 4 mL presses before pouring.",
  },
  {
    rank: "senior-apprentice", equipment: "triple-press",
    id: "senior-1", index: 1, kind: "challenge",
    title: "The Brass Beetle",
    customer: "A beetle whose tiny clock has three hands",
    prompt: "Only whole pairs, deep scoops and four-millilitre presses are permitted.",
    parts: [{ ingredientId: ACADEMY_A, parts: 2 }, { ingredientId: ACADEMY_B, parts: 3 }, { ingredientId: ACADEMY_C, parts: 2 }],
    targetTicks: 14, starterLevel: 3,
    starterLine: "Pip: Scale each named share, then test every ingredient against its own physical measure.",
  },
  {
    rank: "senior-apprentice", equipment: "triple-mixed",
    id: "senior-2", index: 2, kind: "challenge",
    title: "The Sapphire Newt",
    customer: "A newt with a surprisingly shiny little hat",
    prompt: "Alternative scoops and spoons are unlocked for the two liquid jars.",
    parts: [{ ingredientId: ACADEMY_B, parts: 5 }, { ingredientId: ACADEMY_C, parts: 8 }, { ingredientId: ACADEMY_A, parts: 4 }],
    targetTicks: 17, starterLevel: 2,
    starterLine: "Pip: A share may need different legal tools; no pair can ever be split.",
  },
  {
    rank: "senior-apprentice", equipment: "triple-press",
    id: "senior-3", index: 3, kind: "challenge",
    title: "The Mirrored Manticore",
    customer: "A manticore reading the potion list in a mirror",
    prompt: "The recipe starts with Starfall Syrup rather than the first jar on the shelf.",
    parts: [{ ingredientId: ACADEMY_C, parts: 8 }, { ingredientId: ACADEMY_A, parts: 6 }, { ingredientId: ACADEMY_B, parts: 3 }],
    targetTicks: 17, starterLevel: 1,
    starterLine: "Pip: Work from labelled ratio parts, not from the left-to-right order of the jars.",
  },
  {
    rank: "senior-apprentice", equipment: "triple-echo",
    id: "senior-4", index: 4, kind: "challenge",
    title: "The Clockwork Cormorant",
    customer: "A cormorant with a brass key behind one ear",
    prompt: "The 2 mL scoop is legal for Echo Jelly only; Starfall still needs the press.",
    parts: [{ ingredientId: ACADEMY_A, parts: 2 }, { ingredientId: ACADEMY_B, parts: 3 }, { ingredientId: ACADEMY_C, parts: 6 }],
    targetTicks: 22, starterLevel: 0,
    starterLine: "Pip is available if you need help.",
  },
  {
    rank: "senior-apprentice", equipment: "triple-mixed",
    id: "senior-5", index: 5, kind: "challenge",
    title: "The Velvet Vortex",
    customer: "A storm sprite with a fondness for striped hats",
    prompt: "Two alternative measures for Echo and Starfall. Use only full legal increments.",
    parts: [{ ingredientId: ACADEMY_C, parts: 6 }, { ingredientId: ACADEMY_B, parts: 7 }, { ingredientId: ACADEMY_A, parts: 8 }],
    targetTicks: 21, starterLevel: 0,
    starterLine: "Pip is available if you need help.",
  },
  {
    rank: "senior-apprentice", equipment: "triple-press",
    id: "senior-6", index: 6, kind: "challenge",
    title: "The Senior's Amber Seal",
    customer: "An owl examiner carrying a very official scroll",
    prompt: "The ratio has not been simplified. Find exact shares before touching the tools.",
    parts: [{ ingredientId: ACADEMY_A, parts: 10 }, { ingredientId: ACADEMY_B, parts: 6 }, { ingredientId: ACADEMY_C, parts: 8 }],
    targetTicks: 24, starterLevel: 0,
    starterLine: "Pip is available if you need help.",
  },
];
export interface SeniorEncounter extends AcademyEncounter {
  readonly rank: "senior-apprentice";
  readonly equipment: SeniorEquipment;
}
export function validateSeniorEncounter(raw: unknown): Result<SeniorEncounter> {
  if (!isRecord(raw) || !hasFields(raw, [
    "rank", "equipment", "id", "index", "kind", "title", "customer", "prompt",
    "parts", "targetTicks", "starterLevel", "starterLine",
  ]) || raw.rank !== "senior-apprentice" || !isId(raw.id) ||
    !raw.id.startsWith("senior-") || !Number.isSafeInteger(raw.index) ||
    (raw.kind !== "tutorial" && raw.kind !== "challenge") ||
    (raw.equipment !== "triple-press" && raw.equipment !== "triple-echo" &&
     raw.equipment !== "triple-mixed") ||
    !shortLabel(raw.title) || !shortLabel(raw.customer) ||
    !shortLabel(raw.prompt) || !shortLabel(raw.starterLine) ||
    !Number.isSafeInteger(raw.starterLevel) ||
    (raw.starterLevel as number) < 0 || (raw.starterLevel as number) > 4 ||
    !isTicks(raw.targetTicks, false)) {
    return failure("MALFORMED", "Senior Apprentice authoring, restrictions or volume are invalid.");
  }
  if (!Array.isArray(raw.parts) || raw.parts.length !== 3 ||
    raw.parts.some((p: unknown) => !isRecord(p) ||
      !hasFields(p, ["ingredientId", "parts"]) ||
      (p.ingredientId !== ACADEMY_A && p.ingredientId !== ACADEMY_B && p.ingredientId !== ACADEMY_C) ||
      !isTicks(p.parts, false) || p.parts > 20)) {
    return failure("MALFORMED", "Senior Apprentice requires three positive named mL recipe parts.");
  }
  if (new Set(raw.parts.map((p: RatioPart) => p.ingredientId)).size !== 3) {
    return failure("DUPLICATE_ID", "Every Senior ingredient must appear exactly once.");
  }
  const canon = canonicalRatio("ml", raw.parts);
  if (!canon.ok) return canon;
  const exact = exactShare(canon.value, raw.targetTicks);
  if (!exact.ok) return exact;
  if (exact.value.totalTicks > 30 ||
    exact.value.components.some((entry) => entry.ticks > 20)) {
    return failure("UNATTAINABLE", "Senior order exceeds cauldron or ingredient stock capacity.");
  }
  const tools = seniorEquipment(raw.equipment as SeniorEquipment);
  // Proof of actual discrete reachability per ingredient, not merely
  // divisible ratio parts or the gcd of an unrestricted tool palette.
  for (const component of exact.value.components) {
    const proof = planToolUses(component.ticks, tools, component.ingredientId);
    if (!proof.ok) return proof;
    const reconstructed = proof.value.reduce((sum, step) => {
      const tool = tools.find((t) => t.id === step.toolId)!;
      return sum + step.uses * tool.incrementTicks;
    }, 0);
    if (reconstructed !== component.ticks) {
      return failure("UNATTAINABLE", "Legal tool increments do not reconstruct this share.");
    }
  }
  return success(Object.freeze({
    rank: "senior-apprentice", equipment: raw.equipment as SeniorEquipment,
    id: raw.id, index: raw.index as number, kind: raw.kind, title: raw.title,
    customer: raw.customer, prompt: raw.prompt, targetTicks: raw.targetTicks,
    starterLevel: raw.starterLevel as number, starterLine: raw.starterLine,
    parts: Object.freeze(raw.parts.map((part: RatioPart) => Object.freeze({
      ingredientId: part.ingredientId, parts: part.parts,
    }))),
  }));
}
export function validateSeniorCollection(raw: unknown): Result<readonly SeniorEncounter[]> {
  if (!Array.isArray(raw) || raw.length !== 7) {
    return failure("MALFORMED", "Senior Apprentice needs one tutorial and six independent challenges.");
  }
  const accepted: SeniorEncounter[] = [];
  const ids = new Set<string>();
  const ratios = new Set<string>();
  for (let index = 0; index < raw.length; index++) {
    const checked = validateSeniorEncounter(raw[index]);
    if (!checked.ok) return checked;
    const spec = checked.value;
    if (spec.index !== index ||
      spec.kind !== (index === 0 ? "tutorial" : "challenge")) {
      return failure("MALFORMED", "Senior Apprentice index and type must be ordered.");
    }
    if (ids.has(spec.id)) return failure("DUPLICATE_ID", "Duplicate Senior Apprentice lesson ID.");
    ids.add(spec.id);
    const canon = canonicalRatio("ml", spec.parts);
    if (!canon.ok) return canon;
    if (ratios.has(canon.value.key)) {
      return failure("AMBIGUOUS_RECIPE", "Two Senior recipes have identical canonical ratios.");
    }
    ratios.add(canon.value.key);
    accepted.push(spec);
  }
  if (accepted[0]?.starterLevel !== 4 ||
    accepted.slice(1).some((item, i) => item.starterLevel > (accepted[i]?.starterLevel ?? -1))) {
    return failure("MALFORMED", "Senior Apprentice starter hints must gradually fade.");
  }
  return success(Object.freeze(accepted));
}
const validatedSenior = validateSeniorCollection(SENIOR_INPUT);
if (!validatedSenior.ok) throw new Error("Invalid PR07 Senior data: " + validatedSenior.error.message);
export const SENIOR_ENCOUNTERS = validatedSenior.value;


/**
 * PR08 Potion Worker. The known starting liquid is legitimate order
 * information, NOT a hidden target solution. No required-addition volumes
 * or intended tool paths are authored here; test witnesses live ONLY under
 * tests/fixtures/worker-witnesses.ts.
 */
const FINE_TOOLS: readonly ToolSpec[] = Object.freeze([
  Object.freeze({ id: "dropper", dimensionId: "ml", incrementTicks: 1,
    allowedIngredientIds: Object.freeze([]) }),
  Object.freeze({ id: "scoop", dimensionId: "ml", incrementTicks: 2,
    allowedIngredientIds: Object.freeze([]) }),
]);
export function workerEquipment(profile: WorkerEquipment): readonly ToolSpec[] {
  switch (profile) {
    case "fine": return FINE_TOOLS;
    case "paired": return apprenticeEquipment("paired-mixed");
    case "press": return seniorEquipment("triple-press");
    case "mixed": return seniorEquipment("triple-mixed");
    default: throw new Error("Unknown Potion Worker equipment profile.");
  }
}

const WORKER_INPUT: readonly unknown[] = [
  {
    "rank": "potion-worker",
    "equipment": "fine",
    "id": "worker-tutorial",
    "index": 0,
    "kind": "tutorial",
    "title": "Pip's Half-Finished Potion",
    "customer": "An apprentice badger with a cauldron already bubbling",
    "prompt": "The cauldron is already part-filled. Add only the missing liquid; do not discard what's there.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 2
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 3
      }
    ],
    "targetTicks": 10,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 2
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 2
      }
    ],
    "starterLevel": 4,
    "starterLine": "Pip: The cauldron's starting volumes cannot go backwards. Work out the final ratio first; then add without removing anything."
  },
  {
    "rank": "potion-worker",
    "equipment": "fine",
    "id": "worker-1",
    "index": 1,
    "kind": "challenge",
    "title": "The Muddy Moonmouse",
    "customer": "A mouse who accidentally brewed an uneven first batch",
    "prompt": "Keep every drop in the cauldron; adjust the mixture to the full order.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 1
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 2
      }
    ],
    "targetTicks": 12,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 1
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 3
      }
    ],
    "starterLevel": 3,
    "starterLine": "Pip: Compare the amounts already inside against the final three-part total; only add positive differences."
  },
  {
    "rank": "potion-worker",
    "equipment": "paired",
    "id": "worker-2",
    "index": 2,
    "kind": "challenge",
    "title": "The Two-and-Three Trick",
    "customer": "A copper kestrel with a five-millilitre problem",
    "prompt": "Echo's missing quantity looks awkward, but two different scoops can work together. No half pair.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 2
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 5
      }
    ],
    "targetTicks": 14,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 2
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 5
      }
    ],
    "starterLevel": 2,
    "starterLine": "Pip: An awkward missing amount may be made using a combination of complete permitted measures."
  },
  {
    "rank": "potion-worker",
    "equipment": "fine",
    "id": "worker-3",
    "index": 3,
    "kind": "challenge",
    "title": "The Reversed Rook",
    "customer": "A theatrical rook who reads the recipe backwards",
    "prompt": "The ratio names run Echo then Elephant. The cauldron's existing liquid must stay.",
    "parts": [
      {
        "ingredientId": "echo-jelly",
        "parts": 3
      },
      {
        "ingredientId": "elephant-breath",
        "parts": 1
      }
    ],
    "targetTicks": 12,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 1
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 5
      }
    ],
    "starterLevel": 1,
    "starterLine": "Pip: Watch the ingredient names before deciding which jar needs more."
  },
  {
    "rank": "potion-worker",
    "equipment": "press",
    "id": "worker-4",
    "index": 4,
    "kind": "challenge",
    "title": "The Starfall Clock",
    "customer": "A clockwork owl carrying a glowing partly filled cauldron",
    "prompt": "Three named ingredients are already present. Use whole pairs, deep scoops and Starfall presses.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 2
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 4
      }
    ],
    "targetTicks": 18,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 2
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "ticks": 4
      }
    ],
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help."
  },
  {
    "rank": "potion-worker",
    "equipment": "mixed",
    "id": "worker-5",
    "index": 5,
    "kind": "challenge",
    "title": "The Velvet Meteor",
    "customer": "A comet sprite with an inconvenient amount of Starfall Syrup",
    "prompt": "Find an exact add-only solution at maximum permitted total, using compatible tools.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 4
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 5
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 6
      }
    ],
    "targetTicks": 30,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 2
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 5
      },
      {
        "ingredientId": "starfall-syrup",
        "ticks": 6
      }
    ],
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help."
  },
  {
    "rank": "potion-worker",
    "equipment": "mixed",
    "id": "worker-6",
    "index": 6,
    "kind": "challenge",
    "title": "The Apothecary's Test",
    "customer": "A patient phoenix with a three-part order in reverse order",
    "prompt": "No ingredient can be removed. Use the exact final ratio and the legal tools for each jar.",
    "parts": [
      {
        "ingredientId": "starfall-syrup",
        "parts": 4
      },
      {
        "ingredientId": "elephant-breath",
        "parts": 3
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 5
      }
    ],
    "targetTicks": 24,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 4
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "ticks": 2
      }
    ],
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help."
  }
];

export interface WorkerEncounter extends AcademyEncounter {
  readonly rank: "potion-worker";
  readonly equipment: WorkerEquipment;
  readonly startingParts: readonly Component[];
}
export function validateWorkerEncounter(raw: unknown): Result<WorkerEncounter> {
  if (!isRecord(raw) || !hasFields(raw, [
    "rank", "equipment", "id", "index", "kind", "title", "customer", "prompt",
    "parts", "targetTicks", "startingParts", "starterLevel", "starterLine",
  ]) || raw.rank !== "potion-worker" || !isId(raw.id) ||
    !raw.id.startsWith("worker-") || !Number.isSafeInteger(raw.index) ||
    (raw.kind !== "tutorial" && raw.kind !== "challenge") ||
    (raw.equipment !== "fine" && raw.equipment !== "paired" &&
     raw.equipment !== "press" && raw.equipment !== "mixed") ||
    !shortLabel(raw.title) || !shortLabel(raw.customer) ||
    !shortLabel(raw.prompt) || !shortLabel(raw.starterLine) ||
    !Number.isSafeInteger(raw.starterLevel) ||
    (raw.starterLevel as number) < 0 || (raw.starterLevel as number) > 4 ||
    !isTicks(raw.targetTicks, false)) {
    return failure("MALFORMED", "Potion Worker authoring, tools or total are invalid.");
  }
  if (!Array.isArray(raw.parts) || raw.parts.length < 2 || raw.parts.length > 3 ||
    raw.parts.some((part: unknown) => !isRecord(part) ||
      !hasFields(part, ["ingredientId", "parts"]) ||
      (part.ingredientId !== ACADEMY_A && part.ingredientId !== ACADEMY_B &&
       part.ingredientId !== ACADEMY_C) ||
      !isTicks(part.parts, false) || part.parts > 20)) {
    return failure("MALFORMED", "Potion Worker requires two or three named positive mL parts.");
  }
  if (new Set(raw.parts.map((part: RatioPart) => part.ingredientId)).size !== raw.parts.length) {
    return failure("DUPLICATE_ID", "Each ratio ingredient may appear only once.");
  }
  if (!Array.isArray(raw.startingParts) || raw.startingParts.length === 0 ||
      raw.startingParts.length > raw.parts.length ||
      raw.startingParts.some((part: unknown) => !isRecord(part) ||
        !hasFields(part, ["ingredientId", "ticks"]) ||
        (part.ingredientId !== ACADEMY_A && part.ingredientId !== ACADEMY_B &&
         part.ingredientId !== ACADEMY_C) ||
        !isTicks(part.ticks, false) || part.ticks > 20)) {
    return failure("MALFORMED", "Starting potion must have nonempty positive mL components.");
  }
  const canonical = canonicalRatio("ml", raw.parts);
  if (!canonical.ok) return canonical;
  const desired = exactShare(canonical.value, raw.targetTicks);
  if (!desired.ok) return desired;
  if (desired.value.totalTicks > 30 ||
      desired.value.components.some((part) => part.ticks > 20)) {
    return failure("UNATTAINABLE", "Final potion exceeds the physical cauldron or stock capacity.");
  }
  const initial = createMixture("ml", raw.startingParts);
  if (!initial.ok) return initial;
  if (initial.value.components.some((part) =>
    !desired.value.components.some((target) => target.ingredientId === part.ingredientId))) {
    return failure("NEGATIVE_ADJUSTMENT", "Starting potion includes an ingredient that cannot be removed.");
  }
  const additions = requiredAdditions(initial.value, desired.value);
  if (!additions.ok) return additions; // Existing excess is mathematically irreversible.
  if (additions.value.totalTicks === 0 ||
      initial.value.totalTicks >= desired.value.totalTicks) {
    return failure("UNATTAINABLE", "The lesson must require at least one genuine addition.");
  }
  const tools = workerEquipment(raw.equipment as WorkerEquipment);
  for (const component of additions.value.components) {
    const legal = planToolUses(component.ticks, tools, component.ingredientId);
    if (!legal.ok) return legal;
    if (legal.value.reduce((total, action) => total + action.uses *
      tools.find((tool) => tool.id === action.toolId)!.incrementTicks, 0) !== component.ticks) {
      return failure("UNATTAINABLE", "The available equipment cannot construct the exact addition.");
    }
  }
  return success(Object.freeze({
    rank: "potion-worker", equipment: raw.equipment as WorkerEquipment,
    id: raw.id, index: raw.index as number, kind: raw.kind,
    title: raw.title, customer: raw.customer, prompt: raw.prompt,
    targetTicks: raw.targetTicks, starterLevel: raw.starterLevel as number,
    starterLine: raw.starterLine,
    parts: Object.freeze(raw.parts.map((part: RatioPart) =>
      Object.freeze({ ingredientId: part.ingredientId, parts: part.parts }))),
    startingParts: Object.freeze(initial.value.components.map((part) =>
      Object.freeze({ ingredientId: part.ingredientId, ticks: part.ticks }))),
  }));
}
export function validateWorkerCollection(raw: unknown): Result<readonly WorkerEncounter[]> {
  if (!Array.isArray(raw) || raw.length !== 7) {
    return failure("MALFORMED", "Potion Worker requires a tutorial and six independent adjustments.");
  }
  const ids = new Set<string>();
  const ratios = new Set<string>();
  const items: WorkerEncounter[] = [];
  for (let index = 0; index < raw.length; index++) {
    const valid = validateWorkerEncounter(raw[index]);
    if (!valid.ok) return valid;
    const item = valid.value;
    if (item.index !== index ||
        item.kind !== (index === 0 ? "tutorial" : "challenge")) {
      return failure("MALFORMED", "Potion Worker order/index is invalid.");
    }
    if (ids.has(item.id)) return failure("DUPLICATE_ID", "Duplicate Potion Worker lesson ID.");
    ids.add(item.id);
    const canonical = canonicalRatio("ml", item.parts);
    if (!canonical.ok) return canonical;
    if (ratios.has(canonical.value.key)) {
      return failure("AMBIGUOUS_RECIPE", "Two Potion Worker targets are canonically identical.");
    }
    ratios.add(canonical.value.key);
    items.push(item);
  }
  if (items[0]?.starterLevel !== 4 ||
      items.slice(1).some((item, i) => item.starterLevel > (items[i]?.starterLevel ?? -1))) {
    return failure("MALFORMED", "Potion Worker instructional scaffolding must fade.");
  }
  return success(Object.freeze(items));
}
const validatedWorker = validateWorkerCollection(WORKER_INPUT);
if (!validatedWorker.ok) throw new Error("Invalid PR08 Potion Worker data: " + validatedWorker.error.message);
export const WORKER_ENCOUNTERS = validatedWorker.value;


/**
 * PR09: advanced three-part ADD-ONLY authored source data.
 * Starting volumes are information already on the physical cauldron,
 * not an answer key. All intended increments, paths and solutions
 * exist ONLY as independent test witnesses.
 */
const SENIOR_WORKER_INPUT: readonly unknown[] = [
  {
    "rank": "senior-potion-worker",
    "equipment": "press",
    "id": "senior-worker-tutorial",
    "index": 0,
    "kind": "tutorial",
    "title": "Pip's Three-Jar Rescue",
    "customer": "A sleepy griffin guarding a half-finished rainbow potion",
    "prompt": "Three ingredients are already bubbling. Keep every drop, calculate three final shares, then add legal whole measures.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 2
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 4
      }
    ],
    "targetTicks": 18,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 2
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "ticks": 4
      }
    ],
    "starterLevel": 4,
    "starterLine": "Pip: The old potion stays. Find three final shares, compare with the labelled cauldron, then add only positive missing measures."
  },
  {
    "rank": "senior-potion-worker",
    "equipment": "mixed",
    "id": "senior-worker-1",
    "index": 1,
    "kind": "challenge",
    "title": "The Bronze-Footed Basilisk",
    "customer": "A theatrical basilisk who mistakenly added too much Echo first",
    "prompt": "This mixture begins at a different ratio. Rebalance all three parts without removing any old liquid.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 2
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 2
      }
    ],
    "targetTicks": 21,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 4
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 4
      },
      {
        "ingredientId": "starfall-syrup",
        "ticks": 2
      }
    ],
    "starterLevel": 3,
    "starterLine": "Pip: Compare the existing and final amounts by ingredient; complete measures can combine."
  },
  {
    "rank": "senior-potion-worker",
    "equipment": "mixed",
    "id": "senior-worker-2",
    "index": 2,
    "kind": "challenge",
    "title": "The Clockwork Phoenix",
    "customer": "A clockwork phoenix whose Starfall press is too large on its own",
    "prompt": "The third ingredient needs a combination of two legal Starfall tools. Keep the already mixed liquid untouched.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 1
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 2
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 3
      }
    ],
    "targetTicks": 18,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 1
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "ticks": 3
      }
    ],
    "starterLevel": 2,
    "starterLine": "Pip: Whole 4 mL presses and 2 mL spoons can be combined; don't change the old cauldron."
  },
  {
    "rank": "senior-potion-worker",
    "equipment": "press",
    "id": "senior-worker-3",
    "index": 3,
    "kind": "challenge",
    "title": "The Three-Measure Labyrinth",
    "customer": "A brass beetle whose first quantities are in the wrong proportions",
    "prompt": "Three exact additions with pair racks, deep scoops and full 4 mL presses only.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 2
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 1
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 3
      }
    ],
    "targetTicks": 24,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 2
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 1
      },
      {
        "ingredientId": "starfall-syrup",
        "ticks": 4
      }
    ],
    "starterLevel": 1,
    "starterLine": "Pip: Work with final shares, not a guessed rule for adding equal amounts."
  },
  {
    "rank": "senior-potion-worker",
    "equipment": "mixed",
    "id": "senior-worker-4",
    "index": 4,
    "kind": "challenge",
    "title": "The Absent Starfall",
    "customer": "A tiny astronomer who forgot to add any Starfall Syrup at all",
    "prompt": "There is no Starfall in the starting cauldron. Add what is needed while preserving Elephant and Echo.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 3
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 4
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 5
      }
    ],
    "targetTicks": 24,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 2
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 3
      }
    ],
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help."
  },
  {
    "rank": "senior-potion-worker",
    "equipment": "mixed",
    "id": "senior-worker-5",
    "index": 5,
    "kind": "challenge",
    "title": "The Seven-Millilitre Riddle",
    "customer": "A moon owl who claims seven millilitres cannot be measured",
    "prompt": "A strange-sized Echo addition is possible with complete mixed scoops. Reach exactly 30 mL.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 4
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 5
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 6
      }
    ],
    "targetTicks": 30,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 2
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "ticks": 8
      }
    ],
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help."
  },
  {
    "rank": "senior-potion-worker",
    "equipment": "mixed",
    "id": "senior-worker-6",
    "index": 6,
    "kind": "challenge",
    "title": "The Phoenix's Reversed Scroll",
    "customer": "An ancient phoenix who writes Starfall first and never simplifies ratios",
    "prompt": "Read the three reversed labels and unsimplified parts carefully; the starting potion can only be increased.",
    "parts": [
      {
        "ingredientId": "starfall-syrup",
        "parts": 6
      },
      {
        "ingredientId": "elephant-breath",
        "parts": 4
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 8
      }
    ],
    "targetTicks": 18,
    "startingParts": [
      {
        "ingredientId": "elephant-breath",
        "ticks": 2
      },
      {
        "ingredientId": "echo-jelly",
        "ticks": 1
      },
      {
        "ingredientId": "starfall-syrup",
        "ticks": 2
      }
    ],
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help."
  }
];

export interface SeniorWorkerEncounter extends AcademyEncounter {
  readonly rank: "senior-potion-worker";
  readonly equipment: "press" | "mixed";
  readonly startingParts: readonly Component[];
}
/** Build on the accepted PR08 exact, strict, constructive validator. */
export function validateSeniorWorkerEncounter(raw: unknown): Result<SeniorWorkerEncounter> {
  if (!isRecord(raw) || !hasFields(raw, [
    "rank","equipment","id","index","kind","title","customer","prompt",
    "parts","targetTicks","startingParts","starterLevel","starterLine",
  ]) || raw.rank !== "senior-potion-worker" || !isId(raw.id) ||
      !raw.id.startsWith("senior-worker-") ||
      (raw.equipment !== "press" && raw.equipment !== "mixed") ||
      !Array.isArray(raw.parts) || raw.parts.length !== 3) {
    return failure("MALFORMED", "Senior Potion Worker requires exactly three known named parts and a restricted equipment profile.");
  }
  // Do not relax PR08's strict authoring, source conservation, capacity,
  // no-op, canonical-ratio, positive exact-delta or tool reachability gates.
  const checked = validateWorkerEncounter({
    ...raw, rank: "potion-worker", id: "worker-" + raw.id,
  });
  if (!checked.ok) return checked;
  return success(Object.freeze({
    ...checked.value, rank: "senior-potion-worker", id: raw.id,
    equipment: raw.equipment,
  }));
}
export function validateSeniorWorkerCollection(raw: unknown): Result<readonly SeniorWorkerEncounter[]> {
  if (!Array.isArray(raw) || raw.length !== 7) {
    return failure("MALFORMED", "Senior Potion Worker needs a tutorial and six independent scrolls.");
  }
  const seenIds = new Set<string>();
  const seenRatios = new Set<string>();
  const items: SeniorWorkerEncounter[] = [];
  for (let index=0; index<raw.length; index++) {
    const checked = validateSeniorWorkerEncounter(raw[index]);
    if (!checked.ok) return checked;
    const item = checked.value;
    if (item.index !== index ||
        item.kind !== (index === 0 ? "tutorial" : "challenge")) {
      return failure("MALFORMED", "Senior Potion Worker lesson indexes and kinds must be sequential.");
    }
    if (seenIds.has(item.id)) return failure("DUPLICATE_ID", "Repeated Senior Potion Worker scroll ID.");
    seenIds.add(item.id);
    const canonical = canonicalRatio("ml", item.parts);
    if (!canonical.ok) return canonical;
    if (seenRatios.has(canonical.value.key)) return failure("AMBIGUOUS_RECIPE", "Duplicate equivalent Senior Potion Worker target.");
    seenRatios.add(canonical.value.key);
    items.push(item);
  }
  if (items.map(x=>x.starterLevel).join(",") !== "4,3,2,1,0,0,0" ||
      !items.some(x=>x.startingParts.length===2) ||
      !items.some(x=>x.equipment==="press") || !items.some(x=>x.equipment==="mixed")) {
    return failure("MALFORMED", "Senior Potion Worker needs fading guidance, a missing component and distinct restricted equipment.");
  }
  let changedRatio=0;
  for(const item of items) {
    const initial=canonicalRatio("ml",item.startingParts.map(p=>({
      ingredientId:p.ingredientId,parts:p.ticks,
    })));
    const target=canonicalRatio("ml",item.parts);
    if(!initial.ok) return initial;
    if(!target.ok) return target;
    if(initial.value.key !== target.value.key) changedRatio++;
  }
  if (changedRatio < 5) return failure("MALFORMED", "Most Senior Potion Worker lessons must change the starting ratio.");
  return success(Object.freeze(items));
}
const checkedSeniorWorker = validateSeniorWorkerCollection(SENIOR_WORKER_INPUT);
if (!checkedSeniorWorker.ok) {
  throw new Error("Invalid PR09 Senior Potion Worker data: " + checkedSeniorWorker.error.message);
}
export const SENIOR_WORKER_ENCOUNTERS = checkedSeniorWorker.value;


/**
 * PR10: source quantities are printed on the real sealed bottle labels,
 * never pre-solved paths. Constructive witness bottle IDs belong ONLY in
 * tests/fixtures/potionologist-witnesses.ts and must not ship to students.
 */
export interface PremixBottleDefinition {
  readonly id: string;
  readonly label: string;
  readonly parts: readonly Component[];
}
const POTIONOLOGIST_INPUT: readonly unknown[] = [
  {
    "rank": "potionologist",
    "id": "potionologist-tutorial",
    "index": 0,
    "kind": "tutorial",
    "title": "Pip's Sealed Bottle Shelf",
    "customer": "An elderly dormouse with six mysterious corked vials",
    "prompt": "Read the sealed labels. Transfer only complete bottles. Different pairs may make the exact ordered ratio and total.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 2
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 3
      }
    ],
    "targetTicks": 10,
    "starterLevel": 4,
    "starterLine": "Pip: Look at the full labelled bottles, count the two ingredients inside each, and add whole bottles only.",
    "premixBottles": [
      {
        "id": "vial-t-cedar",
        "label": "Cedar",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      },
      {
        "id": "vial-t-copper",
        "label": "Copper",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          }
        ]
      },
      {
        "id": "vial-t-saffron",
        "label": "Saffron",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          }
        ]
      },
      {
        "id": "vial-t-moonstone",
        "label": "Moonstone",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 5
          }
        ]
      },
      {
        "id": "vial-t-willow",
        "label": "Willow",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      },
      {
        "id": "vial-t-glasswing",
        "label": "Glasswing",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          }
        ]
      }
    ]
  },
  {
    "rank": "potionologist",
    "id": "potionologist-1",
    "index": 1,
    "kind": "challenge",
    "title": "The Fox's Two Roads",
    "customer": "A fox with an unusually tidy six-bottle tray",
    "prompt": "Two different pairs of sealed bottles can reach the same order; no partial transfers.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 1
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 2
      }
    ],
    "targetTicks": 12,
    "starterLevel": 3,
    "starterLine": "Pip: Check both components in a candidate pair, then check the exact total.",
    "premixBottles": [
      {
        "id": "vial-1-amber",
        "label": "Amber",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          }
        ]
      },
      {
        "id": "vial-1-ivy",
        "label": "Ivy",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          }
        ]
      },
      {
        "id": "vial-1-garnet",
        "label": "Garnet",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      },
      {
        "id": "vial-1-frost",
        "label": "Frost",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      },
      {
        "id": "vial-1-pearl",
        "label": "Pearl",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 5
          }
        ]
      },
      {
        "id": "vial-1-flint",
        "label": "Flint",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 6
          }
        ]
      }
    ]
  },
  {
    "rank": "potionologist",
    "id": "potionologist-2",
    "index": 2,
    "kind": "challenge",
    "title": "The Clocktower Courier",
    "customer": "A courier raven who checks all millilitres twice",
    "prompt": "Keep track of full ingredients inside each vial, not just bottle totals.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 3
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 2
      }
    ],
    "targetTicks": 15,
    "starterLevel": 2,
    "starterLine": "Pip: The height of a bottle is not its ratio. Read its ingredient amounts.",
    "premixBottles": [
      {
        "id": "vial-2-moss",
        "label": "Moss",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 6
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          }
        ]
      },
      {
        "id": "vial-2-opal",
        "label": "Opal",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 5
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          }
        ]
      },
      {
        "id": "vial-2-reed",
        "label": "Reed",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      },
      {
        "id": "vial-2-quartz",
        "label": "Quartz",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      },
      {
        "id": "vial-2-tansy",
        "label": "Tansy",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 4
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      },
      {
        "id": "vial-2-coral",
        "label": "Coral",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          }
        ]
      }
    ]
  },
  {
    "rank": "potionologist",
    "id": "potionologist-3",
    "index": 3,
    "kind": "challenge",
    "title": "A Potion for the Lantern Moth",
    "customer": "A sleepy moth asking for considerably more Echo Jelly",
    "prompt": "Find a whole-bottle pair that matches both the parts and the exact requested volume.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 1
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 3
      }
    ],
    "targetTicks": 16,
    "starterLevel": 1,
    "starterLine": "Pip: Start from the final ratio and total; compare it against complete bottle sums.",
    "premixBottles": [
      {
        "id": "vial-3-hazel",
        "label": "Hazel",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      },
      {
        "id": "vial-3-birch",
        "label": "Birch",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 8
          }
        ]
      },
      {
        "id": "vial-3-topaz",
        "label": "Topaz",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 9
          }
        ]
      },
      {
        "id": "vial-3-fern",
        "label": "Fern",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          }
        ]
      },
      {
        "id": "vial-3-dew",
        "label": "Dew",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          }
        ]
      },
      {
        "id": "vial-3-slate",
        "label": "Slate",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          }
        ]
      }
    ]
  },
  {
    "rank": "potionologist",
    "id": "potionologist-4",
    "index": 4,
    "kind": "challenge",
    "title": "The Alchemist's Misdirection",
    "customer": "A brass-tailed squirrel convinced the bottle shapes matter",
    "prompt": "Ignore bottle height and study each engraved full-volume label before transferring.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 3
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 4
      }
    ],
    "targetTicks": 14,
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help.",
    "premixBottles": [
      {
        "id": "vial-4-aster",
        "label": "Aster",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      },
      {
        "id": "vial-4-jade",
        "label": "Jade",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          }
        ]
      },
      {
        "id": "vial-4-ash",
        "label": "Ash",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          }
        ]
      },
      {
        "id": "vial-4-clove",
        "label": "Clove",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      },
      {
        "id": "vial-4-onyx",
        "label": "Onyx",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 6
          }
        ]
      },
      {
        "id": "vial-4-sage",
        "label": "Sage",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 4
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          }
        ]
      }
    ]
  },
  {
    "rank": "potionologist",
    "id": "potionologist-5",
    "index": 5,
    "kind": "challenge",
    "title": "The Salamander's Proof",
    "customer": "A salamander who insists two whole sealed bottles should be enough",
    "prompt": "Check both component sums as well as the final volume. More than one complete combination works.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 5
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 3
      }
    ],
    "targetTicks": 16,
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help.",
    "premixBottles": [
      {
        "id": "vial-5-lark",
        "label": "Lark",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 5
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          }
        ]
      },
      {
        "id": "vial-5-elm",
        "label": "Elm",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 5
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          }
        ]
      },
      {
        "id": "vial-5-ruby",
        "label": "Ruby",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      },
      {
        "id": "vial-5-dusk",
        "label": "Dusk",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 6
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          }
        ]
      },
      {
        "id": "vial-5-mint",
        "label": "Mint",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 4
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          }
        ]
      },
      {
        "id": "vial-5-beryl",
        "label": "Beryl",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 5
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      }
    ]
  },
  {
    "rank": "potionologist",
    "id": "potionologist-6",
    "index": 6,
    "kind": "challenge",
    "title": "The Mirror-Faced Ferret",
    "customer": "A ferret reading the ratio in the reverse ingredient order",
    "prompt": "The ratio is Echo first, Elephant second. Every original bottle remains sealed until you choose its entire contents.",
    "parts": [
      {
        "ingredientId": "echo-jelly",
        "parts": 5
      },
      {
        "ingredientId": "elephant-breath",
        "parts": 2
      }
    ],
    "targetTicks": 21,
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help.",
    "premixBottles": [
      {
        "id": "vial-6-thyme",
        "label": "Thyme",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 4
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 8
          }
        ]
      },
      {
        "id": "vial-6-silver",
        "label": "Silver",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 6
          }
        ]
      },
      {
        "id": "vial-6-clover",
        "label": "Clover",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 7
          }
        ]
      },
      {
        "id": "vial-6-jet",
        "label": "Jet",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 5
          }
        ]
      },
      {
        "id": "vial-6-citrine",
        "label": "Citrine",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 9
          }
        ]
      },
      {
        "id": "vial-6-briar",
        "label": "Briar",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      }
    ]
  }
];
export interface PotionologistEncounter extends AcademyEncounter {
  readonly rank: "potionologist";
  readonly premixBottles: readonly PremixBottleDefinition[];
}
export function validatePotionologistEncounter(raw: unknown): Result<PotionologistEncounter> {
  if (!isRecord(raw) || !hasFields(raw, [
    "rank","id","index","kind","title","customer","prompt","parts","targetTicks",
    "starterLevel","starterLine","premixBottles",
  ]) || raw.rank !== "potionologist" || !isId(raw.id) ||
    !raw.id.startsWith("potionologist-") || !Number.isSafeInteger(raw.index) ||
    (raw.kind !== "tutorial" && raw.kind !== "challenge") ||
    !shortLabel(raw.title) || !shortLabel(raw.customer) ||
    !shortLabel(raw.prompt) || !shortLabel(raw.starterLine) ||
    !Number.isSafeInteger(raw.starterLevel) || (raw.starterLevel as number) < 0 ||
    (raw.starterLevel as number) > 4 || !isTicks(raw.targetTicks,false)) {
    return failure("MALFORMED", "Potionologist scroll needs strict labels, positive integer total and six sealed bottles.");
  }
  if (!Array.isArray(raw.parts) || raw.parts.length !== 2 ||
      raw.parts.some((p: unknown) => !isRecord(p) ||
        !hasFields(p, ["ingredientId","parts"]) ||
        (p.ingredientId !== ACADEMY_A && p.ingredientId !== ACADEMY_B) ||
        !isTicks(p.parts,false) || p.parts > 20) ||
      new Set(raw.parts.map((p: RatioPart)=>p.ingredientId)).size !== 2) {
    return failure("MALFORMED","Potionologist requires exactly two different named positive ingredient ratio parts.");
  }
  const ratio = canonicalRatio("ml",raw.parts);
  if(!ratio.ok) return ratio;
  const final = exactShare(ratio.value,raw.targetTicks);
  if(!final.ok) return final;
  if(final.value.totalTicks > 30 || final.value.components.some(c=>c.ticks>20)){
    return failure("UNATTAINABLE","The requested bottle mixture exceeds the physical cauldron.");
  }
  if(!Array.isArray(raw.premixBottles) || raw.premixBottles.length !== 6){
    return failure("MALFORMED","Exactly six physically inspectable labelled premixes are required.");
  }
  const bottles: PremixBottleDefinition[]=[];
  const mixtures: Mixture[]=[];
  for(const item of raw.premixBottles) {
    if (!isRecord(item) || !hasFields(item,["id","label","parts"]) ||
        !isId(item.id) || !shortLabel(item.label) ||
        !Array.isArray(item.parts) || item.parts.length !== 2 ||
        item.parts.some((part: unknown)=>!isRecord(part) ||
          !hasFields(part,["ingredientId","ticks"]) ||
          (part.ingredientId!==ACADEMY_A && part.ingredientId!==ACADEMY_B) ||
          !isTicks(part.ticks,false) || part.ticks>20) ||
        new Set(item.parts.map((p:Component)=>p.ingredientId)).size !== 2) {
      return failure("MALFORMED","Bottles require two positive whole mL components, no hidden fields or extra ingredients.");
    }
    if(bottles.some(b=>b.id===item.id))return failure("DUPLICATE_ID","Duplicate sealed bottle ID.");
    const mixture=createMixture("ml",item.parts);
    if(!mixture.ok)return mixture;
    if(mixture.value.totalTicks>30) return failure("UNATTAINABLE","Source bottle too large for the cauldron.");
    bottles.push(Object.freeze({
      id:item.id,label:item.label,
      parts:Object.freeze(mixture.value.components.map(p=>Object.freeze({ingredientId:p.ingredientId,ticks:p.ticks}))),
    }));
    mixtures.push(mixture.value);
  }
  let validPairs=0,knownAlternate=false,wrongVolume=false;
  for(let a=0;a<mixtures.length;a++){
    const mix=mixtures[a]!;
    if(mix.components.length===2 && mix.components[0]?.ticks===mix.components[1]?.ticks)knownAlternate=true;
    if(mix.totalTicks!==final.value.totalTicks) {
      const sameRatio=canonicalRatio("ml",mix.components.map(x=>({ingredientId:x.ingredientId,parts:x.ticks})));
      if(sameRatio.ok && sameRatio.value.key===ratio.value.key)wrongVolume=true;
    }
    for(let b=a+1;b<mixtures.length;b++){
      const combined=addMixtures(mix,mixtures[b]!);
      if(combined.ok && sameMixture(combined.value,final.value))validPairs++;
    }
  }
  if(validPairs<2 || !knownAlternate || !wrongVolume) {
    return failure("UNATTAINABLE","Author every scroll with two distinct legal whole-bottle pairs, a known-effect distractor and a right-ratio/wrong-total bottle.");
  }
  return success(Object.freeze({
    rank:"potionologist",id:raw.id,index:raw.index as number,
    kind:raw.kind,title:raw.title,customer:raw.customer,prompt:raw.prompt,
    targetTicks:raw.targetTicks,starterLevel:raw.starterLevel as number,starterLine:raw.starterLine,
    parts:Object.freeze(raw.parts.map((p:RatioPart)=>Object.freeze({ingredientId:p.ingredientId,parts:p.parts}))),
    premixBottles:Object.freeze(bottles),
  }));
}
export function validatePotionologistCollection(raw:unknown):Result<readonly PotionologistEncounter[]>{
  if(!Array.isArray(raw)||raw.length!==7)
    return failure("MALFORMED","Potionologist requires one tutorial and six independent bottle puzzles.");
  const ids=new Set<string>(),ratios=new Set<string>(),result:PotionologistEncounter[]=[];
  for(let i=0;i<raw.length;i++){
    const check=validatePotionologistEncounter(raw[i]);
    if(!check.ok)return check;
    const item=check.value;
    if(item.index!==i||item.kind!==(i===0?"tutorial":"challenge"))
      return failure("MALFORMED","Potionologist lesson order must be consecutive.");
    if(ids.has(item.id))return failure("DUPLICATE_ID","Duplicate Potionologist lesson ID.");
    ids.add(item.id);
    const ratio=canonicalRatio("ml",item.parts);
    if(!ratio.ok)return ratio;
    if(ratios.has(ratio.value.key))return failure("AMBIGUOUS_RECIPE","Equivalent target ratios repeated within rank.");
    ratios.add(ratio.value.key);
    result.push(item);
  }
  if(result.map(item=>item.starterLevel).join(",")!=="4,3,2,1,0,0,0")
    return failure("MALFORMED","Potionologist starter hints must fade 4,3,2,1,0,0,0.");
  return success(Object.freeze(result));
}
const validatedPotionologist=validatePotionologistCollection(POTIONOLOGIST_INPUT);
if(!validatedPotionologist.ok)throw new Error("Invalid PR10 Potionologist data: "+validatedPotionologist.error.message);
export const POTIONOLOGIST_ENCOUNTERS=validatedPotionologist.value;

/** PR11 authored source contents only. No preferred sets or answer paths. */
const SENIOR_PREMIX_INPUT:readonly unknown[]=[
  {
    "rank": "senior-potionologist",
    "id": "senior-potionologist-tutorial",
    "index": 0,
    "kind": "tutorial",
    "title": "Pip's Three-Bottle Shelf",
    "customer": "Pip introduces an enchanted shelf of sealed mixtures",
    "prompt": "Inspect each label, including absent ingredients. Add only whole sealed bottles.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 2
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 1
      }
    ],
    "targetTicks": 12,
    "starterLevel": 4,
    "starterLine": "Pip: Each bottle may contain just two of the three ingredients. Treat the missing amount as zero.",
    "premixBottles": [
      {
        "id": "sr-vial-0-clover",
        "label": "Clover",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 6
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          }
        ]
      },
      {
        "id": "sr-vial-0-dawn",
        "label": "Dawn",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          }
        ]
      },
      {
        "id": "sr-vial-0-iris",
        "label": "Iris",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          }
        ]
      },
      {
        "id": "sr-vial-0-mica",
        "label": "Mica",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          }
        ]
      },
      {
        "id": "sr-vial-0-rose",
        "label": "Rose",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          }
        ]
      },
      {
        "id": "sr-vial-0-yew",
        "label": "Yew",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          }
        ]
      }
    ]
  },
  {
    "rank": "senior-potionologist",
    "id": "senior-potionologist-1",
    "index": 1,
    "kind": "challenge",
    "title": "The Velvet Mole",
    "customer": "A mole with a tiny velvet waistcoat",
    "prompt": "Find the exact named quantities; a missing ingredient in one bottle is not a mistake.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 1
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 2
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 2
      }
    ],
    "targetTicks": 15,
    "starterLevel": 3,
    "starterLine": "Pip: Find the required amount of each named ingredient before combining.",
    "premixBottles": [
      {
        "id": "sr-vial-1-fennel",
        "label": "Fennel",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          }
        ]
      },
      {
        "id": "sr-vial-1-sable",
        "label": "Sable",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          }
        ]
      },
      {
        "id": "sr-vial-1-grove",
        "label": "Grove",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          }
        ]
      },
      {
        "id": "sr-vial-1-moth",
        "label": "Moth",
        "parts": [
          {
            "ingredientId": "echo-jelly",
            "ticks": 5
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 5
          }
        ]
      },
      {
        "id": "sr-vial-1-rime",
        "label": "Rime",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 6
          }
        ]
      },
      {
        "id": "sr-vial-1-jasper",
        "label": "Jasper",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          }
        ]
      }
    ]
  },
  {
    "rank": "senior-potionologist",
    "id": "senior-potionologist-2",
    "index": 2,
    "kind": "challenge",
    "title": "The Moonlit Tortoise",
    "customer": "A tortoise polishing a moonlit shell",
    "prompt": "Compare the three ingredient sums as well as the total.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 3
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 1
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 2
      }
    ],
    "targetTicks": 18,
    "starterLevel": 2,
    "starterLine": "Pip: Add each named component separately and check the total.",
    "premixBottles": [
      {
        "id": "sr-vial-2-linen",
        "label": "Linen",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 3
          }
        ]
      },
      {
        "id": "sr-vial-2-pine",
        "label": "Pine",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 8
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 3
          }
        ]
      },
      {
        "id": "sr-vial-2-ochre",
        "label": "Ochre",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 5
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          }
        ]
      },
      {
        "id": "sr-vial-2-lilac",
        "label": "Lilac",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          }
        ]
      },
      {
        "id": "sr-vial-2-dune",
        "label": "Dune",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          }
        ]
      },
      {
        "id": "sr-vial-2-holly",
        "label": "Holly",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 4
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 5
          }
        ]
      }
    ]
  },
  {
    "rank": "senior-potionologist",
    "id": "senior-potionologist-3",
    "index": 3,
    "kind": "challenge",
    "title": "The Singing Lantern",
    "customer": "A lantern that insists on singing",
    "prompt": "Two bottles may work, or more bottles may make the same mixture.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 2
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 1
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 3
      }
    ],
    "targetTicks": 18,
    "starterLevel": 1,
    "starterLine": "Pip: Compare possible sets of whole bottles.",
    "premixBottles": [
      {
        "id": "sr-vial-3-aloe",
        "label": "Aloe",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          }
        ]
      },
      {
        "id": "sr-vial-3-flax",
        "label": "Flax",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 3
          }
        ]
      },
      {
        "id": "sr-vial-3-mallow",
        "label": "Mallow",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 3
          }
        ]
      },
      {
        "id": "sr-vial-3-cairn",
        "label": "Cairn",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 8
          }
        ]
      },
      {
        "id": "sr-vial-3-silt",
        "label": "Silt",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          }
        ]
      },
      {
        "id": "sr-vial-3-lichen",
        "label": "Lichen",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 4
          }
        ]
      }
    ]
  },
  {
    "rank": "senior-potionologist",
    "id": "senior-potionologist-4",
    "index": 4,
    "kind": "challenge",
    "title": "The Cloud Collector",
    "customer": "A collector of miniature clouds",
    "prompt": "Choose complete bottles whose component sums meet the order.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 1
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 2
      }
    ],
    "targetTicks": 24,
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help.",
    "premixBottles": [
      {
        "id": "sr-vial-4-brass",
        "label": "Brass",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          }
        ]
      },
      {
        "id": "sr-vial-4-briar",
        "label": "Briar",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 9
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          }
        ]
      },
      {
        "id": "sr-vial-4-myrtle",
        "label": "Myrtle",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 4
          }
        ]
      },
      {
        "id": "sr-vial-4-sorrel",
        "label": "Sorrel",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          }
        ]
      },
      {
        "id": "sr-vial-4-talc",
        "label": "Talc",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 8
          }
        ]
      },
      {
        "id": "sr-vial-4-juniper",
        "label": "Juniper",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 8
          }
        ]
      }
    ]
  },
  {
    "rank": "senior-potionologist",
    "id": "senior-potionologist-5",
    "index": 5,
    "kind": "challenge",
    "title": "The Fox's Masquerade",
    "customer": "A fox attending a midnight masquerade",
    "prompt": "Read the whole rack before deciding how many bottles to use.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 3
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 2
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 2
      }
    ],
    "targetTicks": 28,
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help.",
    "premixBottles": [
      {
        "id": "sr-vial-5-acorn",
        "label": "Acorn",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 4
          }
        ]
      },
      {
        "id": "sr-vial-5-kelp",
        "label": "Kelp",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          }
        ]
      },
      {
        "id": "sr-vial-5-lotus",
        "label": "Lotus",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          }
        ]
      },
      {
        "id": "sr-vial-5-nettle",
        "label": "Nettle",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          }
        ]
      },
      {
        "id": "sr-vial-5-sand",
        "label": "Sand",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 7
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 6
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          }
        ]
      },
      {
        "id": "sr-vial-5-thistle",
        "label": "Thistle",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 7
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 5
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 6
          }
        ]
      }
    ]
  },
  {
    "rank": "senior-potionologist",
    "id": "senior-potionologist-6",
    "index": 6,
    "kind": "challenge",
    "title": "The Astral Cauldron",
    "customer": "A goblin astronomer preparing a constellation",
    "prompt": "The recipe uses reversed names and equivalent ratio parts. Work independently.",
    "parts": [
      {
        "ingredientId": "starfall-syrup",
        "parts": 10
      },
      {
        "ingredientId": "elephant-breath",
        "parts": 4
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 6
      }
    ],
    "targetTicks": 30,
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help.",
    "premixBottles": [
      {
        "id": "sr-vial-6-aspen",
        "label": "Aspen",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          }
        ]
      },
      {
        "id": "sr-vial-6-dill",
        "label": "Dill",
        "parts": [
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 10
          }
        ]
      },
      {
        "id": "sr-vial-6-gorse",
        "label": "Gorse",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 5
          }
        ]
      },
      {
        "id": "sr-vial-6-haze",
        "label": "Haze",
        "parts": [
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          }
        ]
      },
      {
        "id": "sr-vial-6-peat",
        "label": "Peat",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 5
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 6
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 4
          }
        ]
      },
      {
        "id": "sr-vial-6-wren",
        "label": "Wren",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 4
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 9
          }
        ]
      }
    ]
  }
];
export interface SeniorPotionologistEncounter extends AcademyEncounter {
  readonly rank:"senior-potionologist";
  readonly premixBottles:readonly PremixBottleDefinition[];
}
const premixIngredients:readonly string[]=Object.freeze([ACADEMY_A,ACADEMY_B,ACADEMY_C]);
export function validateSeniorPotionologistEncounter(raw:unknown):Result<SeniorPotionologistEncounter>{
  if(!isRecord(raw)||!hasFields(raw,["rank","id","index","kind","title","customer","prompt","parts","targetTicks","starterLevel","starterLine","premixBottles"])||
    raw.rank!=="senior-potionologist"||!isId(raw.id)||!Number.isSafeInteger(raw.index)||
    (raw.index as number)<0||(raw.index as number)>6||raw.id!=="senior-potionologist-"+(raw.index===0?"tutorial":raw.index)||
    raw.kind!==(raw.index===0?"tutorial":"challenge")||!shortLabel(raw.title)||!shortLabel(raw.customer)||
    !shortLabel(raw.prompt)||!shortLabel(raw.starterLine)||!Number.isSafeInteger(raw.starterLevel)||
    (raw.starterLevel as number)<0||(raw.starterLevel as number)>4||!isTicks(raw.targetTicks,false))
    return failure("MALFORMED","Invalid Senior Potionologist scroll.");
  if(!Array.isArray(raw.parts)||raw.parts.length!==3||raw.parts.some((p:unknown)=>!isRecord(p)||
    !hasFields(p,["ingredientId","parts"])||typeof p.ingredientId!=="string"||!premixIngredients.includes(p.ingredientId)||
    !isTicks(p.parts,false)||p.parts>20)||new Set(raw.parts.map((p:RatioPart)=>p.ingredientId)).size!==3)
    return failure("MALFORMED","Three different positive named ratio parts are required.");
  const ratio=canonicalRatio("ml",raw.parts); if(!ratio.ok)return ratio;
  const target=exactShare(ratio.value,raw.targetTicks);if(!target.ok)return target;
  if(target.value.totalTicks>30||target.value.components.some(p=>p.ticks>20))return failure("UNATTAINABLE","Order exceeds cauldron capacity.");
  if(target.value.components.every(p=>p.ticks===target.value.components[0]!.ticks))return failure("AMBIGUOUS_RECIPE","The 1:1:1 alternative effect cannot be the target.");
  if(!Array.isArray(raw.premixBottles)||raw.premixBottles.length!==6)return failure("MALFORMED","Six sealed source bottles required.");
  const bottles:PremixBottleDefinition[]=[];
  const sources:{id:string;mixture:Mixture}[]=[];
  let omitted=false,complete=false,known=false,wrongVolume=false;
  for(const item of raw.premixBottles){
    if(!isRecord(item)||!hasFields(item,["id","label","parts"])||!isId(item.id)||!shortLabel(item.label)||
      !/^[A-Z][a-z]{1,14}$/.test(item.label)||item.id!=="sr-vial-"+raw.index+"-"+item.label.toLowerCase()||
      !Array.isArray(item.parts)||item.parts.length<2||item.parts.length>3||item.parts.some((p:unknown)=>
      !isRecord(p)||!hasFields(p,["ingredientId","ticks"])||typeof p.ingredientId!=="string"||!premixIngredients.includes(p.ingredientId)||
      !isTicks(p.ticks,false)||p.ticks>20)||new Set(item.parts.map((p:Component)=>p.ingredientId)).size!==item.parts.length)
      return failure("MALFORMED","Each sealed bottle needs two or three positive named whole mL components and a label-derived ID.");
    if(bottles.some(b=>b.id===item.id||b.label===item.label))return failure("DUPLICATE_ID","Repeated source bottle or label.");
    const mixture=createMixture("ml",item.parts);if(!mixture.ok)return mixture;
    if(mixture.value.totalTicks>30)return failure("UNATTAINABLE","Source exceeds cauldron capacity.");
    if(sources.some(s=>sameMixture(s.mixture,mixture.value)))return failure("MALFORMED","Duplicate source composition.");
    omitted||=mixture.value.components.length===2;complete||=mixture.value.components.length===3;
    known||=mixture.value.components.length===3&&mixture.value.components.every(c=>c.ticks===mixture.value.components[0]!.ticks);
    const key=canonicalRatio("ml",mixture.value.components.map(c=>({ingredientId:c.ingredientId,parts:c.ticks})));
    wrongVolume||=key.ok&&key.value.key===ratio.value.key&&mixture.value.totalTicks!==target.value.totalTicks;
    bottles.push(Object.freeze({id:item.id,label:item.label,parts:mixture.value.components}));
    sources.push({id:item.id,mixture:mixture.value});
  }
  if(!omitted||!complete||!known||!wrongVolume||wholeBottleSets(sources,target.value).length<2)
    return failure("UNATTAINABLE","Each rack needs incomplete and complete premixes, alternate effect, wrong-volume source and two distinct valid whole-bottle sets.");
  return success(Object.freeze({rank:"senior-potionologist",id:raw.id,index:raw.index as number,kind:raw.index===0?"tutorial" as const:"challenge" as const,
    title:raw.title,customer:raw.customer,prompt:raw.prompt,targetTicks:raw.targetTicks,starterLevel:raw.starterLevel as number,
    starterLine:raw.starterLine,parts:Object.freeze(raw.parts.map((p:RatioPart)=>Object.freeze({ingredientId:p.ingredientId,parts:p.parts}))),premixBottles:Object.freeze(bottles)}));
}
export function validateSeniorPotionologistCollection(raw:unknown):Result<readonly SeniorPotionologistEncounter[]>{
  if(!Array.isArray(raw)||raw.length!==7)return failure("MALFORMED","One tutorial and six independent Senior Potionologist challenges required.");
  const result:SeniorPotionologistEncounter[]=[],ratios=new Set<string>(),labels=new Set<string>(),layouts=new Set<string>();
  let tripleOnly=0,mixedSets=0;
  for(let i=0;i<raw.length;i++){
    const validated=validateSeniorPotionologistEncounter(raw[i]);if(!validated.ok)return validated;
    const spec=validated.value;
    if(spec.index!==i)return failure("MALFORMED","Senior Potionologist scroll order is invalid.");
    const ratio=canonicalRatio("ml",spec.parts);if(!ratio.ok)return ratio;
    if(ratios.has(ratio.value.key))return failure("AMBIGUOUS_RECIPE","Repeated canonical ratio.");ratios.add(ratio.value.key);
    const target=exactShare(ratio.value,spec.targetTicks);if(!target.ok)return target;
    const sources:{id:string;mixture:Mixture}[]=[];
    for(const bottle of spec.premixBottles){
      if(labels.has(bottle.label))return failure("DUPLICATE_ID","Repeated printed name across scrolls.");labels.add(bottle.label);
      const mixture=createMixture("ml",bottle.parts);if(!mixture.ok)return mixture;sources.push({id:bottle.id,mixture:mixture.value});
    }
    const sets=wholeBottleSets(sources,target.value);
    const layout=sets.map(ids=>ids.map(id=>sources.findIndex(s=>s.id===id)).sort((a,b)=>a-b).join(",")).sort().join("|");
    if(layouts.has(layout))return failure("MALFORMED","Repeated qualifying bottle positions.");layouts.add(layout);
    if(sets.every(ids=>ids.length>=3))tripleOnly++;
    if(sets.some(ids=>ids.length===2)&&sets.some(ids=>ids.length>=3))mixedSets++;
    result.push(spec);
  }
  if(tripleOnly<2||mixedSets<2||result.map(s=>s.starterLevel).join(",")!=="4,3,2,1,0,0,0")
    return failure("MALFORMED","Require faded hints, varied pair/triple sets and two genuine three-or-more-bottle challenges.");
  return success(Object.freeze(result));
}
const validatedSeniorPremix=validateSeniorPotionologistCollection(SENIOR_PREMIX_INPUT);
if(!validatedSeniorPremix.ok)throw Error("Invalid PR11 authoring: "+validatedSeniorPremix.error.message);
export const SENIOR_POTIONOLOGIST_ENCOUNTERS=validatedSeniorPremix.value;

/** PR12 source materials only: no embedded answer paths or target amounts. */
const MASTER_INPUT:readonly unknown[]=[
  {
    "rank": "master-alchemist",
    "id": "master-alchemist-tutorial",
    "index": 0,
    "kind": "tutorial",
    "title": "Pip's Mixed Workshop",
    "customer": "Pip introduces two kinds of sources",
    "prompt": "Choose a sealed bottle set and finish the order using whole raw measures.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 2
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 3
      }
    ],
    "targetTicks": 10,
    "starterLevel": 4,
    "starterLine": "Pip: Calculate the final shares. Inspect whole bottles, then check the remaining amounts against stock and tool increments.",
    "premixBottles": [
      {
        "id": "master-vial-0-amber",
        "label": "Amber",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          }
        ]
      },
      {
        "id": "master-vial-0-birch",
        "label": "Birch",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 5
          }
        ]
      },
      {
        "id": "master-vial-0-cedar",
        "label": "Cedar",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 5
          }
        ]
      },
      {
        "id": "master-vial-0-dusk",
        "label": "Dusk",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          }
        ]
      }
    ],
    "rawStock": [
      {
        "ingredientId": "elephant-breath",
        "dimensionId": "ml",
        "availableTicks": 2
      },
      {
        "ingredientId": "echo-jelly",
        "dimensionId": "ml",
        "availableTicks": 3
      }
    ]
  },
  {
    "rank": "master-alchemist",
    "id": "master-alchemist-1",
    "index": 1,
    "kind": "challenge",
    "title": "The Copper Fox",
    "customer": "A fox in search of a gleaming coat",
    "prompt": "Check the named shares and limited raw stock.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 3
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 2
      }
    ],
    "targetTicks": 10,
    "starterLevel": 3,
    "starterLine": "Pip: A whole bottle may reduce the raw amounts you need. Check every component.",
    "premixBottles": [
      {
        "id": "master-vial-1-elm",
        "label": "Elm",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          }
        ]
      },
      {
        "id": "master-vial-1-fern",
        "label": "Fern",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          }
        ]
      },
      {
        "id": "master-vial-1-gleam",
        "label": "Gleam",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          }
        ]
      },
      {
        "id": "master-vial-1-hazel",
        "label": "Hazel",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 4
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          }
        ]
      }
    ],
    "rawStock": [
      {
        "ingredientId": "elephant-breath",
        "dimensionId": "ml",
        "availableTicks": 4
      },
      {
        "ingredientId": "echo-jelly",
        "dimensionId": "ml",
        "availableTicks": 3
      }
    ]
  },
  {
    "rank": "master-alchemist",
    "id": "master-alchemist-2",
    "index": 2,
    "kind": "challenge",
    "title": "The Lantern Wren",
    "customer": "A wren with a flickering lantern",
    "prompt": "Choose whole bottles and account for missing ingredients.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 2
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 4
      }
    ],
    "targetTicks": 18,
    "starterLevel": 2,
    "starterLine": "Pip: Some exact residuals are impossible with the available whole measures.",
    "premixBottles": [
      {
        "id": "master-vial-2-indigo",
        "label": "Indigo",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 4
          }
        ]
      },
      {
        "id": "master-vial-2-jade",
        "label": "Jade",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 6
          }
        ]
      },
      {
        "id": "master-vial-2-kite",
        "label": "Kite",
        "parts": [
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 4
          }
        ]
      },
      {
        "id": "master-vial-2-larch",
        "label": "Larch",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          }
        ]
      }
    ],
    "rawStock": [
      {
        "ingredientId": "elephant-breath",
        "dimensionId": "ml",
        "availableTicks": 2
      },
      {
        "ingredientId": "echo-jelly",
        "dimensionId": "ml",
        "availableTicks": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "dimensionId": "ml",
        "availableTicks": 4
      }
    ]
  },
  {
    "rank": "master-alchemist",
    "id": "master-alchemist-3",
    "index": 3,
    "kind": "challenge",
    "title": "The Velvet Comet",
    "customer": "A tiny comet with a velvet tail",
    "prompt": "Try different whole-bottle subsets and check the exact raw remainder.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 3
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 4
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 2
      }
    ],
    "targetTicks": 18,
    "starterLevel": 1,
    "starterLine": "Pip: Compare different sealed bottle sets before choosing raw additions.",
    "premixBottles": [
      {
        "id": "master-vial-3-mint",
        "label": "Mint",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 6
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 8
          }
        ]
      },
      {
        "id": "master-vial-3-nacre",
        "label": "Nacre",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 7
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 3
          }
        ]
      },
      {
        "id": "master-vial-3-opal",
        "label": "Opal",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          }
        ]
      },
      {
        "id": "master-vial-3-pearl",
        "label": "Pearl",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          }
        ]
      }
    ],
    "rawStock": [
      {
        "ingredientId": "elephant-breath",
        "dimensionId": "ml",
        "availableTicks": 4
      },
      {
        "ingredientId": "echo-jelly",
        "dimensionId": "ml",
        "availableTicks": 6
      },
      {
        "ingredientId": "starfall-syrup",
        "dimensionId": "ml",
        "availableTicks": 4
      }
    ]
  },
  {
    "rank": "master-alchemist",
    "id": "master-alchemist-4",
    "index": 4,
    "kind": "challenge",
    "title": "The Moonlit Hare",
    "customer": "A hare who collects moonbeams",
    "prompt": "Four named ingredients. Read every amount and permitted tool.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 2
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 1
      },
      {
        "ingredientId": "moondew-nectar",
        "parts": 4
      }
    ],
    "targetTicks": 20,
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help.",
    "premixBottles": [
      {
        "id": "master-vial-4-quartz",
        "label": "Quartz",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          },
          {
            "ingredientId": "moondew-nectar",
            "ticks": 2
          }
        ]
      },
      {
        "id": "master-vial-4-reed",
        "label": "Reed",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          },
          {
            "ingredientId": "moondew-nectar",
            "ticks": 1
          }
        ]
      },
      {
        "id": "master-vial-4-silk",
        "label": "Silk",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          },
          {
            "ingredientId": "moondew-nectar",
            "ticks": 4
          }
        ]
      },
      {
        "id": "master-vial-4-topaz",
        "label": "Topaz",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          },
          {
            "ingredientId": "moondew-nectar",
            "ticks": 4
          }
        ]
      }
    ],
    "rawStock": [
      {
        "ingredientId": "elephant-breath",
        "dimensionId": "ml",
        "availableTicks": 2
      },
      {
        "ingredientId": "echo-jelly",
        "dimensionId": "ml",
        "availableTicks": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "dimensionId": "ml",
        "availableTicks": 4
      },
      {
        "ingredientId": "moondew-nectar",
        "dimensionId": "ml",
        "availableTicks": 4
      }
    ]
  },
  {
    "rank": "master-alchemist",
    "id": "master-alchemist-5",
    "index": 5,
    "kind": "challenge",
    "title": "The Clockwork Owl",
    "customer": "An owl with a broken clockwork hat",
    "prompt": "The correct recipe requires several bottles as well as raw measures.",
    "parts": [
      {
        "ingredientId": "elephant-breath",
        "parts": 3
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 2
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 4
      },
      {
        "ingredientId": "moondew-nectar",
        "parts": 2
      }
    ],
    "targetTicks": 22,
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help.",
    "premixBottles": [
      {
        "id": "master-vial-5-umber",
        "label": "Umber",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 4
          }
        ]
      },
      {
        "id": "master-vial-5-vale",
        "label": "Vale",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 2
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 4
          },
          {
            "ingredientId": "moondew-nectar",
            "ticks": 2
          }
        ]
      },
      {
        "id": "master-vial-5-willow",
        "label": "Willow",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          },
          {
            "ingredientId": "moondew-nectar",
            "ticks": 1
          }
        ]
      },
      {
        "id": "master-vial-5-yarrow",
        "label": "Yarrow",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 2
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 3
          },
          {
            "ingredientId": "moondew-nectar",
            "ticks": 3
          }
        ]
      }
    ],
    "rawStock": [
      {
        "ingredientId": "elephant-breath",
        "dimensionId": "ml",
        "availableTicks": 4
      },
      {
        "ingredientId": "echo-jelly",
        "dimensionId": "ml",
        "availableTicks": 3
      },
      {
        "ingredientId": "starfall-syrup",
        "dimensionId": "ml",
        "availableTicks": 4
      },
      {
        "ingredientId": "moondew-nectar",
        "dimensionId": "ml",
        "availableTicks": 2
      }
    ]
  },
  {
    "rank": "master-alchemist",
    "id": "master-alchemist-6",
    "index": 6,
    "kind": "challenge",
    "title": "The Grand Constellation",
    "customer": "A goblin astronomer with a spectacular telescope",
    "prompt": "Reversed unsimplified parts; select a legal mixed-source route independently.",
    "parts": [
      {
        "ingredientId": "moondew-nectar",
        "parts": 10
      },
      {
        "ingredientId": "starfall-syrup",
        "parts": 4
      },
      {
        "ingredientId": "elephant-breath",
        "parts": 6
      },
      {
        "ingredientId": "echo-jelly",
        "parts": 8
      }
    ],
    "targetTicks": 28,
    "starterLevel": 0,
    "starterLine": "Pip is available if you need help.",
    "premixBottles": [
      {
        "id": "master-vial-6-zinc",
        "label": "Zinc",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 3
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 2
          },
          {
            "ingredientId": "moondew-nectar",
            "ticks": 5
          }
        ]
      },
      {
        "id": "master-vial-6-aster",
        "label": "Aster",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 1
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 1
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          },
          {
            "ingredientId": "moondew-nectar",
            "ticks": 1
          }
        ]
      },
      {
        "id": "master-vial-6-beryl",
        "label": "Beryl",
        "parts": [
          {
            "ingredientId": "echo-jelly",
            "ticks": 3
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 1
          },
          {
            "ingredientId": "moondew-nectar",
            "ticks": 2
          }
        ]
      },
      {
        "id": "master-vial-6-coral",
        "label": "Coral",
        "parts": [
          {
            "ingredientId": "elephant-breath",
            "ticks": 5
          },
          {
            "ingredientId": "echo-jelly",
            "ticks": 4
          },
          {
            "ingredientId": "starfall-syrup",
            "ticks": 3
          },
          {
            "ingredientId": "moondew-nectar",
            "ticks": 5
          }
        ]
      }
    ],
    "rawStock": [
      {
        "ingredientId": "elephant-breath",
        "dimensionId": "ml",
        "availableTicks": 4
      },
      {
        "ingredientId": "echo-jelly",
        "dimensionId": "ml",
        "availableTicks": 6
      },
      {
        "ingredientId": "starfall-syrup",
        "dimensionId": "ml",
        "availableTicks": 4
      },
      {
        "ingredientId": "moondew-nectar",
        "dimensionId": "ml",
        "availableTicks": 4
      }
    ]
  }
];
export interface MasterEncounter extends AcademyEncounter {
  readonly rank:"master-alchemist";
  readonly rawStock:readonly StockEntry[];
  readonly premixBottles:readonly PremixBottleDefinition[];
}
const masterIngredients:readonly string[]=Object.freeze([ACADEMY_A,ACADEMY_B,ACADEMY_C,ACADEMY_D]);
export function masterEquipment(parts:readonly RatioPart[]):readonly ToolSpec[]{
  return Object.freeze([
    {id:"pair",incrementTicks:2,ingredientId:ACADEMY_A},
    {id:"scoop3",incrementTicks:3,ingredientId:ACADEMY_B},
    {id:"press4",incrementTicks:4,ingredientId:ACADEMY_C},
    {id:"moon-spoon",incrementTicks:2,ingredientId:ACADEMY_D},
  ].filter(t=>parts.some(p=>p.ingredientId===t.ingredientId)).map(t=>Object.freeze({
    id:t.id,dimensionId:"ml",incrementTicks:t.incrementTicks,allowedIngredientIds:Object.freeze([t.ingredientId]),
  })));
}
export function validateMasterEncounter(raw:unknown):Result<MasterEncounter>{
  if(!isRecord(raw)||!hasFields(raw,["rank","id","index","kind","title","customer","prompt","parts","targetTicks","starterLevel","starterLine","premixBottles","rawStock"])||
     raw.rank!=="master-alchemist"||!isId(raw.id)||!Number.isSafeInteger(raw.index)||(raw.index as number)<0||(raw.index as number)>6||
     raw.id!=="master-alchemist-"+(raw.index===0?"tutorial":raw.index)||raw.kind!==(raw.index===0?"tutorial":"challenge")||
     !shortLabel(raw.title)||!shortLabel(raw.customer)||!shortLabel(raw.prompt)||!shortLabel(raw.starterLine)||
     !Number.isSafeInteger(raw.starterLevel)||(raw.starterLevel as number)<0||(raw.starterLevel as number)>4||!isTicks(raw.targetTicks,false))
    return failure("MALFORMED","Invalid Master Alchemist scroll.");
  if(!Array.isArray(raw.parts)||raw.parts.length<2||raw.parts.length>4||
     raw.parts.some((p:unknown)=>!isRecord(p)||!hasFields(p,["ingredientId","parts"])||typeof p.ingredientId!=="string"||
       !masterIngredients.includes(p.ingredientId)||!isTicks(p.parts,false)||p.parts>20)||
     new Set(raw.parts.map((p:RatioPart)=>p.ingredientId)).size!==raw.parts.length)
    return failure("MALFORMED","Two to four distinct positive named recipe parts required.");
  const parts:readonly RatioPart[]=Object.freeze(raw.parts.map((p:RatioPart)=>Object.freeze({ingredientId:p.ingredientId,parts:p.parts})));
  const ratio=canonicalRatio("ml",parts);if(!ratio.ok)return ratio;
  const target=exactShare(ratio.value,raw.targetTicks);if(!target.ok)return target;
  if(target.value.totalTicks>30||target.value.components.some(c=>c.ticks>20))return failure("UNATTAINABLE","Physical cauldron capacity exceeded.");
  if(target.value.components.every(c=>c.ticks===target.value.components[0]!.ticks))return failure("AMBIGUOUS_RECIPE","Equal shares reserved for alternative effect.");
  if(!Array.isArray(raw.premixBottles)||raw.premixBottles.length!==4||!Array.isArray(raw.rawStock)||raw.rawStock.length!==parts.length)
    return failure("MALFORMED","Four labelled bottles and one raw stock entry per ingredient required.");
  const bottles:PremixBottleDefinition[]=[];
  const sources:{id:string;mixture:Mixture;available:boolean}[]=[];
  let known=false,wrong=false;
  for(const item of raw.premixBottles){
    if(!isRecord(item)||!hasFields(item,["id","label","parts"])||!isId(item.id)||!shortLabel(item.label)||
       !/^[A-Z][a-z]{1,14}$/.test(item.label)||item.id!=="master-vial-"+raw.index+"-"+item.label.toLowerCase()||
       !Array.isArray(item.parts)||item.parts.length<2||item.parts.length>parts.length||
       item.parts.some((p:unknown)=>!isRecord(p)||!hasFields(p,["ingredientId","ticks"])||
         !parts.some(t=>t.ingredientId===p.ingredientId)||!isTicks(p.ticks,false)||p.ticks>20)||
       new Set(item.parts.map((p:Component)=>p.ingredientId)).size!==item.parts.length)
      return failure("MALFORMED","Invalid sealed source contents or printed label.");
    if(bottles.some(b=>b.id===item.id||b.label===item.label))return failure("DUPLICATE_ID","Repeated source bottle.");
    const mixture=createMixture("ml",item.parts);if(!mixture.ok)return mixture;
    if(mixture.value.totalTicks>30||sources.some(s=>sameMixture(s.mixture,mixture.value)))return failure("MALFORMED","Duplicate or oversized source composition.");
    const key=canonicalRatio("ml",mixture.value.components.map(c=>({ingredientId:c.ingredientId,parts:c.ticks})));
    known||=mixture.value.components.length===parts.length&&mixture.value.components.every(c=>c.ticks===mixture.value.components[0]!.ticks);
    wrong||=key.ok&&key.value.key===ratio.value.key&&mixture.value.totalTicks!==target.value.totalTicks;
    bottles.push(Object.freeze({id:item.id,label:item.label,parts:mixture.value.components}));
    sources.push({id:item.id,mixture:mixture.value,available:true});
  }
  const bench=newWorkbench("ml",masterEquipment(parts),raw.rawStock,sources);if(!bench.ok)return bench;
  if(bench.value.stock.some(s=>s.availableTicks<=0||s.availableTicks>20))return failure("MALFORMED","Positive bounded raw stock required.");
  const plans=mixedPlans(bench.value,target.value);if(!plans.ok)return plans;
  if(!known||!wrong||plans.value.length<2||plans.value.some(p=>!p.bottles.length||!p.raw.length))
    return failure("UNATTAINABLE","Every rack needs two distinct truly mixed-source solutions, a known alternate and wrong-volume bottle.");
  return success(Object.freeze({rank:"master-alchemist",id:raw.id,index:raw.index as number,kind:raw.index===0?"tutorial" as const:"challenge" as const,
    title:raw.title,customer:raw.customer,prompt:raw.prompt,parts,targetTicks:raw.targetTicks,starterLevel:raw.starterLevel as number,
    starterLine:raw.starterLine,premixBottles:Object.freeze(bottles),rawStock:bench.value.stock}));
}
export function validateMasterCollection(raw:unknown):Result<readonly MasterEncounter[]>{
  if(!Array.isArray(raw)||raw.length!==7)return failure("MALFORMED","One tutorial and six independent Master Alchemist scrolls required.");
  const result:MasterEncounter[]=[],ratios=new Set<string>(),labels=new Set<string>(),layouts=new Set<string>();
  let multiOnly=0;
  for(let i=0;i<raw.length;i++){
    const checked=validateMasterEncounter(raw[i]);if(!checked.ok)return checked;
    const spec=checked.value;
    if(spec.index!==i)return failure("MALFORMED","Master Alchemist scroll order invalid.");
    const ratio=canonicalRatio("ml",spec.parts);if(!ratio.ok)return ratio;
    if(ratios.has(ratio.value.key))return failure("AMBIGUOUS_RECIPE","Repeated canonical recipe.");ratios.add(ratio.value.key);
    const target=exactShare(ratio.value,spec.targetTicks);if(!target.ok)return target;
    const sources:{id:string;mixture:Mixture;available:boolean}[]=[];
    for(const bottle of spec.premixBottles){
      if(labels.has(bottle.label))return failure("DUPLICATE_ID","Repeated printed rack name.");labels.add(bottle.label);
      const mixture=createMixture("ml",bottle.parts);if(!mixture.ok)return mixture;
      sources.push({id:bottle.id,mixture:mixture.value,available:true});
    }
    const bench=newWorkbench("ml",masterEquipment(spec.parts),spec.rawStock,sources);if(!bench.ok)return bench;
    const plans=mixedPlans(bench.value,target.value);if(!plans.ok)return plans;
    if(plans.value.every(p=>p.bottles.length>=2))multiOnly++;
    const signature=spec.parts.length+":"+plans.value.map(p=>p.bottles.map(id=>sources.findIndex(s=>s.id===id)).join(",")).sort().join("|");
    if(layouts.has(signature))return failure("MALFORMED","Repeated qualifying rack layout.");layouts.add(signature);
    result.push(spec);
  }
  if(multiOnly<2||result.map(s=>s.parts.length).join(",")!=="2,2,3,3,4,4,4"||result.map(s=>s.starterLevel).join(",")!=="4,3,2,1,0,0,0")
    return failure("MALFORMED","Require two-to-four parts, multi-bottle puzzles and fading support.");
  return success(Object.freeze(result));
}
const validatedMaster=validateMasterCollection(MASTER_INPUT);
if(!validatedMaster.ok)throw Error("Invalid PR12 authoring: "+validatedMaster.error.message);
export const MASTER_ENCOUNTERS=validatedMaster.value;

export const ALL_ACADEMY_ENCOUNTERS: readonly AcademyEncounter[] =
  Object.freeze([...ACADEMY_ENCOUNTERS, ...CRAFTER_ENCOUNTERS, ...APPRENTICE_ENCOUNTERS, ...SENIOR_ENCOUNTERS, ...WORKER_ENCOUNTERS, ...SENIOR_WORKER_ENCOUNTERS, ...POTIONOLOGIST_ENCOUNTERS, ...SENIOR_POTIONOLOGIST_ENCOUNTERS, ...MASTER_ENCOUNTERS]);
export function academyRankOf(spec: AcademyEncounter): AcademyRank {
  return spec.rank === "master-alchemist" ? "master-alchemist" :
    spec.rank === "senior-potionologist" ? "senior-potionologist" :
    spec.rank === "potionologist" ? "potionologist" :
    spec.rank === "senior-potion-worker" ? "senior-potion-worker" :
    spec.rank === "potion-worker" ? "potion-worker" :
    spec.rank === "senior-apprentice" ? "senior-apprentice" :
    spec.rank === "apprentice" ? "apprentice" : spec.rank === "crafter" ? "crafter" : "junior";
}
export function academyRankEncounters(rank: AcademyRank): readonly AcademyEncounter[] {
  return rank === "master-alchemist" ? MASTER_ENCOUNTERS :
    rank === "senior-potionologist" ? SENIOR_POTIONOLOGIST_ENCOUNTERS :
    rank === "potionologist" ? POTIONOLOGIST_ENCOUNTERS :
    rank === "senior-potion-worker" ? SENIOR_WORKER_ENCOUNTERS :
    rank === "potion-worker" ? WORKER_ENCOUNTERS :
    rank === "senior-apprentice" ? SENIOR_ENCOUNTERS :
    rank === "apprentice" ? APPRENTICE_ENCOUNTERS :
    rank === "crafter" ? CRAFTER_ENCOUNTERS : ACADEMY_ENCOUNTERS;
}

export function getAcademyEncounter(id: string): AcademyEncounter | undefined {
  return ALL_ACADEMY_ENCOUNTERS.find((item) => item.id === id);
}
export function ratioLabel(spec: AcademyEncounter): string {
  return spec.parts.map((part) => INGREDIENT_NAMES[part.ingredientId as keyof typeof INGREDIENT_NAMES]).join(" : ");
}
export function ratioNumbers(spec: AcademyEncounter): string {
  return spec.parts.map((part) => String(part.parts)).join(" : ");
}
