import test from "node:test";
import assert from "node:assert/strict";
import {
  ACADEMY_A, ACADEMY_B, ACADEMY_C, ACADEMY_ENCOUNTERS, CRAFTER_ENCOUNTERS,
  APPRENTICE_ENCOUNTERS, SENIOR_ENCOUNTERS, WORKER_ENCOUNTERS,
  ALL_ACADEMY_ENCOUNTERS, academyRankEncounters, academyRankOf,
  getAcademyEncounter, ratioLabel, ratioNumbers,
  workerEquipment, validateWorkerCollection, validateWorkerEncounter,
} from "../../src/data/academy.ts";
import {
  academyBrewConfig, academyRecord, cancelPipSolution, confirmPipSolution,
  newAcademyProgress, nextAcademyEncounter, nextPipHint, pipHint,
  recheckAcademyOutcome, recordAcademyResult, requestPipSolution,
  visibleAdditions, visibleSolution,
} from "../../src/app/academy.ts";
import {
  bottleBrew, confirmReset, pourMeasure, preparedTicks, requestReset,
  selectIngredient, selectTool, selectUses, serveBrew, skipReaction,
  startConfiguredBrew,
} from "../../src/app/brew-session.ts";
import type { BrewSession } from "../../src/app/brew-session.ts";
import { createMixture, exactShare, requiredAdditions, sameMixture } from "../../src/domain/exact.ts";
import type { Result } from "../../src/domain/exact.ts";
import {
  addWithTool, newWorkbench, planToolUses, preloadStartingMixture,
} from "../../src/domain/equipment.ts";
import { WORKER_ALTERNATES, WORKER_WITNESSES } from "../fixtures/worker-witnesses.ts";
import type { WorkerAction } from "../fixtures/worker-witnesses.ts";

function value<T>(result: Result<T>): T {
  if(!result.ok) throw new Error(result.error.code+": "+result.error.message);
  return result.value;
}
function reject<T>(result: Result<T>, code: string): void {
  assert.equal(result.ok,false,"Expected "+code+" rejection");
  if(!result.ok) assert.equal(result.error.code,code);
}
function measure(state:BrewSession,action:WorkerAction):BrewSession {
  return value(pourMeasure(value(selectUses(value(selectTool(
    value(selectIngredient(state,action.ingredientId)), action.toolId)),action.uses))));
}
function serve(id:string,actions:readonly WorkerAction[],attempt=1):BrewSession {
  const config=academyBrewConfig(getAcademyEncounter(id)!);
  const beginning=startConfiguredBrew(config,attempt);
  return value(serveBrew(value(bottleBrew(actions.reduce(measure,beginning)))));
}
function clone():Record<string,unknown>[] {
  return JSON.parse(JSON.stringify(WORKER_ENCOUNTERS)) as Record<string,unknown>[];
}
function target(id:string) {
  const config=academyBrewConfig(getAcademyEncounter(id)!);
  const recipe=config.catalogue.recipes.find(x=>x.id===config.order.recipeId)!;
  return value(exactShare(recipe.ratio,config.order.requestedTotalTicks));
}

test("fifth Academy rank: seven new immutable open scrolls with fading, distinct canonical targets",()=>{
  assert.deepEqual(
    [ACADEMY_ENCOUNTERS,CRAFTER_ENCOUNTERS,APPRENTICE_ENCOUNTERS,SENIOR_ENCOUNTERS,WORKER_ENCOUNTERS]
      .map(items=>items.length),[7,7,7,7,7]);
  assert.equal(ALL_ACADEMY_ENCOUNTERS.length,63);
  assert.deepEqual(WORKER_ENCOUNTERS.map(x=>x.id),[
    "worker-tutorial","worker-1","worker-2","worker-3","worker-4","worker-5","worker-6"]);
  assert.deepEqual(WORKER_ENCOUNTERS.map(x=>x.starterLevel),[4,3,2,1,0,0,0]);
  assert.deepEqual(WORKER_ENCOUNTERS.map(x=>x.parts.length),[2,2,2,2,3,3,3]);
  assert.equal(academyRankEncounters("potion-worker"),WORKER_ENCOUNTERS);
  assert.equal(academyRankOf(WORKER_ENCOUNTERS[2]!),"potion-worker");
  assert.equal(nextAcademyEncounter("worker-tutorial")?.id,"worker-1");
  assert.equal(nextAcademyEncounter("worker-6"),null);
  assert.equal(nextAcademyEncounter("senior-6"),null);
  assert.equal(getAcademyEncounter("worker-999"),undefined);
  assert.equal(value(validateWorkerCollection(WORKER_ENCOUNTERS)).length,7);
  assert.ok(Object.isFrozen(WORKER_ENCOUNTERS));
  for(const spec of WORKER_ENCOUNTERS){
    assert.ok(Object.isFrozen(spec.parts));
    assert.ok(Object.isFrozen(spec.startingParts));
    assert.ok(spec.startingParts.length>=1);
    assert.ok(spec.starterLine.length<=140);
    assert.ok(!Object.hasOwn(spec,"solution"));
    assert.ok(!Object.hasOwn(spec,"actions"));
  }
});

for(const witness of WORKER_WITNESSES){
  test("constructive PR08 additive physical witness: "+witness.id,()=>{
    const spec=getAcademyEncounter(witness.id)!;
    const config=academyBrewConfig(spec);
    assert.ok(config.startingMixture);
    assert.equal(config.catalogue.ingredients.length,spec.parts.length);
    assert.equal(config.bottles.length,0);
    const beginning=startConfiguredBrew(config);
    const before=beginning.workbench.mixture;
    assert.equal(sameMixture(before,config.startingMixture!),true);
    assert.ok(before.totalTicks>0);
    assert.equal(beginning.phase,"measuring");
    assert.equal(beginning.servedCount,0);
    assert.equal(visibleSolution(beginning),null);
    assert.equal(visibleAdditions(beginning),null);
    reject(bottleBrew(beginning),"INVALID_PHASE"); // no fake no-op victory
    const desired=target(witness.id);
    const needed=value(requiredAdditions(before,desired));
    assert.ok(needed.totalTicks>0);
    assert.equal(beginning.workbench.stock.length,spec.parts.length);
    for(const stock of beginning.workbench.stock){
      const prior=before.components.find(x=>x.ingredientId===stock.ingredientId)?.ticks??0;
      assert.equal(stock.availableTicks,20-prior);
    }
    for(const component of needed.components){
      const proof=value(planToolUses(component.ticks,config.tools,component.ingredientId));
      assert.equal(proof.reduce((sum,step)=>sum+
        step.uses*config.tools.find(t=>t.id===step.toolId)!.incrementTicks,0),component.ticks);
    }
    const result=serve(witness.id,witness.actions);
    assert.equal(result.phase,"resolved");
    assert.equal(result.verdict?.reason,"success");
    assert.equal(result.verdict?.orderAccepted,true);
    assert.equal(result.servedCount,1);
    assert.equal(result.workbench.mixture.totalTicks,spec.targetTicks);
    assert.equal(sameMixture(result.workbench.mixture,desired),true);
    assert.equal(value(recheckAcademyOutcome(result)),true);
    for(const part of before.components){
      assert.ok((result.workbench.mixture.components.find(x=>x.ingredientId===part.ingredientId)?.ticks??0)>=part.ticks);
    }
    const constructed=new Map<string,number>();
    for(const step of witness.actions){
      const tool=config.tools.find(t=>t.id===step.toolId)!;
      assert.ok(tool.allowedIngredientIds.length===0 ||
        tool.allowedIngredientIds.includes(step.ingredientId));
      constructed.set(step.ingredientId,
        (constructed.get(step.ingredientId)??0)+step.uses*tool.incrementTicks);
    }
    assert.equal(Array.from(constructed.values()).reduce((a,b)=>a+b,0),needed.totalTicks);
    for(const entry of needed.components){
      assert.equal(constructed.get(entry.ingredientId),entry.ticks);
    }
    for(const stock of result.workbench.stock){
      const final=result.workbench.mixture.components.find(x=>x.ingredientId===stock.ingredientId)?.ticks??0;
      assert.equal(stock.availableTicks,20-final);
      assert.ok(stock.availableTicks>=0);
    }
    assert.equal(beginning.workbench.mixture.totalTicks,before.totalTicks); // untouched source
    assert.equal(value(recordAcademyResult(newAcademyProgress(),result)).records
      .find(x=>x.id===witness.id)?.successfulServes,1);
  });
}

test("five alternative legal action sequences reach identical adjusted mixtures",()=>{
  assert.ok(WORKER_ALTERNATES.length>=2);
  for(const alt of WORKER_ALTERNATES){
    const original=WORKER_WITNESSES.find(x=>x.id===alt.id)!;
    assert.notDeepEqual(original.actions,alt.actions);
    const one=serve(alt.id,alt.actions);
    const two=serve(original.id,original.actions);
    assert.equal(one.verdict?.reason,"success");
    assert.equal(two.verdict?.reason,"success");
    assert.equal(sameMixture(one.workbench.mixture,two.workbench.mixture),true);
    assert.equal(one.workbench.mixture.totalTicks,getAcademyEncounter(alt.id)!.targetTicks);
  }
});

test("profiles vary tool reachability, including 5mL with two different whole scoops",()=>{
  const fine=workerEquipment("fine");
  const paired=workerEquipment("paired");
  const press=workerEquipment("press");
  const mixed=workerEquipment("mixed");
  assert.deepEqual(fine.map(t=>t.incrementTicks),[1,2]);
  assert.deepEqual(paired.map(t=>t.incrementTicks),[2,3,2]);
  assert.deepEqual(press.map(t=>t.incrementTicks),[2,3,4]);
  assert.deepEqual(mixed.map(t=>t.incrementTicks),[2,3,2,4,2]);
  const five=value(planToolUses(5,paired,"echo-jelly"));
  assert.equal(five.reduce((sum,p)=>sum+p.uses*paired.find(t=>t.id===p.toolId)!.incrementTicks,0),5);
  reject(planToolUses(1,paired,"echo-jelly"),"UNATTAINABLE");
  reject(planToolUses(1,paired,"elephant-breath"),"UNATTAINABLE");
  reject(planToolUses(2,press,"echo-jelly"),"UNATTAINABLE");
  reject(planToolUses(6,press,"starfall-syrup"),"UNATTAINABLE");
});

test("preloading a trusted mixture is atomic, consumes stock once, and rejects repeated seeding",()=>{
  const tools=workerEquipment("fine");
  const stock=[
    {ingredientId:"elephant-breath",dimensionId:"ml",availableTicks:20},
    {ingredientId:"echo-jelly",dimensionId:"ml",availableTicks:20},
  ];
  const original=value(newWorkbench("ml",tools,stock));
  const start=value(createMixture("ml",[
    {ingredientId:"elephant-breath",ticks:2},
    {ingredientId:"echo-jelly",ticks:3},
  ]));
  const loaded=value(preloadStartingMixture(original,start));
  assert.equal(original.mixture.totalTicks,0);
  assert.equal(loaded.mixture.totalTicks,5);
  assert.deepEqual(loaded.stock.map(x=>x.availableTicks),[18,17]);
  reject(preloadStartingMixture(loaded,start),"INVALID_PHASE");
  assert.equal(loaded.mixture.totalTicks,5);
  const counted=value(addWithTool(loaded,"echo-jelly",2,"scoop"));
  assert.equal(counted.mixture.totalTicks,7);
  assert.deepEqual(counted.stock.map(x=>x.availableTicks),[18,15]);
  assert.equal(loaded.mixture.totalTicks,5);
  assert.deepEqual(loaded.stock.map(x=>x.availableTicks),[18,17]);
  reject(preloadStartingMixture(original,value(createMixture("count",[
    {ingredientId:"elephant-breath",ticks:2}]))),"DIMENSION_MISMATCH");
  reject(preloadStartingMixture(original,value(createMixture("ml",[
    {ingredientId:"echo-jelly",ticks:21}]))),"INSUFFICIENT_STOCK");
  reject(preloadStartingMixture(original,{dimensionId:"ml",components:[],totalTicks:3}),"EMPTY_MIXTURE");
  assert.equal(original.mixture.totalTicks,0);
});

test("strict malformed/extra fields, duplicate ingredients, bad units and bad quantities rejected",()=>{
  const blank=clone()[0]!;blank.startingParts=[];reject(validateWorkerEncounter(blank),"MALFORMED");
  const hidden=clone()[0]!;hidden.intendedPours=[{toolId:"scoop",uses:1}];
  reject(validateWorkerEncounter(hidden),"MALFORMED");
  const missing=clone()[2]!;
  missing.parts=[{ingredientId:ACADEMY_A,parts:2}];reject(validateWorkerEncounter(missing),"MALFORMED");
  const duplicated=clone()[1]!;
  duplicated.parts=[{ingredientId:ACADEMY_A,parts:1},{ingredientId:ACADEMY_A,parts:2}];
  reject(validateWorkerEncounter(duplicated),"DUPLICATE_ID");
  const unknown=clone()[0]!;
  unknown.startingParts=[{ingredientId:"counterfeit",ticks:2}];
  reject(validateWorkerEncounter(unknown),"MALFORMED");
  const wrongDimension=clone()[0]!;
  wrongDimension.startingParts=[{ingredientId:ACADEMY_A,ticks:2,dimensionId:"count"}];
  reject(validateWorkerEncounter(wrongDimension),"MALFORMED");
  const zero=clone()[0]!;zero.parts=[{ingredientId:ACADEMY_A,parts:0},{ingredientId:ACADEMY_B,parts:3}];
  reject(validateWorkerEncounter(zero),"MALFORMED");
  const negative=clone()[0]!;negative.startingParts=[{ingredientId:ACADEMY_A,ticks:-2}];
  reject(validateWorkerEncounter(negative),"MALFORMED");
  const fractions=clone()[0]!;fractions.startingParts=[{ingredientId:ACADEMY_A,ticks:1.5}];
  reject(validateWorkerEncounter(fractions),"MALFORMED");
  const invalidTool=clone()[2]!;invalidTool.equipment="shortcut";
  reject(validateWorkerEncounter(invalidTool),"MALFORMED");
  const unsafe=clone()[0]!;unsafe.targetTicks=Number.MAX_SAFE_INTEGER+1;
  assert.equal(validateWorkerEncounter(unsafe).ok,false);
});

test("subtractive target, starting extra, zero-addition and wrong total fail authoring",()=>{
  const excess=clone()[0]!;
  excess.startingParts=[{ingredientId:ACADEMY_A,ticks:5},{ingredientId:ACADEMY_B,ticks:2}];
  reject(validateWorkerEncounter(excess),"NEGATIVE_ADJUSTMENT");
  const extra=clone()[0]!;
  extra.startingParts=[{ingredientId:ACADEMY_A,ticks:2},{ingredientId:ACADEMY_C,ticks:1}];
  reject(validateWorkerEncounter(extra),"NEGATIVE_ADJUSTMENT");
  const noop=clone()[0]!;
  noop.startingParts=[{ingredientId:ACADEMY_A,ticks:4},{ingredientId:ACADEMY_B,ticks:6}];
  reject(validateWorkerEncounter(noop),"UNATTAINABLE");
  const badTotal=clone()[0]!;
  badTotal.targetTicks=11;
  reject(validateWorkerEncounter(badTotal),"UNATTAINABLE");
  const tooMuch=clone()[5]!;
  tooMuch.targetTicks=60;
  reject(validateWorkerEncounter(tooMuch),"UNATTAINABLE");
  const beyondStock=clone()[5]!;
  beyondStock.parts=[{ingredientId:ACADEMY_A,parts:20},
    {ingredientId:ACADEMY_B,parts:1},{ingredientId:ACADEMY_C,parts:1}];
  beyondStock.targetTicks=44;
  reject(validateWorkerEncounter(beyondStock),"UNATTAINABLE");
});

test("integer exact shares can demand physically unreachable positive add-only amounts",()=>{
  const splitPair=clone()[2]!;
  splitPair.startingParts=[{ingredientId:ACADEMY_A,ticks:3},{ingredientId:ACADEMY_B,ticks:5}];
  reject(validateWorkerEncounter(splitPair),"UNATTAINABLE"); // A delta1 cannot split pair
  const cannotFive=clone()[2]!;
  cannotFive.equipment="press"; // Echo only 3mL, needs 5mL
  reject(validateWorkerEncounter(cannotFive),"UNATTAINABLE");
  const cannotStar=clone()[5]!;
  cannotStar.equipment="press"; // C delta6 not divisible by 4
  reject(validateWorkerEncounter(cannotStar),"UNATTAINABLE");
  const oddPair=clone()[6]!;
  oddPair.startingParts=[{ingredientId:ACADEMY_A,ticks:5},{ingredientId:ACADEMY_B,ticks:3},
    {ingredientId:ACADEMY_C,ticks:2}];
  reject(validateWorkerEncounter(oddPair),"UNATTAINABLE");
});

test("duplicate IDs, identical canonical targets, regressive hints and missing challenge are rejected",()=>{
  reject(validateWorkerCollection([]),"MALFORMED");
  const ids=clone();ids[2]!.id="worker-1";reject(validateWorkerCollection(ids),"DUPLICATE_ID");
  const ratios=clone();ratios[1]!.parts=clone()[0]!.parts;
  ratios[1]!.targetTicks=10;
  ratios[1]!.startingParts=[{ingredientId:ACADEMY_A,ticks:1},{ingredientId:ACADEMY_B,ticks:3}];
  reject(validateWorkerCollection(ratios),"AMBIGUOUS_RECIPE");
  const order=clone();order[6]!.index=12;reject(validateWorkerCollection(order),"MALFORMED");
  const kind=clone();kind[4]!.kind="tutorial";reject(validateWorkerCollection(kind),"MALFORMED");
  const hints=clone();hints[6]!.starterLevel=3;reject(validateWorkerCollection(hints),"MALFORMED");
});

test("invalid session operations and overcapacity are rejected atomically without losing the starter",()=>{
  const spec=WORKER_ENCOUNTERS[5]!;
  const config=academyBrewConfig(spec);
  const initial=startConfiguredBrew(config);
  const exactBefore=JSON.stringify(initial);
  assert.equal(initial.workbench.mixture.totalTicks,13);
  reject(bottleBrew(initial),"INVALID_PHASE");
  reject(selectIngredient(initial,"unlisted"),"UNKNOWN_REFERENCE");
  reject(selectTool(initial,"press4"),"INVALID_TOOL");
  reject(selectUses(initial,0),"INVALID_QUANTITY");
  reject(serveBrew(initial),"INVALID_PHASE");
  const selected=value(selectIngredient(initial,ACADEMY_A));
  reject(selectTool(selected,"press4"),"INVALID_TOOL");
  reject(selectTool(selected,"scoop3"),"INVALID_TOOL");
  const paired=value(selectTool(selected,"pair"));
  reject(selectUses(paired,6),"INVALID_QUANTITY");
  reject(addWithTool(paired.workbench,ACADEMY_A,1,"pair"),"TOOL_INCREMENT");
  const press=value(selectTool(value(selectIngredient(initial,ACADEMY_C)),"press4"));
  assert.equal(preparedTicks(press),4);
  reject(addWithTool(press.workbench,ACADEMY_C,1,"press4"),"TOOL_INCREMENT");
  const over=value(selectUses(press,5));
  assert.equal(preparedTicks(over),20);
  reject(pourMeasure(over),"UNATTAINABLE"); // 13 already +20 >30
  assert.equal(JSON.stringify(initial),exactBefore);
  assert.equal(initial.workbench.mixture.totalTicks,13);
  const faulty={...config,startingMixture:value(createMixture("count",[
    {ingredientId:ACADEMY_A,ticks:1}]))};
  assert.throws(()=>startConfiguredBrew(faulty),/dimensions differ|Authored Academy configuration failed|Adjustment/);
});

test("unknown, known alternate effect and wrong total cannot award Potion Worker mastery",()=>{
  const unknown=serve("worker-tutorial",[
    {ingredientId:ACADEMY_A,toolId:"dropper",uses:1},
  ]);
  assert.equal(unknown.verdict?.reason,"unknown-effect");
  const alternate=serve("worker-tutorial",[
    {ingredientId:ACADEMY_A,toolId:"scoop",uses:1},
    {ingredientId:ACADEMY_B,toolId:"scoop",uses:1},
  ]);
  assert.equal(alternate.verdict?.reason,"alternate-effect");
  const wrongVolume=serve("worker-tutorial",[
    {ingredientId:ACADEMY_A,toolId:"scoop",uses:2},
    {ingredientId:ACADEMY_B,toolId:"dropper",uses:5},
    {ingredientId:ACADEMY_B,toolId:"scoop",uses:1},
  ]);
  assert.equal(wrongVolume.verdict?.reason,"wrong-volume");
  let progress=newAcademyProgress();
  for(const served of [unknown,alternate,wrongVolume]){
    progress=value(recordAcademyResult(progress,served));
  }
  assert.equal(academyRecord(progress,"worker-tutorial")?.successfulServes,0);
  assert.equal(academyRecord(progress,"apprentice-2")?.attempts,0);
});

test("Pip has four optional non-answer hints and explicit confirmed fifth-step additive solution",()=>{
  const spec=WORKER_ENCOUNTERS[5]!;
  let state=startConfiguredBrew(academyBrewConfig(spec));
  assert.equal(visibleSolution(state),null);
  assert.equal(visibleAdditions(state),null);
  assert.equal(state.assisted,false);
  reject(requestPipSolution(state),"INVALID_PHASE");
  assert.match(pipHint(spec,1),/conserved/);
  assert.match(pipHint(spec,3),/only the nonnegative additions/);
  assert.match(pipHint(spec,4),/Different add-only example/);
  assert.match(pipHint(spec,4),/18 mL at 1:5/);
  assert.equal(pipHint(spec,4).includes("30 mL"),false);
  for(let i=1;i<=4;i++){
    state=value(nextPipHint(state));
    assert.equal(state.hintStep,i);
    assert.equal(state.assisted,true);
    assert.equal(visibleAdditions(state),null);
  }
  const pending=value(requestPipSolution(state));
  assert.equal(visibleAdditions(pending),null);
  const cancelled=value(cancelPipSolution(pending));
  reject(confirmPipSolution(cancelled),"INVALID_PHASE");
  const revealed=value(confirmPipSolution(value(requestPipSolution(cancelled))));
  assert.equal(revealed.assisted,true);
  assert.equal(visibleSolution(revealed)?.components.length,3);
  const required=visibleAdditions(revealed)!;
  assert.equal(required.totalTicks,17);
  assert.equal(required.components.find(x=>x.ingredientId===ACADEMY_A)?.ticks,6);
  assert.equal(required.components.find(x=>x.ingredientId===ACADEMY_B)?.ticks,5);
  assert.equal(required.components.find(x=>x.ingredientId===ACADEMY_C)?.ticks,6);
});

test("five rank progress isolates the starting mixture, assisted replay and exactly-once credit",()=>{
  let progress=newAcademyProgress();
  assert.equal(progress.records.length,63);
  const independent=serve("worker-2",WORKER_WITNESSES[2]!.actions);
  progress=value(recordAcademyResult(progress,independent));
  assert.equal(academyRecord(progress,"worker-2")?.independentlyMastered,true);
  for(const name of ["junior-2","crafter-2","apprentice-2","senior-2"]){
    assert.equal(academyRecord(progress,name)?.attempts,0);
  }
  assert.equal(value(recordAcademyResult(progress,independent)),progress);
  const intro=serve("worker-tutorial",WORKER_WITNESSES[0]!.actions);
  progress=value(recordAcademyResult(progress,intro));
  assert.equal(academyRecord(progress,"worker-tutorial")?.independentlyMastered,false);
  const spec=WORKER_ENCOUNTERS[1]!;
  let assisted=startConfiguredBrew(academyBrewConfig(spec));
  assisted=value(nextPipHint(assisted));
  assisted=WORKER_WITNESSES[1]!.actions.reduce(measure,assisted);
  assisted=value(serveBrew(value(bottleBrew(assisted))));
  progress=value(recordAcademyResult(progress,assisted));
  assert.equal(academyRecord(progress,"worker-1")?.assistedCompletions,1);
  assert.equal(academyRecord(progress,"worker-1")?.independentlyMastered,false);
  const restart=value(confirmReset(value(requestReset(assisted))));
  assert.equal(restart.attemptNumber,2);
  assert.equal(restart.assisted,false);
  assert.equal(restart.hintStep,0);
  assert.equal(sameMixture(restart.workbench.mixture,restart.config.startingMixture!),true);
  const resolved=value(serveBrew(value(bottleBrew(WORKER_WITNESSES[1]!.actions.reduce(measure,restart)))));
  progress=value(recordAcademyResult(progress,resolved));
  assert.equal(academyRecord(progress,"worker-1")?.independentlyMastered,true);
  assert.equal(academyRecord(progress,"worker-1")?.attempts,2);
  assert.equal(value(recordAcademyResult(progress,value(skipReaction(resolved)))),progress);
  assert.equal(academyRecord(progress,"junior-1")?.attempts,0);
  assert.equal(academyRecord(progress,"senior-1")?.attempts,0);
});

test("reverse-order component labels and seeded totals are stable, not inferred from jar positions",()=>{
  assert.equal(ratioLabel(WORKER_ENCOUNTERS[3]!),"Echo Jelly : Elephant's Breath");
  assert.equal(ratioNumbers(WORKER_ENCOUNTERS[3]!),"3 : 1");
  assert.equal(ratioLabel(WORKER_ENCOUNTERS[6]!),
    "Starfall Syrup : Elephant's Breath : Echo Jelly");
  assert.equal(ratioNumbers(WORKER_ENCOUNTERS[6]!),"4 : 3 : 5");
  assert.equal(academyBrewConfig(WORKER_ENCOUNTERS[5]!).startingMixture?.totalTicks,13);
  assert.equal(target("worker-6").totalTicks,24);
});
