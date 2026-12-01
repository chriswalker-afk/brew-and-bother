import test from "node:test";
import assert from "node:assert/strict";
import {
  ALL_ACADEMY_ENCOUNTERS, POTIONOLOGIST_ENCOUNTERS,
  ACADEMY_ENCOUNTERS, CRAFTER_ENCOUNTERS, APPRENTICE_ENCOUNTERS,
  SENIOR_ENCOUNTERS, WORKER_ENCOUNTERS, SENIOR_WORKER_ENCOUNTERS,
  academyRankEncounters, academyRankOf, getAcademyEncounter,
  ratioLabel, ratioNumbers, validatePotionologistEncounter,
  validatePotionologistCollection, ACADEMY_A, ACADEMY_B,
} from "../../src/data/academy.ts";
import {
  academyBrewConfig, newAcademyProgress, academyRecord,
  recordAcademyResult, nextAcademyEncounter, nextPipHint, pipHint,
  visibleSolution, visiblePremixCombination, requestPipSolution,
  cancelPipSolution, confirmPipSolution, recheckAcademyOutcome,
} from "../../src/app/academy.ts";
import {
  startConfiguredBrew, selectPremixBottle, pourSelectedPremix, pourWholePremix,
  bottleBrew, serveBrew, requestReset, confirmReset, selectIngredient,
  selectTool, selectUses, pourMeasure, skipReaction,
} from "../../src/app/brew-session.ts";
import type { BrewSession } from "../../src/app/brew-session.ts";
import { addMixtures, createMixture, exactShare, sameMixture } from "../../src/domain/exact.ts";
import type { Result } from "../../src/domain/exact.ts";
import { createWorkbench, newWorkbench, transferWholeBottle } from "../../src/domain/equipment.ts";
import { POTIONOLOGIST_WITNESSES } from "../fixtures/potionologist-witnesses.ts";

function val<T>(result:Result<T>):T {
  if(!result.ok)throw Error(result.error.code+": "+result.error.message);
  return result.value;
}
function reject<T>(result:Result<T>,code:string):void{
  assert.equal(result.ok,false,"Expected "+code);
  if(!result.ok)assert.equal(result.error.code,code);
}
function start(id:string,attempt=1):BrewSession {
  const spec=getAcademyEncounter(id);
  assert.ok(spec,"Unknown "+id);
  return startConfiguredBrew(academyBrewConfig(spec),attempt);
}
function pour(session:BrewSession,id:string):BrewSession{
  return val(pourSelectedPremix(val(selectPremixBottle(session,id))));
}
function serve(id:string,bottles:readonly string[]):BrewSession{
  return val(serveBrew(val(bottleBrew(bottles.reduce(pour,start(id))))));
}
function target(id:string){
  const config=start(id).config;
  const recipe=config.catalogue.recipes.find(x=>x.id===config.order.recipeId)!;
  return val(exactShare(recipe.ratio,config.order.requestedTotalTicks));
}
function clone():Record<string,unknown>[] {
  return JSON.parse(JSON.stringify(POTIONOLOGIST_ENCOUNTERS)) as Record<string,unknown>[];
}

test("seventh isolated rank: one tutorial, six challenges, 49 lessons and entirely distinct target ratios",()=>{
  assert.deepEqual([
    ACADEMY_ENCOUNTERS,CRAFTER_ENCOUNTERS,APPRENTICE_ENCOUNTERS,
    SENIOR_ENCOUNTERS,WORKER_ENCOUNTERS,SENIOR_WORKER_ENCOUNTERS,POTIONOLOGIST_ENCOUNTERS,
  ].map(xs=>xs.length),[7,7,7,7,7,7,7]);
  assert.equal(ALL_ACADEMY_ENCOUNTERS.length,63);
  assert.deepEqual(POTIONOLOGIST_ENCOUNTERS.map(x=>x.id),[
    "potionologist-tutorial","potionologist-1","potionologist-2",
    "potionologist-3","potionologist-4","potionologist-5","potionologist-6",
  ]);
  assert.deepEqual(POTIONOLOGIST_ENCOUNTERS.map(x=>x.starterLevel),[4,3,2,1,0,0,0]);
  assert.deepEqual(POTIONOLOGIST_ENCOUNTERS.map(x=>x.parts.length),[2,2,2,2,2,2,2]);
  assert.equal(academyRankEncounters("potionologist"),POTIONOLOGIST_ENCOUNTERS);
  assert.equal(academyRankOf(POTIONOLOGIST_ENCOUNTERS[1]!),"potionologist");
  assert.equal(nextAcademyEncounter("potionologist-tutorial")?.id,"potionologist-1");
  assert.equal(nextAcademyEncounter("potionologist-6"),null);
  assert.equal(nextAcademyEncounter("senior-worker-6"),null);
  assert.ok(Object.isFrozen(POTIONOLOGIST_ENCOUNTERS));
  assert.equal(val(validatePotionologistCollection(POTIONOLOGIST_ENCOUNTERS)).length,7);
  for(const x of POTIONOLOGIST_ENCOUNTERS) {
    assert.ok(Object.isFrozen(x));
    assert.ok(Object.isFrozen(x.premixBottles));
    assert.equal(x.premixBottles.length,6);
    assert.equal(x.premixBottles.every(b=>Object.isFrozen(b.parts)),true);
    assert.equal(Object.hasOwn(x,"witness"),false);
    assert.equal(Object.hasOwn(x,"solution"),false);
    assert.equal(Object.hasOwn(x,"intendedBottles"),false);
  }
});

for(const witness of POTIONOLOGIST_WITNESSES){
  test("constructive full-bottle PR10 physical witness: "+witness.id,()=>{
    const initial=start(witness.id);
    assert.equal(initial.config.premixOnly,true);
    assert.equal(initial.config.tools.length,0);
    assert.equal(initial.config.stock.length,0);
    assert.equal(initial.config.bottles.length,6);
    assert.equal(initial.workbench.mixture.totalTicks,0);
    assert.equal(initial.selectedBottleId,null);
    assert.equal(visibleSolution(initial),null);
    assert.equal(visiblePremixCombination(initial),null);
    reject(bottleBrew(initial),"EMPTY_MIXTURE");
    const wanted=target(witness.id);
    const chosen=witness.primary.reduce(pour,initial);
    assert.equal(chosen.workbench.mixture.totalTicks,wanted.totalTicks);
    assert.equal(sameMixture(chosen.workbench.mixture,wanted),true);
    assert.equal(chosen.workbench.bottles.filter(b=>!b.available).length,2);
    assert.equal(chosen.workbench.bottles.filter(b=>b.available).length,4);
    assert.equal(initial.workbench.bottles.filter(b=>b.available).length,6);
    assert.equal(initial.workbench.mixture.totalTicks,0);
    const result=val(serveBrew(val(bottleBrew(chosen))));
    assert.equal(result.phase,"resolved");
    assert.equal(result.servedCount,1);
    assert.equal(result.verdict?.reason,"success");
    assert.equal(result.verdict?.orderAccepted,true);
    assert.equal(val(recheckAcademyOutcome(result)),true);
    assert.equal(result.workbench.mixture.totalTicks,wanted.totalTicks);
    assert.equal(sameMixture(result.bottled!,wanted),true);
    assert.equal(val(recordAcademyResult(newAcademyProgress(),result)).records
      .find(x=>x.id===witness.id)?.successfulServes,1);
    assert.equal(witness.primary.every(id=>
      result.workbench.bottles.find(b=>b.id===id)?.available===false),true);
    assert.equal(result.config.bottles.every(b=>b.available===true),true);
  });
}

test("seven truly different correct full-bottle combinations; all accepted independently of intended path",()=>{
  assert.equal(POTIONOLOGIST_WITNESSES.length,7);
  for(const witness of POTIONOLOGIST_WITNESSES){
    assert.notDeepEqual([...witness.primary].sort(),[...witness.alternate].sort());
    const primary=serve(witness.id,witness.primary);
    const alternate=serve(witness.id,witness.alternate);
    assert.equal(primary.verdict?.reason,"success");
    assert.equal(alternate.verdict?.reason,"success");
    assert.equal(val(recheckAcademyOutcome(alternate)),true);
    assert.equal(sameMixture(primary.workbench.mixture,alternate.workbench.mixture),true);
    const original=initialAvailable(witness.id);
    const aOriginal=original.filter(x=>witness.primary.includes(x.id));
    const bOriginal=original.filter(x=>witness.alternate.includes(x.id));
    assert.equal(aOriginal.length,2);
    assert.equal(bOriginal.length,2);
    assert.notDeepEqual(aOriginal.map(x=>x.id).sort(),bOriginal.map(x=>x.id).sort());
  }
});
function initialAvailable(id:string){
  return start(id).workbench.bottles;
}

test("physical selection is noncommittal and whole-bottle press debits one sealed bottle atomically",()=>{
  const beginning=start("potionologist-tutorial");
  const first=POTIONOLOGIST_WITNESSES[0]!.primary[0]!;
  const selected=val(selectPremixBottle(beginning,first));
  assert.equal(selected.workbench.mixture.totalTicks,0);
  assert.equal(selected.workbench.bottles.filter(b=>b.available).length,6);
  assert.equal(selected.selectedBottleId,first);
  reject(pourSelectedPremix(beginning),"INVALID_PHASE");
  reject(pourWholePremix(beginning,first),"INVALID_PHASE");
  const committed=val(pourSelectedPremix(selected));
  const source=beginning.workbench.bottles.find(b=>b.id===first)!;
  assert.equal(committed.workbench.mixture.totalTicks,source.mixture.totalTicks);
  assert.equal(sameMixture(committed.workbench.mixture,source.mixture),true);
  assert.equal(committed.workbench.bottles.find(b=>b.id===first)?.available,false);
  assert.equal(committed.selectedBottleId,null);
  assert.equal(beginning.workbench.bottles.find(b=>b.id===first)?.available,true);
  reject(selectPremixBottle(committed,first),"BOTTLE_CONSUMED");
  reject(pourWholePremix(selected,"unknown-id"),"INVALID_PHASE");
  reject(transferWholeBottle(committed.workbench,first),"BOTTLE_CONSUMED");
  reject(transferWholeBottle(beginning.workbench,first,source.mixture.totalTicks-1),"WHOLE_BOTTLE_ONLY");
  reject(transferWholeBottle(beginning.workbench,first,0),"WHOLE_BOTTLE_ONLY");
  reject(transferWholeBottle(beginning.workbench,"bad-id"),"UNKNOWN_BOTTLE");
  assert.equal(committed.workbench.mixture.totalTicks,source.mixture.totalTicks);
});

test("premix rank forbids any raw jar, scoop, split or arbitrary measured operation",()=>{
  const initial=start("potionologist-2");
  reject(selectIngredient(initial,ACADEMY_A),"INVALID_PHASE");
  reject(selectTool(initial,"scoop"),"INVALID_PHASE");
  reject(selectUses(initial,2),"INVALID_PHASE");
  reject(pourMeasure(initial),"INVALID_PHASE");
  reject(selectPremixBottle(initial,"absent-bottle"),"UNKNOWN_BOTTLE");
  const one=POTIONOLOGIST_WITNESSES[2]!.primary[0]!;
  const selected=val(selectPremixBottle(initial,one));
  assert.equal(initial.workbench.mixture.totalTicks,0);
  assert.equal(selected.workbench.mixture.totalTicks,0);
  reject(pourWholePremix(selected,one+"-fake"),"INVALID_PHASE");
  const after=val(pourSelectedPremix(selected));
  reject(selectTool(after,"dropper"),"INVALID_PHASE");
  reject(selectUses(after,1),"INVALID_PHASE");
  reject(pourMeasure(after),"INVALID_PHASE");
  assert.equal(initial.workbench.mixture.totalTicks,0);
});

test("30mL capacity and 20mL component maximum reject overfull whole transfers atomically",()=>{
  const initial=start("potionologist-6");
  let filled=initial;
  for(const bottle of initial.workbench.bottles){
    if(bottle.mixture.totalTicks>0 && filled.workbench.mixture.totalTicks+
      bottle.mixture.totalTicks<=30 &&
      filled.workbench.mixture.components.every(c=>c.ticks<=20)){
      const maybe=pourSelectedPremix(val(selectPremixBottle(filled,bottle.id)));
      if(maybe.ok)filled=maybe.value;
    }
  }
  assert.ok(filled.workbench.mixture.totalTicks>0);
  const full=initial.workbench.bottles.find(b=>
    filled.workbench.bottles.find(x=>x.id===b.id)?.available &&
    filled.workbench.mixture.totalTicks+b.mixture.totalTicks>30);
  if(full){
    const before=JSON.stringify(filled.workbench);
    reject(pourSelectedPremix(val(selectPremixBottle(filled,full.id))),"UNATTAINABLE");
    assert.equal(JSON.stringify(filled.workbench),before);
  }
  // Craft a trusted real bottle rack with a 20mL component cap reached exactly
  // and an otherwise small bottle; the operation must not partially consume it.
  const a=val(createMixture("ml",[{ingredientId:ACADEMY_A,ticks:19},{ingredientId:ACADEMY_B,ticks:1}]));
  const b=val(createMixture("ml",[{ingredientId:ACADEMY_A,ticks:2},{ingredientId:ACADEMY_B,ticks:2}]));
  const base=val(newWorkbench("ml",[],[],[
    {id:"large",mixture:a,available:true},{id:"small",mixture:b,available:true},
  ]));
  const phase={...initial,workbench:base,selectedBottleId:"large"};
  const withLarge=val(pourWholePremix(phase,"large"));
  const before=JSON.stringify(withLarge.workbench);
  reject(pourWholePremix({...withLarge,selectedBottleId:"small"},"small"),"UNATTAINABLE");
  assert.equal(JSON.stringify(withLarge.workbench),before);
  assert.equal(withLarge.workbench.bottles.find(x=>x.id==="small")?.available,true);
});

test("domain validates malformed, duplicated, mismatched and incompatible bottles before source changes",()=>{
  const initial=start("potionologist-tutorial");
  const source=initial.workbench;
  const badBase={...source,bottles:[...source.bottles,{...source.bottles[0],id:source.bottles[0]!.id}]};
  reject(createWorkbench(badBase),"DUPLICATE_ID");
  const wrongDim=val(createMixture("count",[
    {ingredientId:ACADEMY_A,ticks:2},{ingredientId:ACADEMY_B,ticks:2},
  ]));
  reject(newWorkbench("ml",[],[],[{id:"wrong",mixture:wrongDim,available:true}]),"DIMENSION_MISMATCH");
  reject(newWorkbench("ml",[],[],[{id:"bad",mixture:{dimensionId:"ml",components:[],totalTicks:7},available:true}]),"EMPTY_MIXTURE");
  reject(newWorkbench("ml",[],[],[{id:"bad",mixture:val(createMixture("ml",[
    {ingredientId:ACADEMY_A,ticks:2},{ingredientId:ACADEMY_B,ticks:2},
  ])),available:"yes" as unknown as boolean}]),"MALFORMED");
  assert.equal(source.bottles.filter(x=>x.available).length,6);
  assert.equal(source.mixture.totalTicks,0);
});

test("authored bottle rack strict schema: hidden answers, bad IDs, zero, negatives, fractions and duplicates",()=>{
  const raw=clone()[0]!;
  reject(validatePotionologistEncounter({...raw,solution:["vial-t-cedar","vial-t-copper"]}),"MALFORMED");
  reject(validatePotionologistEncounter({...raw,intendedBottles:["vial-t-cedar"]}),"MALFORMED");
  reject(validatePotionologistEncounter({...raw,parts:[{ingredientId:ACADEMY_A,parts:2}]}),"MALFORMED");
  reject(validatePotionologistEncounter({...raw,targetTicks:-1}),"MALFORMED");
  reject(validatePotionologistEncounter({...raw,targetTicks:1.5}),"MALFORMED");
  reject(validatePotionologistEncounter({...raw,targetTicks:Number.MAX_SAFE_INTEGER}),"MALFORMED");
  const bottles=raw.premixBottles as Record<string,unknown>[];
  const missing=clone()[0]!;
  missing.premixBottles=(missing.premixBottles as unknown[]).slice(1);
  reject(validatePotionologistEncounter(missing),"MALFORMED");
  const dup=clone()[0]!;
  (dup.premixBottles as Record<string,unknown>[])[1]!.id=bottles[0]!.id;
  reject(validatePotionologistEncounter(dup),"DUPLICATE_ID");
  const zero=clone()[0]!;
  (zero.premixBottles as Record<string,unknown>[])[0]!.parts=[
    {ingredientId:ACADEMY_A,ticks:0},{ingredientId:ACADEMY_B,ticks:2}];
  reject(validatePotionologistEncounter(zero),"MALFORMED");
  const fraction=clone()[0]!;
  (fraction.premixBottles as Record<string,unknown>[])[0]!.parts=[
    {ingredientId:ACADEMY_A,ticks:1.5},{ingredientId:ACADEMY_B,ticks:2}];
  reject(validatePotionologistEncounter(fraction),"MALFORMED");
  const extra=clone()[0]!;
  (extra.premixBottles as Record<string,unknown>[])[0]!.parts=[
    {ingredientId:ACADEMY_A,ticks:1},{ingredientId:ACADEMY_B,ticks:2},{ingredientId:"starfall-syrup",ticks:1}];
  reject(validatePotionologistEncounter(extra),"MALFORMED");
  const shadow=clone()[0]!;
  (shadow.premixBottles as Record<string,unknown>[])[0]!.answer="a";
  reject(validatePotionologistEncounter(shadow),"MALFORMED");
});

test("unreachable exact total, impossible pair, missing distractor, equivalent target and index rejected",()=>{
  const tooMuch=clone()[0]!;
  tooMuch.targetTicks=40;
  reject(validatePotionologistEncounter(tooMuch),"UNATTAINABLE");
  const exactImpossible=clone()[0]!;
  exactImpossible.targetTicks=11;
  reject(validatePotionologistEncounter(exactImpossible),"UNATTAINABLE");
  const notEnough=clone()[0]!;
  notEnough.premixBottles=(notEnough.premixBottles as Record<string,unknown>[]).map((b,i)=>({
    ...b,parts:i%2===0?[{ingredientId:ACADEMY_A,ticks:1},{ingredientId:ACADEMY_B,ticks:1}]:
      [{ingredientId:ACADEMY_A,ticks:1},{ingredientId:ACADEMY_B,ticks:2}],
  }));
  reject(validatePotionologistEncounter(notEnough),"UNATTAINABLE");
  reject(validatePotionologistCollection([]),"MALFORMED");
  const duplicate=clone();duplicate[1]!.id=duplicate[0]!.id;
  reject(validatePotionologistCollection(duplicate),"DUPLICATE_ID");
  const same=clone();same[1]!.parts=clone()[0]!.parts;
  same[1]!.targetTicks=10;
  // Reuse an actually feasible bottle set from tutorial to reach the same canonical target.
  same[1]!.premixBottles=clone()[0]!.premixBottles;
  reject(validatePotionologistCollection(same),"AMBIGUOUS_RECIPE");
  const invalid=clone();invalid[5]!.index=9;
  reject(validatePotionologistCollection(invalid),"MALFORMED");
  const hints=clone();hints[6]!.starterLevel=3;
  reject(validatePotionologistCollection(hints),"MALFORMED");
});

test("known alternate effect, unknown effect and correct ratio at WRONG total never award a badge",()=>{
  const w=POTIONOLOGIST_WITNESSES[0]!;
  const unknown=serve(w.id,[w.primary[0]!]);
  const alternate=serve(w.id,[w.known]);
  const wrongVolume=serve(w.id,[w.wrongVolume]);
  assert.equal(unknown.verdict?.reason,"unknown-effect");
  assert.equal(alternate.verdict?.reason,"alternate-effect");
  assert.equal(wrongVolume.verdict?.reason,"wrong-volume");
  let progress=newAcademyProgress();
  for(const result of [unknown,alternate,wrongVolume])
    progress=val(recordAcademyResult(progress,result));
  assert.equal(academyRecord(progress,w.id)?.successfulServes,0);
  assert.equal(academyRecord(progress,w.id)?.independentlyMastered,false);
});

test("independent scoring reconstructs actual consumed bottles and refuses forged stock/composition",()=>{
  const w=POTIONOLOGIST_WITNESSES[1]!;
  const good=serve(w.id,w.primary);
  const source=good.workbench.bottles.find(x=>x.id===w.primary[0])!;
  const flipped={...good,workbench:{...good.workbench,bottles:good.workbench.bottles.map(x=>
    x.id===source.id ? {...x,available:true} : x)}};
  reject(recheckAcademyOutcome(flipped),"MALFORMED");
  const changed={...good,workbench:{...good.workbench,bottles:good.workbench.bottles.map(x=>
    x.id===source.id ? {...x,mixture:val(createMixture("ml",[
      {ingredientId:ACADEMY_A,ticks:3},{ingredientId:ACADEMY_B,ticks:3},
    ]))} : x)}};
  reject(recheckAcademyOutcome(changed),"MALFORMED");
  assert.equal(val(recheckAcademyOutcome(good)),true);
  assert.equal(good.workbench.bottles.find(x=>x.id===source.id)?.available,false);
});

test("Pip reveals no bottle IDs until four optional hints and a separately confirmed solution",()=>{
  const spec=POTIONOLOGIST_ENCOUNTERS[1]!;
  let state=start(spec.id);
  assert.equal(visibleSolution(state),null);
  assert.equal(visiblePremixCombination(state),null);
  assert.equal(state.assisted,false);
  reject(requestPipSolution(state),"INVALID_PHASE");
  assert.match(pipHint(spec,1),/Only full sealed premixes/);
  assert.match(pipHint(spec,3),/WHOLE sealed bottles/);
  assert.match(pipHint(spec,4),/DIFFERENT sealed-bottle example/);
  assert.match(pipHint(spec,4),/10 mL order at 4:1/);
  assert.equal(pipHint(spec,4).includes(spec.premixBottles[0]!.id),false);
  for(let i=1;i<=4;i++){
    state=val(nextPipHint(state));
    assert.equal(state.hintStep,i);
    assert.equal(state.assisted,true);
    assert.equal(visiblePremixCombination(state),null);
  }
  const pending=val(requestPipSolution(state));
  assert.equal(visiblePremixCombination(pending),null);
  const cancelled=val(cancelPipSolution(pending));
  reject(confirmPipSolution(cancelled),"INVALID_PHASE");
  const revealed=val(confirmPipSolution(val(requestPipSolution(cancelled))));
  assert.equal(revealed.assisted,true);
  assert.equal(visibleSolution(revealed)?.totalTicks,12);
  const chosen=visiblePremixCombination(revealed);
  assert.equal(chosen?.length,2);
  const bottleMap=revealed.config.bottles;
  const combined=val(addMixtures(
    bottleMap.find(b=>b.id===chosen?.[0])!.mixture,
    bottleMap.find(b=>b.id===chosen?.[1])!.mixture));
  assert.equal(sameMixture(combined,target(spec.id)),true);
});

test("isolated mastery, assisted completion, confirmed reset restoring all six full bottles and once-only record",()=>{
  let progress=newAcademyProgress();
  assert.equal(progress.records.length,63);
  const witness=POTIONOLOGIST_WITNESSES[2]!;
  const independent=serve(witness.id,witness.alternate);
  progress=val(recordAcademyResult(progress,independent));
  assert.equal(academyRecord(progress,witness.id)?.independentlyMastered,true);
  assert.equal(val(recordAcademyResult(progress,independent)),progress);
  for(const other of ["junior-1","crafter-1","apprentice-1","senior-1","worker-1","senior-worker-1"])
    assert.equal(academyRecord(progress,other)?.attempts,0);
  let assisted=start("potionologist-1");
  assisted=val(nextPipHint(assisted));
  const chosen=POTIONOLOGIST_WITNESSES[1]!.primary;
  assisted=chosen.reduce(pour,assisted);
  assisted=val(serveBrew(val(bottleBrew(assisted))));
  progress=val(recordAcademyResult(progress,assisted));
  assert.equal(academyRecord(progress,"potionologist-1")?.assistedCompletions,1);
  assert.equal(academyRecord(progress,"potionologist-1")?.independentlyMastered,false);
  const restart=val(confirmReset(val(requestReset(assisted))));
  assert.equal(restart.attemptNumber,2);
  assert.equal(restart.assisted,false);
  assert.equal(restart.hintStep,0);
  assert.equal(restart.workbench.mixture.totalTicks,0);
  assert.equal(restart.workbench.bottles.filter(b=>b.available).length,6);
  const resolved=val(serveBrew(val(bottleBrew(chosen.reduce(pour,restart)))));
  progress=val(recordAcademyResult(progress,resolved));
  assert.equal(academyRecord(progress,"potionologist-1")?.attempts,2);
  assert.equal(academyRecord(progress,"potionologist-1")?.independentlyMastered,true);
  assert.equal(val(recordAcademyResult(progress,val(skipReaction(resolved)))),progress);
  assert.equal(academyRecord(progress,"worker-1")?.attempts,0);
});

test("reverse order and unreduced ingredient ratio remain named, not inferred from rack positions",()=>{
  const final=POTIONOLOGIST_ENCOUNTERS[6]!;
  assert.equal(ratioLabel(final),"Echo Jelly : Elephant's Breath");
  assert.equal(ratioNumbers(final),"5 : 2");
  assert.equal(target(final.id).totalTicks,21);
  assert.equal(target(final.id).components.find(x=>x.ingredientId===ACADEMY_A)?.ticks,6);
  assert.equal(target(final.id).components.find(x=>x.ingredientId===ACADEMY_B)?.ticks,15);
});


test("scored racks vary the positions and names of qualifying whole-bottle pairs rather than revealing a fixed physical pattern",()=>{
  const layouts=new Set<string>();
  const labels=new Set<string>();
  for(const witness of POTIONOLOGIST_WITNESSES.slice(1)){
    const spec=getAcademyEncounter(witness.id)!;
    const bottles=spec.premixBottles!;
    const positions=(ids:readonly string[])=>ids.map(id=>bottles.findIndex(b=>b.id===id)).sort((a,b)=>a-b).join(",");
    const layout=[positions(witness.primary),positions(witness.alternate)].sort().join("|");
    assert.equal(layouts.has(layout),false,"Repeated qualifying physical positions");
    layouts.add(layout);
    for(const bottle of bottles){
      assert.equal(labels.has(bottle.label),false,"Repeated scored bottle label");
      assert.equal(bottle.id,"vial-"+spec.index+"-"+bottle.label.toLowerCase(),
        "DOM identifier must describe the label, not the solution role");
      labels.add(bottle.label);
    }
    assert.equal(serve(witness.id,witness.primary).verdict?.reason,"success");
    assert.equal(serve(witness.id,witness.alternate).verdict?.reason,"success");
  }
  assert.equal(layouts.size,6);
  assert.equal(labels.size,36);
});


test("a legal three-source alternative is accepted without restricting success to a chosen pair",()=>{
  const accepted=serve("potionologist-2",["vial-2-reed","vial-2-quartz","vial-2-tansy"]);
  assert.equal(accepted.verdict?.reason,"success");
  assert.equal(val(recheckAcademyOutcome(accepted)),true);
  assert.equal(accepted.workbench.bottles.filter(b=>!b.available).length,3);
});
