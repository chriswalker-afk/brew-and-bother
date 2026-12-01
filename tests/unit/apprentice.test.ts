import test from "node:test";
import assert from "node:assert/strict";
import {
  ACADEMY_A, ACADEMY_B, ACADEMY_ENCOUNTERS, CRAFTER_ENCOUNTERS,
  APPRENTICE_ENCOUNTERS, ALL_ACADEMY_ENCOUNTERS, apprenticeEquipment,
  academyRankEncounters, academyRankOf, getAcademyEncounter,
  ratioLabel, ratioNumbers, validateApprenticeCollection,
  validateApprenticeEncounter,
} from "../../src/data/academy.ts";
import {
  academyBrewConfig, academyRecord, cancelPipSolution, confirmPipSolution,
  newAcademyProgress, nextAcademyEncounter, nextPipHint, pipHint,
  recheckAcademyOutcome, recordAcademyResult, requestPipSolution,
  visibleSolution,
} from "../../src/app/academy.ts";
import {
  bottleBrew, confirmReset, pourMeasure, preparedTicks, requestReset,
  selectIngredient, selectTool, selectUses, serveBrew, skipReaction,
  startConfiguredBrew,
} from "../../src/app/brew-session.ts";
import type { BrewSession } from "../../src/app/brew-session.ts";
import { exactShare, sameMixture } from "../../src/domain/exact.ts";
import type { Result } from "../../src/domain/exact.ts";
import { addWithTool, newWorkbench, planToolUses } from "../../src/domain/equipment.ts";
import { APPRENTICE_ALTERNATES, APPRENTICE_WITNESSES } from "../fixtures/apprentice-witnesses.ts";
import type { ApprenticeAction } from "../fixtures/apprentice-witnesses.ts";

function value<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(r.error.code + ": " + r.error.message);
  return r.value;
}
function error<T>(r: Result<T>, code: string): void {
  assert.equal(r.ok, false, "Expected atomic rejection: " + code);
  if (!r.ok) assert.equal(r.error.code, code);
}
function measure(current: BrewSession, step: ApprenticeAction): BrewSession {
  const ingredient = value(selectIngredient(current, step.ingredientId));
  const tool = value(selectTool(ingredient, step.toolId));
  const counted = value(selectUses(tool, step.uses));
  return value(pourMeasure(counted));
}
function serve(id: string, steps: readonly ApprenticeAction[], attemptNumber = 1): BrewSession {
  const spec = getAcademyEncounter(id);
  assert.ok(spec);
  const init = startConfiguredBrew(academyBrewConfig(spec), attemptNumber);
  const measured = steps.reduce(measure, init);
  return value(serveBrew(value(bottleBrew(measured))));
}
function clone(): Record<string, unknown>[] {
  return JSON.parse(JSON.stringify(APPRENTICE_ENCOUNTERS)) as Record<string, unknown>[];
}

test("three independent ranks, 7 Apprentice lessons with fading starter and direct rank navigation", () => {
  assert.equal(ACADEMY_ENCOUNTERS.length, 7);
  assert.equal(CRAFTER_ENCOUNTERS.length, 7);
  assert.equal(APPRENTICE_ENCOUNTERS.length, 7);
  assert.equal(ALL_ACADEMY_ENCOUNTERS.length, 63);
  assert.deepEqual(APPRENTICE_ENCOUNTERS.map((x) => x.id), [
    "apprentice-tutorial", "apprentice-1", "apprentice-2", "apprentice-3",
    "apprentice-4", "apprentice-5", "apprentice-6",
  ]);
  assert.deepEqual(APPRENTICE_ENCOUNTERS.map((x) => x.starterLevel), [4,3,2,1,0,0,0]);
  assert.ok(APPRENTICE_ENCOUNTERS.every((x) => x.parts.length === 2));
  assert.equal(academyRankEncounters("apprentice"), APPRENTICE_ENCOUNTERS);
  assert.equal(academyRankOf(APPRENTICE_ENCOUNTERS[0]!), "apprentice");
  assert.equal(academyRankOf(CRAFTER_ENCOUNTERS[0]!), "crafter");
  assert.equal(academyRankOf(ACADEMY_ENCOUNTERS[0]!), "junior");
  assert.equal(nextAcademyEncounter("apprentice-1")?.id, "apprentice-2");
  assert.equal(nextAcademyEncounter("apprentice-6"), null);
  assert.equal(nextAcademyEncounter("crafter-6"), null);
  assert.equal(getAcademyEncounter("apprentice-99"), undefined);
  assert.equal(value(validateApprenticeCollection(APPRENTICE_ENCOUNTERS)).length, 7);
  assert.ok(Object.isFrozen(APPRENTICE_ENCOUNTERS));
  assert.ok(APPRENTICE_ENCOUNTERS.every((x) => Object.isFrozen(x.parts)));
});

for (const witness of APPRENTICE_WITNESSES) {
  test("constructive PR02 restricted exact witness — " + witness.id, () => {
    const spec = getAcademyEncounter(witness.id)!;
    const config = academyBrewConfig(spec);
    assert.equal(config.catalogue.ingredients.length, 2);
    assert.deepEqual(config.tools.map((t) => t.id),
      spec.equipment === "paired-three" ? ["pair", "scoop3"] : ["pair", "scoop3", "scoop"]);
    assert.deepEqual(config.tools.find((t) => t.id === "pair")?.allowedIngredientIds, [ACADEMY_A]);
    assert.deepEqual(config.tools.find((t) => t.id === "scoop3")?.allowedIngredientIds, [ACADEMY_B]);
    assert.equal(config.tools.some((t) =>
      t.incrementTicks === 1 && t.allowedIngredientIds.includes(ACADEMY_A)), false);
    const init = startConfiguredBrew(config);
    assert.equal(init.phase, "measuring");
    assert.equal(init.workbench.mixture.totalTicks, 0);
    assert.equal(visibleSolution(init), null);
    const result = serve(witness.id, witness.actions);
    assert.equal(result.phase, "resolved");
    assert.equal(result.verdict?.orderAccepted, true);
    assert.equal(result.verdict?.reason, "success");
    assert.equal(result.servedCount, 1);
    assert.equal(result.workbench.mixture.totalTicks, spec.targetTicks);
    assert.equal(value(recheckAcademyOutcome(result)), true);
    const ratio = config.catalogue.recipes.find((r) => r.id === config.order.recipeId)!.ratio;
    assert.equal(sameMixture(result.workbench.mixture,
      value(exactShare(ratio, spec.targetTicks))), true);
    for (const item of result.workbench.stock) {
      const measured = witness.actions
        .filter((act) => act.ingredientId === item.ingredientId)
        .reduce((sum, act) => sum + act.uses *
          config.tools.find((tool) => tool.id === act.toolId)!.incrementTicks, 0);
      assert.equal(item.availableTicks, 20 - measured);
      assert.ok(item.availableTicks >= 0);
    }
    assert.equal(init.workbench.mixture.totalTicks, 0); // Immutable domain
  });
}
test("two alternative measuring paths, different tool and pour order, same exact potion", () => {
  for (const alternate of APPRENTICE_ALTERNATES) {
    const intended = APPRENTICE_WITNESSES.find((x) => x.id === alternate.id)!;
    const a = serve(intended.id, intended.actions);
    const b = serve(alternate.id, alternate.actions);
    assert.notDeepEqual(alternate.actions, intended.actions);
    assert.equal(a.verdict?.orderAccepted, true);
    assert.equal(b.verdict?.orderAccepted, true);
    assert.equal(sameMixture(a.workbench.mixture, b.workbench.mixture), true);
  }
});
test("distinct tool increments and a non-gcd shortcut witness", () => {
  const standard = apprenticeEquipment("paired-three");
  const mixed = apprenticeEquipment("paired-mixed");
  assert.deepEqual(standard.map((t) => t.incrementTicks), [2,3]);
  assert.deepEqual(mixed.map((t) => t.incrementTicks), [2,3,2]);
  error(planToolUses(1, mixed, ACADEMY_B), "UNATTAINABLE");
  error(planToolUses(2, standard, ACADEMY_B), "UNATTAINABLE");
  error(planToolUses(3, standard, ACADEMY_A), "UNATTAINABLE");
  const solution = value(planToolUses(5, mixed, ACADEMY_B));
  const amount = solution.reduce((n, use) =>
    n + mixed.find((t) => t.id === use.toolId)!.incrementTicks * use.uses, 0);
  assert.equal(amount, 5);
  assert.deepEqual(standard[0]!.allowedIngredientIds, [ACADEMY_A]);
  assert.deepEqual(standard[1]!.allowedIngredientIds, [ACADEMY_B]);
});
test("named reverse order and unreduced canonical representation", () => {
  assert.equal(ratioLabel(APPRENTICE_ENCOUNTERS[3]!), "Echo Jelly : Elephant's Breath");
  assert.equal(ratioNumbers(APPRENTICE_ENCOUNTERS[3]!), "3 : 4");
  assert.equal(ratioNumbers(APPRENTICE_ENCOUNTERS[6]!), "10 : 6");
  const ratio = academyBrewConfig(APPRENTICE_ENCOUNTERS[6]!).catalogue.recipes[0]!.ratio;
  assert.deepEqual(ratio.parts.map((p) => p.parts), [5,3]);
});
test("malformed authoring, impossible shares, odd pairs, unreachable 1 mL and overflow rejected", () => {
  const badRatio = clone()[1]!;
  badRatio.parts = [{ ingredientId: ACADEMY_A, parts: 0 }, { ingredientId: ACADEMY_B, parts: 3 }];
  error(validateApprenticeEncounter(badRatio), "MALFORMED");
  const duplicatedIngredient = clone()[1]!;
  duplicatedIngredient.parts = [{ ingredientId: ACADEMY_A, parts: 1 },
    { ingredientId: ACADEMY_A, parts: 2 }];
  error(validateApprenticeEncounter(duplicatedIngredient), "DUPLICATE_ID");
  const wrongDimension = clone()[1]!;
  wrongDimension.parts = [{ ingredientId: ACADEMY_A, parts: 1 }, { ingredientId: "count", parts: 6 }];
  error(validateApprenticeEncounter(wrongDimension), "MALFORMED");
  const witnessLeak = clone()[0]!;
  witnessLeak.intendedActions = [{ ingredientId: ACADEMY_A, ticks: 2 }];
  error(validateApprenticeEncounter(witnessLeak), "MALFORMED");
  const invalidProfile = clone()[0]!;
  invalidProfile.equipment = "unrestricted-dropper";
  error(validateApprenticeEncounter(invalidProfile), "MALFORMED");
  const impossibleSplit = clone()[1]!;
  impossibleSplit.targetTicks = 21; // A=3 mL would illegally split a 2mL pair
  error(validateApprenticeEncounter(impossibleSplit), "UNATTAINABLE");
  const unreachableOne = clone()[4]!;
  unreachableOne.parts = [{ ingredientId: ACADEMY_A, parts: 2 }, { ingredientId: ACADEMY_B, parts: 1 }];
  unreachableOne.targetTicks = 3; // A=2 legal, B=1 impossible with 2mL+3mL scoops
  error(validateApprenticeEncounter(unreachableOne), "UNATTAINABLE");
  const insufficient = clone()[4]!;
  insufficient.parts = [{ ingredientId: ACADEMY_A, parts: 11 }, { ingredientId: ACADEMY_B, parts: 1 }];
  insufficient.targetTicks = 24; // A=22 mL, exceeds 20 mL stock
  error(validateApprenticeEncounter(insufficient), "UNATTAINABLE");
  const nonIntegral = clone()[2]!;
  nonIntegral.targetTicks = 11;
  error(validateApprenticeEncounter(nonIntegral), "UNATTAINABLE");
  const badIndices = clone();
  badIndices[5]!.index = 8;
  error(validateApprenticeCollection(badIndices), "MALFORMED");
  const same = clone();
  same[2]!.id = "apprentice-1";
  error(validateApprenticeCollection(same), "DUPLICATE_ID");
  const sameRatio = clone();
  sameRatio[2]!.parts = clone()[1]!.parts;
  sameRatio[2]!.targetTicks = 14;
  error(validateApprenticeCollection(sameRatio), "AMBIGUOUS_RECIPE");
  const moreHints = clone();
  moreHints[6]!.starterLevel = 4;
  error(validateApprenticeCollection(moreHints), "MALFORMED");
  error(validateApprenticeCollection([]), "MALFORMED");
});
test("restricted selections, mismatched units, invalid multiples and stock reject atomically", () => {
  const spec = APPRENTICE_ENCOUNTERS[4]!;
  const config = academyBrewConfig(spec);
  const init = startConfiguredBrew(config);
  const initialJSON = JSON.stringify(init);
  error(serveBrew(init), "INVALID_PHASE");
  error(selectIngredient(init, "unknown"), "UNKNOWN_REFERENCE");
  error(selectTool(init, "pair"), "INVALID_TOOL");
  assert.equal(JSON.stringify(init), initialJSON);
  const paired = value(selectIngredient(init, ACADEMY_A));
  error(selectTool(paired, "scoop3"), "INVALID_TOOL");
  error(selectTool(paired, "scoop"), "INVALID_TOOL");
  const prepared = value(selectTool(paired, "pair"));
  error(selectUses(prepared, 6), "INVALID_QUANTITY");
  error(selectUses(prepared, 1.5), "INVALID_QUANTITY");
  error(addWithTool(prepared.workbench, ACADEMY_A, 1, "pair"), "TOOL_INCREMENT");
  error(addWithTool(prepared.workbench, ACADEMY_A, 3, "pair"), "TOOL_INCREMENT");
  error(addWithTool(prepared.workbench, ACADEMY_A, 2, "scoop3"), "INVALID_TOOL");
  error(addWithTool(prepared.workbench, ACADEMY_A, 21, "pair"), "TOOL_INCREMENT");
  assert.equal(JSON.stringify(init), initialJSON);
  const echo = value(selectIngredient(init, ACADEMY_B));
  error(selectTool(echo, "pair"), "INVALID_TOOL");
  const echoScoop = value(selectTool(echo, "scoop3"));
  const full = value(selectUses(echoScoop, 5));
  assert.equal(preparedTicks(full), 15);
  const poured = value(pourMeasure(full));
  assert.equal(poured.workbench.mixture.totalTicks, 15);
  assert.equal(poured.workbench.stock.find((x) => x.ingredientId === ACADEMY_B)?.availableTicks, 5);
  error(addWithTool(poured.workbench, ACADEMY_B, 6, "scoop3"), "INSUFFICIENT_STOCK");
  assert.equal(init.workbench.mixture.totalTicks, 0);
  const wrongUnits = newWorkbench("ml", [{ ...config.tools[0]!, dimensionId: "count" }],
    config.stock, []);
  error(wrongUnits, "DIMENSION_MISMATCH");
});
test("known wrong effect, unknown mixture and wrong total never credit", () => {
  let progress = newAcademyProgress();
  const unknown = serve("apprentice-4", [{ ingredientId: ACADEMY_A, toolId: "pair", uses: 1 }]);
  assert.equal(unknown.verdict?.reason, "unknown-effect");
  const alternateEffect = serve("apprentice-4", [
    { ingredientId: ACADEMY_A, toolId: "pair", uses: 1 },
    { ingredientId: ACADEMY_B, toolId: "scoop", uses: 1 },
  ]);
  assert.equal(alternateEffect.verdict?.reason, "alternate-effect");
  const wrongTotal = serve("apprentice-2", [
    { ingredientId: ACADEMY_A, toolId: "pair", uses: 4 },
    { ingredientId: ACADEMY_B, toolId: "scoop3", uses: 4 },
  ]);
  assert.equal(wrongTotal.verdict?.reason, "wrong-volume");
  const all = [unknown, alternateEffect, wrongTotal];
  for (const entry of all) {
    progress = value(recordAcademyResult(progress, entry));
  }
  assert.equal(academyRecord(progress, "apprentice-4")?.successfulServes, 0);
  assert.equal(academyRecord(progress, "apprentice-2")?.independentlyMastered, false);
  assert.equal(academyRecord(progress, "junior-4")?.attempts, 0);
});
test("four optional hints, worked DIFFERENT tool example, explicit fifth-step confirmation", () => {
  const spec = APPRENTICE_ENCOUNTERS[6]!;
  let state = startConfiguredBrew(academyBrewConfig(spec));
  assert.equal(state.assisted, false);
  assert.equal(visibleSolution(state), null);
  error(requestPipSolution(state), "INVALID_PHASE");
  assert.match(pipHint(spec, 3), /indivisible pair/);
  for (let i = 1; i <= 4; i++) {
    state = value(nextPipHint(state));
    assert.equal(state.hintStep, i);
    assert.equal(state.assisted, true);
    assert.equal(visibleSolution(state), null);
  }
  assert.match(pipHint(spec, 4), /26 mL at 4:9/);
  assert.match(pipHint(spec, 4), /8 mL/);
  assert.match(pipHint(spec, 4), /18 mL/);
  assert.equal(pipHint(spec, 4).includes("10 mL"), false);
  const pending = value(requestPipSolution(state));
  assert.equal(visibleSolution(pending), null);
  const cancelled = value(cancelPipSolution(pending));
  assert.equal(cancelled.solutionRevealed, false);
  error(confirmPipSolution(cancelled), "INVALID_PHASE");
  const revealed = value(confirmPipSolution(value(requestPipSolution(cancelled))));
  assert.equal(revealed.assisted, true);
  assert.equal(visibleSolution(revealed)?.components.length, 2);
});
test("Apprentice mastery isolated from three other ranks, assisted completion and idempotent credit", () => {
  let progress = newAcademyProgress();
  assert.equal(progress.records.length, 63);
  const independent = serve("apprentice-2", APPRENTICE_WITNESSES[2]!.actions);
  progress = value(recordAcademyResult(progress, independent));
  assert.equal(academyRecord(progress, "apprentice-2")?.independentlyMastered, true);
  assert.equal(academyRecord(progress, "crafter-2")?.attempts, 0);
  assert.equal(academyRecord(progress, "junior-2")?.attempts, 0);
  assert.equal(value(recordAcademyResult(progress, independent)), progress);
  const tutorial = serve("apprentice-tutorial", APPRENTICE_WITNESSES[0]!.actions);
  progress = value(recordAcademyResult(progress, tutorial));
  assert.equal(academyRecord(progress, "apprentice-tutorial")?.independentlyMastered, false);
  const spec = APPRENTICE_ENCOUNTERS[1]!;
  let assisted = startConfiguredBrew(academyBrewConfig(spec));
  assisted = value(nextPipHint(assisted));
  assisted = APPRENTICE_WITNESSES[1]!.actions.reduce(measure, assisted);
  assisted = value(serveBrew(value(bottleBrew(assisted))));
  progress = value(recordAcademyResult(progress, assisted));
  assert.equal(academyRecord(progress, "apprentice-1")?.assistedCompletions, 1);
  assert.equal(academyRecord(progress, "apprentice-1")?.independentlyMastered, false);
  const reset = value(confirmReset(value(requestReset(assisted))));
  assert.equal(reset.attemptNumber, 2);
  assert.equal(reset.assisted, false);
  assert.equal(reset.hintStep, 0);
  const resolved = value(serveBrew(value(bottleBrew(APPRENTICE_WITNESSES[1]!.actions.reduce(measure, reset)))));
  progress = value(recordAcademyResult(progress, resolved));
  assert.equal(academyRecord(progress, "apprentice-1")?.independentlyMastered, true);
  assert.equal(academyRecord(progress, "apprentice-1")?.assistedCompletions, 1);
  assert.equal(academyRecord(progress, "apprentice-1")?.attempts, 2);
  assert.equal(value(recordAcademyResult(progress, value(skipReaction(resolved)))), progress);
});
