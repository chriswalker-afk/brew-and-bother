/** PR14: exact, isolated discovery preview. No generated orders, quotas or campaign saves. */
import { COMPLETE_LIBRARY } from "../data/reserved-recipes.ts";
import { LIBRARY_TOOLS } from "../data/recipe-library.ts";
import type { LibraryRecipe } from "../data/recipe-library.ts";
import { evaluateOrder, identifyEffect } from "../domain/catalogue.ts";
import type { OrderVerdict } from "../domain/catalogue.ts";
import { failure, isRecord, success } from "../domain/exact.ts";
import type { Mixture, Result } from "../domain/exact.ts";
import { addWithTool, newWorkbench } from "../domain/equipment.ts";
import type { Workbench } from "../domain/equipment.ts";

export const INITIAL_KNOWN = Object.freeze(["hearing","lightness","moonlight"] as const);
export const JOURNAL_VERSION = 1;
export const MAX_JOURNAL_EVENTS = 2400;
export type DiscoveryLevel = "clue" | "observed" | "independent";
export interface Observation {
  readonly day:number;
  readonly batch:number;
  readonly method:"test"|"serve";
  readonly mixture:Mixture;
  readonly recipeId:string|null;
  readonly verdict:OrderVerdict|null;
}
export interface DiscoveryJournal {
  readonly version:1;
  readonly revision:number;
  readonly day:number;
  readonly batch:number;
  readonly phase:"measuring"|"bottled"|"resolved";
  readonly workbench:Workbench;
  readonly orderId:string;
  readonly levels:Readonly<Record<string,DiscoveryLevel>>;
  readonly noteRead:boolean;
  readonly records:readonly Observation[];
  readonly testRecord:number|null;
}
export interface VisibleRecipe {
  readonly id:string;
  readonly label:string;
  readonly parts:LibraryRecipe["parts"];
  readonly requestedTotal:number;
  readonly level:DiscoveryLevel;
  readonly illustration:string|null;
  readonly description:string|null;
}
function required<T>(result:Result<T>):T{
  if(!result.ok)throw Error(result.error.message);
  return result.value;
}
function freshBench():Workbench{
  return required(newWorkbench("ml",LIBRARY_TOOLS,COMPLETE_LIBRARY.ingredients.map(i=>({ingredientId:i.id,dimensionId:"ml",availableTicks:30}))));
}
export function newJournal():DiscoveryJournal{
  const levels:Record<string,DiscoveryLevel>={};
  for(const id of INITIAL_KNOWN)levels[id]="clue";
  return Object.freeze({version:1,revision:0,day:1,batch:1,phase:"measuring",workbench:freshBench(),orderId:"hearing",levels:Object.freeze(levels),noteRead:false,records:Object.freeze([]),testRecord:null});
}
function recipe(id:string):LibraryRecipe|undefined{return COMPLETE_LIBRARY.recipes.find(r=>r.id===id);}
export function visibleJournal(state:DiscoveryJournal):readonly VisibleRecipe[]{
  return Object.freeze(COMPLETE_LIBRARY.recipes.flatMap(r=>{
    const level=state.levels[r.id];if(!level)return [];
    return [Object.freeze({id:r.id,label:r.label,parts:r.parts,requestedTotal:r.practiceTotal,level,illustration:level==="clue"?null:r.illustration,description:level==="clue"?null:r.description})];
  }));
}
export function unseenCount(state:DiscoveryJournal):number{
  return COMPLETE_LIBRARY.recipes.length-visibleJournal(state).length;
}
export function currentTest(state:DiscoveryJournal):Observation|null{
  return state.testRecord===null?null:state.records[state.testRecord]??null;
}
function fields(raw:Record<string,unknown>,extras:readonly string[]):boolean{
  const keys=["type","revision",...extras];return Object.keys(raw).length===keys.length&&keys.every(k=>Object.hasOwn(raw,k));
}
function evolve(state:DiscoveryJournal,patch:Partial<DiscoveryJournal>):Result<DiscoveryJournal>{
  return success(Object.freeze({...state,...patch,revision:state.revision+1}));
}
function blocked(message:string):Result<DiscoveryJournal>{return failure("INVALID_PHASE",message);}
function promote(levels:DiscoveryJournal["levels"],id:string,level:DiscoveryLevel):DiscoveryJournal["levels"]{
  const current=levels[id];
  const rank={clue:1,observed:2,independent:3};
  if(current&&rank[current]>=rank[level])return levels;
  return Object.freeze({...levels,[id]:level});
}
/** Commands include the exact prior revision; stale clicks, replays and forged payloads fail atomically. */
export function advanceJournal(state:DiscoveryJournal,raw:unknown):Result<DiscoveryJournal>{
  if(!isRecord(raw)||typeof raw.type!=="string"||raw.revision!==state.revision)return blocked("Stale or invalid journal action.");
  if(state.revision>=MAX_JOURNAL_EVENTS)return blocked("This preview journal is full.");
  switch(raw.type){
    case "note":
      if(!fields(raw,["noteId"])||raw.noteId!=="courier-letter"||state.noteRead)return blocked("No unread trusted note.");
      return evolve(state,{noteRead:true,levels:promote(state.levels,"night-vision","clue")});
    case "order":
      if(!fields(raw,["recipeId"])||typeof raw.recipeId!=="string"||!recipe(raw.recipeId)||!Object.hasOwn(state.levels,raw.recipeId)||state.phase!=="measuring"||state.workbench.mixture.totalTicks!==0)return blocked("Choose a known order before measuring.");
      return evolve(state,{orderId:raw.recipeId});
    case "pour":{
      if(!fields(raw,["ingredientId","toolId","ticks"])||state.phase!=="measuring"||
        (raw.toolId!=="dropper"&&raw.toolId!=="scoop")||typeof raw.ticks!=="number"||raw.ticks!==(raw.toolId==="dropper"?1:2))return blocked("Use one labelled whole measure.");
      if(state.workbench.mixture.totalTicks+raw.ticks>30)return blocked("The cauldron holds at most 30 mL.");
      const result=addWithTool(state.workbench,raw.ingredientId,raw.ticks,raw.toolId);
      return result.ok?evolve(state,{workbench:result.value}):result;
    }
    case "bottle":
      if(!fields(raw,[])||state.phase!=="measuring"||state.workbench.mixture.totalTicks===0)return blocked("Bottle a nonempty brew first.");
      return evolve(state,{phase:"bottled"});
    case "test":
    case "serve":{
      if(!fields(raw,["confirmed"])||raw.confirmed!==true||state.phase!=="bottled")return blocked("Confirm a bottled brew before committing.");
      if(raw.type==="test"&&state.testRecord!==null)return blocked("Pip has already tested a potion today.");
      const mixture=state.workbench.mixture;
      const actual=identifyEffect(COMPLETE_LIBRARY.catalogue,mixture);if(!actual.ok)return actual;
      const order=recipe(state.orderId)!;
      const evaluated=raw.type==="serve"?evaluateOrder(COMPLETE_LIBRARY.catalogue,{id:"preview-order",recipeId:order.id,requestedTotalTicks:order.practiceTotal},mixture):null;
      if(evaluated&&!evaluated.ok)return evaluated;
      const verdict=evaluated?.value??null;
      const observation:Observation=Object.freeze({day:state.day,batch:state.batch,method:raw.type,mixture,recipeId:actual.value.recipeId,verdict});
      const levels=observation.recipeId===null?state.levels:promote(state.levels,observation.recipeId,verdict?.orderAccepted?"independent":"observed");
      return evolve(state,{phase:"resolved",levels,records:Object.freeze([...state.records,observation]),testRecord:raw.type==="test"?state.records.length:state.testRecord});
    }
    case "new-batch":
      if(!fields(raw,["confirmed"])||raw.confirmed!==true)return blocked("Confirm the new empty bench.");
      return evolve(state,{phase:"measuring",batch:state.batch+1,workbench:freshBench()});
    case "next-day":
      if(!fields(raw,["confirmed"])||raw.confirmed!==true||
        (state.phase!=="resolved"&&state.workbench.mixture.totalTicks!==0)||
        !state.records.some(o=>o.day===state.day))return blocked("Finish or clear the current trial and record an observation before closing.");
      return evolve(state,{day:state.day+1,batch:state.batch+1,phase:"measuring",workbench:freshBench(),testRecord:null});
    default:return blocked("Unknown journal action.");
  }
}
/** Replay, never trust serialized discovery levels, test credit, quantities or verdicts. */
export function restoreJournal(raw:unknown):Result<DiscoveryJournal>{
  if(!isRecord(raw)||Object.keys(raw).length!==2||raw.version!==JOURNAL_VERSION||!Array.isArray(raw.events)||raw.events.length>MAX_JOURNAL_EVENTS)return failure("MALFORMED","Invalid preview journal.");
  let state=newJournal();
  for(const event of raw.events){
    const next=advanceJournal(state,event);if(!next.ok)return next;state=next.value;
  }
  return success(state);
}
