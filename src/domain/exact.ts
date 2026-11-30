/** Pure integer-tick arithmetic. No floats, UI state or implicit unit conversions. */
export const MAX_TICKS = 1_000_000_000;

export type DomainErrorCode =
  | "INVALID_ID" | "INVALID_DIMENSION" | "INVALID_QUANTITY" | "INVALID_RATIO"
  | "DUPLICATE_ID" | "CONFLICTING_ID" | "AMBIGUOUS_RECIPE"
  | "EMPTY_MIXTURE" | "DIMENSION_MISMATCH" | "OVERFLOW" | "UNATTAINABLE"
  | "UNKNOWN_REFERENCE" | "MALFORMED" | "NEGATIVE_ADJUSTMENT"
  | "INVALID_TOOL" | "TOOL_INCREMENT" | "INSUFFICIENT_STOCK"
  | "UNKNOWN_BOTTLE" | "BOTTLE_CONSUMED" | "WHOLE_BOTTLE_ONLY"
  | "INVALID_PHASE";

export type Result<T> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; error: Readonly<{ code: DomainErrorCode; message: string }> }>;

export function success<T>(value: T): Result<T> {
  return Object.freeze({ ok: true as const, value });
}
export function failure<T>(code: DomainErrorCode, message: string): Result<T> {
  return Object.freeze({ ok: false as const, error: Object.freeze({ code, message }) });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export function isId(value: unknown): value is string {
  return typeof value === "string" && /^[a-z][a-z0-9-]{0,47}$/.test(value);
}
export function isTicks(value: unknown, allowZero = true): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) &&
    value >= (allowZero ? 0 : 1) && value <= MAX_TICKS;
}
function hasFields(value: Record<string, unknown>, fields: readonly string[]): boolean {
  return Object.keys(value).length === fields.length &&
    fields.every((field) => Object.hasOwn(value, field));
}

export interface Component {
  readonly ingredientId: string;
  readonly ticks: number;
}
export interface RatioPart {
  readonly ingredientId: string;
  readonly parts: number;
}
export interface Mixture {
  readonly dimensionId: string;
  readonly components: readonly Component[];
  readonly totalTicks: number;
}
export interface CanonicalRatio {
  readonly dimensionId: string;
  readonly parts: readonly RatioPart[];
  /** Dimension and sorted, gcd-reduced ingredient/part pairs. Never display this key as an order hint. */
  readonly key: string;
}

export function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const remainder = x % y;
    x = y;
    y = remainder;
  }
  return x;
}

export function canonicalRatio(dimensionId: unknown, input: unknown): Result<CanonicalRatio> {
  if (!isId(dimensionId)) return failure("INVALID_DIMENSION", "A stable dimension ID is required.");
  if (!Array.isArray(input) || input.length === 0) {
    return failure("INVALID_RATIO", "A recipe needs at least one positive ratio part.");
  }
  const original: RatioPart[] = [];
  const seen = new Set<string>();
  let divisor = 0n;
  for (const entry of input) {
    if (!isRecord(entry) || !hasFields(entry, ["ingredientId", "parts"]) ||
        !isId(entry.ingredientId) || !isTicks(entry.parts, false)) {
      return failure("INVALID_RATIO", "All ratio parts need valid, positive integer values.");
    }
    if (seen.has(entry.ingredientId)) return failure("DUPLICATE_ID", "Repeated ingredient in ratio.");
    seen.add(entry.ingredientId);
    const parts = entry.parts;
    original.push({ ingredientId: entry.ingredientId, parts });
    divisor = gcd(divisor, BigInt(parts));
  }
  const reduced = original.map((entry) => Object.freeze({
    ingredientId: entry.ingredientId, parts: Number(BigInt(entry.parts) / divisor),
  }));
  const sorted = [...reduced].sort((a, b) => a.ingredientId.localeCompare(b.ingredientId));
  const key = JSON.stringify([dimensionId, sorted.map((entry) => [entry.ingredientId, entry.parts])]);
  return success(Object.freeze({
    dimensionId,
    parts: Object.freeze(reduced),
    key,
  }));
}

function builtMixture(dimensionId: string, components: readonly Component[], allowEmpty: boolean): Result<Mixture> {
  if (!isId(dimensionId)) return failure("INVALID_DIMENSION", "A stable dimension ID is required.");
  if (components.length === 0 && !allowEmpty) {
    return failure("EMPTY_MIXTURE", "An empty mixture is not a potion.");
  }
  const seen = new Set<string>();
  let total = 0n;
  const present: Component[] = [];
  for (const entry of components) {
    if (!isRecord(entry) || !hasFields(entry, ["ingredientId", "ticks"]) ||
        !isId(entry.ingredientId) || !isTicks(entry.ticks)) {
      return failure("INVALID_QUANTITY", "Mixture components must contain valid integer ticks.");
    }
    if (seen.has(entry.ingredientId)) return failure("DUPLICATE_ID", "Repeated ingredient in mixture.");
    seen.add(entry.ingredientId);
    if (entry.ticks === 0) continue; // Zero never becomes a phantom ingredient.
    total += BigInt(entry.ticks);
    if (total > BigInt(MAX_TICKS)) return failure("OVERFLOW", "Mixture total exceeds the tick bound.");
    present.push(Object.freeze({ ingredientId: entry.ingredientId, ticks: entry.ticks }));
  }
  if (present.length === 0 && !allowEmpty) {
    return failure("EMPTY_MIXTURE", "An empty mixture is not a potion.");
  }
  present.sort((a, b) => a.ingredientId.localeCompare(b.ingredientId));
  return success(Object.freeze({
    dimensionId,
    components: Object.freeze(present),
    totalTicks: Number(total),
  }));
}

/** An explicit empty cauldron is valid state; it never qualifies as a potion or a ratio. */
export function emptyMixture(dimensionId: unknown): Result<Mixture> {
  if (!isId(dimensionId)) return failure("INVALID_DIMENSION", "Invalid cauldron dimension.");
  return builtMixture(dimensionId, [], true);
}

/** Raw mixtures must be nonempty; use emptyMixture only for a deliberately empty vessel. */
export function createMixture(dimensionId: unknown, input: unknown): Result<Mixture> {
  if (!isId(dimensionId)) return failure("INVALID_DIMENSION", "Invalid mixture dimension.");
  if (!Array.isArray(input)) return failure("MALFORMED", "Components must be an array.");
  return builtMixture(dimensionId, input, false);
}

/** Validate every field again at a trust boundary, including the derived total. */
export function validateMixture(input: unknown, allowEmpty = true): Result<Mixture> {
  if (!isRecord(input) || !hasFields(input, ["dimensionId", "components", "totalTicks"]) ||
      !isId(input.dimensionId) || !Array.isArray(input.components)) {
    return failure("MALFORMED", "Malformed mixture.");
  }
  const built = builtMixture(input.dimensionId, input.components, allowEmpty);
  if (!built.ok) return built;
  if (input.totalTicks !== built.value.totalTicks) {
    return failure("MALFORMED", "Mixture total must equal its components.");
  }
  return built;
}

export function ratioOfMixture(input: Mixture): Result<CanonicalRatio> {
  const valid = validateMixture(input, false);
  if (!valid.ok) return valid;
  return canonicalRatio(valid.value.dimensionId,
    valid.value.components.map(({ ingredientId, ticks }) => ({ ingredientId, parts: ticks })));
}

export function sameProportions(mixture: Mixture, ratio: CanonicalRatio): boolean {
  const found = ratioOfMixture(mixture);
  const expected = canonicalRatio(ratio.dimensionId, ratio.parts);
  return found.ok && expected.ok && found.value.key === expected.value.key &&
    expected.value.key === ratio.key;
}

/** T*r_i/sum(r) must be an exact integer tick for every component. */
export function exactShare(ratio: CanonicalRatio, totalTicks: unknown): Result<Mixture> {
  if (!isTicks(totalTicks, false)) return failure("INVALID_QUANTITY", "Total must be positive, bounded integer ticks.");
  const checked = canonicalRatio(ratio.dimensionId, ratio.parts);
  if (!checked.ok || checked.value.key !== ratio.key) return failure("INVALID_RATIO", "Invalid canonical ratio.");
  const sum = checked.value.parts.reduce((acc, entry) => acc + BigInt(entry.parts), 0n);
  const amounts: Component[] = [];
  for (const entry of checked.value.parts) {
    const numerator = BigInt(totalTicks) * BigInt(entry.parts);
    if (numerator % sum !== 0n) {
      return failure("UNATTAINABLE", "The total cannot be shared into whole base ticks at this ratio.");
    }
    const amount = numerator / sum;
    if (amount <= 0n || amount > BigInt(MAX_TICKS)) {
      return failure("UNATTAINABLE", "This total would require unrepresentable component ticks.");
    }
    amounts.push({ ingredientId: entry.ingredientId, ticks: Number(amount) });
  }
  return createMixture(checked.value.dimensionId, amounts);
}

/** Exact componentwise addition, without changing either source. */
export function addMixtures(left: Mixture, right: Mixture): Result<Mixture> {
  const a = validateMixture(left);
  const b = validateMixture(right);
  if (!a.ok) return a;
  if (!b.ok) return b;
  if (a.value.dimensionId !== b.value.dimensionId) {
    return failure("DIMENSION_MISMATCH", "Measurements of different dimensions cannot be combined.");
  }
  if (BigInt(a.value.totalTicks) + BigInt(b.value.totalTicks) > BigInt(MAX_TICKS)) {
    return failure("OVERFLOW", "Combining these mixtures exceeds the maximum capacity.");
  }
  const ticks = new Map<string, bigint>();
  for (const entry of [...a.value.components, ...b.value.components]) {
    ticks.set(entry.ingredientId, (ticks.get(entry.ingredientId) ?? 0n) + BigInt(entry.ticks));
  }
  return builtMixture(a.value.dimensionId,
    [...ticks].map(([ingredientId, amount]) => ({ ingredientId, ticks: Number(amount) })), true);
}

/** Only additions are legal; a missing/extra starting ingredient cannot be removed silently. */
export function requiredAdditions(start: Mixture, target: Mixture): Result<Mixture> {
  const a = validateMixture(start);
  const b = validateMixture(target);
  if (!a.ok) return a;
  if (!b.ok) return b;
  if (a.value.dimensionId !== b.value.dimensionId) {
    return failure("DIMENSION_MISMATCH", "Adjustment dimensions differ.");
  }
  const wanted = new Map(b.value.components.map((entry) => [entry.ingredientId, entry.ticks]));
  for (const entry of a.value.components) {
    if ((wanted.get(entry.ingredientId) ?? 0) < entry.ticks) {
      return failure("NEGATIVE_ADJUSTMENT", "Adjustment would require removing an ingredient.");
    }
  }
  const existing = new Map(a.value.components.map((entry) => [entry.ingredientId, entry.ticks]));
  const additions: Component[] = [];
  for (const entry of b.value.components) {
    const delta = BigInt(entry.ticks) - BigInt(existing.get(entry.ingredientId) ?? 0);
    if (delta < 0n) return failure("NEGATIVE_ADJUSTMENT", "Negative ingredient addition.");
    if (delta > 0n) additions.push({ ingredientId: entry.ingredientId, ticks: Number(delta) });
  }
  return builtMixture(a.value.dimensionId, additions, true);
}

export function sameMixture(left: Mixture, right: Mixture): boolean {
  const a = validateMixture(left);
  const b = validateMixture(right);
  return a.ok && b.ok && a.value.dimensionId === b.value.dimensionId &&
    a.value.totalTicks === b.value.totalTicks &&
    a.value.components.length === b.value.components.length &&
    a.value.components.every((entry, i) =>
      entry.ingredientId === b.value.components[i]?.ingredientId &&
      entry.ticks === b.value.components[i]?.ticks);
}
