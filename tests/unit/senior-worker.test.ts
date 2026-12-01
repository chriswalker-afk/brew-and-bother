import test from "node:test";
import assert from "node:assert/strict";
import {
  ACADEMY_A, ACADEMY_B, ACADEMY_C,
  ACADEMY_ENCOUNTERS, CRAFTER_ENCOUNTERS, APPRENTICE_ENCOUNTERS,
  SENIOR_ENCOUNTERS, WORKER_ENCOUNTERS, SENIOR_WORKER_ENCOUNTERS,
  ALL_ACADEMY_ENCOUNTERS, academyRankEncounters, academyRankOf,
  getAcademyEncounter, ratioLabel, ratioNumbers,
  validateSeniorWorkerEncounter, validateSeniorWorkerCollection, workerEquipment,
} from "../../src/data/academy.ts";
import {
  academyBrewConfig, academyRecord, newAcademyProgress,
  nextAcademyEncounter, nextPipHint, pipHint,
  recordAcademyResult, recheckAcademyOutcome, requestPipSolution,
  cancelPipSolution, confirmPipSolution, visibleAdditions, visibleSolution,
} from "../../src/app/academy.ts";
import {
  startConfiguredBrew, selectIngredient, selectTool, selectUses, preparedTicks,
  pourMeasure, bottleBrew, serveBrew, requestReset, confirmReset,
  skipReaction,
} from "../../src/app/brew-session.ts";
import type { BrewSession } from "../../src/app/brew-session.ts";
import {
  canonicalRatio, exactShare, sameMixture, requiredAdditions, createMixture,
} from "../../src/domain/exact.ts";
import type { Result, Mixture } from "../../src/domain/exact.ts";
import { planToolUses, preloadStartingMixture, addWithTool, newWorkbench } from "../../src/domain/equipment.ts";
import {
  SENIOR_WORKER_WITNESSES, SENIOR_WORKER_ALTERNATES,
} from "../fixtures/senior-worker-witnesses.ts";
import type { SeniorWorkerAction } from "../fixtures/senior-worker-witnesses.ts";

function val<T>(r:Result<T>):T {
  if (!r.ok) throw new Error(r.error.code+": "+r.error.message);
  return r.value;
}
function reject<T>(r:Result<T>, code:string):void {
  assert.equal(r.ok,false,"Expected "+code);
  if(!r.ok) assert.equal(r.error.code,code);
}
function brewStep(s:BrewSession,step:SeniorWorkerAction):BrewSession {
  return val(pourMeasure(val(selectUses(val(selectTool(
    val(selectIngredient(s,step.ingredientId)),step.toolId)),step.uses))));
}
function init(id:string,attempt=1):BrewSession {
  const spec=getAcademyEncounter(id);
  assert.ok(spec,"Unknown "+id);
  return startConfiguredBrew(academyBrewConfig(spec),attempt);
}
function serve(id:string,actions:readonly SeniorWorkerAction[],attempt=1):BrewSession {
  return val(serveBrew(val(bottleBrew(actions.reduce(brewStep,init(id,attempt))))));
}
function desired(id:string):Mixture {
  const config=init(id).config;
  const recipe=config.catalogue.recipes.find(x=>x.id===config.order.recipeId)!;
  return val(exactShare(recipe.ratio,config.order.requestedTotalTicks));
}
function clone():Record<string,unknown>[] {
  return JSON.parse(JSON.stringify(SENIOR_WORKER_ENCOUNTERS)) as Record<string,unknown>[];
}

test("six distinct ranks: 42 unlocked episodes; seven three-part Senior Worker scrolls",()=>{
  assert.deepEqual([
    ACADEMY_ENCOUNTERS,CRAFTER_ENCOUNTERS,APPRENTICE_ENCOUNTERS,
    SENIOR_ENCOUNTERS,WORKER_ENCOUNTERS,SENIOR_WORKER_ENCOUNTERS,
  ].map(x=>x.length),[7,7,7,7,7,7]);
  assert.equal(ALL_ACADEMY_ENCOUNTERS.length,49);
  assert.deepEqual(SENIOR_WORKER_ENCOUNTERS.map(x=>x.id),[
    "senior-worker-tutorial","senior-worker-1","senior-worker-2",
    "senior-worker-3","senior-worker-4","senior-worker-5","senior-worker-6",
  ]);
  assert.deepEqual(SENIOR_WORKER_ENCOUNTERS.map(x=>x.parts.length),[3,3,3,3,3,3,3]);
  assert.deepEqual(SENIOR_WORKER_ENCOUNTERS.map(x=>x.starterLevel),[4,3,2,1,0,0,0]);
  assert.equal(academyRankOf(SENIOR_WORKER_ENCOUNTERS[0]!),"senior-potion-worker");
  assert.equal(academyRankEncounters("senior-potion-worker"),SENIOR_WORKER_ENCOUNTERS);
  assert.equal(nextAcademyEncounter("worker-6"),null);
  assert.equal(nextAcademyEncounter("senior-worker-tutorial")?.id,"senior-worker-1");
  assert.equal(nextAcademyEncounter("senior-worker-6"),null);
  assert.equal(getAcademyEncounter("senior-worker-unknown"),undefined);
  assert.equal(val(validateSeniorWorkerCollection(SENIOR_WORKER_ENCOUNTERS)).length,7);
  assert.ok(Object.isFrozen(SENIOR_WORKER_ENCOUNTERS));
  for(const spec of SENIOR_WORKER_ENCOUNTERS) {
    assert.ok(Object.isFrozen(spec));
    assert.ok(Object.isFrozen(spec.parts));
    assert.ok(Object.isFrozen(spec.startingParts));
    assert.ok(spec.title.length<=140 && spec.customer.length<=140);
    assert.equal(Object.hasOwn(spec,"solution"),false);
    assert.equal(Object.hasOwn(spec,"actions"),false);
    assert.equal(Object.hasOwn(spec,"delta"),false);
  }
});

for(const witness of SENIOR_WORKER_WITNESSES){
  test("independent exact constructive three-part physical adjustment: "+witness.id,()=>{
    const spec=getAcademyEncounter(witness.id)!;
    const before=init(witness.id);
    const config=before.config;
    assert.ok(config.startingMixture);
    assert.equal(config.catalogue.ingredients.length,3);
    assert.equal(config.bottles.length,0);
    assert.equal(before.workbench.mixture.totalTicks,config.startingMixture!.totalTicks);
    assert.equal(sameMixture(before.workbench.mixture,config.startingMixture!),true);
    assert.equal(visibleSolution(before),null);
    assert.equal(visibleAdditions(before),null);
    reject(bottleBrew(before),"INVALID_PHASE");
    const target=desired(witness.id);
    const needed=val(requiredAdditions(config.startingMixture!,target));
    assert.ok(needed.totalTicks>0);
    assert.equal(target.totalTicks,spec.targetTicks);
    assert.equal(before.workbench.stock.length,3);
    for(const share of needed.components){
      const proof=val(planToolUses(share.ticks,config.tools,share.ingredientId));
      const amount=proof.reduce((sum,action)=>sum+
        action.uses*config.tools.find(x=>x.id===action.toolId)!.incrementTicks,0);
      assert.equal(amount,share.ticks,"Constructive proof equals exact needed share");
    }
    const real=serve(witness.id,witness.actions);
    assert.equal(real.phase,"resolved");
    assert.equal(real.servedCount,1);
    assert.equal(real.verdict?.reason,"success");
    assert.equal(real.verdict?.orderAccepted,true);
    assert.equal(val(recheckAcademyOutcome(real)),true);
    assert.equal(sameMixture(real.workbench.mixture,target),true);
    const increments=new Map<string,number>();
    for(const action of witness.actions){
      const tool=config.tools.find(t=>t.id===action.toolId)!;
      assert.ok(tool,"Legal tool exists");
      assert.ok(tool.allowedIngredientIds.includes(action.ingredientId));
      increments.set(action.ingredientId,
        (increments.get(action.ingredientId)??0)+tool.incrementTicks*action.uses);
    }
    assert.equal(Array.from(increments.values()).reduce((sum,x)=>sum+x,0),needed.totalTicks);
    for(const part of needed.components){
      assert.equal(increments.get(part.ingredientId),part.ticks);
    }
    for(const part of config.startingMixture!.components){
      const actual=real.workbench.mixture.components.find(x=>x.ingredientId===part.ingredientId)?.ticks??0;
      assert.ok(actual>=part.ticks);
    }
    for(const stock of real.workbench.stock){
      const final=real.workbench.mixture.components.find(x=>x.ingredientId===stock.ingredientId)?.ticks??0;
      assert.equal(stock.availableTicks,20-final);
      assert.ok(stock.availableTicks>=0);
    }
    assert.equal(before.workbench.mixture.totalTicks,config.startingMixture!.totalTicks);
    assert.equal(val(recordAcademyResult(newAcademyProgress(),real)).records
      .find(x=>x.id===witness.id)?.successfulServes,1);
  });
}

test("seven alternative legal paths, including different tools and pouring orders, reach the same exact result",()=>{
  assert.equal(SENIOR_WORKER_ALTERNATES.length,7);
  for(const alternative of SENIOR_WORKER_ALTERNATES){
    const first=SENIOR_WORKER_WITNESSES.find(x=>x.id===alternative.id)!;
    assert.notDeepEqual(alternative.actions,first.actions);
    const accepted=serve(alternative.id,alternative.actions);
    const primary=serve(first.id,first.actions);
    assert.equal(accepted.verdict?.reason,"success");
    assert.equal(primary.verdict?.reason,"success");
    assert.equal(sameMixture(accepted.workbench.mixture,primary.workbench.mixture),true);
  }
  assert.notDeepEqual(SENIOR_WORKER_ALTERNATES.find(x=>x.id==="senior-worker-2")!.actions,
    SENIOR_WORKER_WITNESSES.find(x=>x.id==="senior-worker-2")!.actions);
});

test("reversed unreduced ratio and starting absent ingredient, not assumed from jar order",()=>{
  const reverse=SENIOR_WORKER_ENCOUNTERS[6]!;
  assert.equal(ratioLabel(reverse),"Starfall Syrup : Elephant's Breath : Echo Jelly");
  assert.equal(ratioNumbers(reverse),"6 : 4 : 8");
  assert.equal(val(canonicalRatio("ml",reverse.parts)).parts.reduce((sum,x)=>sum+x.parts,0),9);
  const missing=SENIOR_WORKER_ENCOUNTERS[4]!;
  assert.equal(missing.startingParts.length,2);
  const initial=init(missing.id);
  assert.equal(initial.workbench.mixture.totalTicks,5);
  assert.equal(initial.workbench.mixture.components.some(x=>x.ingredientId===ACADEMY_C),false);
  assert.equal(initial.workbench.stock.find(x=>x.ingredientId===ACADEMY_C)?.availableTicks,20);
  assert.equal(desired(missing.id).components.find(x=>x.ingredientId===ACADEMY_C)?.ticks,10);
  assert.equal(visibleAdditions(initial),null);
  const resolved=serve(missing.id,SENIOR_WORKER_WITNESSES[4]!.actions);
  assert.equal(resolved.verdict?.orderAccepted,true);
  assert.equal(resolved.workbench.mixture.totalTicks,24);
});

test("starting ratios truly differ in six of seven lessons, not merely scaled copies",()=>{
  const changed=SENIOR_WORKER_ENCOUNTERS.filter(x=>{
    const initial=val(canonicalRatio("ml",x.startingParts.map(p=>({
      ingredientId:p.ingredientId,parts:p.ticks,
    }))));
    const target=val(canonicalRatio("ml",x.parts));
    return initial.key!==target.key;
  });
  assert.equal(changed.length,6);
  assert.equal(SENIOR_WORKER_ENCOUNTERS[0]?.equipment,"press");
  assert.ok(SENIOR_WORKER_ENCOUNTERS.some(x=>x.equipment==="mixed"));
});

test("3 mL and 2 mL scoops construct 7 mL; press-only equipment cannot",()=>{
  const mixed=workerEquipment("mixed");
  const press=workerEquipment("press");
  const plan=val(planToolUses(7,mixed,ACADEMY_B));
  assert.equal(plan.reduce((sum,p)=>sum+
    p.uses*mixed.find(x=>x.id===p.toolId)!.incrementTicks,0),7);
  reject(planToolUses(7,press,ACADEMY_B),"UNATTAINABLE");
  reject(planToolUses(1,mixed,ACADEMY_A),"UNATTAINABLE");
  reject(planToolUses(3,mixed,ACADEMY_C),"UNATTAINABLE");
});

test("strict schema rejects hidden answer/witness, missing part, duplicate and wrong named units",()=>{
  const raw=clone();
  const answer={...raw[0],requiredAdditions:[{ingredientId:ACADEMY_A,ticks:2}]};
  reject(validateSeniorWorkerEncounter(answer),"MALFORMED");
  const hidden={...raw[0],witnessPath:[{toolId:"pair",uses:1}]};
  reject(validateSeniorWorkerEncounter(hidden),"MALFORMED");
  const two={...raw[0],parts:[{ingredientId:ACADEMY_A,parts:2},{ingredientId:ACADEMY_B,parts:3}]};
  reject(validateSeniorWorkerEncounter(two),"MALFORMED");
  const unknown={...raw[0],id:"other-tutorial"};
  reject(validateSeniorWorkerEncounter(unknown),"MALFORMED");
  const duplicate={...raw[0],parts:[
    {ingredientId:ACADEMY_A,parts:2},{ingredientId:ACADEMY_B,parts:3},{ingredientId:ACADEMY_B,parts:4},
  ]};
  reject(validateSeniorWorkerEncounter(duplicate),"DUPLICATE_ID");
  const absent={...raw[0],startingParts:[]};
  reject(validateSeniorWorkerEncounter(absent),"MALFORMED");
  const badUnit={...raw[0],startingParts:[{ingredientId:ACADEMY_A,ticks:2,dimensionId:"count"}]};
  reject(validateSeniorWorkerEncounter(badUnit),"MALFORMED");
  const wrong={...raw[0],equipment:"fine"};
  reject(validateSeniorWorkerEncounter(wrong),"MALFORMED");
  const counterfeited={...raw[0],startingParts:[{ingredientId:"plutonium",ticks:1}]};
  reject(validateSeniorWorkerEncounter(counterfeited),"MALFORMED");
});

test("non-positive, fractional, unsafe, impossible ratio and subtraction rejected before play",()=>{
  const raw=clone();
  reject(validateSeniorWorkerEncounter({...raw[0],targetTicks:0}),"MALFORMED");
  reject(validateSeniorWorkerEncounter({...raw[0],targetTicks:-3}),"MALFORMED");
  reject(validateSeniorWorkerEncounter({...raw[0],targetTicks:2.5}),"MALFORMED");
  assert.equal(validateSeniorWorkerEncounter({...raw[0],targetTicks:Number.MAX_SAFE_INTEGER}).ok,false);
  reject(validateSeniorWorkerEncounter({...raw[0],targetTicks:19}),"UNATTAINABLE");
  reject(validateSeniorWorkerEncounter({...raw[0],startingParts:[{ingredientId:ACADEMY_A,ticks:5}]}),"NEGATIVE_ADJUSTMENT");
  reject(validateSeniorWorkerEncounter({...raw[0],startingParts:[{ingredientId:ACADEMY_A,ticks:-2}]}),"MALFORMED");
  reject(validateSeniorWorkerEncounter({...raw[0],startingParts:[{ingredientId:ACADEMY_A,ticks:1.5}]}),"MALFORMED");
  reject(validateSeniorWorkerEncounter({...raw[0],startingParts:[
    {ingredientId:ACADEMY_A,ticks:4},{ingredientId:ACADEMY_B,ticks:6},{ingredientId:ACADEMY_C,ticks:8},
  ]}),"UNATTAINABLE"); // zero additive work is not a valid task
  reject(validateSeniorWorkerEncounter({...raw[0],startingParts:[
    {ingredientId:ACADEMY_A,ticks:2},{ingredientId:ACADEMY_B,ticks:3},{ingredientId:ACADEMY_C,ticks:11},
  ]}),"NEGATIVE_ADJUSTMENT");
  const beyond={...raw[5],targetTicks:60};
  reject(validateSeniorWorkerEncounter(beyond),"UNATTAINABLE");
});

test("physically unreachable tool residue rejects a mathematically exact starting mixture",()=>{
  const raw=clone();
  reject(validateSeniorWorkerEncounter({...raw[1],equipment:"press"}),"UNATTAINABLE"); // B delta5 not 3mL
  reject(validateSeniorWorkerEncounter({...raw[2],equipment:"press"}),"UNATTAINABLE"); // C delta6 not 4mL
  reject(validateSeniorWorkerEncounter({...raw[1],startingParts:[
    {ingredientId:ACADEMY_A,ticks:5},{ingredientId:ACADEMY_B,ticks:4},{ingredientId:ACADEMY_C,ticks:2},
  ]}),"UNATTAINABLE"); // cannot add 1mL to paired ingredient
  reject(validateSeniorWorkerEncounter({...raw[5],startingParts:[
    {ingredientId:ACADEMY_A,ticks:2},{ingredientId:ACADEMY_B,ticks:9},{ingredientId:ACADEMY_C,ticks:8},
  ]}),"UNATTAINABLE"); // B delta1 despite gcd(2,3)=1
});

test("collection rejects duplicate IDs, ambiguous equivalent ratios, misordered lessons and lost pedagogy",()=>{
  const original=clone();
  reject(validateSeniorWorkerCollection([]),"MALFORMED");
  const duplicate=clone();duplicate[2]!.id=duplicate[1]!.id;
  reject(validateSeniorWorkerCollection(duplicate),"DUPLICATE_ID");
  const equivalent=clone();equivalent[1]!.parts=clone()[0]!.parts;
  equivalent[1]!.targetTicks=18;
  equivalent[1]!.startingParts=[{ingredientId:ACADEMY_A,ticks:2},
    {ingredientId:ACADEMY_B,ticks:3},{ingredientId:ACADEMY_C,ticks:4}];
  reject(validateSeniorWorkerCollection(equivalent),"AMBIGUOUS_RECIPE");
  const order=clone();order[6]!.index=12;
  reject(validateSeniorWorkerCollection(order),"MALFORMED");
  const kind=clone();kind[3]!.kind="tutorial";
  reject(validateSeniorWorkerCollection(kind),"MALFORMED");
  const hints=clone();hints[6]!.starterLevel=3;
  reject(validateSeniorWorkerCollection(hints),"MALFORMED");
  const noAbsent=clone();noAbsent[4]!.startingParts=[
    {ingredientId:ACADEMY_A,ticks:2},{ingredientId:ACADEMY_B,ticks:3},{ingredientId:ACADEMY_C,ticks:2},
  ];
  reject(validateSeniorWorkerCollection(noAbsent),"MALFORMED");
  assert.equal(val(validateSeniorWorkerCollection(original)).length,7);
});

test("atomic preload, no-op seal, illegal tools, dimensions, overflow and unmodified initial source",()=>{
  const begin=init("senior-worker-5");
  const seed=begin.config.startingMixture!;
  assert.equal(seed.totalTicks,13);
  const snap=JSON.stringify(begin);
  reject(bottleBrew(begin),"INVALID_PHASE");
  reject(serveBrew(begin),"INVALID_PHASE");
  reject(selectIngredient(begin,"counterfeit"),"UNKNOWN_REFERENCE");
  reject(selectTool(begin,"press4"),"INVALID_TOOL");
  reject(selectUses(begin,0),"INVALID_QUANTITY");
  const elephant=val(selectIngredient(begin,ACADEMY_A));
  reject(selectTool(elephant,"press4"),"INVALID_TOOL");
  reject(selectTool(elephant,"scoop"),"INVALID_TOOL");
  const paired=val(selectTool(elephant,"pair"));
  reject(selectUses(paired,6),"INVALID_QUANTITY");
  reject(addWithTool(paired.workbench,ACADEMY_A,1,"pair"),"TOOL_INCREMENT");
  const star=val(selectTool(val(selectIngredient(begin,ACADEMY_C)),"press4"));
  assert.equal(preparedTicks(star),4);
  reject(addWithTool(star.workbench,ACADEMY_C,3,"press4"),"TOOL_INCREMENT");
  reject(pourMeasure(val(selectUses(star,5))),"UNATTAINABLE");
  assert.equal(JSON.stringify(begin),snap);
  const stock=[
    {ingredientId:ACADEMY_A,dimensionId:"ml",availableTicks:20},
    {ingredientId:ACADEMY_B,dimensionId:"ml",availableTicks:20},
    {ingredientId:ACADEMY_C,dimensionId:"ml",availableTicks:20},
  ];
  const empty=val(newWorkbench("ml",begin.config.tools,stock));
  const filled=val(preloadStartingMixture(empty,seed));
  reject(preloadStartingMixture(filled,seed),"INVALID_PHASE");
  reject(preloadStartingMixture(empty,val(createMixture("count",[
    {ingredientId:ACADEMY_A,ticks:2}]))),"DIMENSION_MISMATCH");
  reject(preloadStartingMixture(empty,val(createMixture("ml",[
    {ingredientId:ACADEMY_A,ticks:21}]))),"INSUFFICIENT_STOCK");
  assert.equal(empty.mixture.totalTicks,0);
  assert.equal(seed.totalTicks,13);
});

test("incorrect unknown effect, known alternate and wrong-volume ratio never count",()=>{
  const unknown=serve("senior-worker-tutorial",[
    {ingredientId:ACADEMY_A,toolId:"pair",uses:1},
  ]);
  assert.equal(unknown.verdict?.reason,"unknown-effect");
  const alternate=serve("senior-worker-1",[
    {ingredientId:ACADEMY_C,toolId:"star-spoon",uses:1},
  ]);
  assert.equal(alternate.verdict?.reason,"alternate-effect");
  const wrongVolume=serve("senior-worker-tutorial",[
    {ingredientId:ACADEMY_A,toolId:"pair",uses:2},
    {ingredientId:ACADEMY_B,toolId:"scoop3",uses:2},
    {ingredientId:ACADEMY_C,toolId:"press4",uses:2},
  ]);
  assert.equal(wrongVolume.verdict?.reason,"wrong-volume");
  let progress=newAcademyProgress();
  for(const result of [unknown,alternate,wrongVolume]){
    progress=val(recordAcademyResult(progress,result));
  }
  assert.equal(academyRecord(progress,"senior-worker-tutorial")?.successfulServes,0);
  assert.equal(academyRecord(progress,"senior-worker-1")?.successfulServes,0);
  assert.equal(academyRecord(progress,"worker-1")?.attempts,0);
});

test("Pip's four optional stages never disclose target additions; confirm fifth step distinctly",()=>{
  const spec=SENIOR_WORKER_ENCOUNTERS[4]!;
  let active=init(spec.id);
  assert.equal(active.assisted,false);
  assert.equal(visibleSolution(active),null);
  assert.equal(visibleAdditions(active),null);
  reject(requestPipSolution(active),"INVALID_PHASE");
  assert.match(pipHint(spec,1),/conserved/);
  assert.match(pipHint(spec,3),/three named final parts/);
  assert.match(pipHint(spec,4),/DIFFERENT three-ingredient example/);
  assert.match(pipHint(spec,4),/20 mL at 2:3:5/);
  assert.equal(pipHint(spec,4).includes("24 mL"),false);
  for(let i=1;i<=4;i++){
    active=val(nextPipHint(active));
    assert.equal(active.hintStep,i);
    assert.equal(active.assisted,true);
    assert.equal(visibleSolution(active),null);
    assert.equal(visibleAdditions(active),null);
  }
  const pending=val(requestPipSolution(active));
  assert.equal(visibleAdditions(pending),null);
  const cancelled=val(cancelPipSolution(pending));
  reject(confirmPipSolution(cancelled),"INVALID_PHASE");
  const revealed=val(confirmPipSolution(val(requestPipSolution(cancelled))));
  assert.equal(revealed.assisted,true);
  assert.equal(visibleSolution(revealed)?.totalTicks,24);
  const deltas=visibleAdditions(revealed)!;
  assert.equal(deltas.totalTicks,19);
  assert.equal(deltas.components.find(x=>x.ingredientId===ACADEMY_A)?.ticks,4);
  assert.equal(deltas.components.find(x=>x.ingredientId===ACADEMY_B)?.ticks,5);
  assert.equal(deltas.components.find(x=>x.ingredientId===ACADEMY_C)?.ticks,10);
});

test("six rank mastery isolation, once-only served credit, assisted reset and independent replay",()=>{
  let progress=newAcademyProgress();
  assert.equal(progress.records.length,49);
  const clean=serve("senior-worker-2",SENIOR_WORKER_WITNESSES[2]!.actions);
  progress=val(recordAcademyResult(progress,clean));
  assert.equal(academyRecord(progress,"senior-worker-2")?.independentlyMastered,true);
  for(const other of ["junior-2","crafter-2","apprentice-2","senior-2","worker-2"]){
    assert.equal(academyRecord(progress,other)?.attempts,0);
  }
  assert.equal(val(recordAcademyResult(progress,clean)),progress);
  const tutorial=serve("senior-worker-tutorial",SENIOR_WORKER_WITNESSES[0]!.actions);
  progress=val(recordAcademyResult(progress,tutorial));
  assert.equal(academyRecord(progress,"senior-worker-tutorial")?.independentlyMastered,false);
  let assisted=init("senior-worker-1");
  assisted=val(nextPipHint(assisted));
  assisted=SENIOR_WORKER_WITNESSES[1]!.actions.reduce(brewStep,assisted);
  assisted=val(serveBrew(val(bottleBrew(assisted))));
  progress=val(recordAcademyResult(progress,assisted));
  assert.equal(academyRecord(progress,"senior-worker-1")?.assistedCompletions,1);
  assert.equal(academyRecord(progress,"senior-worker-1")?.independentlyMastered,false);
  const restart=val(confirmReset(val(requestReset(assisted))));
  assert.equal(restart.attemptNumber,2);
  assert.equal(restart.assisted,false);
  assert.equal(restart.hintStep,0);
  assert.equal(sameMixture(restart.workbench.mixture,restart.config.startingMixture!),true);
  const resolved=val(serveBrew(val(bottleBrew(
    SENIOR_WORKER_WITNESSES[1]!.actions.reduce(brewStep,restart)))));
  progress=val(recordAcademyResult(progress,resolved));
  assert.equal(academyRecord(progress,"senior-worker-1")?.independentlyMastered,true);
  assert.equal(academyRecord(progress,"senior-worker-1")?.attempts,2);
  assert.equal(val(recordAcademyResult(progress,val(skipReaction(resolved)))),progress);
  assert.equal(academyRecord(progress,"worker-1")?.attempts,0);
  assert.equal(academyRecord(progress,"senior-1")?.attempts,0);
});
