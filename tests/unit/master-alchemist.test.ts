import test from "node:test";
import assert from "node:assert/strict";
import { ALL_ACADEMY_ENCOUNTERS, MASTER_ENCOUNTERS, ACADEMY_A, ACADEMY_B, ACADEMY_C, ACADEMY_D,
  academyRankOf, academyRankEncounters, getAcademyEncounter, masterEquipment,
  ratioLabel, ratioNumbers, validateMasterEncounter, validateMasterCollection } from "../../src/data/academy.ts";
import { academyBrewConfig, newAcademyProgress, academyRecord, recordAcademyResult, nextAcademyEncounter,
  nextPipHint, pipHint, visibleSolution, visibleMixedPlan, visiblePremixCombination, requestPipSolution,
  cancelPipSolution, confirmPipSolution, recheckAcademyOutcome } from "../../src/app/academy.ts";
import { startConfiguredBrew, selectPremixBottle, pourSelectedPremix, pourWholePremix, bottleBrew,
  serveBrew, requestReset, cancelReset, confirmReset, selectIngredient, selectTool, selectUses, pourMeasure, skipReaction } from "../../src/app/brew-session.ts";
import type { BrewSession } from "../../src/app/brew-session.ts";
import { canonicalRatio, createMixture, exactShare, sameMixture } from "../../src/domain/exact.ts";
import type { Result, Mixture } from "../../src/domain/exact.ts";
import { newWorkbench, transferWholeBottle, addWithTool } from "../../src/domain/equipment.ts";
import { mixedPlans, auditMixedWorkbench } from "../../src/domain/mixed.ts";
import { MASTER_WITNESSES } from "../fixtures/master-witnesses.ts";
import type { MasterPath } from "../fixtures/master-witnesses.ts";

function val<T>(r:Result<T>):T{if(!r.ok)throw Error(r.error.code+": "+r.error.message);return r.value;}
function reject<T>(r:Result<T>,code?:string):void{assert.equal(r.ok,false);if(!r.ok&&code)assert.equal(r.error.code,code);}
function start(id:string,attempt=1):BrewSession{return startConfiguredBrew(academyBrewConfig(getAcademyEncounter(id)!),attempt);}
function bottle(s:BrewSession,id:string):BrewSession{return val(pourSelectedPremix(val(selectPremixBottle(s,id))));}
function raw(s:BrewSession,id:string,toolId:string,uses:number):BrewSession{return val(pourMeasure(val(selectUses(val(selectTool(val(selectIngredient(s,id)),toolId)),uses))));}
function target(s:BrewSession):Mixture{return val(exactShare(s.config.catalogue.recipes.find(x=>x.id===s.config.order.recipeId)!.ratio,s.config.order.requestedTotalTicks));}
function execute(s:BrewSession,path:MasterPath,reverse=false):BrewSession{
  const pourBottles=(state:BrewSession)=>path.bottles.reduce(bottle,state);
  const pourRaw=(state:BrewSession)=>path.raw.reduce((state,step)=>raw(state,step.ingredientId,step.toolId,step.uses),state);
  return reverse?pourBottles(pourRaw(s)):pourRaw(pourBottles(s));
}
function served(s:BrewSession):BrewSession{return val(serveBrew(val(bottleBrew(s))));}
function clone(){return JSON.parse(JSON.stringify(MASTER_ENCOUNTERS)) as {
  id:string;rank:string;kind:string;index:number;targetTicks:number;starterLevel:number;title:string;customer:string;prompt:string;starterLine:string;
  parts:{ingredientId:string;parts:number}[];
  rawStock:{ingredientId:string;dimensionId:string;availableTicks:number}[];
  premixBottles:{id:string;label:string;parts:{ingredientId:string;ticks:number}[]}[];
}[];}

test("PR12 final Academy rank, all 63 scrolls, named fourth ingredient and fading stages",()=>{
  assert.equal(ALL_ACADEMY_ENCOUNTERS.length,63);
  assert.equal(newAcademyProgress().records.length,63);
  assert.equal(MASTER_ENCOUNTERS.length,7);
  assert.equal(academyRankEncounters("master-alchemist"),MASTER_ENCOUNTERS);
  assert.equal(academyRankOf(MASTER_ENCOUNTERS[0]!),"master-alchemist");
  assert.deepEqual(MASTER_ENCOUNTERS.map(x=>x.parts.length),[2,2,3,3,4,4,4]);
  assert.deepEqual(MASTER_ENCOUNTERS.map(x=>x.starterLevel),[4,3,2,1,0,0,0]);
  assert.deepEqual(MASTER_ENCOUNTERS.map(x=>x.targetTicks),[10,10,18,18,20,22,28]);
  assert.equal(nextAcademyEncounter("senior-potionologist-6"),null);
  assert.equal(nextAcademyEncounter("master-alchemist-6"),null);
  assert.equal(ratioNumbers(MASTER_ENCOUNTERS[6]!),"10 : 4 : 6 : 8");
  assert.equal(ratioLabel(MASTER_ENCOUNTERS[6]!),"Moondew Nectar : Starfall Syrup : Elephant's Breath : Echo Jelly");
  assert.equal(val(validateMasterCollection(MASTER_ENCOUNTERS)).length,7);
  assert.equal(new Set(MASTER_ENCOUNTERS.map(s=>val(canonicalRatio("ml",s.parts)).key)).size,7);
  for(const spec of MASTER_ENCOUNTERS){
    assert.ok(Object.isFrozen(spec)&&Object.isFrozen(spec.premixBottles)&&Object.isFrozen(spec.rawStock));
    assert.equal(Object.hasOwn(spec,"solution"),false);
    assert.equal(Object.hasOwn(spec,"witness"),false);
    assert.equal(spec.premixBottles.length,4);
    assert.equal(masterEquipment(spec.parts).length,spec.parts.length);
  }
});

for(const witness of MASTER_WITNESSES){
  test("PR12 constructive and alternate mixed physical paths, both source orders: "+witness.id,()=>{
    const initial=start(witness.id);
    assert.equal(initial.config.mixedSources,true);
    assert.equal(initial.config.premixOnly,undefined);
    assert.equal(initial.workbench.mixture.totalTicks,0);
    assert.equal(initial.workbench.bottles.length,4);
    assert.equal(initial.workbench.stock.length,target(initial).components.length);
    assert.equal(visibleMixedPlan(initial),null);
    assert.notDeepEqual([...witness.primary.bottles].sort(),[...witness.alternate.bottles].sort());
    for(const path of [witness.primary,witness.alternate]){
      for(const reverse of [false,true]){
        const mixed=execute(initial,path,reverse);
        assert.ok(path.bottles.length&&path.raw.length);
        assert.ok(sameMixture(mixed.workbench.mixture,target(initial)));
        assert.equal(mixed.workbench.bottles.filter(b=>!b.available).length,path.bottles.length);
        assert.ok(sameMixture(val(auditMixedWorkbench(initial.workbench,mixed.workbench)),target(initial)));
        const outcome=served(mixed);
        assert.equal(outcome.verdict?.reason,"success");
        assert.equal(val(recheckAcademyOutcome(outcome)),true);
        const progress=val(recordAcademyResult(newAcademyProgress(),outcome));
        assert.equal(academyRecord(progress,witness.id)?.independentlyMastered,getAcademyEncounter(witness.id)!.kind==="challenge");
        assert.equal(academyRecord(progress,witness.id)?.successfulServes,1);
        assert.equal(val(recordAcademyResult(progress,val(skipReaction(outcome)))),progress);
        assert.ok(progress.records.filter(r=>r.id!==witness.id).every(r=>r.attempts===0));
      }
    }
    assert.ok(initial.workbench.bottles.every(b=>b.available));
    assert.equal(initial.workbench.mixture.totalTicks,0);
  });
}
test("independent exhaustive audit of 112 subsets, restricted raw remainders and no pure source solution",()=>{
  const names=new Set<string>(),layouts=new Set<string>();
  let multi=0,failedResidues=0;
  for(const w of MASTER_WITNESSES){
    const spec=getAcademyEncounter(w.id)!;
    const initial=start(w.id),bottles=spec.premixBottles!,parts=spec.parts;
    const partSum=parts.reduce((s,p)=>s+p.parts,0);
    const final=parts.map(p=>spec.targetTicks*p.parts/partSum);
    assert.ok(final.every(Number.isSafeInteger));
    const wins:string[][]=[],positions:string[]=[];
    for(let mask=0;mask<16;mask++){
      const chosen=bottles.filter((_,i)=>Boolean(mask&(1<<i)));
      const residual=parts.map((p,i)=>final[i]!-chosen.reduce((sum,b)=>sum+(b.parts.find(c=>c.ingredientId===p.ingredientId)?.ticks??0),0));
      if(residual.some((v,i)=>v<0||v>(spec.rawStock!.find(s=>s.ingredientId===parts[i]!.ingredientId)?.availableTicks??0)))continue;
      // Independent bounded dynamic programme, not the production planner.
      const feasible=residual.every((v,i)=>{
        const allowed=initial.workbench.tools.filter(t=>t.allowedIngredientIds.includes(parts[i]!.ingredientId));
        const reachable=new Array<boolean>(v+1).fill(false);reachable[0]=true;
        for(let n=1;n<=v;n++)reachable[n]=allowed.some(t=>n>=t.incrementTicks&&reachable[n-t.incrementTicks]===true);
        return reachable[v];
      });
      if(!feasible){failedResidues++;continue;}
      assert.ok(mask!==0&&residual.some(v=>v>0),"Pure source path not allowed");
      wins.push(chosen.map(b=>b.id).sort());
      positions.push(bottles.map((_,i)=>i).filter(i=>Boolean(mask&(1<<i))).join(","));
    }
    assert.equal(wins.length,2);
    assert.deepEqual(val(mixedPlans(initial.workbench,target(initial))).map(p=>[...p.bottles].sort()).sort(),wins.sort());
    for(const route of [w.primary,w.alternate])assert.ok(wins.some(set=>set.join("|")===[...route.bottles].sort().join("|")));
    if(wins.every(set=>set.length>=2))multi++;
    const signature=parts.length+":"+positions.sort().join("|");
    assert.equal(layouts.has(signature),false);layouts.add(signature);
    for(const b of bottles){assert.equal(names.has(b.label),false);names.add(b.label);assert.equal(b.id,"master-vial-"+spec.index+"-"+b.label.toLowerCase());}
  }
  assert.equal(names.size,28);assert.equal(multi,2);assert.ok(failedResidues>0);
});
test("strict Master authoring rejects malformed ingredients, raw stock, units, bottles, hidden fields and rank order",()=>{
  const s=clone()[0]!;
  reject(validateMasterEncounter({...s,witness:[]}));reject(validateMasterEncounter({...s,rank:"potionologist"}));
  reject(validateMasterEncounter({...s,targetTicks:1.5}));reject(validateMasterEncounter({...s,targetTicks:11}));
  reject(validateMasterEncounter({...s,parts:[s.parts[0]!,s.parts[0]!]}));
  const badStock=clone()[0]!;badStock.rawStock[0]!.availableTicks=-2;reject(validateMasterEncounter(badStock));
  const badUnit=clone()[0]!;badUnit.rawStock[0]!.dimensionId="count";reject(validateMasterEncounter(badUnit),"DIMENSION_MISMATCH");
  const stockId=clone()[0]!;stockId.rawStock[0]!.ingredientId=ACADEMY_D;reject(validateMasterEncounter(stockId));
  const tooMany=clone()[0]!;tooMany.rawStock[0]!.availableTicks=21;reject(validateMasterEncounter(tooMany));
  const repeat=clone()[0]!;repeat.premixBottles[1]=repeat.premixBottles[0]!;reject(validateMasterEncounter(repeat),"DUPLICATE_ID");
  const mono=clone()[0]!;mono.premixBottles[0]!.parts=mono.premixBottles[0]!.parts.slice(0,1);reject(validateMasterEncounter(mono));
  const badLabel=clone()[0]!;badLabel.premixBottles[0]!.id="answer-a";reject(validateMasterEncounter(badLabel));
  const badPart=clone()[0]!;badPart.premixBottles[0]!.parts[0]!.ticks=0;reject(validateMasterEncounter(badPart));
  const swapped=clone();[swapped[1],swapped[2]]=[swapped[2]!,swapped[1]!];reject(validateMasterCollection(swapped));
  const hint=clone();hint[6]!.starterLevel=4;reject(validateMasterCollection(hint));
});
test("reachability rejects pure raw paths, insufficient stock and invalid mixed source configuration",()=>{
  const initial=start("master-alchemist-tutorial");
  const pure=clone()[0]!;pure.rawStock[0]!.availableTicks=4;pure.rawStock[1]!.availableTicks=6;
  reject(validateMasterEncounter(pure),"UNATTAINABLE");
  const impossible=clone()[0]!;impossible.rawStock[0]!.availableTicks=1;impossible.rawStock[1]!.availableTicks=1;
  reject(validateMasterEncounter(impossible),"UNATTAINABLE");
  assert.throws(()=>startConfiguredBrew({...initial.config,premixOnly:true}));
  assert.throws(()=>startConfiguredBrew({...initial.config,bottles:initial.config.bottles.slice(0,3)}));
  assert.throws(()=>startConfiguredBrew({...initial.config,stock:[]}));
  assert.throws(()=>startConfiguredBrew({...initial.config,bottles:initial.config.bottles.map(b=>({...b,available:false}))}));
});
test("mixed selection is read-only, exclusive and invalid transfers or raw measures are atomic",()=>{
  const initial=start("master-alchemist-tutorial"),id=MASTER_WITNESSES[0]!.primary.bottles[0]!;
  const chosen=val(selectPremixBottle(initial,id));
  assert.equal(chosen.workbench,initial.workbench);
  reject(pourWholePremix(initial,id),"INVALID_PHASE");
  reject(transferWholeBottle(initial.workbench,id,1),"WHOLE_BOTTLE_ONLY");
  reject(pourWholePremix(chosen,"unknown"),"INVALID_PHASE");
  const jar=val(selectIngredient(chosen,ACADEMY_A));
  assert.equal(jar.selectedBottleId,null);assert.equal(jar.workbench,initial.workbench);
  reject(pourSelectedPremix(jar),"INVALID_PHASE");
  reject(selectTool(jar,"scoop3"),"INVALID_TOOL");
  const ready=val(selectTool(jar,"pair"));
  reject(selectUses(ready,0));reject(selectUses(ready,6));reject(selectUses(ready,1.5));
  reject(pourMeasure({...ready,toolUses:1.5}),"INVALID_QUANTITY");
  reject(addWithTool(initial.workbench,ACADEMY_A,1,"pair"),"TOOL_INCREMENT");
  const oversize=val(selectUses(ready,2));const before=JSON.stringify(oversize.workbench);
  reject(pourMeasure(oversize),"INSUFFICIENT_STOCK");
  assert.equal(JSON.stringify(oversize.workbench),before);
  const switched=val(selectPremixBottle(ready,id));assert.equal(switched.selectedToolId,null);assert.equal(switched.selectedIngredientId,null);
  const poured=val(pourSelectedPremix(switched));reject(selectPremixBottle(poured,id),"BOTTLE_CONSUMED");
  reject(transferWholeBottle(poured.workbench,id),"BOTTLE_CONSUMED");
  const rawOnce=raw(poured,ACADEMY_A,"pair",1);
  reject(pourMeasure(rawOnce),"INVALID_TOOL");
  reject(pourMeasure(val(bottleBrew(rawOnce))),"INVALID_PHASE");
});
test("both source types enforce total and component capacity without debit or partial consumption",()=>{
  const w=MASTER_WITNESSES[6]!,filled=execute(start(w.id),w.primary);
  assert.equal(filled.workbench.mixture.totalTicks,28);
  const before=JSON.stringify(filled.workbench);
  reject(pourSelectedPremix(val(selectPremixBottle(filled,"master-vial-6-coral"))),"UNATTAINABLE");
  const prepared=val(selectTool(val(selectIngredient(filled,ACADEMY_B)),"scoop3"));
  reject(pourMeasure(prepared),"UNATTAINABLE");
  assert.equal(JSON.stringify(filled.workbench),before);
  const bench=val(newWorkbench("ml",filled.workbench.tools,filled.config.stock,[
    {id:"large",available:true,mixture:val(createMixture("ml",[{ingredientId:ACADEMY_A,ticks:19},{ingredientId:ACADEMY_B,ticks:1}]))},
    ...filled.config.bottles.slice(0,3),
  ]));
  const large=bottle({...filled,workbench:bench,phase:"measuring"},"large");
  reject(pourMeasure(val(selectTool(val(selectIngredient(large,ACADEMY_A)),"pair"))),"UNATTAINABLE");
  reject(pourSelectedPremix(val(selectPremixBottle(large,filled.config.bottles[0]!.id))),"UNATTAINABLE");
  assert.equal(large.workbench.mixture.totalTicks,20);
});
test("wrong effects and exact-total wrong ratios cannot award Master badges",()=>{
  const w=MASTER_WITNESSES[0]!,initial=start(w.id);
  assert.equal(served(bottle(initial,w.known)).verdict?.reason,"alternate-effect");
  assert.equal(served(bottle(initial,w.wrongVolume)).verdict?.reason,"wrong-volume");
  assert.equal(served(bottle(initial,"master-vial-0-birch")).verdict?.reason,"unknown-effect");
  const wrong=served(raw(bottle(initial,"master-vial-0-birch"),ACADEMY_B,"scoop3",1));
  assert.equal(wrong.bottled?.totalTicks,10);assert.equal(wrong.verdict?.orderAccepted,false);
  const progress=val(recordAcademyResult(newAcademyProgress(),wrong));assert.equal(academyRecord(progress,w.id)?.successfulServes,0);
});
test("independent mixed conservation audit rejects forged stock, bottle contents, tools and order",()=>{
  const w=MASTER_WITNESSES[6]!,initial=start(w.id),good=served(execute(initial,w.primary));
  assert.equal(val(recheckAcademyOutcome(good)),true);
  reject(recheckAcademyOutcome({...good,config:{...good.config,mixedSources:false}}),"MALFORMED");
  reject(recheckAcademyOutcome({...good,config:{...good.config,order:{...good.config.order,requestedTotalTicks:10}}}),"MALFORMED");
  reject(recheckAcademyOutcome({...good,workbench:{...good.workbench,stock:good.workbench.stock.map(s=>s.ingredientId===ACADEMY_A?{...s,availableTicks:s.availableTicks+1}:s)}}),"MALFORMED");
  reject(recheckAcademyOutcome({...good,workbench:{...good.workbench,bottles:good.workbench.bottles.map(b=>b.id===w.primary.bottles[0]?{...b,available:true}:b)}}),"MALFORMED");
  reject(recheckAcademyOutcome({...good,workbench:{...good.workbench,tools:good.workbench.tools.map(t=>({...t,incrementTicks:1}))}}),"MALFORMED");
  const forged=val(createMixture("ml",[{ingredientId:ACADEMY_C,ticks:2},{ingredientId:ACADEMY_D,ticks:1}]));
  reject(recheckAcademyOutcome({...good,workbench:{...good.workbench,bottles:good.workbench.bottles.map((b,i)=>i===0?{...b,mixture:forged}:b)}}),"MALFORMED");
  reject(recheckAcademyOutcome({...good,config:{...good.config,stock:good.config.stock.map(s=>({...s,availableTicks:s.availableTicks+1}))}}),"MALFORMED");
  reject(auditMixedWorkbench(initial.workbench,{...initial.workbench,dimensionId:"count"}),"DIMENSION_MISMATCH");
});
test("four non-answer hints, separate assisted mixed plan, reset cancellation and isolated independent retry",()=>{
  const w=MASTER_WITNESSES[6]!,spec=getAcademyEncounter(w.id)!;
  let state=start(w.id);
  reject(requestPipSolution(state),"INVALID_PHASE");
  for(let i=1;i<=4;i++){
    const text=pipHint(spec,i);
    assert.ok(!spec.premixBottles!.some(b=>text.includes(b.label)));
    state=val(nextPipHint(state));assert.equal(visibleSolution(state),null);assert.equal(visibleMixedPlan(state),null);
    assert.equal(visiblePremixCombination(state),null);
  }
  assert.match(pipHint(spec,4),/DIFFERENT example/);
  const pending=val(requestPipSolution(state));assert.equal(visibleMixedPlan(pending),null);
  const cancelled=val(cancelPipSolution(pending));reject(confirmPipSolution(cancelled),"INVALID_PHASE");
  const reveal=val(confirmPipSolution(val(requestPipSolution(cancelled))));
  const plan=visibleMixedPlan(reveal)!;assert.ok(plan.bottles.length>=2&&plan.raw.length>0);
  let cooked=plan.bottles.reduce(bottle,reveal);
  for(const step of plan.raw){
    const tool=reveal.config.tools.find(t=>t.id===step.toolId)!;
    cooked=raw(cooked,step.ingredientId,step.toolId,step.quantityTicks/tool.incrementTicks);
  }
  const result=served(cooked);
  let progress=val(recordAcademyResult(newAcademyProgress(),result));
  assert.equal(academyRecord(progress,w.id)?.assistedCompletions,1);assert.equal(academyRecord(progress,w.id)?.independentlyMastered,false);
  const reset=val(requestReset(result));assert.equal(val(cancelReset(reset)).workbench,result.workbench);
  const retry=val(confirmReset(reset));
  assert.equal(retry.workbench.mixture.totalTicks,0);assert.ok(retry.workbench.bottles.every(b=>b.available));
  assert.deepEqual(retry.workbench.stock,retry.config.stock);assert.equal(retry.assisted,false);
  progress=val(recordAcademyResult(progress,served(execute(retry,w.alternate,true))));
  assert.equal(academyRecord(progress,w.id)?.independentlyMastered,true);
  assert.ok(progress.records.filter(r=>r.id!==w.id).every(r=>r.attempts===0));
});
