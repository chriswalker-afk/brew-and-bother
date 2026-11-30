import test from "node:test";
import assert from "node:assert/strict";
import {
  ACADEMY_ENCOUNTERS, getAcademyEncounter, validateAcademyCollection,
  validateAcademyEncounter, ratioNumbers, ratioLabel,
} from "../../src/data/academy.ts";
import {
  academyBrewConfig, academyRecord, cancelPipSolution, confirmPipSolution,
  newAcademyProgress, nextPipHint, pipHint, recordAcademyResult,
  requestPipSolution, recheckAcademyOutcome, visibleSolution,
} from "../../src/app/academy.ts";
import {
  bottleBrew, confirmReset, pourMeasure, requestReset, selectIngredient,
  selectTool, selectUses, serveBrew, startConfiguredBrew,
} from "../../src/app/brew-session.ts";
import type { BrewSession } from "../../src/app/brew-session.ts";
import { exactShare, sameMixture } from "../../src/domain/exact.ts";
import type { Result } from "../../src/domain/exact.ts";
import { ACADEMY_ALTERNATE, ACADEMY_WITNESSES } from "../fixtures/academy-witnesses.ts";
import type { AcademyAction } from "../fixtures/academy-witnesses.ts";

function value<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function error<T>(result: Result<T>, code: string): void {
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error.code, code);
}
function measure(state: BrewSession, action: AcademyAction): BrewSession {
  const a = value(selectIngredient(state, action.ingredientId));
  const b = value(selectTool(a, action.toolId));
  const c = value(selectUses(b, action.uses));
  return value(pourMeasure(c));
}
function serve(id: string, actions: readonly AcademyAction[], attemptNumber = 1): BrewSession {
  const spec = getAcademyEncounter(id);
  assert.ok(spec, id + " should have an authored encounter");
  const seed = startConfiguredBrew(academyBrewConfig(spec), attemptNumber);
  const brewed = actions.reduce(measure, seed);
  return value(serveBrew(value(bottleBrew(brewed))));
}

test("exactly seven unambiguous ordered encounters, tutorial then six independent challenges", () => {
  assert.deepEqual(ACADEMY_ENCOUNTERS.map((spec) => spec.id),
    ["tutorial", "junior-1", "junior-2", "junior-3", "junior-4", "junior-5", "junior-6"]);
  assert.deepEqual(ACADEMY_ENCOUNTERS.map((spec) => spec.starterLevel), [4, 3, 2, 1, 0, 0, 0]);
  assert.equal(ACADEMY_ENCOUNTERS[0]?.kind, "tutorial");
  assert.ok(ACADEMY_ENCOUNTERS.slice(1).every((spec) => spec.kind === "challenge"));
  assert.ok(Object.isFrozen(ACADEMY_ENCOUNTERS));
  assert.ok(ACADEMY_ENCOUNTERS.every((spec) => Object.isFrozen(spec.parts)));
  assert.equal(value(validateAcademyCollection(ACADEMY_ENCOUNTERS)).length, 7);
});

for (const fixture of ACADEMY_WITNESSES) {
  test("authored " + fixture.id + " has a constructive legal witness via actual exact bench", () => {
    const spec = getAcademyEncounter(fixture.id);
    assert.ok(spec);
    const config = academyBrewConfig(spec);
    const start = startConfiguredBrew(config);
    assert.equal(visibleSolution(start), null);
    assert.equal(start.assisted, false);
    const completed = serve(fixture.id, fixture.actions);
    assert.equal(completed.servedCount, 1);
    assert.equal(completed.verdict?.reason, "success");
    assert.equal(completed.verdict?.orderAccepted, true);
    assert.equal(value(recheckAcademyOutcome(completed)), true);
    assert.equal(completed.workbench.mixture.totalTicks, spec.targetTicks);
    const recipe = config.catalogue.recipes.find((r) => r.id === config.order.recipeId)!;
    const expected = value(exactShare(recipe.ratio, config.order.requestedTotalTicks));
    assert.equal(sameMixture(completed.workbench.mixture, expected), true);
    assert.equal(fixture.actions.reduce((sum, action) =>
      sum + action.uses * (action.toolId === "scoop" ? 2 : 1), 0), spec.targetTicks);
    for (const stock of completed.workbench.stock) {
      const original = start.workbench.stock.find((entry) => entry.ingredientId === stock.ingredientId)!;
      const spent = fixture.actions.filter((action) => action.ingredientId === stock.ingredientId)
        .reduce((sum, action) => sum + action.uses * (action.toolId === "scoop" ? 2 : 1), 0);
      assert.equal(original.availableTicks - stock.availableTicks, spent);
    }
    assert.equal(start.workbench.mixture.totalTicks, 0);
    assert.equal(start.verdict, null);
  });
}

test("the other valid tool path is credited without enforcing an intended order", () => {
  const preferred = ACADEMY_WITNESSES.find((item) => item.id === ACADEMY_ALTERNATE.id)!;
  const first = serve(preferred.id, preferred.actions);
  const other = serve(ACADEMY_ALTERNATE.id, ACADEMY_ALTERNATE.actions);
  assert.equal(first.verdict?.orderAccepted, true);
  assert.equal(other.verdict?.orderAccepted, true);
  assert.equal(sameMixture(first.workbench.mixture, other.workbench.mixture), true);
  assert.notDeepEqual(preferred.actions, ACADEMY_ALTERNATE.actions);
});

test("reversed display ingredient order and canonical equivalent ratios both work", () => {
  const reversed = getAcademyEncounter("junior-3")!;
  assert.equal(ratioLabel(reversed), "Echo Jelly : Elephant's Breath");
  assert.equal(ratioNumbers(reversed), "3 : 1");
  const equivalent = getAcademyEncounter("junior-4")!;
  assert.equal(ratioNumbers(equivalent), "4 : 10");
  const ratio = academyBrewConfig(equivalent).catalogue.recipes[0]!.ratio;
  assert.equal(ratio.parts[0]?.parts, 2);
  assert.equal(ratio.parts[1]?.parts, 5);
});

test("wrong volume, alternate known effect and unknown ratio are not successes", () => {
  const a: AcademyAction["ingredientId"] = "elephant-breath";
  const b: AcademyAction["ingredientId"] = "echo-jelly";
  const tooSmall = serve("junior-1", [
    { ingredientId: a, toolId: "scoop", uses: 1 },
    { ingredientId: b, toolId: "scoop", uses: 2 },
  ]);
  assert.equal(tooSmall.verdict?.reason, "wrong-volume");
  assert.equal(tooSmall.verdict?.orderAccepted, false);
  const alternate = serve("junior-1", [
    { ingredientId: a, toolId: "scoop", uses: 1 },
    { ingredientId: b, toolId: "scoop", uses: 1 },
  ]);
  assert.equal(alternate.verdict?.reason, "alternate-effect");
  const unknown = serve("junior-1", [{ ingredientId: a, toolId: "dropper", uses: 1 }]);
  assert.equal(unknown.verdict?.reason, "unknown-effect");
  assert.equal(value(recheckAcademyOutcome(unknown)), false);
});

test("malformed, ambiguous, impossible and extra authoring fields are rejected", () => {
  const cloned = (): Record<string, unknown>[] =>
    JSON.parse(JSON.stringify(ACADEMY_ENCOUNTERS)) as Record<string, unknown>[];
  const invalid = cloned();
  invalid[0]!.targetTicks = 11;
  error(validateAcademyCollection(invalid), "UNATTAINABLE");
  const duplicate = cloned();
  duplicate[2]!.id = "junior-1";
  error(validateAcademyCollection(duplicate), "DUPLICATE_ID");
  const collision = cloned();
  collision[2]!.parts = cloned()[1]!.parts;
  collision[2]!.targetTicks = 12; // Keep the deliberately duplicated ratio reachable.
  error(validateAcademyCollection(collision), "AMBIGUOUS_RECIPE");
  const order = cloned();
  order[2]!.index = 9;
  error(validateAcademyCollection(order), "MALFORMED");
  const noFading = cloned();
  noFading[6]!.starterLevel = 4;
  error(validateAcademyCollection(noFading), "MALFORMED");
  const malicious = cloned()[0]!;
  malicious.solution = "secret intended amounts";
  error(validateAcademyEncounter(malicious), "MALFORMED");
  const negative = cloned()[1]!;
  negative.parts = [{ ingredientId: "elephant-breath", parts: 0 }, { ingredientId: "echo-jelly", parts: 1 }];
  error(validateAcademyEncounter(negative), "MALFORMED");
  error(validateAcademyCollection([]), "MALFORMED");
  const oversized = cloned()[2]!;
  oversized.targetTicks = 100;
  error(validateAcademyEncounter(oversized), "UNATTAINABLE");
});

test("Pip stages are strictly opt-in, solve no target amounts and only reveal after confirmation", () => {
  const spec = getAcademyEncounter("junior-5")!;
  let state = startConfiguredBrew(academyBrewConfig(spec));
  assert.equal(state.assisted, false);
  assert.equal(state.hintStep, 0);
  assert.equal(visibleSolution(state), null);
  error(requestPipSolution(state), "INVALID_PHASE");
  for (let step = 1; step <= 4; step++) {
    state = value(nextPipHint(state));
    assert.equal(state.hintStep, step);
    assert.equal(state.assisted, true);
    assert.equal(visibleSolution(state), null);
    assert.ok(pipHint(spec, step).length > 20);
  }
  error(nextPipHint(state), "INVALID_PHASE");
  const pending = value(requestPipSolution(state));
  assert.equal(pending.solutionPending, true);
  assert.equal(visibleSolution(pending), null);
  const cancelled = value(cancelPipSolution(pending));
  assert.equal(cancelled.solutionPending, false);
  assert.equal(cancelled.solutionRevealed, false);
  error(confirmPipSolution(cancelled), "INVALID_PHASE");
  const shown = value(confirmPipSolution(value(requestPipSolution(cancelled))));
  assert.equal(shown.solutionRevealed, true);
  assert.equal(shown.assisted, true);
  assert.equal(shown.hintStep, 5);
  const target = visibleSolution(shown);
  assert.ok(target);
  assert.equal(target.totalTicks, spec.targetTicks);
  assert.equal(visibleSolution(cancelled), null);
  error(nextPipHint(shown), "INVALID_PHASE");
});

test("progress grants independent mastery once; assisted completion never grants mastery", () => {
  let progress = newAcademyProgress();
  const independent = serve("junior-2", ACADEMY_WITNESSES[2]!.actions);
  progress = value(recordAcademyResult(progress, independent));
  const record = academyRecord(progress, "junior-2")!;
  assert.deepEqual({
    attempts: record.attempts, success: record.successfulServes, assisted: record.assistedCompletions,
    mastery: record.independentlyMastered,
  }, { attempts: 1, success: 1, assisted: 0, mastery: true });
  assert.equal(value(recordAcademyResult(progress, independent)), progress);
  const spec = getAcademyEncounter("junior-1")!;
  let assisted = startConfiguredBrew(academyBrewConfig(spec));
  assisted = value(nextPipHint(assisted));
  const path = ACADEMY_WITNESSES[1]!.actions;
  assisted = path.reduce(measure, assisted);
  assisted = value(serveBrew(value(bottleBrew(assisted))));
  progress = value(recordAcademyResult(progress, assisted));
  assert.equal(academyRecord(progress, "junior-1")?.assistedCompletions, 1);
  assert.equal(academyRecord(progress, "junior-1")?.independentlyMastered, false);
  // Retrying with the same configuration creates a distinct, clean attempt number.
  const fresh = value(confirmReset(value(requestReset(assisted))));
  assert.equal(fresh.attemptNumber, 2);
  assert.equal(fresh.assisted, false);
  let retried = path.reduce(measure, fresh);
  retried = value(serveBrew(value(bottleBrew(retried))));
  progress = value(recordAcademyResult(progress, retried));
  assert.equal(academyRecord(progress, "junior-1")?.independentlyMastered, true);
  assert.equal(academyRecord(progress, "junior-1")?.attempts, 2);
  assert.equal(academyRecord(progress, "junior-1")?.assistedCompletions, 1);
});

test("wrong attempts and tutorials never award independent challenge mastery", () => {
  let progress = newAcademyProgress();
  const tutorial = serve("tutorial", ACADEMY_WITNESSES[0]!.actions);
  progress = value(recordAcademyResult(progress, tutorial));
  assert.equal(academyRecord(progress, "tutorial")?.successfulServes, 1);
  assert.equal(academyRecord(progress, "tutorial")?.independentlyMastered, false);
  const wrong = serve("junior-2", [
    { ingredientId: "elephant-breath", toolId: "dropper", uses: 1 },
  ]);
  progress = value(recordAcademyResult(progress, wrong));
  assert.equal(academyRecord(progress, "junior-2")?.attempts, 1);
  assert.equal(academyRecord(progress, "junior-2")?.successfulServes, 0);
  assert.equal(academyRecord(progress, "junior-2")?.independentlyMastered, false);
  error(recordAcademyResult(progress, startConfiguredBrew(academyBrewConfig(getAcademyEncounter("junior-2")!))),
    "INVALID_PHASE");
});

test("invalid phase, overflow stock, and a double serve are atomic and cannot generate credit", () => {
  const spec = getAcademyEncounter("junior-6")!;
  const start = startConfiguredBrew(academyBrewConfig(spec));
  const original = JSON.stringify(start);
  error(serveBrew(start), "INVALID_PHASE");
  error(nextPipHint(value(serveBrew(value(bottleBrew(
    measure(start, { ingredientId: "elephant-breath", toolId: "dropper", uses: 1 }),
  ))))), "INVALID_PHASE");
  assert.equal(JSON.stringify(start), original);
  const completed = serve("junior-6", ACADEMY_WITNESSES[6]!.actions);
  error(serveBrew(completed), "INVALID_PHASE");
  let progress = value(recordAcademyResult(newAcademyProgress(), completed));
  progress = value(recordAcademyResult(progress, completed));
  assert.equal(academyRecord(progress, "junior-6")?.attempts, 1);
});
