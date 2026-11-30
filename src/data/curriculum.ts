/**
 * Nine constructive Academy *test fixtures*, not release content.
 * Deliberately not imported by src/main.ts or bundled into the browser:
 * witnesses contain intended amounts and would leak answers in scored UI.
 */
import { evaluateOrder, validateCatalogue, validateOrder } from "../domain/catalogue.ts";
import { canonicalRatio, createMixture, emptyMixture, exactShare, failure,
  sameMixture, success } from "../domain/exact.ts";
import { addWithTool, createWorkbench, transferWholeBottle } from "../domain/equipment.ts";
import type { OrderVerdict } from "../domain/catalogue.ts";
import type { Component, Mixture, RatioPart, Result } from "../domain/exact.ts";
import type { Bottle, StockEntry, ToolSpec, Workbench } from "../domain/equipment.ts";

export type WitnessAction =
  | Readonly<{ type: "raw"; ingredientId: string; toolId: string; ticks: number }>
  | Readonly<{ type: "bottle"; bottleId: string }>;
export interface FixtureBottle {
  readonly id: string;
  readonly components: readonly Component[];
}
export interface CurriculumFixture {
  readonly id: string;
  readonly rank: number;
  readonly title: string;
  readonly dimensionId: string;
  readonly ratio: readonly RatioPart[];
  readonly targetTicks: number;
  readonly initial: readonly Component[];
  readonly stock: readonly StockEntry[];
  readonly tools: readonly ToolSpec[];
  readonly bottles: readonly FixtureBottle[];
  readonly witness: readonly WitnessAction[];
}
export interface FixtureEvidence {
  readonly expected: Mixture;
  readonly finished: Workbench;
  readonly verdict: OrderVerdict;
}

const ml = "ml";
const essence = "essence";
const amounts = (...pairs: readonly (readonly [string, number])[]): Component[] =>
  pairs.map(([ingredientId, ticks]) => ({ ingredientId, ticks }));
const ratios = (...pairs: readonly (readonly [string, number])[]): RatioPart[] =>
  pairs.map(([ingredientId, parts]) => ({ ingredientId, parts }));
const stock = (unit: string, ...entries: readonly (readonly [string, number])[]): StockEntry[] =>
  entries.map(([ingredientId, availableTicks]) =>
    ({ ingredientId, dimensionId: unit, availableTicks }));
const tool = (id: string, unit: string, incrementTicks: number,
  allowedIngredientIds: readonly string[] = []): ToolSpec =>
  ({ id, dimensionId: unit, incrementTicks, allowedIngredientIds });
const raw = (ingredientId: string, ticks: number, toolId: string): WitnessAction =>
  ({ type: "raw", ingredientId, ticks, toolId });
const bottle = (bottleId: string): WitnessAction => ({ type: "bottle", bottleId });

/** No fixture is treated as the only permitted solution; witnesses prove existence. */
export const curriculumFixtures: readonly CurriculumFixture[] = Object.freeze([
  {
    id: "rank-1-share-two", rank: 1, title: "Share ten into 2:3",
    dimensionId: ml, ratio: ratios(["a", 2], ["b", 3]), targetTicks: 10,
    initial: [], stock: stock(ml, ["a", 20], ["b", 20]),
    tools: [tool("drop", ml, 1)], bottles: [],
    witness: [raw("a", 4, "drop"), raw("b", 6, "drop")],
  },
  {
    id: "rank-2-share-three", rank: 2, title: "Share twenty-four into 2:3:1",
    dimensionId: essence, ratio: ratios(["a", 2], ["b", 3], ["c", 1]), targetTicks: 24,
    initial: [], stock: stock(essence, ["a", 32], ["b", 32], ["c", 32]),
    tools: [tool("scoop", essence, 1)], bottles: [],
    witness: [raw("a", 8, "scoop"), raw("b", 12, "scoop"), raw("c", 4, "scoop")],
  },
  {
    id: "rank-3-pairs", rank: 3, title: "Paired A, 3-unit B and 1:6 at fourteen",
    dimensionId: essence, ratio: ratios(["a", 1], ["b", 6]), targetTicks: 14,
    initial: [], stock: stock(essence, ["a", 20], ["b", 20]),
    tools: [tool("pair-press", essence, 2, ["a"]), tool("triple-scoop", essence, 3, ["b"])],
    bottles: [],
    witness: [raw("a", 2, "pair-press"), raw("b", 12, "triple-scoop")],
  },
  {
    id: "rank-4-three-tools", rank: 4, title: "Three components with 2/3/1 increments",
    dimensionId: essence, ratio: ratios(["a", 2], ["b", 3], ["c", 1]), targetTicks: 24,
    initial: [], stock: stock(essence, ["a", 20], ["b", 20], ["c", 20]),
    tools: [
      tool("pair-a", essence, 2, ["a"]),
      tool("triple-b", essence, 3, ["b"]),
      tool("single-c", essence, 1, ["c"]),
    ], bottles: [],
    witness: [raw("a", 8, "pair-a"), raw("b", 12, "triple-b"), raw("c", 4, "single-c")],
  },
  {
    id: "rank-5-adjust-two", rank: 5, title: "8 at 1:3 adjusted to 9 at 1:2",
    dimensionId: ml, ratio: ratios(["a", 1], ["b", 2]), targetTicks: 9,
    initial: amounts(["a", 2], ["b", 6]),
    stock: stock(ml, ["a", 8], ["b", 8]), tools: [tool("drop", ml, 1)],
    bottles: [], witness: [raw("a", 1, "drop")],
  },
  {
    id: "rank-6-adjust-three", rank: 6, title: "12 at 1:2:3 adjusted to 14 at 2:2:3",
    dimensionId: ml, ratio: ratios(["a", 2], ["b", 2], ["c", 3]), targetTicks: 14,
    initial: amounts(["a", 2], ["b", 4], ["c", 6]),
    stock: stock(ml, ["a", 8], ["b", 8], ["c", 8]), tools: [tool("pair", ml, 2, ["a"])],
    bottles: [], witness: [raw("a", 2, "pair")],
  },
  {
    id: "rank-7-two-bottles", rank: 7, title: "4 at 1:3 and 6 at 1:1 produce 10 at 2:3",
    dimensionId: ml, ratio: ratios(["a", 2], ["b", 3]), targetTicks: 10,
    initial: [], stock: [], tools: [],
    bottles: [
      { id: "first", components: amounts(["a", 1], ["b", 3]) },
      { id: "second", components: amounts(["a", 3], ["b", 3]) },
      { id: "decoy", components: amounts(["a", 2], ["b", 2]) },
    ],
    witness: [bottle("first"), bottle("second")],
  },
  {
    id: "rank-8-three-bottles", rank: 8, title: "Two triple-part premixes to 1:1:1",
    dimensionId: essence, ratio: ratios(["a", 1], ["b", 1], ["c", 1]), targetTicks: 12,
    initial: [], stock: [], tools: [],
    bottles: [
      { id: "first", components: amounts(["a", 1], ["b", 2], ["c", 3]) },
      { id: "second", components: amounts(["a", 3], ["b", 2], ["c", 1]) },
      { id: "decoy", components: amounts(["a", 1], ["b", 1], ["c", 4]) },
    ],
    witness: [bottle("first"), bottle("second")],
  },
  {
    id: "rank-9-master-four", rank: 9, title: "Two premixes and 2 A yield 3:3:2:4",
    dimensionId: essence,
    ratio: ratios(["a", 3], ["b", 3], ["c", 2], ["d", 4]), targetTicks: 12,
    initial: [], stock: stock(essence, ["a", 10]),
    tools: [tool("pair-a", essence, 2, ["a"])],
    bottles: [
      { id: "ab", components: amounts(["a", 1], ["b", 3]) },
      { id: "cd", components: amounts(["c", 2], ["d", 4]) },
    ],
    witness: [bottle("ab"), raw("a", 2, "pair-a"), bottle("cd")],
  },
]);

/** Replay real domain operations, not an externally asserted expected-answer list. */
export function executeFixtureWitness(fixture: CurriculumFixture,
  actions: readonly WitnessAction[] = fixture.witness): Result<FixtureEvidence> {
  const ratio = canonicalRatio(fixture.dimensionId, fixture.ratio);
  if (!ratio.ok) return ratio;
  const expected = exactShare(ratio.value, fixture.targetTicks);
  if (!expected.ok) return expected;
  const ingredientIds = new Set([
    ...fixture.ratio.map((p) => p.ingredientId),
    ...fixture.initial.map((c) => c.ingredientId),
    ...fixture.stock.map((s) => s.ingredientId),
    ...fixture.bottles.flatMap((b) => b.components.map((c) => c.ingredientId)),
  ]);
  const catalogue = validateCatalogue({
    dimensions: [{ id: fixture.dimensionId, label: fixture.dimensionId, baseUnit: fixture.dimensionId }],
    ingredients: [...ingredientIds].map((id) => ({
      id, label: id.toUpperCase(), dimensionId: fixture.dimensionId,
    })),
    effects: [{ id: "effect-" + fixture.rank, label: "Curriculum effect" }],
    recipes: [{
      id: "recipe-" + fixture.rank, effectId: "effect-" + fixture.rank,
      dimensionId: fixture.dimensionId, parts: fixture.ratio,
    }],
  });
  if (!catalogue.ok) return catalogue;
  const order = validateOrder(catalogue.value, {
    id: fixture.id, recipeId: "recipe-" + fixture.rank, requestedTotalTicks: fixture.targetTicks,
  });
  if (!order.ok) return order;
  const initial = fixture.initial.length > 0 ?
    createMixture(fixture.dimensionId, fixture.initial) : emptyMixture(fixture.dimensionId);
  if (!initial.ok) return initial;
  const bottles: Bottle[] = [];
  for (const item of fixture.bottles) {
    const contents = createMixture(fixture.dimensionId, item.components);
    if (!contents.ok) return contents;
    bottles.push({ id: item.id, mixture: contents.value, available: true });
  }
  const startingBench = createWorkbench({
    dimensionId: fixture.dimensionId, mixture: initial.value,
    stock: fixture.stock, tools: fixture.tools, bottles,
  });
  if (!startingBench.ok) return startingBench;
  let bench: Workbench = startingBench.value;
  for (const action of actions) {
    const result: Result<Workbench> = action.type === "raw" ?
      addWithTool(bench, action.ingredientId, action.ticks, action.toolId) :
      transferWholeBottle(bench, action.bottleId);
    if (!result.ok) return result;
    bench = result.value;
  }
  const verdict = evaluateOrder(catalogue.value, order.value, bench.mixture);
  if (!verdict.ok) return verdict;
  if (!verdict.value.orderAccepted || !sameMixture(bench.mixture, expected.value)) {
    return failure("UNATTAINABLE", "Provided witness fails the requested order.");
  }
  return success(Object.freeze({
    expected: expected.value, finished: bench, verdict: verdict.value,
  }));
}
