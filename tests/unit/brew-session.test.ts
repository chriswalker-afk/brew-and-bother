import test from "node:test";
import assert from "node:assert/strict";
import {
  PRACTICE_BOTTLE_ID, PRACTICE_CATALOGUE, PRACTICE_ORDER,
  bottleBrew, cancelReset, confirmReset, pourMeasure, pourWholePremix,
  preparedTicks, requestReset, selectIngredient, selectTool, selectUses,
  serveBrew, skipReaction, startPractice,
} from "../../src/app/brew-session.ts";
import type { BrewSession } from "../../src/app/brew-session.ts";
import type { Result } from "../../src/domain/exact.ts";

function value<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function error<T>(result: Result<T>, code: string): void {
  assert.equal(result.ok, false, "Invalid action must be rejected");
  if (!result.ok) assert.equal(result.error.code, code);
}
function measure(session: BrewSession, ingredientId: string, toolId: string, uses: number): BrewSession {
  const jar = value(selectIngredient(session, ingredientId));
  const tool = value(selectTool(jar, toolId));
  const amount = value(selectUses(tool, uses));
  return value(pourMeasure(amount));
}
function bottleAndServe(session: BrewSession): BrewSession {
  return value(serveBrew(value(bottleBrew(session))));
}
const A = "elephant-breath";
const B = "echo-jelly";

test("practice uses one authored 10 mL, 2:3 order; no Academy fixtures in the app", () => {
  assert.equal(PRACTICE_ORDER.requestedTotalTicks, 10);
  assert.equal(PRACTICE_ORDER.recipeId, "hearing");
  assert.equal(PRACTICE_CATALOGUE.recipes.length, 2);
  assert.deepEqual(PRACTICE_CATALOGUE.recipes[0]?.parts.map((p) => p.parts), [2, 3]);
});

test("a fresh session is exact, empty, sealed and immutable", () => {
  const state = startPractice();
  assert.equal(state.phase, "measuring");
  assert.equal(state.workbench.dimensionId, "ml");
  assert.equal(state.workbench.mixture.totalTicks, 0);
  assert.equal(state.bottled, null);
  assert.equal(state.verdict, null);
  assert.equal(state.servedCount, 0);
  assert.equal(preparedTicks(state), 0);
  assert.ok(Object.isFrozen(state) && Object.isFrozen(state.workbench));
  assert.equal(state.workbench.bottles[0]?.mixture.totalTicks, 4);
  assert.equal(state.workbench.bottles[0]?.available, true);
});

test("correct independent path: exact measures -> seal -> one-time serve", () => {
  const initial = startPractice();
  const a = measure(initial, A, "scoop", 2); // 4 mL via two 2mL scoops.
  const b = measure(a, B, "scoop", 3); // 6 mL via three 2mL scoops.
  assert.deepEqual(b.workbench.mixture.components, [
    { ingredientId: B, ticks: 6 }, { ingredientId: A, ticks: 4 },
  ].sort((left, right) => left.ingredientId.localeCompare(right.ingredientId)));
  assert.equal(b.workbench.mixture.totalTicks, 10);
  assert.equal(b.workbench.stock.find((s) => s.ingredientId === A)?.availableTicks, 16);
  assert.equal(initial.workbench.stock.find((s) => s.ingredientId === A)?.availableTicks, 20);
  const sealed = value(bottleBrew(b));
  assert.equal(sealed.phase, "bottled");
  assert.equal(sealed.bottled, sealed.workbench.mixture);
  error(pourMeasure(sealed), "INVALID_PHASE");
  error(pourWholePremix(sealed, PRACTICE_BOTTLE_ID), "INVALID_PHASE");
  const served = value(serveBrew(sealed));
  assert.equal(served.phase, "resolved");
  assert.equal(served.servedCount, 1);
  assert.equal(served.verdict?.reason, "success");
  assert.equal(served.verdict?.orderAccepted, true);
  error(serveBrew(served), "INVALID_PHASE");
});

test("wrong volume is distinct from wrong effect and cannot be incorrectly credited", () => {
  const a = measure(startPractice(), A, "scoop", 1);
  const b = measure(a, B, "dropper", 3);
  const served = bottleAndServe(b);
  assert.equal(served.workbench.mixture.totalTicks, 5);
  assert.equal(served.verdict?.reason, "wrong-volume");
  assert.equal(served.verdict?.effectId, "keen-hearing");
  assert.equal(served.verdict?.orderAccepted, false);
  assert.equal(served.servedCount, 1);
});

test("the alternative known effect, unknown mixture and empty brew have distinct responses", () => {
  const premixed = value(pourWholePremix(startPractice(), PRACTICE_BOTTLE_ID));
  assert.equal(premixed.workbench.mixture.totalTicks, 4);
  assert.equal(premixed.workbench.bottles[0]?.available, false);
  assert.equal(bottleAndServe(premixed).verdict?.reason, "alternate-effect");
  const unknown = bottleAndServe(measure(startPractice(), A, "dropper", 1));
  assert.equal(unknown.verdict?.reason, "unknown-effect");
  assert.equal(unknown.verdict?.effectId, null);
  error(bottleBrew(startPractice()), "EMPTY_MIXTURE");
});

test("whole premixes are atomic and may form a second legitimate path", () => {
  const fresh = startPractice();
  const first = value(pourWholePremix(fresh, PRACTICE_BOTTLE_ID)); // 2 mL each.
  const extraA = measure(first, A, "scoop", 1); // 2 mL A.
  const extraB = measure(extraA, B, "scoop", 2); // 4 mL B.
  const served = bottleAndServe(extraB);
  assert.equal(served.verdict?.reason, "success");
  assert.equal(served.workbench.mixture.totalTicks, 10);
  error(pourWholePremix(first, PRACTICE_BOTTLE_ID), "BOTTLE_CONSUMED");
  assert.equal(fresh.workbench.bottles[0]?.available, true);
  assert.equal(first.workbench.bottles[0]?.available, false);
});

test("preparation is explicit; repeat click, unselected tools and invalid counts are atomic", () => {
  const fresh = startPractice();
  const snapshot = JSON.stringify(fresh);
  error(pourMeasure(fresh), "INVALID_TOOL");
  error(selectTool(fresh, "dropper"), "INVALID_TOOL");
  error(selectIngredient(fresh, "unknown"), "UNKNOWN_REFERENCE");
  error(selectUses(fresh, 3), "INVALID_QUANTITY");
  assert.equal(JSON.stringify(fresh), snapshot);
  const chosen = value(selectIngredient(fresh, A));
  const armed = value(selectTool(chosen, "dropper"));
  error(selectUses(armed, 0), "INVALID_QUANTITY");
  error(selectUses(armed, 1.5), "INVALID_QUANTITY");
  error(selectUses(armed, 6), "INVALID_QUANTITY");
  assert.equal(armed.toolUses, 1);
  const poured = value(pourMeasure(armed));
  assert.equal(poured.workbench.mixture.totalTicks, 1);
  error(pourMeasure(poured), "INVALID_TOOL"); // Cannot pour again without preparing.
  assert.equal(poured.workbench.mixture.totalTicks, 1);
});

test("reset is explicit, reversible, atomic and restores only local practice stock", () => {
  const session = measure(startPractice(), B, "scoop", 2);
  error(confirmReset(session), "INVALID_PHASE");
  error(cancelReset(session), "INVALID_PHASE");
  const requested = value(requestReset(session));
  assert.equal(requested.resetPending, true);
  error(pourMeasure(requested), "INVALID_PHASE");
  error(selectIngredient(requested, A), "INVALID_PHASE");
  assert.equal(value(cancelReset(requested)).workbench.mixture.totalTicks, 4);
  const cleared = value(confirmReset(requested));
  assert.equal(cleared.workbench.mixture.totalTicks, 0);
  assert.equal(cleared.workbench.stock.find((s) => s.ingredientId === B)?.availableTicks, 20);
  assert.equal(cleared.servedCount, 0);
  assert.equal(session.workbench.mixture.totalTicks, 4);
  const afterServing = bottleAndServe(measure(startPractice(), A, "dropper", 1));
  const replay = value(confirmReset(value(requestReset(afterServing))));
  assert.equal(replay.phase, "measuring");
  assert.equal(replay.servedCount, 0);
});

test("skipping or reducing reaction animation cannot modify the sealed snapshot or grant credit", () => {
  const served = bottleAndServe(measure(startPractice(), A, "dropper", 1));
  const before = JSON.stringify(served.workbench);
  error(skipReaction(startPractice()), "INVALID_PHASE");
  const skipped = value(skipReaction(served));
  assert.equal(skipped.reactionSkipped, true);
  assert.equal(skipped.servedCount, 1);
  assert.equal(skipped.verdict?.reason, served.verdict?.reason);
  assert.equal(JSON.stringify(skipped.workbench), before);
  assert.equal(value(skipReaction(skipped)), skipped);
  error(serveBrew(skipped), "INVALID_PHASE");
});

test("stock boundaries and cross-unit/domain failures cannot mutate the session", () => {
  const state = startPractice();
  let current = state;
  for (let i = 0; i < 4; i++) current = measure(current, A, "scoop", 2);
  assert.equal(current.workbench.mixture.totalTicks, 16);
  const before = JSON.stringify(current);
  const jar = value(selectIngredient(current, A));
  const selected = value(selectTool(jar, "scoop"));
  const max = value(selectUses(selected, 5));
  error(pourMeasure(max), "INSUFFICIENT_STOCK");
  assert.equal(JSON.stringify(current), before);
  assert.equal(state.workbench.mixture.totalTicks, 0);
});
