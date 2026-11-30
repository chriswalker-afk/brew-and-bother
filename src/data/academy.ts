/**
 * PR04 Junior Crafter authoring data only: prompts, ratios, totals, and hints.
 * NO component quantities, intended tool sequences or scoring witnesses here.
 * Legal constructive witnesses live solely in tests/fixtures/academy-witnesses.ts.
 */
import { canonicalRatio, exactShare, failure, isId, isRecord, isTicks, success } from "../domain/exact.ts";
import type { RatioPart, Result } from "../domain/exact.ts";

export const ACADEMY_A = "elephant-breath";
export const ACADEMY_B = "echo-jelly";
export const INGREDIENT_NAMES = Object.freeze({
  [ACADEMY_A]: "Elephant's Breath",
  [ACADEMY_B]: "Echo Jelly",
});
export type AcademyKind = "tutorial" | "challenge";
export interface AcademyEncounter {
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
export function getAcademyEncounter(id: string): AcademyEncounter | undefined {
  return ACADEMY_ENCOUNTERS.find((item) => item.id === id);
}
export function ratioLabel(spec: AcademyEncounter): string {
  return spec.parts.map((part) => INGREDIENT_NAMES[part.ingredientId as keyof typeof INGREDIENT_NAMES]).join(" : ");
}
export function ratioNumbers(spec: AcademyEncounter): string {
  return spec.parts.map((part) => String(part.parts)).join(" : ");
}
