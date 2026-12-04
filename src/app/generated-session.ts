/** PR15 isolated, replayable one-day preview. No campaign progression or persistent save slot. */
import { COMPLETE_LIBRARY } from "../data/reserved-recipes.ts";
import { advanceJournal, newJournal, restoreJournal, JOURNAL_VERSION } from "./discovery.ts";
import type { DiscoveryLevel, VisibleRecipe } from "./discovery.ts";
import { generateDay, previewInput, MAX_VOLUME } from "./generator.ts";
import type { GeneratedDay, GeneratedOrder, ShelfPreset } from "./generator.ts";
import { addWithTool, newWorkbench } from "../domain/equipment.ts";
import type { Workbench } from "../domain/equipment.ts";
import { evaluateOrder, identifyEffect } from "../domain/catalogue.ts";
import type { OrderVerdict } from "../domain/catalogue.ts";
import { failure, isRecord, success } from "../domain/exact.ts";
import type { Mixture, Result } from "../domain/exact.ts";

export const GENERATED_VERSION=1;
export const MAX_GENERATED_EVENTS=2400;
export interface PreviewConfig {
  readonly seed:number;
  readonly day:number;
  readonly preset:ShelfPreset;
  readonly sourceRevision:number;
}
export interface GeneratedObservation {
  readonly orderId:string;
  readonly method:"serve"|"test";
  readonly mixture:Mixture;
  readonly recipeId:string|null;
  readonly verdict:OrderVerdict|null;
}
export interface GeneratedSession {
  readonly config:PreviewConfig;
  readonly generated:GeneratedDay;
  readonly revision:number;
  readonly index:number;
  readonly phase:"measuring"|"bottled"|"resolved"|"finished";
  readonly workbench:Workbench;
  readonly levels:Readonly<Record<string,DiscoveryLevel>>;
  readonly records:readonly GeneratedObservation[];
  readonly skipped:readonly string[];
  readonly testRecord:number|null;
}
function fields(raw:Record<string,unknown>,keys:readonly string[]):boolean{
  return Object.keys(raw).length===keys.length&&keys.every(k=>Object.hasOwn(raw,k));
}
function integer(raw:unknown,min:number,max:number):raw is number{
  return typeof raw==="number"&&Number.isSafeInteger(raw)&&raw>=min&&raw<=max;
}
function parseConfig(raw:unknown,sourceEvents:readonly unknown[]):Result<PreviewConfig>{
  if(!isRecord(raw)||!fields(raw,["seed","day","preset","sourceRevision"])||
    !integer(raw.seed,0,0xffffffff)||!integer(raw.day,1,12)||!integer(raw.sourceRevision,0,sourceEvents.length)||
    (raw.preset!=="standard"&&raw.preset!=="limited"&&raw.preset!=="empty"))
    return failure("MALFORMED","Invalid preview profile or discovery snapshot.");
  return success(Object.freeze({seed:raw.seed,day:raw.day,preset:raw.preset,sourceRevision:raw.sourceRevision}));
}
function build(raw:unknown,sourceEvents:readonly unknown[],starting:boolean):Result<GeneratedSession>{
  const checked=parseConfig(raw,sourceEvents);if(!checked.ok)return checked;
  const config=checked.value;
  if(starting&&config.sourceRevision!==sourceEvents.length)return failure("INVALID_PHASE","Discovery snapshot has changed; reopen the preview.");
  // Verify the entire source journal and reconstruct exactly the authorized historical prefix.
  const source=restoreJournal({version:JOURNAL_VERSION,events:sourceEvents});if(!source.ok)return source;
  let snapshot=newJournal();
  for(const event of sourceEvents.slice(0,config.sourceRevision)){
    const next=advanceJournal(snapshot,event);if(!next.ok)return next;snapshot=next.value;
  }
  return prepareGenerated(config,snapshot.levels);
}
/** Internal trusted snapshot derived by the preview or campaign reducer. */
export function prepareGenerated(config:PreviewConfig,levels:GeneratedSession["levels"],eligibleIds:readonly string[]=Object.keys(levels)):Result<GeneratedSession>{
  if(eligibleIds.some(id=>!Object.hasOwn(levels,id)))return failure("MALFORMED","A generated request must use trusted recipe knowledge.");
  const day=generateDay(previewInput(config.seed,config.day,config.sourceRevision,eligibleIds,config.preset));if(!day.ok)return day;
  const bench=newWorkbench("ml",day.value.input.tools,day.value.input.stock);if(!bench.ok)return bench;
  return success(Object.freeze({config,generated:day.value,revision:0,index:0,phase:"measuring",workbench:bench.value,
    levels:Object.freeze({...levels}),records:Object.freeze([]),skipped:Object.freeze([]),testRecord:null}));
}
export function startGeneratedPreview(raw:unknown,sourceEvents:readonly unknown[]):Result<GeneratedSession>{
  return build(raw,sourceEvents,true);
}
export function visibleGeneratedRecipes(state:GeneratedSession):readonly VisibleRecipe[]{
  return Object.freeze(COMPLETE_LIBRARY.recipes.flatMap(r=>{
    const level=state.levels[r.id];if(!level)return [];
    return [Object.freeze({id:r.id,label:r.label,parts:r.parts,requestedTotal:r.practiceTotal,level,
      illustration:level==="clue"?null:r.illustration,description:level==="clue"?null:r.description})];
  }));
}
export function currentGeneratedOrder(state:GeneratedSession):GeneratedOrder|null{
  return state.generated.orders[state.index]??null;
}
export function acceptedCount(state:GeneratedSession):number{
  return state.records.filter(r=>r.method==="serve"&&r.verdict?.orderAccepted===true).length;
}
export function currentGeneratedTest(state:GeneratedSession):GeneratedObservation|null{
  return state.testRecord===null?null:state.records[state.testRecord]??null;
}
function promote(levels:GeneratedSession["levels"],id:string,level:DiscoveryLevel):GeneratedSession["levels"]{
  const current=levels[id],rank={clue:1,observed:2,independent:3};
  if(current&&rank[current]>=rank[level])return levels;
  return Object.freeze({...levels,[id]:level});
}
function evolve(state:GeneratedSession,patch:Partial<GeneratedSession>):Result<GeneratedSession>{
  return success(Object.freeze({...state,...patch,revision:state.revision+1}));
}
function blocked(message:string):Result<GeneratedSession>{return failure("INVALID_PHASE",message);}
function clearBench(state:GeneratedSession):Result<Workbench>{
  return newWorkbench("ml",state.workbench.tools,state.workbench.stock);
}
function moveNext(state:GeneratedSession,skip:boolean):Result<GeneratedSession>{
  const bench=clearBench(state);if(!bench.ok)return bench;
  const index=state.index+1;
  return evolve(state,{index,phase:index===state.generated.orders.length?"finished":"measuring",workbench:bench.value,
    skipped:skip?Object.freeze([...state.skipped,currentGeneratedOrder(state)!.id]):state.skipped});
}
/** Explicit confirmed commits; each raw transfer consumes stock once even on discard or test. */
export function advanceGenerated(state:GeneratedSession,raw:unknown):Result<GeneratedSession>{
  if(!isRecord(raw)||typeof raw.type!=="string"||raw.revision!==state.revision||state.revision>=MAX_GENERATED_EVENTS)
    return blocked("Stale or invalid generated-preview action.");
  const action=(...extra:string[])=>fields(raw,["type","revision",...extra]);
  const order=currentGeneratedOrder(state);
  if(!order||state.phase==="finished")return blocked("This fixed queue is complete.");
  const latest=state.records.at(-1);
  const served=state.phase==="resolved"&&latest?.orderId===order.id&&latest.method==="serve";
  switch(raw.type){
    case "pour":{
      if(!action("ingredientId","toolId","ticks")||state.phase!=="measuring"||typeof raw.toolId!=="string"||typeof raw.ticks!=="number")
        return blocked("Use one labelled whole measure on the measuring bench.");
      const tool=state.workbench.tools.find(t=>t.id===raw.toolId);
      if(!tool||raw.ticks!==tool.incrementTicks||state.workbench.mixture.totalTicks+raw.ticks>MAX_VOLUME)
        return blocked("The tool increment or 30 mL capacity would be exceeded.");
      const result=addWithTool(state.workbench,raw.ingredientId,raw.ticks,raw.toolId);
      return result.ok?evolve(state,{workbench:result.value}):result;
    }
    case "bottle":
      if(!action()||state.phase!=="measuring"||state.workbench.mixture.totalTicks===0)return blocked("Bottle a nonempty brew first.");
      return evolve(state,{phase:"bottled"});
    case "serve":
    case "test":{
      if(!action("confirmed")||raw.confirmed!==true||state.phase!=="bottled")return blocked("Confirm a sealed bottle before committing.");
      if(raw.type==="test"&&state.testRecord!==null)return blocked("Pip has already tested a bottle in this trial day.");
      const mixture=state.workbench.mixture;
      const actual=identifyEffect(COMPLETE_LIBRARY.catalogue,mixture);if(!actual.ok)return actual;
      const result=raw.type==="serve"?evaluateOrder(COMPLETE_LIBRARY.catalogue,{id:order.id,recipeId:order.recipeId,requestedTotalTicks:order.requestedTotalTicks},mixture):null;
      if(result&&!result.ok)return result;
      const verdict=result?.value??null;
      const record:GeneratedObservation=Object.freeze({orderId:order.id,method:raw.type,mixture,recipeId:actual.value.recipeId,verdict});
      const levels=record.recipeId===null?state.levels:promote(state.levels,record.recipeId,verdict?.orderAccepted?"independent":"observed");
      return evolve(state,{phase:"resolved",levels,records:Object.freeze([...state.records,record]),testRecord:raw.type==="test"?state.records.length:state.testRecord});
    }
    case "discard":{
      if(!action("confirmed")||raw.confirmed!==true||served||state.workbench.mixture.totalTicks===0)
        return blocked("Only an unfinished or tested brew may be cleared.");
      const bench=clearBench(state);return bench.ok?evolve(state,{phase:"measuring",workbench:bench.value}):bench;
    }
    case "next":
      if(!action("confirmed")||raw.confirmed!==true||!served)return blocked("Record this customer's serving before advancing.");
      return moveNext(state,false);
    case "skip":
      if(!action("confirmed")||raw.confirmed!==true||state.phase!=="measuring"||state.workbench.mixture.totalTicks!==0)
        return blocked("Clear the bench before passing an order.");
      return moveNext(state,true);
    default:return blocked("Unknown generated-preview action.");
  }
}
/** No arbitrary serialized stock, outcomes, order IDs, knowledge or quota credit is trusted. */
export function restoreGenerated(raw:unknown,sourceEvents:readonly unknown[]):Result<GeneratedSession>{
  if(!isRecord(raw)||!fields(raw,["version","config","events"])||raw.version!==GENERATED_VERSION||
    !Array.isArray(raw.events)||raw.events.length>MAX_GENERATED_EVENTS)return failure("MALFORMED","Invalid tab trial journal.");
  const initial=build(raw.config,sourceEvents,false);if(!initial.ok)return initial;
  let state=initial.value;
  for(const event of raw.events){const next=advanceGenerated(state,event);if(!next.ok)return next;state=next.value;}
  return success(state);
}
