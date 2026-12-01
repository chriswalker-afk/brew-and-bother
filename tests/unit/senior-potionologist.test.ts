import test from "node:test";
import assert from "node:assert/strict";
import { ALL_ACADEMY_ENCOUNTERS, SENIOR_POTIONOLOGIST_ENCOUNTERS, academyRankOf, academyRankEncounters,
  getAcademyEncounter, validateSeniorPotionologistEncounter, validateSeniorPotionologistCollection,
  ACADEMY_A, ACADEMY_B, ACADEMY_C, ratioLabel, ratioNumbers } from "../../src/data/academy.ts";
import { academyBrewConfig, newAcademyProgress, academyRecord, recordAcademyResult, nextAcademyEncounter,
  nextPipHint, pipHint, visibleSolution, visiblePremixCombination, requestPipSolution,
  cancelPipSolution, confirmPipSolution, recheckAcademyOutcome } from "../../src/app/academy.ts";
import { startConfiguredBrew, selectPremixBottle, pourSelectedPremix, pourWholePremix, bottleBrew,
  serveBrew, requestReset, cancelReset, confirmReset, selectIngredient, selectTool, selectUses, pourMeasure, skipReaction } from "../../src/app/brew-session.ts";
import type { BrewSession } from "../../src/app/brew-session.ts";
import { canonicalRatio, createMixture, exactShare, sameMixture } from "../../src/domain/exact.ts";
import type { Result, Mixture } from "../../src/domain/exact.ts";
import { createWorkbench, newWorkbench, transferWholeBottle } from "../../src/domain/equipment.ts";
import { wholeBottleSets } from "../../src/domain/premix.ts";
import { SENIOR_PREMIX_WITNESSES } from "../fixtures/senior-premix-witnesses.ts";

function val<T>(result:Result<T>):T{if(!result.ok)throw Error(result.error.code+": "+result.error.message);return result.value;}
function reject<T>(result:Result<T>,code?:string):void{
  assert.equal(result.ok,false);if(!result.ok&&code)assert.equal(result.error.code,code);
}
function start(id:string,attempt=1):BrewSession{return startConfiguredBrew(academyBrewConfig(getAcademyEncounter(id)!),attempt);}
function pour(state:BrewSession,id:string):BrewSession{return val(pourSelectedPremix(val(selectPremixBottle(state,id))));}
function serve(id:string,bottles:readonly string[]):BrewSession{return val(serveBrew(val(bottleBrew(bottles.reduce(pour,start(id))))));}
function target(id:string):Mixture{
  const config=start(id).config;return val(exactShare(config.catalogue.recipes.find(x=>x.id===config.order.recipeId)!.ratio,config.order.requestedTotalTicks));
}
function clone(){return JSON.parse(JSON.stringify(SENIOR_POTIONOLOGIST_ENCOUNTERS)) as {
  rank:string;id:string;index:number;kind:string;title:string;customer:string;prompt:string;starterLine:string;starterLevel:number;targetTicks:number;
  parts:{ingredientId:string;parts:number}[];premixBottles:{id:string;label:string;parts:{ingredientId:string;ticks:number}[]}[];
}[];}
const ids=[ACADEMY_A,ACADEMY_B,ACADEMY_C];

test("eighth independent rank has seven strict authored scrolls, 56 total, distinct ratios and faded guidance",()=>{
  const rank=SENIOR_POTIONOLOGIST_ENCOUNTERS;
  assert.equal(ALL_ACADEMY_ENCOUNTERS.length,56);
  assert.equal(newAcademyProgress().records.length,56);
  assert.equal(rank.length,7);
  assert.equal(academyRankEncounters("senior-potionologist"),rank);
  assert.equal(academyRankOf(rank[0]!),"senior-potionologist");
  assert.equal(nextAcademyEncounter("potionologist-6"),null);
  assert.equal(nextAcademyEncounter(rank[6]!.id),null);
  assert.deepEqual(rank.map(x=>x.starterLevel),[4,3,2,1,0,0,0]);
  assert.deepEqual(rank.map(x=>x.targetTicks),[12,15,18,18,24,28,30]);
  assert.equal(val(validateSeniorPotionologistCollection(rank)).length,7);
  assert.equal(new Set(rank.map(s=>val(canonicalRatio("ml",s.parts)).key)).size,7);
  for(const spec of rank){
    assert.equal(spec.parts.length,3);
    assert.equal(spec.premixBottles.length,6);
    assert.ok(spec.premixBottles.some(b=>b.parts.length===2));
    assert.ok(spec.premixBottles.some(b=>b.parts.length===3));
    assert.ok(spec.premixBottles.every(b=>Object.isFrozen(b)&&Object.isFrozen(b.parts)));
    assert.equal(Object.hasOwn(spec,"witness"),false);
    assert.equal(Object.hasOwn(spec,"solution"),false);
  }
});

for(const w of SENIOR_PREMIX_WITNESSES){
  test("PR11 exact constructive and alternate physical whole-bottle paths: "+w.id,()=>{
    const initial=start(w.id);
    assert.equal(initial.config.premixOnly,true);
    assert.equal(initial.workbench.mixture.totalTicks,0);
    assert.equal(initial.workbench.tools.length,0);
    assert.equal(initial.workbench.stock.length,0);
    assert.equal(initial.workbench.bottles.length,6);
    assert.equal(visibleSolution(initial),null);
    assert.equal(visiblePremixCombination(initial),null);
    reject(bottleBrew(initial),"EMPTY_MIXTURE");
    assert.notDeepEqual([...w.primary].sort(),[...w.alternate].sort());
    for(const route of [w.primary,w.alternate,[...w.primary].reverse()]){
      let state=initial;
      for(const id of route){
        const chosen=val(selectPremixBottle(state,id));
        assert.equal(chosen.workbench,state.workbench);
        state=val(pourSelectedPremix(chosen));
        assert.equal(state.workbench.bottles.find(b=>b.id===id)?.available,false);
        reject(selectPremixBottle(state,id),"BOTTLE_CONSUMED");
      }
      assert.equal(state.workbench.bottles.filter(b=>!b.available).length,route.length);
      assert.equal(sameMixture(state.workbench.mixture,target(w.id)),true);
      assert.equal(state.workbench.mixture.components.length,3);
      const outcome=val(serveBrew(val(bottleBrew(state))));
      assert.equal(outcome.verdict?.reason,"success");
      assert.equal(val(recheckAcademyOutcome(outcome)),true);
      const progress=val(recordAcademyResult(newAcademyProgress(),outcome));
      assert.equal(academyRecord(progress,w.id)?.successfulServes,1);
      assert.equal(academyRecord(progress,w.id)?.independentlyMastered,getAcademyEncounter(w.id)!.kind==="challenge");
      assert.equal(val(recordAcademyResult(progress,val(skipReaction(outcome)))),progress);
    }
    assert.ok(initial.workbench.bottles.every(b=>b.available));
    assert.equal(initial.workbench.mixture.totalTicks,0);
  });
}

test("independent exhaustive integer audit of all 441 nonempty subsets, varied pair/triple paths and distractors",()=>{
  const layouts=new Set<string>(),labels=new Set<string>();
  let pairOnly=0,mixed=0,tripleOnly=0;
  for(const w of SENIOR_PREMIX_WITNESSES){
    const spec=getAcademyEncounter(w.id)!;
    const bottles=spec.premixBottles!;
    const partSum=spec.parts.reduce((s,p)=>s+p.parts,0);
    const targetAmounts=ids.map(id=>spec.targetTicks*spec.parts.find(p=>p.ingredientId===id)!.parts/partSum);
    assert.ok(targetAmounts.every(x=>Number.isSafeInteger(x)&&x>0));
    const wins:string[][]=[],positions:string[]=[];
    let wrongRatioAtTotal=false,wrongVolumeAtRatio=false;
    for(let mask=1;mask<64;mask++){
      const chosen=bottles.filter((_,i)=>Boolean(mask&(1<<i)));
      const totals=ids.map(id=>chosen.reduce((s,b)=>s+(b.parts.find(p=>p.ingredientId===id)?.ticks??0),0));
      const total=totals.reduce((s,x)=>s+x,0);
      if(total>30||totals.some(x=>x>20))continue;
      if(totals.every((x,i)=>x===targetAmounts[i])){
        wins.push(chosen.map(b=>b.id).sort());
        positions.push(bottles.map((_,i)=>i).filter(i=>Boolean(mask&(1<<i))).join(","));
      }else if(total===spec.targetTicks)wrongRatioAtTotal=true;
      else if(totals.every((x,i)=>x*spec.targetTicks===targetAmounts[i]!*total))wrongVolumeAtRatio=true;
    }
    assert.equal(wins.length,2);
    assert.ok(wrongRatioAtTotal&&wrongVolumeAtRatio);
    const matches=wholeBottleSets(start(w.id).config.bottles,target(w.id));
    assert.deepEqual(matches.map(x=>[...x].sort()).sort(),wins.sort());
    for(const route of [w.primary,w.alternate])assert.ok(wins.some(set=>set.join("|")===[...route].sort().join("|")));
    const sig=positions.sort().join("|");assert.equal(layouts.has(sig),false);layouts.add(sig);
    for(const b of bottles){assert.equal(labels.has(b.label),false);labels.add(b.label);assert.equal(b.id,"sr-vial-"+spec.index+"-"+b.label.toLowerCase());}
    if(wins.every(s=>s.length===2))pairOnly++;
    else if(wins.every(s=>s.length===3))tripleOnly++;
    else mixed++;
  }
  assert.deepEqual([pairOnly,mixed,tripleOnly],[3,2,2]);
  assert.equal(labels.size,42);
  assert.equal(layouts.size,7);
});

test("named missing ingredients are zero in mixture mathematics; reversed unreduced final order remains exact",()=>{
  const spec=SENIOR_POTIONOLOGIST_ENCOUNTERS[6]!;
  assert.equal(ratioLabel(spec),"Starfall Syrup : Elephant's Breath : Echo Jelly");
  assert.equal(ratioNumbers(spec),"10 : 4 : 6");
  assert.deepEqual(ids.map(id=>target(spec.id).components.find(c=>c.ingredientId===id)?.ticks),[6,9,15]);
  const rose=start("senior-potionologist-tutorial").config.bottles.find(b=>b.id==="sr-vial-0-rose")!;
  assert.equal(rose.mixture.components.length,2);
  assert.equal(rose.mixture.components.some(c=>c.ingredientId===ACADEMY_B),false);
  assert.equal(rose.mixture.totalTicks,2);
});

test("PR11 strict authored schema rejects malformed rank, ratio, volume, units, sources, hidden fields and repeated identifiers",()=>{
  const raw=clone()[0]!;
  reject(validateSeniorPotionologistEncounter({...raw,solution:["anything"]}),"MALFORMED");
  reject(validateSeniorPotionologistEncounter({...raw,rank:"potionologist"}),"MALFORMED");
  reject(validateSeniorPotionologistEncounter({...raw,targetTicks:13}));
  reject(validateSeniorPotionologistEncounter({...raw,targetTicks:-1}),"MALFORMED");
  reject(validateSeniorPotionologistEncounter({...raw,targetTicks:2.5}),"MALFORMED");
  reject(validateSeniorPotionologistEncounter({...raw,parts:raw.parts.slice(0,2)}),"MALFORMED");
  reject(validateSeniorPotionologistEncounter({...raw,parts:raw.parts.map(p=>({...p,parts:1}))}),"AMBIGUOUS_RECIPE");
  for(const bad of [
    [{ingredientId:ACADEMY_A,ticks:1}],
    [{ingredientId:ACADEMY_A,ticks:2},{ingredientId:ACADEMY_A,ticks:2}],
    [{ingredientId:ACADEMY_A,ticks:0},{ingredientId:ACADEMY_B,ticks:2}],
    [{ingredientId:ACADEMY_A,ticks:1.5},{ingredientId:ACADEMY_B,ticks:2}],
    [{ingredientId:ACADEMY_A,ticks:-1},{ingredientId:ACADEMY_C,ticks:2}],
    [{ingredientId:"unknown",ticks:2},{ingredientId:ACADEMY_C,ticks:2}],
    [{ingredientId:ACADEMY_A,ticks:2,dimensionId:"count"},{ingredientId:ACADEMY_B,ticks:2}],
  ]){
    const spec=clone()[0]!;spec.premixBottles[0]!.parts=bad;
    reject(validateSeniorPotionologistEncounter(spec),"MALFORMED");
  }
  const dup=clone()[0]!;dup.premixBottles[1]={...dup.premixBottles[0]!};
  reject(validateSeniorPotionologistEncounter(dup),"DUPLICATE_ID");
  const over=clone()[0]!;over.premixBottles[0]!.parts=ids.map(ingredientId=>({ingredientId,ticks:20}));
  reject(validateSeniorPotionologistEncounter(over),"UNATTAINABLE");
  const swapped=clone();[swapped[1],swapped[2]]=[swapped[2]!,swapped[1]!];
  reject(validateSeniorPotionologistCollection(swapped),"MALFORMED");
  const badHint=clone();badHint[6]!.starterLevel=4;
  reject(validateSeniorPotionologistCollection(badHint),"MALFORMED");
});

test("unreachable whole-bottle subset and missing distractors are rejected at authoring and session boundaries",()=>{
  const impossible=clone()[0]!;
  impossible.premixBottles=impossible.premixBottles.map((b,i)=>({...b,parts:[{ingredientId:ACADEMY_A,ticks:i+5},{ingredientId:ACADEMY_B,ticks:i+3}]}));
  reject(validateSeniorPotionologistEncounter(impossible),"UNATTAINABLE");
  const config=start("senior-potionologist-6").config;
  assert.throws(()=>startConfiguredBrew({...config,bottles:config.bottles.map(b=>({...b,available:false}))}));
  assert.throws(()=>startConfiguredBrew({...config,bottles:config.bottles.slice(0,5)}));
  assert.throws(()=>startConfiguredBrew({...config,bottles:config.bottles.map(b=>({...b,mixture:val(createMixture("ml",[{ingredientId:ACADEMY_A,ticks:1}]))}))}));
  assert.deepEqual(wholeBottleSets(config.bottles.slice(0,5),target(config.encounterId)),[]);
});

test("whole-only transfer, duplicate selection, incompatible dimension, raw tools and invalid phases reject atomically",()=>{
  const initial=start("senior-potionologist-tutorial");
  const id="sr-vial-0-rose",selected=val(selectPremixBottle(initial,id));
  const before=JSON.stringify(initial.workbench);
  reject(transferWholeBottle(initial.workbench,id,1),"WHOLE_BOTTLE_ONLY");
  reject(transferWholeBottle(initial.workbench,id,0),"WHOLE_BOTTLE_ONLY");
  reject(pourSelectedPremix(initial),"INVALID_PHASE");
  reject(pourWholePremix(selected,"sr-vial-0-clover"),"INVALID_PHASE");
  reject(selectIngredient(initial,ACADEMY_C),"INVALID_PHASE");
  reject(selectTool(initial,"scoop"),"INVALID_PHASE");
  reject(selectUses(initial,2),"INVALID_PHASE");
  reject(pourMeasure(initial),"INVALID_PHASE");
  reject(selectPremixBottle(initial,"unknown"),"UNKNOWN_BOTTLE");
  assert.equal(JSON.stringify(initial.workbench),before);
  const added=val(pourSelectedPremix(selected));
  reject(transferWholeBottle(added.workbench,id),"BOTTLE_CONSUMED");
  const malformed={...initial.workbench,bottles:[...initial.workbench.bottles,initial.workbench.bottles[0]!]};
  reject(createWorkbench(malformed),"DUPLICATE_ID");
  const mismatch=val(createMixture("count",[{ingredientId:ACADEMY_A,ticks:2},{ingredientId:ACADEMY_C,ticks:1}]));
  reject(newWorkbench("ml",[],[],[{id:"wrong",mixture:mismatch,available:true}]),"DIMENSION_MISMATCH");
  reject(selectPremixBottle(val(bottleBrew(added)),id),"INVALID_PHASE");
});

test("30 mL total cap and independent 20 mL component cap preserve all stock on rejection",()=>{
  const w=SENIOR_PREMIX_WITNESSES[6]!;
  const filled=w.primary.reduce(pour,start(w.id));
  assert.equal(filled.workbench.mixture.totalTicks,30);
  const before=JSON.stringify(filled.workbench);
  reject(pourSelectedPremix(val(selectPremixBottle(filled,w.alternate[0]!))),"UNATTAINABLE");
  assert.equal(JSON.stringify(filled.workbench),before);
  const a=val(createMixture("ml",[{ingredientId:ACADEMY_A,ticks:19},{ingredientId:ACADEMY_B,ticks:1}]));
  const b=val(createMixture("ml",[{ingredientId:ACADEMY_A,ticks:2},{ingredientId:ACADEMY_C,ticks:1}]));
  const bench=val(newWorkbench("ml",[],[],[{id:"large",mixture:a,available:true},{id:"small",mixture:b,available:true}]));
  const first=val(pourWholePremix({...filled,workbench:bench,selectedBottleId:"large"},"large"));
  const saved=JSON.stringify(first.workbench);
  reject(pourWholePremix({...first,selectedBottleId:"small"},"small"),"UNATTAINABLE");
  assert.equal(JSON.stringify(first.workbench),saved);
  assert.equal(first.workbench.bottles.find(x=>x.id==="small")?.available,true);
});

test("three-part known alternative, wrong-volume, unknown and exact-total wrong ratio do not award mastery",()=>{
  const w=SENIOR_PREMIX_WITNESSES[0]!;
  assert.equal(serve(w.id,[w.primary[0]!]).verdict?.reason,"unknown-effect");
  assert.equal(serve(w.id,[w.known]).verdict?.reason,"alternate-effect");
  assert.equal(serve(w.id,[w.wrongVolume]).verdict?.reason,"wrong-volume");
  const wrong=serve(w.id,[w.known,w.wrongVolume]);
  assert.equal(wrong.bottled?.totalTicks,12);
  assert.equal(wrong.verdict?.orderAccepted,false);
  assert.equal(academyRecord(val(recordAcademyResult(newAcademyProgress(),wrong)),w.id)?.successfulServes,0);
});

test("reconstructed original stock and trusted authored order prevent forged consumed sources or alternate scoring",()=>{
  const w=SENIOR_PREMIX_WITNESSES[5]!,good=serve(w.id,w.primary);
  const wrongStatus={...good,workbench:{...good.workbench,bottles:good.workbench.bottles.map(b=>b.id===w.primary[0]?{...b,available:true}:b)}};
  reject(recheckAcademyOutcome(wrongStatus),"MALFORMED");
  const forged={...good,config:{...good.config,order:{...good.config.order,requestedTotalTicks:12}}};
  reject(recheckAcademyOutcome(forged),"MALFORMED");
  reject(recheckAcademyOutcome({...good,config:{...good.config,premixOnly:false}}),"MALFORMED");
  const changed=val(createMixture("ml",[{ingredientId:ACADEMY_A,ticks:2},{ingredientId:ACADEMY_C,ticks:2}]));
  const fakeStock=good.config.bottles.map((b,i)=>i===0?{...b,mixture:changed}:b);
  reject(recheckAcademyOutcome({...good,config:{...good.config,bottles:fakeStock}}),"MALFORMED");
  assert.equal(val(recheckAcademyOutcome(good)),true);
});

test("four optional non-answer hints and separately confirmed triple-set reveal with isolated mastery and retry",()=>{
  const w=SENIOR_PREMIX_WITNESSES[5]!,spec=getAcademyEncounter(w.id)!;
  let state=start(w.id);
  reject(requestPipSolution(state),"INVALID_PHASE");
  for(let i=1;i<=4;i++){
    const hint=pipHint(spec,i);
    assert.ok(!spec.premixBottles!.some(b=>hint.includes(b.label)));
    state=val(nextPipHint(state));assert.equal(state.hintStep,i);
    assert.equal(visibleSolution(state),null);assert.equal(visiblePremixCombination(state),null);
  }
  assert.match(pipHint(spec,4),/DIFFERENT example/);
  const pending=val(requestPipSolution(state));
  assert.equal(visiblePremixCombination(pending),null);
  const cancelled=val(cancelPipSolution(pending));
  reject(confirmPipSolution(cancelled),"INVALID_PHASE");
  const revealed=val(confirmPipSolution(val(requestPipSolution(cancelled))));
  const set=visiblePremixCombination(revealed)!;
  assert.equal(set.length,3);assert.equal(revealed.assisted,true);
  const finished=val(serveBrew(val(bottleBrew(set.reduce(pour,revealed)))));
  let progress=val(recordAcademyResult(newAcademyProgress(),finished));
  assert.equal(academyRecord(progress,w.id)?.assistedCompletions,1);
  assert.equal(academyRecord(progress,w.id)?.independentlyMastered,false);
  const reset=val(requestReset(finished));
  assert.equal(val(cancelReset(reset)).workbench,finished.workbench);
  const fresh=val(confirmReset(reset));assert.equal(fresh.workbench.bottles.filter(b=>b.available).length,6);
  assert.equal(fresh.workbench.mixture.totalTicks,0);assert.equal(fresh.assisted,false);
  const independent=val(serveBrew(val(bottleBrew(w.alternate.reduce(pour,fresh)))));
  progress=val(recordAcademyResult(progress,independent));
  assert.equal(academyRecord(progress,w.id)?.independentlyMastered,true);
  assert.equal(academyRecord(progress,w.id)?.attempts,2);
  assert.ok(progress.records.filter(r=>r.id!==w.id).every(r=>r.attempts===0));
});
