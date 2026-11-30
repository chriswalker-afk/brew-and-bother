import test from "node:test";
import assert from "node:assert/strict";
import { createMixture, emptyMixture, MAX_TICKS, requiredAdditions, sameMixture } from "../../src/domain/exact.ts";
import { addWithTool, createWorkbench, newWorkbench, planAdjustment,
  planToolUses, transferWholeBottle } from "../../src/domain/equipment.ts";
import type { Mixture, Result } from "../../src/domain/exact.ts";
import type { Bottle, ToolSpec, Workbench } from "../../src/domain/equipment.ts";

function value<T>(result: Result<T>): T {
  assert.equal(result.ok, true, result.ok ? "" : result.error.message);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function error<T>(result: Result<T>, code: string): void {
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error.code, code);
}
const mix = (items: readonly [string, number][], dimensionId = "ml"): Mixture =>
  value(createMixture(dimensionId, items.map(([ingredientId, ticks]) => ({ ingredientId, ticks }))));
const tool = (id: string, incrementTicks: number, allowedIngredientIds: readonly string[] = []): ToolSpec =>
  ({ id, dimensionId: "ml", incrementTicks, allowedIngredientIds });
const bench = (): Workbench => value(newWorkbench("ml",
  [tool("pair-a", 2, ["a"]), tool("triple-b", 3, ["b"]), tool("single", 1)],
  [
    { ingredientId: "a", dimensionId: "ml", availableTicks: 20 },
    { ingredientId: "b", dimensionId: "ml", availableTicks: 20 },
  ],
));

test("constructing an empty workbench does not invent a potion", () => {
  const state = bench();
  assert.equal(state.mixture.totalTicks, 0);
  assert.deepEqual(state.mixture.components, []);
  assert.ok(Object.isFrozen(state) && Object.isFrozen(state.tools) &&
    Object.isFrozen(state.stock) && Object.isFrozen(state.bottles));
});

test("measuring respects allowed ingredients, positive increments and atomic stock", () => {
  const state = bench();
  const a = value(addWithTool(state, "a", 4, "pair-a"));
  assert.equal(a.mixture.totalTicks, 4);
  assert.deepEqual(a.mixture.components, [{ ingredientId: "a", ticks: 4 }]);
  assert.equal(a.stock[0]?.availableTicks, 16);
  assert.equal(state.mixture.totalTicks, 0);
  assert.equal(state.stock[0]?.availableTicks, 20);
  const b = value(addWithTool(a, "b", 6, "triple-b"));
  assert.deepEqual(b.mixture.components, [
    { ingredientId: "a", ticks: 4 }, { ingredientId: "b", ticks: 6 },
  ]);
  assert.equal(b.stock[1]?.availableTicks, 14);
  error(addWithTool(state, "b", 3, "pair-a"), "INVALID_TOOL");
  error(addWithTool(state, "a", 3, "pair-a"), "TOOL_INCREMENT");
  error(addWithTool(state, "a", 0, "pair-a"), "INVALID_QUANTITY");
  error(addWithTool(state, "a", 1.5, "single"), "INVALID_QUANTITY");
  error(addWithTool(state, "a", 21, "single"), "INSUFFICIENT_STOCK");
  error(addWithTool(state, "c", 1, "single"), "INSUFFICIENT_STOCK");
  assert.deepEqual(state.stock[0], { ingredientId: "a", dimensionId: "ml", availableTicks: 20 });
});

test("overflow rejection keeps cauldron and inventory unchanged", () => {
  const state = value(createWorkbench({
    dimensionId: "ml",
    mixture: mix([["a", MAX_TICKS]]),
    stock: [{ ingredientId: "b", dimensionId: "ml", availableTicks: 1 }],
    tools: [tool("single", 1)],
    bottles: [],
  }));
  const before = JSON.stringify(state);
  error(addWithTool(state, "b", 1, "single"), "OVERFLOW");
  assert.equal(JSON.stringify(state), before);
});

test("sealed premixes transfer whole quantities exactly once; partial transfer is rejected", () => {
  const bottles: Bottle[] = [
    { id: "one", mixture: mix([["a", 1], ["b", 3]]), available: true },
    { id: "two", mixture: mix([["a", 3], ["b", 3]]), available: true },
  ];
  const initial = value(newWorkbench("ml", [], [], bottles));
  const before = JSON.stringify(initial);
  error(transferWholeBottle(initial, "one", 2), "WHOLE_BOTTLE_ONLY");
  error(transferWholeBottle(initial, "one", 4.5), "WHOLE_BOTTLE_ONLY");
  assert.equal(JSON.stringify(initial), before);
  const first = value(transferWholeBottle(initial, "one", 4));
  assert.equal(first.mixture.totalTicks, 4);
  assert.equal(first.bottles[0]?.available, false);
  assert.equal(initial.bottles[0]?.available, true);
  error(transferWholeBottle(first, "one"), "BOTTLE_CONSUMED");
  const second = value(transferWholeBottle(first, "two"));
  assert.deepEqual(second.mixture.components, [
    { ingredientId: "a", ticks: 4 }, { ingredientId: "b", ticks: 6 },
  ]);
  assert.equal(second.mixture.totalTicks, 10);
  assert.equal(second.bottles[1]?.available, false);
  error(transferWholeBottle(initial, "other"), "UNKNOWN_BOTTLE");
  assert.equal(JSON.stringify(initial), before);
});

test("premix overflow or dimension failure is rejected before consuming the bottle", () => {
  const current = value(createWorkbench({
    dimensionId: "ml", mixture: mix([["a", MAX_TICKS]]),
    tools: [], stock: [],
    bottles: [{ id: "one", mixture: mix([["b", 1]]), available: true }],
  }));
  error(transferWholeBottle(current, "one"), "OVERFLOW");
  assert.equal(current.bottles[0]?.available, true);
  error(createWorkbench({
    dimensionId: "ml", mixture: value(emptyMixture("ml")), stock: [], tools: [],
    bottles: [{ id: "wrong", mixture: mix([["a", 1]], "essence"), available: true }],
  }), "DIMENSION_MISMATCH");
});

test("tool reachability is constructive, not just divisible by the gcd", () => {
  const tools = [tool("pair", 2), tool("triple", 3)];
  error(planToolUses(1, tools, "a"), "UNATTAINABLE");
  error(planToolUses(7, [tool("four", 4), tool("six", 6)], "a"), "UNATTAINABLE");
  for (const amount of [0, 2, 3, 4, 5, 6, 7, 8, 11, 999_999_999]) {
    const plan = value(planToolUses(amount, tools, "a"));
    const ticks = plan.reduce((sum, use) =>
      sum + use.uses * tools.find((t) => t.id === use.toolId)!.incrementTicks, 0);
    assert.equal(ticks, amount);
    assert.ok(plan.every((entry) => Number.isSafeInteger(entry.uses) && entry.uses > 0));
  }
  error(planToolUses(1, [tool("pair", 2, ["b"])], "a"), "INVALID_TOOL");
  error(planToolUses(-1, tools, "a"), "INVALID_QUANTITY");
  error(planToolUses(3, [tool("bad", 10_001)], "a"), "INVALID_TOOL");
});

test("tool planner handles finite impossible sums without assuming gcd implies feasibility", () => {
  const tools = [tool("four", 4), tool("nine", 9)];
  for (const quantity of [1, 2, 3, 5, 6, 7, 10, 11, 14, 15]) {
    error(planToolUses(quantity, tools, "a"), "UNATTAINABLE");
  }
  for (const quantity of [4, 8, 9, 12, 13, 17, 18, 21, 22, 25, 27]) {
    const uses = value(planToolUses(quantity, tools, "a"));
    assert.equal(uses.reduce((total, entry) =>
      total + entry.uses * tools.find((t) => t.id === entry.toolId)!.incrementTicks, 0), quantity);
  }
});

test("additive plan verifies stock and legal equipment before providing actions", () => {
  const initial = value(createWorkbench({
    dimensionId: "ml", mixture: mix([["a", 2], ["b", 6]]),
    stock: [{ ingredientId: "a", dimensionId: "ml", availableTicks: 2 }],
    tools: [tool("dropper", 1, ["a"])], bottles: [],
  }));
  const desired = mix([["a", 3], ["b", 6]]);
  const plan = value(planAdjustment(initial, desired));
  assert.deepEqual(plan.additions.components, [{ ingredientId: "a", ticks: 1 }]);
  assert.deepEqual(plan.steps, [{ ingredientId: "a", toolId: "dropper", quantityTicks: 1 }]);
  const after = plan.steps.reduce((state, step) =>
    value(addWithTool(state, step.ingredientId, step.quantityTicks, step.toolId)), initial);
  assert.equal(sameMixture(after.mixture, desired), true);
  assert.equal(initial.stock[0]?.availableTicks, 2);
  error(planAdjustment(initial, mix([["a", 1], ["b", 6]])), "NEGATIVE_ADJUSTMENT");
  error(planAdjustment(initial, mix([["a", 3], ["b", 6]], "essence")), "DIMENSION_MISMATCH");
  const paired = value(createWorkbench({
    ...initial, tools: [tool("pair", 2, ["a"])],
  }));
  error(planAdjustment(paired, desired), "UNATTAINABLE");
  const lowStock = value(createWorkbench({
    ...initial, stock: [{ ingredientId: "a", dimensionId: "ml", availableTicks: 0 }],
  }));
  error(planAdjustment(lowStock, desired), "INSUFFICIENT_STOCK");
});

test("adjustment can be satisfied by multiple mathematically legal tool combinations", () => {
  const initial = value(newWorkbench("ml",
    [tool("pair", 2), tool("triple", 3), tool("single", 1)],
    [{ ingredientId: "a", dimensionId: "ml", availableTicks: 10 }],
  ));
  const target = mix([["a", 5]]);
  const planned = value(planAdjustment(initial, target));
  const program = planned.steps.reduce((state, step) =>
    value(addWithTool(state, step.ingredientId, step.quantityTicks, step.toolId)), initial);
  const alternative = value(addWithTool(value(addWithTool(initial, "a", 2, "pair")),
    "a", 3, "triple"));
  assert.equal(sameMixture(program.mixture, target), true);
  assert.equal(sameMixture(alternative.mixture, target), true);
  assert.deepEqual(value(requiredAdditions(program.mixture, alternative.mixture)).components, []);
});

test("malformed equipment, conflicting IDs and dimensions are rejected", () => {
  const base = bench();
  error(createWorkbench({ ...base, tools: [tool("pair", 0)] }), "INVALID_TOOL");
  error(createWorkbench({ ...base, tools: [tool("pair", 1), tool("pair", 2)] }), "DUPLICATE_ID");
  error(createWorkbench({ ...base, tools: [tool("pair", 1, ["a", "a"])] }), "INVALID_TOOL");
  error(createWorkbench({ ...base, tools: [{ ...tool("pair", 2), dimensionId: "essence" }] }),
    "DIMENSION_MISMATCH");
  error(createWorkbench({ ...base, stock: [...base.stock, base.stock[0]] }), "DUPLICATE_ID");
  error(createWorkbench({ ...base, stock: [{
    ingredientId: "a", dimensionId: "essence", availableTicks: 10,
  }] }), "DIMENSION_MISMATCH");
  error(createWorkbench({ ...base, bottles: [{
    id: "empty", mixture: value(emptyMixture("ml")), available: true,
  }] }), "EMPTY_MIXTURE");
  error(createWorkbench({ ...base, bottles: [
    { id: "x", mixture: mix([["a", 1]]), available: true },
    { id: "x", mixture: mix([["b", 1]]), available: true },
  ] }), "DUPLICATE_ID");
  error(createWorkbench({ ...base, mixture: {
    dimensionId: "ml", components: [{ ingredientId: "a", ticks: 3 }], totalTicks: 99,
  } }), "MALFORMED");
  error(createWorkbench({ ...base, unexpected: true }), "MALFORMED");
  assert.equal(base.mixture.totalTicks, 0);
});
