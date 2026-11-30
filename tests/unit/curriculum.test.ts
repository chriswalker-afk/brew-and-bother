import test from "node:test";
import assert from "node:assert/strict";
import { curriculumFixtures, executeFixtureWitness } from "../../src/data/curriculum.ts";
import { canonicalRatio, exactShare, sameMixture } from "../../src/domain/exact.ts";
import { planToolUses } from "../../src/domain/equipment.ts";
import type { WitnessAction } from "../../src/data/curriculum.ts";
import type { Result } from "../../src/domain/exact.ts";

function value<T>(result: Result<T>): T {
  assert.equal(result.ok, true, result.ok ? "" : result.error.message);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function error<T>(result: Result<T>, code: string): void {
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error.code, code);
}

test("nine ranks are explicitly represented, uniquely identified, and independent of the UI", () => {
  assert.equal(curriculumFixtures.length, 9);
  assert.deepEqual(curriculumFixtures.map((f) => f.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(new Set(curriculumFixtures.map((f) => f.id)).size, 9);
  assert.ok(curriculumFixtures.every((f) => f.witness.length > 0));
});

for (const fixture of curriculumFixtures) {
  test("rank " + fixture.rank + " has a validated legal constructive witness", () => {
    const evidence = value(executeFixtureWitness(fixture));
    assert.equal(evidence.verdict.reason, "success");
    assert.equal(evidence.verdict.orderAccepted, true);
    assert.equal(evidence.finished.mixture.totalTicks, fixture.targetTicks);
    assert.equal(sameMixture(evidence.expected, evidence.finished.mixture), true);
    const measured = fixture.witness.reduce((sum, action) =>
      sum + (action.type === "raw" ? action.ticks : 0), 0);
    const premixed = fixture.witness.reduce((sum, action) => {
      if (action.type !== "bottle") return sum;
      const bottle = fixture.bottles.find((candidate) => candidate.id === action.bottleId);
      assert.ok(bottle);
      return sum + bottle.components.reduce((total, component) => total + component.ticks, 0);
    }, 0);
    assert.equal(
      fixture.initial.reduce((sum, component) => sum + component.ticks, 0) + measured + premixed,
      fixture.targetTicks, "Total quantity must be conserved from starting ingredients and actions.");
    for (const bottle of evidence.finished.bottles) {
      const used = fixture.witness.some((action) => action.type === "bottle" &&
        action.bottleId === bottle.id);
      assert.equal(bottle.available, !used, "No partial or duplicate bottle consumption.");
    }
  });
}

test("7 measures at 1:6 are mathematically divisible but unreachable with paired A", () => {
  const fixture = curriculumFixtures[2]!;
  const ratio = value(canonicalRatio(fixture.dimensionId, fixture.ratio));
  const seven = value(exactShare(ratio, 7));
  assert.deepEqual(seven.components, [
    { ingredientId: "a", ticks: 1 }, { ingredientId: "b", ticks: 6 },
  ]);
  error(planToolUses(1, fixture.tools, "a"), "UNATTAINABLE");
  assert.equal(value(exactShare(ratio, 14)).totalTicks, 14);
  value(executeFixtureWitness(fixture));
});

test("rank five uses exactly one 1mL A addition, not 1.25 or an invented 10mL result", () => {
  const rank5 = curriculumFixtures[4]!;
  const result = value(executeFixtureWitness(rank5));
  assert.deepEqual(result.expected.components, [
    { ingredientId: "a", ticks: 3 }, { ingredientId: "b", ticks: 6 },
  ]);
  assert.equal(result.expected.totalTicks, 9);
  assert.equal(rank5.initial.reduce((sum, c) => sum + c.ticks, 0), 8);
  const ratio = value(canonicalRatio("ml", rank5.ratio));
  error(exactShare(ratio, 10), "UNATTAINABLE");
});

test("alternate legitimate witness orders reach the same outcome without privileging intended path", () => {
  const rank1 = curriculumFixtures[0]!;
  const split: WitnessAction[] = [
    { type: "raw", ingredientId: "b", ticks: 3, toolId: "drop" },
    { type: "raw", ingredientId: "a", ticks: 2, toolId: "drop" },
    { type: "raw", ingredientId: "b", ticks: 3, toolId: "drop" },
    { type: "raw", ingredientId: "a", ticks: 2, toolId: "drop" },
  ];
  assert.equal(value(executeFixtureWitness(rank1, split)).verdict.orderAccepted, true);
  for (const rank of [7, 8]) {
    const fixture = curriculumFixtures[rank - 1]!;
    assert.equal(value(executeFixtureWitness(fixture, [...fixture.witness].reverse()))
      .verdict.orderAccepted, true);
  }
  const master = curriculumFixtures[8]!;
  assert.equal(value(executeFixtureWitness(master, [...master.witness].reverse()))
    .verdict.orderAccepted, true);
});

test("decoy, extra ingredients, partial bottles and infeasible equipment cannot forge a witness", () => {
  const rank7 = curriculumFixtures[6]!;
  error(executeFixtureWitness(rank7, [
    { type: "bottle", bottleId: "first" },
    { type: "bottle", bottleId: "decoy" },
  ]), "UNATTAINABLE");
  error(executeFixtureWitness(rank7, [
    { type: "bottle", bottleId: "first" },
    { type: "bottle", bottleId: "first" },
  ]), "BOTTLE_CONSUMED");
  const rank3 = curriculumFixtures[2]!;
  error(executeFixtureWitness(rank3, [
    { type: "raw", ingredientId: "a", ticks: 1, toolId: "pair-press" },
    { type: "raw", ingredientId: "b", ticks: 13, toolId: "triple-scoop" },
  ]), "TOOL_INCREMENT");
});
