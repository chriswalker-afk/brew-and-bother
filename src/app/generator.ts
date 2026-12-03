/** PR15 deterministic raw-liquid generated-day planner. No DOM or save state. */
import { COMPLETE_LIBRARY } from "../data/reserved-recipes.ts";
import { LIBRARY_TOOLS } from "../data/recipe-library.ts";
import { exactShare, failure, isRecord, sameMixture, success } from "../domain/exact.ts";
import type { Mixture, Result } from "../domain/exact.ts";
import { addWithTool, createWorkbench, newWorkbench, planAdjustment } from "../domain/equipment.ts";
import type { StockEntry, ToolSpec, Workbench } from "../domain/equipment.ts";
import { evaluateOrder } from "../domain/catalogue.ts";
import type { Order } from "../domain/catalogue.ts";

export const GENERATOR_VERSION=1;
export const MAX_VOLUME=30;
export const SEARCH_LIMIT=300;
export const INGREDIENT_IDS=Object.freeze(COMPLETE_LIBRARY.ingredients.map(i=>i.id));
export interface DayProfile { readonly count:number; readonly quota:number; readonly maxParts:number; }
export function profile(day:number):DayProfile {
  return Object.freeze(day<=3?{count:5,quota:3,maxParts:2}:day<=6?{count:6,quota:4,maxParts:3}:day<=9?{count:7,quota:4,maxParts:3}:{count:8,quota:5,maxParts:4});
}
export interface GenerationInput {
  readonly version:1;
  readonly seed:number;
  readonly day:number;
  readonly revision:number;
  readonly knownIds:readonly string[];
  readonly tools:readonly ToolSpec[];
  readonly stock:readonly StockEntry[];
}
export interface GeneratedOrder extends Order {
  readonly patron:string;
  readonly request:string;
  readonly route:"quota"|"surplus";
}
export interface GeneratedDay {
  readonly input:GenerationInput;
  readonly quota:number;
  readonly orders:readonly GeneratedOrder[];
  readonly fallback:boolean;
}
export interface Measure { readonly ingredientId:string; readonly toolId:string; readonly ticks:number; }
interface Candidate {
  readonly recipeId:string;
  readonly total:number;
  readonly target:Mixture;
  readonly measures:readonly Measure[];
}
const PATRONS=Object.freeze(["Moss the courier","Fern the librarian","Bramble the baker","Tansy the gardener","Wren the tailor","Clover the cobbler","Rowan the painter","Pipkin the clockmaker","Juniper the musician","Hazel the florist"]);
const REQUESTS=Object.freeze(["A little magic for a busy afternoon, please.","One bottle, carefully measured!","I have an odd little errand today.","A precise potion would be splendid.","I brought my favourite empty bottle."]);
function fields(raw:Record<string,unknown>,keys:readonly string[]):boolean{
  return Object.keys(raw).length===keys.length&&keys.every(k=>Object.hasOwn(raw,k));
}
function integer(raw:unknown,min:number,max:number):raw is number{
  return typeof raw==="number"&&Number.isSafeInteger(raw)&&raw>=min&&raw<=max;
}
/** Explicit trusted known-ID snapshot. Callers must derive it from validated discovery state. */
export function validateGenerationInput(raw:unknown):Result<GenerationInput>{
  if(!isRecord(raw)||!fields(raw,["version","seed","day","revision","knownIds","tools","stock"])||
    raw.version!==GENERATOR_VERSION||!integer(raw.seed,0,0xffffffff)||!integer(raw.day,1,12)||!integer(raw.revision,0,2400)||
    !Array.isArray(raw.knownIds)||raw.knownIds.length===0||raw.knownIds.length>COMPLETE_LIBRARY.recipes.length||
    raw.knownIds.some((id:unknown)=>typeof id!=="string"||!COMPLETE_LIBRARY.recipes.some(r=>r.id===id))||
    new Set(raw.knownIds).size!==raw.knownIds.length||!Array.isArray(raw.tools)||raw.tools.length===0||raw.tools.length>6||
    !Array.isArray(raw.stock)||raw.stock.length!==INGREDIENT_IDS.length)return failure("MALFORMED","Invalid generated-day seed, profile, equipment or knowledge snapshot.");
  const empty=newWorkbench("ml",raw.tools as ToolSpec[],raw.stock as StockEntry[]);
  if(!empty.ok)return empty;
  if(empty.value.tools.some(t=>t.incrementTicks>MAX_VOLUME||t.allowedIngredientIds.some(id=>!INGREDIENT_IDS.includes(id)))||
    empty.value.stock.some(s=>!INGREDIENT_IDS.includes(s.ingredientId)||s.availableTicks>240))
    return failure("MALFORMED","Unsupported ingredient, stock bound or measuring increment.");
  const selected=new Set(raw.knownIds as string[]);
  const known=Object.freeze(COMPLETE_LIBRARY.recipes.filter(r=>selected.has(r.id)).map(r=>r.id));
  return success(Object.freeze({version:1,seed:raw.seed,day:raw.day,revision:raw.revision,knownIds:known,tools:empty.value.tools,stock:empty.value.stock}));
}
/** Mulberry32, version 1; seeded once, no rendering-time randomness. */
function rng(seed:number,day:number):()=>number{
  let s=(seed^Math.imul(day,0x9e3779b9))>>>0;
  return ()=>{s=(s+0x6d2b79f5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
function shuffle<T>(rows:readonly T[],random:()=>number):T[]{
  const result=[...rows];
  for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j]!,result[i]!];}
  return result;
}
function candidate(bench:Workbench,recipeId:string,total:number):Candidate|null{
  const recipe=COMPLETE_LIBRARY.catalogue.recipes.find(r=>r.id===recipeId);
  if(!recipe||total>MAX_VOLUME)return null;
  const target=exactShare(recipe.ratio,total);if(!target.ok)return null;
  const plan=planAdjustment(bench,target.value);if(!plan.ok)return null;
  const measures:Measure[]=[];
  for(const step of plan.value.steps){
    const tool=bench.tools.find(t=>t.id===step.toolId)!;
    for(let n=0;n<step.quantityTicks;n+=tool.incrementTicks)measures.push(Object.freeze({ingredientId:step.ingredientId,toolId:tool.id,ticks:tool.incrementTicks}));
  }
  return Object.freeze({recipeId,total,target:target.value,measures:Object.freeze(measures)});
}
/** A witness is constructed only for validation; generated day contains no trace or answers. */
export function proveOrder(bench:Workbench,order:Order):Result<Readonly<{bench:Workbench;measures:readonly Measure[]}>>{
  const initial=createWorkbench(bench);
  if(!initial.ok)return initial;
  if(initial.value.mixture.totalTicks!==0||initial.value.bottles.length!==0)return failure("INVALID_PHASE","A generated fresh order requires an empty raw-liquid bench.");
  const c=candidate(initial.value,order.recipeId,order.requestedTotalTicks);
  if(!c)return failure("UNATTAINABLE","No exact legal tool-and-stock route for this order.");
  let b=initial.value;
  for(const m of c.measures){const step=addWithTool(b,m.ingredientId,m.ticks,m.toolId);if(!step.ok)return step;b=step.value;}
  const verdict=evaluateOrder(COMPLETE_LIBRARY.catalogue,{id:order.id,recipeId:order.recipeId,requestedTotalTicks:order.requestedTotalTicks},b.mixture);
  if(!verdict.ok)return verdict;
  if(!verdict.value.orderAccepted||!sameMixture(b.mixture,c.target))return failure("UNATTAINABLE","Constructive witness did not match the exact order.");
  return success(Object.freeze({bench:b,measures:c.measures}));
}
function budget(c:Candidate,stock:readonly number[]):number[]|null{
  const next=[...stock];
  for(const part of c.target.components){const i=INGREDIENT_IDS.indexOf(part.ingredientId);if(i<0||next[i]!<part.ticks)return null;next[i]=next[i]!-part.ticks;}
  return next;
}
/** Bounded deterministic search, with no quota reduction. Prefer a full route; if
 * only quota fits, surplus orders remain individually feasible at the initial shelf. */
function route(pool:readonly Candidate[],input:GenerationInput,count:number):Candidate[]|null{
  const initial=INGREDIENT_IDS.map(id=>input.stock.find(s=>s.ingredientId===id)!.availableTicks);
  let visits=0;
  function search(stock:readonly number[],chosen:Candidate[]):Candidate[]|null{
    if(chosen.length===count)return chosen;
    for(let j=0;j<pool.length;j++){
      const c=pool[(j+chosen.length)%pool.length]!;
      if(++visits>SEARCH_LIMIT)return null;
      const next=budget(c,stock);if(!next)continue;
      const found=search(next,[...chosen,c]);if(found)return found;
    }
    return null;
  }
  return search(initial,[]);
}
export function generateDay(raw:unknown):Result<GeneratedDay>{
  const valid=validateGenerationInput(raw);if(!valid.ok)return valid;
  const input=valid.value,p=profile(input.day),random=rng(input.seed,input.day);
  const initial=newWorkbench("ml",input.tools,input.stock);if(!initial.ok)return initial;
  const primary:Candidate[]=[],authored:Candidate[]=[];
  for(const recipe of COMPLETE_LIBRARY.recipes){
    if(!input.knownIds.includes(recipe.id)||recipe.parts.length>p.maxParts)continue;
    const sum=recipe.parts.reduce((n,x)=>n+x.parts,0);
    for(let scale=2;scale<=4;scale++){
      const total=sum*scale;if(total===recipe.practiceTotal)continue;
      const c=candidate(initial.value,recipe.id,total);if(c)primary.push(c);
    }
    const c=candidate(initial.value,recipe.id,recipe.practiceTotal);if(c)authored.push(c);
  }
  const ranked=shuffle(primary,random);
  // Rotate candidate ordering by position for variety while retaining bounded search.
  let pool=ranked,selected=route(pool,input,p.count),fallback=false;
  if(!selected)selected=route(pool,input,p.quota);
  if(!selected){fallback=true;pool=authored;selected=route(pool,input,p.count)??route(pool,input,p.quota);}
  if(!selected||pool.length===0)return failure("UNATTAINABLE","No validated route meets this profile's unchanged quota with the known recipes, tools and shelf.");
  const chosen=[...selected];
  while(chosen.length<p.count)chosen.push(pool[chosen.length%pool.length]!);
  const patrons=shuffle(PATRONS,random);
  const orders:GeneratedOrder[]=chosen.map((c,i)=>Object.freeze({id:"day-"+input.day+"-order-"+(i+1),recipeId:c.recipeId,requestedTotalTicks:c.total,patron:patrons[i]!,request:REQUESTS[Math.floor(random()*REQUESTS.length)]!,route:i<p.quota?"quota":"surplus"}));
  let bench=initial.value;
  for(let i=0;i<orders.length;i++){
    const individually=proveOrder(initial.value,orders[i]!);if(!individually.ok)return individually;
    if(i<selected.length){
      const proof=proveOrder(bench,orders[i]!);if(!proof.ok)return proof;
      const fresh=newWorkbench("ml",input.tools,proof.value.bench.stock);if(!fresh.ok)return fresh;bench=fresh.value;
    }
  }
  return success(Object.freeze({input,quota:p.quota,orders:Object.freeze(orders),fallback}));
}
/** UI presets use only fresh measuring. Limited shelf deliberately exercises the validated fallback. */
export type ShelfPreset="standard"|"limited"|"empty";
export function previewInput(seed:number,day:number,revision:number,knownIds:readonly string[],preset:ShelfPreset):GenerationInput{
  const quota=profile(day).quota;
  const restricted:readonly ToolSpec[]=[{id:"scoop",dimensionId:"ml",incrementTicks:2,allowedIngredientIds:[]},{id:"press",dimensionId:"ml",incrementTicks:3,allowedIngredientIds:[]}];
  const tools=preset==="limited"?restricted.slice(0,1):day>=7?restricted:LIBRARY_TOOLS;
  const stock=INGREDIENT_IDS.map(ingredientId=>({ingredientId,dimensionId:"ml",availableTicks:preset==="empty"?0:preset==="limited"?(ingredientId==="elephant-breath"?4*quota:ingredientId==="echo-jelly"?6*quota:0):90}));
  return {version:1,seed,day,revision,knownIds,tools,stock};
}
