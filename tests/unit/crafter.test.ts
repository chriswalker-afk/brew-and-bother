import test from "node:test";
import assert from "node:assert/strict";
import {
  ACADEMY_A, ACADEMY_B, ACADEMY_C, ACADEMY_ENCOUNTERS,
  ALL_ACADEMY_ENCOUNTERS, CRAFTER_ENCOUNTERS, academyRankEncounters,
  academyRankOf, getAcademyEncounter, ratioNumbers, ratioLabel,
  validateCrafterCollection, validateCrafterEncounter,
} from "../../src/data/academy.ts";
import {
  academyBrewConfig, academyRecord, newAcademyProgress, nextPipHint,
  requestPipSolution, confirmPipSolution, cancelPipSolution, visibleSolution,
  pipHint, recordAcademyResult, nextAcademyEncounter, recheckAcademyOutcome,
} from "../../src/app/academy.ts";
import {
  startConfiguredBrew, selectIngredient, selectTool, selectUses,
  pourMeasure, bottleBrew, serveBrew, requestReset, confirmReset, skipReaction,
} from "../../src/app/brew-session.ts";
import type { BrewSession } from "../../src/app/brew-session.ts";
import type { Result } from "../../src/domain/exact.ts";
import { exactShare, sameMixture } from "../../src/domain/exact.ts";
import { CRAFTER_WITNESSES, CRAFTER_ALTERNATE } from "../fixtures/crafter-witnesses.ts";
import type { CrafterAction } from "../fixtures/crafter-witnesses.ts";

function value<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(r.error.code + ": " + r.error.message);
  return r.value;
}
function reject<T>(r: Result<T>, code: string): void {
  assert.equal(r.ok, false, "expected invalid action or fixture");
  if (!r.ok) assert.equal(r.error.code, code);
}
function measure(session: BrewSession, action: CrafterAction): BrewSession {
  const a = value(selectIngredient(session, action.ingredientId));
  const b = value(selectTool(a, action.toolId));
  return value(pourMeasure(value(selectUses(b, action.uses))));
}
function serve(id: string, actions: readonly CrafterAction[], attemptNumber = 1): BrewSession {
  const spec = getAcademyEncounter(id);
  assert.ok(spec);
  const start = startConfiguredBrew(academyBrewConfig(spec), attemptNumber);
  const finished = actions.reduce(measure, start);
  return value(serveBrew(value(bottleBrew(finished))));
}

test("exactly two disjoint ranks, each with a tutorial, six ordered challenges and fading help", () => {
  assert.equal(ACADEMY_ENCOUNTERS.length, 7);
  assert.equal(CRAFTER_ENCOUNTERS.length, 7);
  assert.equal(ALL_ACADEMY_ENCOUNTERS.length, 14);
  assert.deepEqual(CRAFTER_ENCOUNTERS.map((x) => x.id), [
    "crafter-tutorial", "crafter-1", "crafter-2", "crafter-3",
    "crafter-4", "crafter-5", "crafter-6",
  ]);
  assert.deepEqual(CRAFTER_ENCOUNTERS.map((x) => x.starterLevel), [4,3,2,1,0,0,0]);
  assert.deepEqual(CRAFTER_ENCOUNTERS.map((x) => x.parts.length), [3,3,3,3,3,3,3]);
  assert.equal(academyRankEncounters("junior"), ACADEMY_ENCOUNTERS);
  assert.equal(academyRankEncounters("crafter"), CRAFTER_ENCOUNTERS);
  assert.equal(academyRankOf(CRAFTER_ENCOUNTERS[0]!), "crafter");
  assert.equal(academyRankOf(ACADEMY_ENCOUNTERS[0]!), "junior");
  assert.equal(getAcademyEncounter("crafter-invalid"), undefined);
  assert.equal(nextAcademyEncounter("junior-6"), null);
  assert.equal(nextAcademyEncounter("crafter-6"), null);
  assert.equal(nextAcademyEncounter("crafter-1")?.id, "crafter-2");
  assert.ok(Object.isFrozen(CRAFTER_ENCOUNTERS));
  assert.ok(CRAFTER_ENCOUNTERS.every((x) => Object.isFrozen(x.parts)));
  assert.equal(value(validateCrafterCollection(CRAFTER_ENCOUNTERS)).length, 7);
});

for (const witness of CRAFTER_WITNESSES) {
  test("constructive exact three-ingredient witness: " + witness.id, () => {
    const spec = getAcademyEncounter(witness.id)!;
    const config = academyBrewConfig(spec);
    assert.equal(config.catalogue.ingredients.length, 3);
    assert.deepEqual(config.stock.map((x) => x.ingredientId),
      [ACADEMY_A, ACADEMY_B, ACADEMY_C]);
    assert.equal(config.bottles.length, 0);
    assert.deepEqual(config.tools.map((x) => x.incrementTicks), [1,2]);
    const start = startConfiguredBrew(config);
    assert.equal(start.workbench.mixture.totalTicks, 0);
    assert.equal(start.assisted, false);
    assert.equal(visibleSolution(start), null);
    assert.equal(start.workbench.dimensionId, "ml");
    const result = serve(witness.id, witness.actions);
    assert.equal(result.phase, "resolved");
    assert.equal(result.servedCount, 1);
    assert.equal(result.verdict?.reason, "success");
    assert.equal(result.verdict?.orderAccepted, true);
    assert.equal(result.workbench.mixture.totalTicks, spec.targetTicks);
    assert.equal(result.workbench.mixture.components.length, 3);
    assert.equal(value(recheckAcademyOutcome(result)), true);
    const ratio = config.catalogue.recipes.find((x) => x.id === config.order.recipeId)!.ratio;
    assert.equal(sameMixture(result.workbench.mixture,
      value(exactShare(ratio, spec.targetTicks))), true);
    assert.equal(witness.actions.reduce((total, a) =>
      total + a.uses * (a.toolId === "scoop" ? 2 : 1), 0), spec.targetTicks);
    for (const stock of result.workbench.stock) {
      const spend = witness.actions
        .filter((a) => a.ingredientId === stock.ingredientId)
        .reduce((total, a) => total + a.uses * (a.toolId === "scoop" ? 2 : 1), 0);
      assert.equal(stock.availableTicks, 20 - spend);
      assert.ok(stock.availableTicks >= 0);
    }
    assert.equal(start.workbench.stock.find((item) => item.ingredientId === ACADEMY_C)?.availableTicks, 20);
  });
}

test("second legal measuring path changes pour order/tool but not exact outcome", () => {
  const canonical = CRAFTER_WITNESSES.find((x) => x.id === CRAFTER_ALTERNATE.id)!;
  const a = serve(canonical.id, canonical.actions);
  const b = serve(CRAFTER_ALTERNATE.id, CRAFTER_ALTERNATE.actions);
  assert.equal(a.verdict?.orderAccepted, true);
  assert.equal(b.verdict?.orderAccepted, true);
  assert.notDeepEqual(canonical.actions, CRAFTER_ALTERNATE.actions);
  assert.equal(sameMixture(a.workbench.mixture, b.workbench.mixture), true);
});

test("display order and equivalent forms are exact but not a jar-order shortcut", () => {
  assert.equal(ratioLabel(CRAFTER_ENCOUNTERS[3]!), "Starfall Syrup : Elephant's Breath : Echo Jelly");
  assert.equal(ratioNumbers(CRAFTER_ENCOUNTERS[3]!), "2 : 3 : 1");
  assert.equal(ratioNumbers(CRAFTER_ENCOUNTERS[4]!), "4 : 6 : 2");
  const canonical = academyBrewConfig(CRAFTER_ENCOUNTERS[4]!).catalogue.recipes[0]!.ratio;
  assert.deepEqual(canonical.parts.map((p) => p.parts), [2,3,1]);
});

test("unknown, wrong total, wrong effect and atomic invalid states never grant mastery", () => {
  const unknown = serve("crafter-1", [{ ingredientId: ACADEMY_C, toolId: "dropper", uses: 1 }]);
  assert.equal(unknown.verdict?.reason, "unknown-effect");
  const wrongTotal = serve("crafter-1", [
    { ingredientId: ACADEMY_A, toolId: "scoop", uses: 1 },
    { ingredientId: ACADEMY_B, toolId: "dropper", uses: 1 },
    { ingredientId: ACADEMY_C, toolId: "dropper", uses: 3 },
  ]);
  assert.equal(wrongTotal.verdict?.reason, "wrong-volume");
  assert.equal(wrongTotal.verdict?.effectId, "spell-crafter-1");
  const alternativeEffect = serve("crafter-1", [
    { ingredientId: ACADEMY_A, toolId: "dropper", uses: 1 },
    { ingredientId: ACADEMY_B, toolId: "dropper", uses: 1 },
    { ingredientId: ACADEMY_C, toolId: "dropper", uses: 1 },
  ]);
  assert.equal(alternativeEffect.verdict?.reason, "alternate-effect");
  let progress = newAcademyProgress();
  for (const result of [unknown, wrongTotal, alternativeEffect]) {
    // Distinct legal attempts: immutable session generation, no repeated credit.
    const distinct = { ...result, attemptNumber: progress.records.find((x) => x.id === "crafter-1")!.attempts + 1 };
    progress = value(recordAcademyResult(progress, distinct));
  }
  assert.equal(academyRecord(progress, "crafter-1")?.attempts, 3);
  assert.equal(academyRecord(progress, "crafter-1")?.successfulServes, 0);
  assert.equal(academyRecord(progress, "crafter-1")?.independentlyMastered, false);
  const spec = CRAFTER_ENCOUNTERS[5]!;
  const initial = startConfiguredBrew(academyBrewConfig(spec));
  const json = JSON.stringify(initial);
  reject(serveBrew(initial), "INVALID_PHASE");
  reject(selectIngredient(initial, "not-a-jar"), "UNKNOWN_REFERENCE");
  reject(selectTool(initial, "dropper"), "INVALID_TOOL");
  assert.equal(JSON.stringify(initial), json);
  const jar = value(selectIngredient(initial, ACADEMY_C));
  const tool = value(selectTool(jar, "scoop"));
  reject(selectUses(tool, 6), "INVALID_QUANTITY");
  reject(selectUses(tool, 1.5), "INVALID_QUANTITY");
  assert.equal(JSON.stringify(initial), json);
});

test("malformed three-part authoring, duplicates, impossible totals, overflow and ambiguous ratios rejected", () => {
  const copied = (): Record<string, unknown>[] =>
    JSON.parse(JSON.stringify(CRAFTER_ENCOUNTERS)) as Record<string, unknown>[];
  const badTotal = copied();
  badTotal[1]!.targetTicks = 13;
  reject(validateCrafterCollection(badTotal), "UNATTAINABLE");
  const duplicateId = copied();
  duplicateId[2]!.id = "crafter-1";
  reject(validateCrafterCollection(duplicateId), "DUPLICATE_ID");
  const duplicatedIngredient = copied()[1]!;
  duplicatedIngredient.parts = [
    { ingredientId: ACADEMY_A, parts: 1 },
    { ingredientId: ACADEMY_A, parts: 2 },
    { ingredientId: ACADEMY_B, parts: 3 },
  ];
  reject(validateCrafterEncounter(duplicatedIngredient), "DUPLICATE_ID");
  const hiddenWitness = copied()[0]!;
  hiddenWitness.witness = { a: 2, b: 4, c: 6 };
  reject(validateCrafterEncounter(hiddenWitness), "MALFORMED");
  const collision = copied();
  collision[2]!.parts = copied()[1]!.parts;
  collision[2]!.targetTicks = 12;
  reject(validateCrafterCollection(collision), "AMBIGUOUS_RECIPE");
  const tooMuch = copied()[1]!;
  tooMuch.targetTicks = 36;
  reject(validateCrafterEncounter(tooMuch), "UNATTAINABLE");
  const negative = copied()[1]!;
  negative.parts = [{ ingredientId: ACADEMY_A, parts: 0 }, { ingredientId: ACADEMY_B, parts: 1 },
    { ingredientId: ACADEMY_C, parts: 2 }];
  reject(validateCrafterEncounter(negative), "MALFORMED");
  const extra = copied();
  extra[3]!.index = 9;
  reject(validateCrafterCollection(extra), "MALFORMED");
  const increasinglyScaffolded = copied();
  increasinglyScaffolded[6]!.starterLevel = 4;
  reject(validateCrafterCollection(increasinglyScaffolded), "MALFORMED");
  reject(validateCrafterCollection([]), "MALFORMED");
});

test("Crafter Pip guidance fades, gives a different three-part example, and requires explicit reveal", () => {
  const spec = CRAFTER_ENCOUNTERS[5]!;
  let session = startConfiguredBrew(academyBrewConfig(spec));
  assert.equal(session.hintStep, 0);
  assert.equal(session.assisted, false);
  assert.equal(visibleSolution(session), null);
  reject(requestPipSolution(session), "INVALID_PHASE");
  for (let n = 1; n <= 4; n++) {
    session = value(nextPipHint(session));
    assert.equal(session.hintStep, n);
    assert.equal(session.assisted, true);
    assert.equal(visibleSolution(session), null);
  }
  assert.match(pipHint(spec, 4), /1:1:3/);
  assert.match(pipHint(spec, 4), /4, 4 and 12 mL/);
  reject(nextPipHint(session), "INVALID_PHASE");
  const pending = value(requestPipSolution(session));
  assert.equal(visibleSolution(pending), null);
  const cancelled = value(cancelPipSolution(pending));
  assert.equal(cancelled.solutionRevealed, false);
  reject(confirmPipSolution(cancelled), "INVALID_PHASE");
  const revealed = value(confirmPipSolution(value(requestPipSolution(cancelled))));
  assert.equal(revealed.solutionRevealed, true);
  assert.equal(revealed.assisted, true);
  assert.equal(visibleSolution(revealed)?.components.length, 3);
});

test("rank-specific credit, assisted completion, reset and idempotent results", () => {
  let progress = newAcademyProgress();
  assert.equal(progress.records.length, 14);
  const witness = CRAFTER_WITNESSES[2]!;
  const independent = serve(witness.id, witness.actions);
  progress = value(recordAcademyResult(progress, independent));
  assert.equal(academyRecord(progress, witness.id)?.independentlyMastered, true);
  assert.equal(academyRecord(progress, "junior-2")?.attempts, 0);
  assert.equal(academyRecord(progress, "junior-2")?.independentlyMastered, false);
  assert.equal(value(recordAcademyResult(progress, independent)), progress);
  const tutorial = serve("crafter-tutorial", CRAFTER_WITNESSES[0]!.actions);
  progress = value(recordAcademyResult(progress, tutorial));
  assert.equal(academyRecord(progress, "crafter-tutorial")?.independentlyMastered, false);
  const spec = CRAFTER_ENCOUNTERS[1]!;
  let assisted = startConfiguredBrew(academyBrewConfig(spec));
  assisted = value(nextPipHint(assisted));
  assisted = CRAFTER_WITNESSES[1]!.actions.reduce(measure, assisted);
  assisted = value(serveBrew(value(bottleBrew(assisted))));
  progress = value(recordAcademyResult(progress, assisted));
  assert.equal(academyRecord(progress, "crafter-1")?.assistedCompletions, 1);
  assert.equal(academyRecord(progress, "crafter-1")?.independentlyMastered, false);
  const reset = value(confirmReset(value(requestReset(assisted))));
  assert.equal(reset.config.encounterId, "crafter-1");
  assert.equal(reset.attemptNumber, 2);
  assert.equal(reset.hintStep, 0);
  assert.equal(reset.assisted, false);
  const retry = CRAFTER_WITNESSES[1]!.actions.reduce(measure, reset);
  const resolved = value(serveBrew(value(bottleBrew(retry))));
  progress = value(recordAcademyResult(progress, resolved));
  assert.equal(academyRecord(progress, "crafter-1")?.independentlyMastered, true);
  assert.equal(academyRecord(progress, "crafter-1")?.assistedCompletions, 1);
  assert.equal(academyRecord(progress, "crafter-1")?.attempts, 2);
  const skipped = value(skipReaction(resolved));
  assert.equal(value(recordAcademyResult(progress, skipped)), progress);
});
