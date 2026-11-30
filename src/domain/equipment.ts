/** Atomic, immutable measuring and whole-premix transfer rules. No animation or game phase. */
import {
  MAX_TICKS, addMixtures, createMixture, emptyMixture, failure, isId, isRecord,
  isTicks, requiredAdditions, success, validateMixture,
} from "./exact.ts";
import type { Mixture, Result } from "./exact.ts";

export const MAX_TOOL_INCREMENT = 10_000;
export interface ToolSpec {
  readonly id: string;
  readonly dimensionId: string;
  readonly incrementTicks: number;
  /** Empty list means usable for any raw ingredient in this dimension. */
  readonly allowedIngredientIds: readonly string[];
}
export interface StockEntry {
  readonly ingredientId: string;
  readonly dimensionId: string;
  readonly availableTicks: number;
}
export interface Bottle {
  readonly id: string;
  readonly mixture: Mixture;
  readonly available: boolean;
}
export interface Workbench {
  readonly dimensionId: string;
  readonly mixture: Mixture;
  readonly tools: readonly ToolSpec[];
  readonly stock: readonly StockEntry[];
  readonly bottles: readonly Bottle[];
}
export interface ToolUse {
  readonly toolId: string;
  readonly uses: number;
}
export interface AdjustmentStep {
  readonly ingredientId: string;
  readonly toolId: string;
  readonly quantityTicks: number;
}
export interface AdjustmentPlan {
  readonly additions: Mixture;
  readonly steps: readonly AdjustmentStep[];
}

function fields(value: Record<string, unknown>, names: readonly string[]): boolean {
  return Object.keys(value).length === names.length &&
    names.every((name) => Object.hasOwn(value, name));
}
function uniqueIds(ids: readonly string[]): boolean {
  return new Set(ids).size === ids.length;
}

/** Reconstruct from untrusted input, taking copies and validating all invariants. */
export function createWorkbench(raw: unknown): Result<Workbench> {
  if (!isRecord(raw) || !fields(raw, ["dimensionId", "mixture", "tools", "stock", "bottles"]) ||
      !isId(raw.dimensionId) || !Array.isArray(raw.tools) ||
      !Array.isArray(raw.stock) || !Array.isArray(raw.bottles) ||
      raw.tools.length > 64 || raw.stock.length > 200 || raw.bottles.length > 200) {
    return failure("MALFORMED", "Invalid workbench.");
  }
  const mixture = validateMixture(raw.mixture);
  if (!mixture.ok) return mixture;
  if (mixture.value.dimensionId !== raw.dimensionId) {
    return failure("DIMENSION_MISMATCH", "Workbench and cauldron dimensions differ.");
  }

  const tools: ToolSpec[] = [];
  for (const t of raw.tools) {
    if (!isRecord(t) || !fields(t, ["id", "dimensionId", "incrementTicks", "allowedIngredientIds"]) ||
        !isId(t.id) || !isId(t.dimensionId) || !isTicks(t.incrementTicks, false) ||
        t.incrementTicks > MAX_TOOL_INCREMENT ||
        !Array.isArray(t.allowedIngredientIds) ||
        t.allowedIngredientIds.some((id: unknown) => !isId(id)) ||
        !uniqueIds(t.allowedIngredientIds)) {
      return failure("INVALID_TOOL", "Tool increments, IDs and allowed ingredients must be valid.");
    }
    if (t.dimensionId !== raw.dimensionId) return failure("DIMENSION_MISMATCH", "Tool uses incompatible units.");
    tools.push(Object.freeze({
      id: t.id, dimensionId: t.dimensionId, incrementTicks: t.incrementTicks,
      allowedIngredientIds: Object.freeze([...t.allowedIngredientIds]),
    }));
  }
  if (!uniqueIds(tools.map((t) => t.id))) return failure("DUPLICATE_ID", "Duplicate tool ID.");

  const stock: StockEntry[] = [];
  for (const s of raw.stock) {
    if (!isRecord(s) || !fields(s, ["ingredientId", "dimensionId", "availableTicks"]) ||
        !isId(s.ingredientId) || !isId(s.dimensionId) || !isTicks(s.availableTicks)) {
      return failure("INVALID_QUANTITY", "Invalid stock entry.");
    }
    if (s.dimensionId !== raw.dimensionId) return failure("DIMENSION_MISMATCH", "Stock has incompatible units.");
    stock.push(Object.freeze({
      ingredientId: s.ingredientId, dimensionId: s.dimensionId,
      availableTicks: s.availableTicks,
    }));
  }
  if (!uniqueIds(stock.map((s) => s.ingredientId))) return failure("DUPLICATE_ID", "Duplicate stock entry.");

  const bottles: Bottle[] = [];
  for (const b of raw.bottles) {
    if (!isRecord(b) || !fields(b, ["id", "mixture", "available"]) ||
        !isId(b.id) || typeof b.available !== "boolean") {
      return failure("MALFORMED", "Malformed premixed bottle.");
    }
    const contents = validateMixture(b.mixture, false);
    if (!contents.ok) return contents;
    if (contents.value.dimensionId !== raw.dimensionId) {
      return failure("DIMENSION_MISMATCH", "Bottle is in incompatible units.");
    }
    bottles.push(Object.freeze({ id: b.id, mixture: contents.value, available: b.available }));
  }
  if (!uniqueIds(bottles.map((b) => b.id))) return failure("DUPLICATE_ID", "Duplicate bottle ID.");
  return success(Object.freeze({
    dimensionId: raw.dimensionId, mixture: mixture.value,
    tools: Object.freeze(tools), stock: Object.freeze(stock), bottles: Object.freeze(bottles),
  }));
}

export function newWorkbench(dimensionId: string, tools: readonly ToolSpec[],
  stock: readonly StockEntry[], bottles: readonly Bottle[] = []): Result<Workbench> {
  const empty = emptyMixture(dimensionId);
  if (!empty.ok) return empty;
  return createWorkbench({ dimensionId, mixture: empty.value, tools, stock, bottles });
}

/**
 * PR08 prefilled cauldron: an authored liquid already mixed before this
 * student's attempt begins. Reconstruct/validate the Workbench, debit
 * every raw-stock component exactly once, and commit everything atomically.
 * Do not pretend that the prefilled mixture was prepared with the tools
 * currently offered to the student. This is ONLY a setup operation.
 */
export function preloadStartingMixture(state: Workbench, initial: unknown): Result<Workbench> {
  const checked = createWorkbench(state);
  if (!checked.ok) return checked;
  const start = validateMixture(initial, false);
  if (!start.ok) return start;
  if (start.value.dimensionId !== checked.value.dimensionId) {
    return failure("DIMENSION_MISMATCH", "Starting potion and cauldron units differ.");
  }
  if (checked.value.mixture.totalTicks !== 0) {
    return failure("INVALID_PHASE", "A starting potion can only be placed in an empty cauldron.");
  }
  for (const item of start.value.components) {
    const stock = checked.value.stock.find((entry) => entry.ingredientId === item.ingredientId);
    if (!stock || stock.dimensionId !== start.value.dimensionId ||
        stock.availableTicks < item.ticks) {
      return failure("INSUFFICIENT_STOCK", "The starting potion exceeds available raw ingredient stock.");
    }
  }
  const stocked = checked.value.stock.map((entry) => Object.freeze({
    ...entry,
    availableTicks: entry.availableTicks -
      (start.value.components.find((part) => part.ingredientId === entry.ingredientId)?.ticks ?? 0),
  }));
  return createWorkbench({
    ...checked.value, mixture: start.value, stock: stocked,
  });
}

export function addWithTool(state: Workbench, ingredientId: unknown,
  amountTicks: unknown, toolId: unknown): Result<Workbench> {
  const valid = createWorkbench(state);
  if (!valid.ok) return valid;
  if (!isId(ingredientId) || !isId(toolId) || !isTicks(amountTicks, false)) {
    return failure("INVALID_QUANTITY", "A valid ingredient, tool and positive amount are required.");
  }
  const current = valid.value;
  const tool = current.tools.find((t) => t.id === toolId);
  if (!tool || (tool.allowedIngredientIds.length > 0 &&
      !tool.allowedIngredientIds.includes(ingredientId))) {
    return failure("INVALID_TOOL", "This tool cannot measure that ingredient.");
  }
  if (amountTicks % tool.incrementTicks !== 0) {
    return failure("TOOL_INCREMENT", "The amount is not a whole number of tool increments.");
  }
  const available = current.stock.find((s) => s.ingredientId === ingredientId);
  if (!available || available.availableTicks < amountTicks) {
    return failure("INSUFFICIENT_STOCK", "Insufficient raw ingredient stock.");
  }
  const portion = createMixture(current.dimensionId, [{ ingredientId, ticks: amountTicks }]);
  if (!portion.ok) return portion;
  const combined = addMixtures(current.mixture, portion.value);
  if (!combined.ok) return combined; // No stock decremented on overflow.
  return success(Object.freeze({
    ...current, mixture: combined.value,
    stock: Object.freeze(current.stock.map((s) =>
      s.ingredientId === ingredientId
        ? Object.freeze({ ...s, availableTicks: s.availableTicks - amountTicks }) : s)),
  }));
}

/** A sealed premix transfers *all* constituent ticks or nothing. */
export function transferWholeBottle(state: Workbench, bottleId: unknown,
  requestedTicks?: unknown): Result<Workbench> {
  const valid = createWorkbench(state);
  if (!valid.ok) return valid;
  if (!isId(bottleId)) return failure("UNKNOWN_BOTTLE", "Invalid bottle ID.");
  const bottle = valid.value.bottles.find((b) => b.id === bottleId);
  if (!bottle) return failure("UNKNOWN_BOTTLE", "Bottle does not exist.");
  if (!bottle.available) return failure("BOTTLE_CONSUMED", "Bottle has already been poured.");
  if (requestedTicks !== undefined &&
      (!isTicks(requestedTicks, false) || requestedTicks !== bottle.mixture.totalTicks)) {
    return failure("WHOLE_BOTTLE_ONLY", "Premixes must be transferred in their entirety.");
  }
  const combined = addMixtures(valid.value.mixture, bottle.mixture);
  if (!combined.ok) return combined; // The original bottle remains available.
  return success(Object.freeze({
    ...valid.value, mixture: combined.value,
    bottles: Object.freeze(valid.value.bottles.map((b) =>
      b.id === bottleId ? Object.freeze({ ...b, available: false }) : b)),
  }));
}

interface HeapNode {
  readonly distance: number;
  readonly residue: number;
}
function heapPush(heap: HeapNode[], item: HeapNode): void {
  heap.push(item);
  let i = heap.length - 1;
  while (i > 0) {
    const parent = Math.floor((i - 1) / 2);
    const previous = heap[parent];
    if (!previous || previous.distance <= item.distance) break;
    heap[i] = previous;
    i = parent;
  }
  heap[i] = item;
}
function heapPop(heap: HeapNode[]): HeapNode | undefined {
  const first = heap[0];
  const last = heap.pop();
  if (!first || !last || heap.length === 0) return first;
  let i = 0;
  while (i * 2 + 1 < heap.length) {
    let child = i * 2 + 1;
    const right = child + 1;
    if (right < heap.length && (heap[right]?.distance ?? Infinity) <
        (heap[child]?.distance ?? Infinity)) child = right;
    if ((heap[child]?.distance ?? Infinity) >= last.distance) break;
    heap[i] = heap[child]!;
    i = child;
  }
  heap[i] = last;
  return first;
}

/**
 * Construct an exact, nonnegative tool-use witness using shortest residue paths.
 * Unlike a gcd-only check, this rejects e.g. 1 tick from tools of 2 and 3.
 * At most 10,000 residues; bounded integer weights, independent of target size.
 */
export function planToolUses(amountTicks: unknown,
  tools: readonly ToolSpec[], ingredientId: unknown): Result<readonly ToolUse[]> {
  if (!isTicks(amountTicks) || !isId(ingredientId)) {
    return failure("INVALID_QUANTITY", "Invalid adjustment amount or ingredient.");
  }
  if (amountTicks === 0) return success(Object.freeze([]));
  const eligible = tools.filter((t) => t.allowedIngredientIds.length === 0 ||
    t.allowedIngredientIds.includes(ingredientId));
  if (eligible.length === 0 || eligible.some((t) =>
    !isId(t.id) || !isTicks(t.incrementTicks, false) ||
    t.incrementTicks > MAX_TOOL_INCREMENT) ||
    !uniqueIds(eligible.map((t) => t.id))) {
    return failure("INVALID_TOOL", "No valid tool available for the ingredient.");
  }
  const ordered = [...eligible].sort((a, b) =>
    a.incrementTicks - b.incrementTicks || a.id.localeCompare(b.id));
  const modulus = ordered[0]!.incrementTicks;
  const destination = amountTicks % modulus;
  const distances = new Array<number>(modulus).fill(Infinity);
  const previous = new Array<number>(modulus).fill(-1);
  const used = new Array<number>(modulus).fill(-1);
  const heap: HeapNode[] = [];
  distances[0] = 0;
  heapPush(heap, { distance: 0, residue: 0 });
  while (heap.length > 0) {
    const node = heapPop(heap)!;
    if (node.distance !== distances[node.residue]) continue;
    if (node.residue === destination) break;
    for (let j = 0; j < ordered.length; j++) {
      const increment = ordered[j]!.incrementTicks;
      const distance = node.distance + increment;
      if (distance > amountTicks || distance > MAX_TICKS) continue;
      const next = (node.residue + increment) % modulus;
      if (distance < (distances[next] ?? Infinity)) {
        distances[next] = distance;
        previous[next] = node.residue;
        used[next] = j;
        heapPush(heap, { distance, residue: next });
      }
    }
  }
  const minimum = distances[destination] ?? Infinity;
  if (!Number.isFinite(minimum) || minimum > amountTicks) {
    return failure("UNATTAINABLE", "Cannot make this exact amount with the available tools.");
  }
  const counts = new Array<number>(ordered.length).fill(0);
  let residue = destination;
  while (residue !== 0) {
    const j = used[residue] ?? -1;
    if (j < 0) return failure("UNATTAINABLE", "No constructive tool path.");
    counts[j] = (counts[j] ?? 0) + 1;
    residue = previous[residue] ?? -1;
    if (residue < 0) return failure("UNATTAINABLE", "Invalid constructive tool path.");
  }
  counts[0] = (counts[0] ?? 0) + (amountTicks - minimum) / modulus;
  return success(Object.freeze(ordered.flatMap((tool, index) => {
    const uses = counts[index] ?? 0;
    return uses > 0 ? [Object.freeze({ toolId: tool.id, uses })] : [];
  })));
}

/** Prove additive feasibility with the available stock and restricted equipment. */
export function planAdjustment(state: Workbench, target: Mixture): Result<AdjustmentPlan> {
  const current = createWorkbench(state);
  if (!current.ok) return current;
  const desired = validateMixture(target);
  if (!desired.ok) return desired;
  const delta = requiredAdditions(current.value.mixture, desired.value);
  if (!delta.ok) return delta;
  const steps: AdjustmentStep[] = [];
  for (const entry of delta.value.components) {
    const stock = current.value.stock.find((s) => s.ingredientId === entry.ingredientId);
    if (!stock || stock.availableTicks < entry.ticks) {
      return failure("INSUFFICIENT_STOCK", "Insufficient stock for this additive adjustment.");
    }
    const uses = planToolUses(entry.ticks, current.value.tools, entry.ingredientId);
    if (!uses.ok) return uses;
    for (const use of uses.value) {
      const tool = current.value.tools.find((t) => t.id === use.toolId)!;
      const amount = BigInt(use.uses) * BigInt(tool.incrementTicks);
      if (amount > BigInt(MAX_TICKS)) return failure("OVERFLOW", "Tool plan overflows.");
      steps.push(Object.freeze({
        ingredientId: entry.ingredientId, toolId: use.toolId,
        quantityTicks: Number(amount),
      }));
    }
  }
  return success(Object.freeze({
    additions: delta.value, steps: Object.freeze(steps),
  }));
}
