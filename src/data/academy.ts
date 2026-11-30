/**
 * PR04 Junior Crafter authoring data only: prompts, ratios, totals, and hints.
 * NO component quantities, intended tool sequences or scoring witnesses here.
 * Legal constructive witnesses live solely in tests/fixtures/academy-witnesses.ts.
 */
import { canonicalRatio, exactShare, failure, isId, isRecord, isTicks, success } from "../domain/exact.ts";
import type { RatioPart, Result } from "../domain/exact.ts";
import { planToolUses } from "../domain/equipment.ts";
import type { ToolSpec } from "../domain/equipment.ts";

export const ACADEMY_A = "elephant-breath";
export const ACADEMY_B = "echo-jelly";
export const ACADEMY_C = "starfall-syrup";
export type AcademyRank = "junior" | "crafter" | "apprentice";
export type ApprenticeEquipment = "paired-three" | "paired-mixed";
export const INGREDIENT_NAMES = Object.freeze({
  [ACADEMY_A]: "Elephant's Breath",
  [ACADEMY_B]: "Echo Jelly",
  [ACADEMY_C]: "Starfall Syrup",
});
export type AcademyKind = "tutorial" | "challenge";
export interface AcademyEncounter {
  readonly rank?: AcademyRank; // Omitted on accepted PR04 Junior records.
  readonly equipment?: ApprenticeEquipment; // PR06 restricted tools, absent in earlier ranks.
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
    starterLine: "Pip: A pair is always 2 mL and the deep scoop is 3 mL. For a DIFFERENT 4:9 order of 26 mL, the tools could supply 8 and 18 mL. Now solve this one.",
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

export const ALL_ACADEMY_ENCOUNTERS: readonly AcademyEncounter[] =
  Object.freeze([...ACADEMY_ENCOUNTERS, ...CRAFTER_ENCOUNTERS, ...APPRENTICE_ENCOUNTERS]);
export function academyRankOf(spec: AcademyEncounter): AcademyRank {
  return spec.rank === "apprentice" ? "apprentice" : spec.rank === "crafter" ? "crafter" : "junior";
}
export function academyRankEncounters(rank: AcademyRank): readonly AcademyEncounter[] {
  return rank === "apprentice" ? APPRENTICE_ENCOUNTERS :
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
