import test from "node:test";
import assert from "node:assert/strict";
import {
  ACADEMY_A, ACADEMY_B, ACADEMY_C, ACADEMY_ENCOUNTERS,
  APPRENTICE_ENCOUNTERS, CRAFTER_ENCOUNTERS, SENIOR_ENCOUNTERS,
  ALL_ACADEMY_ENCOUNTERS, academyRankEncounters, academyRankOf,
  getAcademyEncounter, ratioLabel, ratioNumbers,
  seniorEquipment, validateSeniorCollection, validateSeniorEncounter,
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
import { SENIOR_ALTERNATES, SENIOR_WITNESSES } from "../fixtures/senior-witnesses.ts";
import type { SeniorAction } from "../fixtures/senior-witnesses.ts";

function value<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(r.error.code + ": " + r.error.message);
  return r.value;
}
function reject<T>(r: Result<T>, code: string): void {
  assert.equal(r.ok, false, "Expected atomic rejection: " + code);
  if (!r.ok) assert.equal(r.error.code, code);
}
function measure(current: BrewSession, step: SeniorAction): BrewSession {
  const jar = value(selectIngredient(current, step.ingredientId));
  const tool = value(selectTool(jar, step.toolId));
  return value(pourMeasure(value(selectUses(tool, step.uses))));
}
function serve(id: string, steps: readonly SeniorAction[], attemptNumber = 1): BrewSession {
  const spec = getAcademyEncounter(id)!;
  const init = startConfiguredBrew(academyBrewConfig(spec), attemptNumber);
  return value(serveBrew(value(bottleBrew(steps.reduce(measure, init)))));
}
function clone(): Record<string, unknown>[] {
  return JSON.parse(JSON.stringify(SENIOR_ENCOUNTERS)) as Record<string, unknown>[];
}

test("four independent open Academy ranks, one Senior tutorial and six unique constrained scrolls", () => {
  assert.equal(ACADEMY_ENCOUNTERS.length, 7);
  assert.equal(CRAFTER_ENCOUNTERS.length, 7);
  assert.equal(APPRENTICE_ENCOUNTERS.length, 7);
  assert.equal(SENIOR_ENCOUNTERS.length, 7);
  assert.equal(ALL_ACADEMY_ENCOUNTERS.length, 35);
  assert.deepEqual(SENIOR_ENCOUNTERS.map(x => x.id), [
    "senior-tutorial", "senior-1", "senior-2", "senior-3",
    "senior-4", "senior-5", "senior-6",
  ]);
  assert.deepEqual(SENIOR_ENCOUNTERS.map(x => x.starterLevel), [4,3,2,1,0,0,0]);
  assert.ok(SENIOR_ENCOUNTERS.every(x => x.parts.length === 3));
  assert.equal(academyRankEncounters("senior-apprentice"), SENIOR_ENCOUNTERS);
  assert.equal(academyRankOf(SENIOR_ENCOUNTERS[0]!), "senior-apprentice");
  assert.equal(academyRankOf(APPRENTICE_ENCOUNTERS[0]!), "apprentice");
  assert.equal(academyRankOf(CRAFTER_ENCOUNTERS[0]!), "crafter");
  assert.equal(academyRankOf(ACADEMY_ENCOUNTERS[0]!), "junior");
  assert.equal(nextAcademyEncounter("senior-tutorial")?.id, "senior-1");
  assert.equal(nextAcademyEncounter("senior-6"), null);
  assert.equal(nextAcademyEncounter("apprentice-6"), null);
  assert.equal(getAcademyEncounter("senior-99"), undefined);
  assert.equal(value(validateSeniorCollection(SENIOR_ENCOUNTERS)).length, 7);
  assert.ok(Object.isFrozen(SENIOR_ENCOUNTERS));
  assert.ok(SENIOR_ENCOUNTERS.every(x => Object.isFrozen(x.parts)));
});

for (const witness of SENIOR_WITNESSES) {
  test("exact constructive Senior three-part tool witness: " + witness.id, () => {
    const spec = getAcademyEncounter(witness.id)!;
    const config = academyBrewConfig(spec);
    assert.equal(config.catalogue.ingredients.length, 3);
    assert.deepEqual(config.tools.map(x => x.id),
      spec.equipment === "triple-press" ? ["pair","scoop3","press4"] :
      spec.equipment === "triple-echo" ? ["pair","scoop3","scoop","press4"] :
      ["pair","scoop3","scoop","press4","star-spoon"]);
    assert.deepEqual(config.tools.find(t => t.id === "pair")?.allowedIngredientIds, [ACADEMY_A]);
    assert.deepEqual(config.tools.find(t => t.id === "scoop3")?.allowedIngredientIds, [ACADEMY_B]);
    assert.deepEqual(config.tools.find(t => t.id === "press4")?.allowedIngredientIds, [ACADEMY_C]);
    assert.equal(config.tools.some(t => t.incrementTicks === 1), false);
    const init = startConfiguredBrew(config);
    assert.equal(init.phase, "measuring");
    assert.equal(init.workbench.mixture.totalTicks, 0);
    assert.equal(visibleSolution(init), null);
    const result = serve(witness.id, witness.actions);
    assert.equal(result.phase, "resolved");
    assert.equal(result.verdict?.reason, "success");
    assert.equal(result.verdict?.orderAccepted, true);
    assert.equal(result.servedCount, 1);
    assert.equal(result.workbench.mixture.totalTicks, spec.targetTicks);
    assert.equal(value(recheckAcademyOutcome(result)), true);
    const recipe = config.catalogue.recipes.find(x => x.id === config.order.recipeId)!;
    assert.equal(sameMixture(result.workbench.mixture,
      value(exactShare(recipe.ratio, spec.targetTicks))), true);
    for (const item of result.workbench.stock) {
      const measured = witness.actions.filter(a => a.ingredientId === item.ingredientId)
        .reduce((n,a) => n + a.uses *
          config.tools.find(t => t.id === a.toolId)!.incrementTicks,0);
      assert.equal(item.availableTicks, 20 - measured);
      assert.ok(item.availableTicks >= 0);
    }
    assert.equal(init.workbench.mixture.totalTicks, 0);
  });
}

test("three alternate physical paths reach exactly the same order without privileged sequences", () => {
  for (const alternate of SENIOR_ALTERNATES) {
    const intended = SENIOR_WITNESSES.find(x => x.id === alternate.id)!;
    const a = serve(intended.id, intended.actions);
    const b = serve(alternate.id, alternate.actions);
    assert.notDeepEqual(intended.actions, alternate.actions);
    assert.equal(a.verdict?.reason, "success");
    assert.equal(b.verdict?.reason, "success");
    assert.equal(sameMixture(a.workbench.mixture, b.workbench.mixture), true);
  }
});

test("tool profiles enforce three different ingredient-specific discrete reachable sets", () => {
  const strict = seniorEquipment("triple-press");
  const echo = seniorEquipment("triple-echo");
  const mixed = seniorEquipment("triple-mixed");
  assert.deepEqual(strict.map(t => t.incrementTicks), [2,3,4]);
  assert.deepEqual(echo.map(t => t.incrementTicks), [2,3,2,4]);
  assert.deepEqual(mixed.map(t => t.incrementTicks), [2,3,2,4,2]);
  assert.equal(strict[0]!.id, "pair");
  assert.deepEqual(strict.map(t => t.allowedIngredientIds), [[ACADEMY_A],[ACADEMY_B],[ACADEMY_C]]);
  reject(planToolUses(3, strict, ACADEMY_A), "UNATTAINABLE");
  reject(planToolUses(2, strict, ACADEMY_B), "UNATTAINABLE");
  reject(planToolUses(6, strict, ACADEMY_C), "UNATTAINABLE");
  reject(planToolUses(1, mixed, ACADEMY_B), "UNATTAINABLE"); // gcd(2,3)=1 still not constructible
  reject(planToolUses(1, mixed, ACADEMY_C), "UNATTAINABLE");
  for (const [amount, ingredient, tools] of [
    [10, ACADEMY_A, strict], [9, ACADEMY_B, strict],
    [12, ACADEMY_C, strict], [5, ACADEMY_B, echo], [6, ACADEMY_C, mixed],
  ] as const) {
    const path = value(planToolUses(amount, tools, ingredient));
    assert.equal(path.reduce((sum, p) =>
      sum + p.uses * tools.find(t => t.id === p.toolId)!.incrementTicks, 0), amount);
    assert.ok(path.every(p => tools.find(t => t.id === p.toolId)!.allowedIngredientIds.includes(ingredient)));
  }
});

test("reversed labels and unreduced recipe remain canonical and named", () => {
  assert.equal(ratioLabel(SENIOR_ENCOUNTERS[2]!), "Echo Jelly : Starfall Syrup : Elephant's Breath");
  assert.equal(ratioNumbers(SENIOR_ENCOUNTERS[2]!), "5 : 8 : 4");
  assert.equal(ratioLabel(SENIOR_ENCOUNTERS[5]!), "Starfall Syrup : Echo Jelly : Elephant's Breath");
  assert.equal(ratioNumbers(SENIOR_ENCOUNTERS[6]!), "10 : 6 : 8");
  const recipe = academyBrewConfig(SENIOR_ENCOUNTERS[6]!).catalogue.recipes[0]!;
  assert.deepEqual(recipe.ratio.parts.map(p => p.parts), [5,3,4]);
});

test("malformed, extra hidden witness and incomplete three-part authoring rejected", () => {
  const blank = clone()[0]!;
  blank.parts = [];
  reject(validateSeniorEncounter(blank), "MALFORMED");
  const missing = clone()[1]!;
  missing.parts = [{ingredientId:ACADEMY_A,parts:2},{ingredientId:ACADEMY_B,parts:3}];
  reject(validateSeniorEncounter(missing), "MALFORMED");
  const extra = clone()[1]!;
  extra.parts = [
    {ingredientId:ACADEMY_A,parts:2},{ingredientId:ACADEMY_B,parts:3},
    {ingredientId:ACADEMY_C,parts:4},{ingredientId:"phantom",parts:1},
  ];
  reject(validateSeniorEncounter(extra), "MALFORMED");
  const duplicate = clone()[2]!;
  duplicate.parts = [
    {ingredientId:ACADEMY_A,parts:2},{ingredientId:ACADEMY_B,parts:3},
    {ingredientId:ACADEMY_A,parts:4},
  ];
  reject(validateSeniorEncounter(duplicate), "DUPLICATE_ID");
  const invalid = clone()[0]!;
  invalid.parts = [
    {ingredientId:ACADEMY_A,parts:2},{ingredientId:ACADEMY_B,parts:3},
    {ingredientId:ACADEMY_C,parts:0},
  ];
  reject(validateSeniorEncounter(invalid), "MALFORMED");
  const wrongUnits = clone()[1]!;
  wrongUnits.parts = [
    {ingredientId:ACADEMY_A,parts:2},{ingredientId:ACADEMY_B,parts:3},
    {ingredientId:"count",parts:4},
  ];
  reject(validateSeniorEncounter(wrongUnits), "MALFORMED");
  const leak = clone()[0]!;
  leak.witnesses = [{toolId:"pair",uses:1}];
  reject(validateSeniorEncounter(leak), "MALFORMED");
  const wrongProfile = clone()[0]!;
  wrongProfile.equipment = "unrestricted";
  reject(validateSeniorEncounter(wrongProfile), "MALFORMED");
  const invalidText = clone()[0]!;
  invalidText.title = "";
  reject(validateSeniorEncounter(invalidText), "MALFORMED");
  const nonInteger = clone()[0]!;
  nonInteger.targetTicks = 9.5;
  reject(validateSeniorEncounter(nonInteger), "MALFORMED");
  const massive = clone()[0]!;
  massive.targetTicks = Number.MAX_SAFE_INTEGER + 1;
  assert.equal(validateSeniorEncounter(massive).ok, false);
});

test("integer exact shares can be physically unreachable: odd pairs, B5, C6, stock and overcapacity", () => {
  const oddPairs = clone()[0]!;
  oddPairs.parts = [
    {ingredientId:ACADEMY_A,parts:3},{ingredientId:ACADEMY_B,parts:3},{ingredientId:ACADEMY_C,parts:4},
  ];
  oddPairs.targetTicks = 10; // exact integers but A3 is not a whole pair
  reject(validateSeniorEncounter(oddPairs), "UNATTAINABLE");
  const noDeepCombo = clone()[2]!;
  noDeepCombo.equipment = "triple-press"; // Echo B5 cannot be made by a 3mL scoop alone
  reject(validateSeniorEncounter(noDeepCombo), "UNATTAINABLE");
  const noStarCombo = clone()[5]!;
  noStarCombo.equipment = "triple-echo"; // Starfall C6 cannot be built from presses alone
  reject(validateSeniorEncounter(noStarCombo), "UNATTAINABLE");
  const exceed = clone()[0]!;
  exceed.targetTicks = 45; // A10 B15 C20 each legal; total exceeds cauldron cap
  reject(validateSeniorEncounter(exceed), "UNATTAINABLE");
  const stock = clone()[1]!;
  stock.parts = [
    {ingredientId:ACADEMY_A,parts:22},{ingredientId:ACADEMY_B,parts:3},{ingredientId:ACADEMY_C,parts:4},
  ];
  reject(validateSeniorEncounter(stock), "MALFORMED"); // part itself outside authoring bounds
  const exceedStock = clone()[0]!;
  exceedStock.parts = [
    {ingredientId:ACADEMY_A,parts:20},{ingredientId:ACADEMY_B,parts:3},{ingredientId:ACADEMY_C,parts:4},
  ];
  exceedStock.targetTicks = 27; // legal parts, 20mL A; still within stock
  assert.equal(validateSeniorEncounter(exceedStock).ok, true);
  exceedStock.targetTicks = 54; // A40mL over stock / cauldron
  reject(validateSeniorEncounter(exceedStock), "UNATTAINABLE");
});

test("duplicate canonical ratios, IDs, malformed collection and regressive hints rejected", () => {
  reject(validateSeniorCollection([]), "MALFORMED");
  const duplicateIds = clone();
  duplicateIds[2]!.id = "senior-1";
  reject(validateSeniorCollection(duplicateIds), "DUPLICATE_ID");
  const duplicateCanon = clone();
  duplicateCanon[2]!.parts = clone()[1]!.parts;
  duplicateCanon[2]!.targetTicks = 14;
  reject(validateSeniorCollection(duplicateCanon), "AMBIGUOUS_RECIPE");
  const wrongIndex = clone();
  wrongIndex[5]!.index = 7;
  reject(validateSeniorCollection(wrongIndex), "MALFORMED");
  const wrongKind = clone();
  wrongKind[3]!.kind = "tutorial";
  reject(validateSeniorCollection(wrongKind), "MALFORMED");
  const hints = clone();
  hints[6]!.starterLevel = 4;
  reject(validateSeniorCollection(hints), "MALFORMED");
});

test("wrong dimension/tool pair, partial press, illegal increments and overdraw leave original state untouched", () => {
  const spec = SENIOR_ENCOUNTERS[5]!;
  const config = academyBrewConfig(spec);
  const init = startConfiguredBrew(config);
  const json = JSON.stringify(init);
  reject(selectIngredient(init, "unlisted"), "UNKNOWN_REFERENCE");
  reject(selectTool(init, "press4"), "INVALID_TOOL");
  reject(serveBrew(init), "INVALID_PHASE");
  assert.equal(JSON.stringify(init), json);
  const a = value(selectIngredient(init, ACADEMY_A));
  reject(selectTool(a, "scoop3"), "INVALID_TOOL");
  reject(selectTool(a, "press4"), "INVALID_TOOL");
  reject(selectTool(a, "star-spoon"), "INVALID_TOOL");
  const paired = value(selectTool(a,"pair"));
  reject(selectUses(paired, 6), "INVALID_QUANTITY");
  reject(addWithTool(paired.workbench, ACADEMY_A, 1,"pair"), "TOOL_INCREMENT");
  reject(addWithTool(paired.workbench, ACADEMY_A, 3,"pair"), "TOOL_INCREMENT");
  reject(addWithTool(paired.workbench, ACADEMY_A, 2,"press4"), "INVALID_TOOL");
  const c = value(selectIngredient(init, ACADEMY_C));
  reject(selectTool(c, "pair"), "INVALID_TOOL");
  reject(selectTool(c, "scoop3"), "INVALID_TOOL");
  const press = value(selectTool(c,"press4"));
  assert.equal(preparedTicks(press), 4);
  reject(addWithTool(press.workbench, ACADEMY_C, 1, "press4"), "TOOL_INCREMENT");
  reject(addWithTool(press.workbench, ACADEMY_C, 3, "press4"), "TOOL_INCREMENT");
  const max = value(selectUses(press, 5));
  assert.equal(preparedTicks(max), 20);
  const poured = value(pourMeasure(max));
  assert.equal(poured.workbench.mixture.totalTicks, 20);
  assert.equal(poured.workbench.stock.find(x => x.ingredientId === ACADEMY_C)?.availableTicks, 0);
  reject(addWithTool(poured.workbench, ACADEMY_C, 4, "press4"), "INSUFFICIENT_STOCK");
  assert.equal(init.workbench.mixture.totalTicks, 0);
  assert.equal(JSON.stringify(init), json);
  const mismatch = newWorkbench("ml", [{...config.tools[0]!,dimensionId:"count"}], config.stock, []);
  reject(mismatch, "DIMENSION_MISMATCH");
});

test("known alternative effect, unknown mixture and correct recipe at wrong total never credit mastery", () => {
  const unknown = serve("senior-1", [{ingredientId:ACADEMY_A,toolId:"pair",uses:1}]);
  assert.equal(unknown.verdict?.reason, "unknown-effect");
  const alternative = serve("senior-2", [
    {ingredientId:ACADEMY_A,toolId:"pair",uses:2},
    {ingredientId:ACADEMY_B,toolId:"scoop",uses:2},
    {ingredientId:ACADEMY_C,toolId:"press4",uses:1},
  ]);
  assert.equal(alternative.verdict?.reason, "alternate-effect");
  const volume = serve("senior-1", [
    {ingredientId:ACADEMY_A,toolId:"pair",uses:4},
    {ingredientId:ACADEMY_B,toolId:"scoop3",uses:4},
    {ingredientId:ACADEMY_C,toolId:"press4",uses:2},
  ]);
  assert.equal(volume.verdict?.reason, "wrong-volume");
  let progress = newAcademyProgress();
  for (const result of [unknown,alternative,volume]) {
    progress = value(recordAcademyResult(progress,result));
  }
  assert.equal(academyRecord(progress,"senior-1")?.independentlyMastered,false);
  assert.equal(academyRecord(progress,"senior-2")?.independentlyMastered,false);
  assert.equal(academyRecord(progress,"senior-1")?.successfulServes,0);
  assert.equal(academyRecord(progress,"apprentice-1")?.attempts,0);
});

test("Pip's different three-tool analogy has no target answer until explicit fifth-step confirmation", () => {
  const spec = SENIOR_ENCOUNTERS[6]!;
  let state = startConfiguredBrew(academyBrewConfig(spec));
  assert.equal(visibleSolution(state),null);
  assert.equal(state.assisted,false);
  reject(requestPipSolution(state),"INVALID_PHASE");
  assert.match(pipHint(spec,3),/whole measure/);
  for (let i=1;i<=4;i++){
    state=value(nextPipHint(state));
    assert.equal(state.hintStep,i);
    assert.equal(state.assisted,true);
    assert.equal(visibleSolution(state),null);
  }
  assert.match(pipHint(spec,4),/Different three-tool example/);
  assert.match(pipHint(spec,4),/21 mL at 4:9:8/);
  assert.equal(pipHint(spec,4).includes("10 mL"),false);
  const pending=value(requestPipSolution(state));
  assert.equal(visibleSolution(pending),null);
  const cancelled=value(cancelPipSolution(pending));
  reject(confirmPipSolution(cancelled),"INVALID_PHASE");
  const revealed=value(confirmPipSolution(value(requestPipSolution(cancelled))));
  assert.equal(revealed.assisted,true);
  assert.equal(visibleSolution(revealed)?.components.length,3);
});

test("four ranks have isolated in-memory mastery, assisted retry, idempotent exact credit", () => {
  let progress=newAcademyProgress();
  assert.equal(progress.records.length,35);
  const independent=serve("senior-2",SENIOR_WITNESSES[2]!.actions);
  progress=value(recordAcademyResult(progress,independent));
  assert.equal(academyRecord(progress,"senior-2")?.independentlyMastered,true);
  for (const name of ["junior-2","crafter-2","apprentice-2"]) {
    assert.equal(academyRecord(progress,name)?.attempts,0);
  }
  assert.equal(value(recordAcademyResult(progress,independent)),progress);
  const tutorial=serve("senior-tutorial",SENIOR_WITNESSES[0]!.actions);
  progress=value(recordAcademyResult(progress,tutorial));
  assert.equal(academyRecord(progress,"senior-tutorial")?.independentlyMastered,false);
  const spec=SENIOR_ENCOUNTERS[1]!;
  let assisted=startConfiguredBrew(academyBrewConfig(spec));
  assisted=value(nextPipHint(assisted));
  assisted=SENIOR_WITNESSES[1]!.actions.reduce(measure,assisted);
  assisted=value(serveBrew(value(bottleBrew(assisted))));
  progress=value(recordAcademyResult(progress,assisted));
  assert.equal(academyRecord(progress,"senior-1")?.assistedCompletions,1);
  assert.equal(academyRecord(progress,"senior-1")?.independentlyMastered,false);
  const reset=value(confirmReset(value(requestReset(assisted))));
  assert.equal(reset.attemptNumber,2);
  assert.equal(reset.assisted,false);
  assert.equal(reset.hintStep,0);
  const unassisted=value(serveBrew(value(bottleBrew(SENIOR_WITNESSES[1]!.actions.reduce(measure,reset)))));
  progress=value(recordAcademyResult(progress,unassisted));
  assert.equal(academyRecord(progress,"senior-1")?.independentlyMastered,true);
  assert.equal(academyRecord(progress,"senior-1")?.assistedCompletions,1);
  assert.equal(academyRecord(progress,"senior-1")?.attempts,2);
  assert.equal(value(recordAcademyResult(progress,value(skipReaction(unassisted)))),progress);
});
