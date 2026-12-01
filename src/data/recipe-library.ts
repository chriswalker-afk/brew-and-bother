/** PR13. Public reference data only. Reserved campaign recipes are kept in
 * a separate module which is deliberately NOT imported by the browser. */
import { validateCatalogue, validateOrder } from "../domain/catalogue.ts";
import type { Catalogue, RecipeSpec } from "../domain/catalogue.ts";
import { exactShare, failure, isId, isRecord, isTicks, success } from "../domain/exact.ts";
import type { Result, RatioPart } from "../domain/exact.ts";
import { newWorkbench, planAdjustment } from "../domain/equipment.ts";
import type { ToolSpec } from "../domain/equipment.ts";

export interface LibraryIngredient {
  readonly id:string;
  readonly label:string;
  readonly dimensionId:"ml";
  readonly illustration:string;
  readonly symbol:string;
  readonly description:string;
}
export interface LibraryRecipe {
  readonly id:string;
  readonly effectId:string;
  readonly label:string;
  readonly dimensionId:"ml";
  readonly parts:readonly RatioPart[];
  readonly practiceTotal:number;
  readonly illustration:string;
  readonly description:string;
}
export interface RecipeLibrary {
  readonly catalogue:Catalogue;
  readonly ingredients:readonly LibraryIngredient[];
  readonly recipes:readonly LibraryRecipe[];
}
function fields(raw:Record<string,unknown>,names:readonly string[]):boolean{
  return Object.keys(raw).length===names.length&&names.every(n=>Object.hasOwn(raw,n));
}
function label(raw:unknown,max=120):raw is string{
  return typeof raw==="string"&&raw.trim()===raw&&raw.length>0&&raw.length<=max;
}
export const LIBRARY_INGREDIENTS:readonly LibraryIngredient[]=Object.freeze([
  Object.freeze({id:"elephant-breath",label:"Elephant's Breath",dimensionId:"ml",illustration:"ingredient-elephant",symbol:"☁",description:"A lavender cloud of distilled liquid essence."}),
  Object.freeze({id:"echo-jelly",label:"Echo Jelly",dimensionId:"ml",illustration:"ingredient-echo",symbol:"◈",description:"Mint-green liquid jelly that hums softly."}),
  Object.freeze({id:"starfall-syrup",label:"Starfall Syrup",dimensionId:"ml",illustration:"ingredient-starfall",symbol:"✧",description:"Golden syrup flecked with tiny imaginary stars."}),
  Object.freeze({id:"moondew-nectar",label:"Moondew Nectar",dimensionId:"ml",illustration:"ingredient-moondew",symbol:"☾",description:"Silver-gold liquid collected from fictional moonflowers."}),
  Object.freeze({id:"cloud-fluff",label:"Cloud Fluff",dimensionId:"ml",illustration:"ingredient-cloud",symbol:"☁",description:"Distilled liquid Cloud Fluff, already measured in mL, not dry wool."}),
  Object.freeze({id:"bottled-sneeze",label:"Bottled Sneeze",dimensionId:"ml",illustration:"ingredient-sneeze",symbol:"↝",description:"A bottled swirl of blue liquid essence, measured in mL."}),
]);
const parts=(...rows:readonly (readonly [string,number])[]):readonly RatioPart[]=>Object.freeze(rows.map(([ingredientId,parts])=>Object.freeze({ingredientId,parts})));
export const PUBLIC_RECIPE_DEFINITIONS:readonly LibraryRecipe[]=Object.freeze([
  Object.freeze({id:"hearing",effectId:"keen-hearing",label:"Keen Hearing",dimensionId:"ml",parts:parts(["elephant-breath",2],["echo-jelly",3]),practiceTotal:10,illustration:"effect-hearing",description:"Ears unfold like fans: even a crumbling biscuit sounds like thunder."}),
  Object.freeze({id:"twisty",effectId:"silly-ears",label:"Twisty Ears",dimensionId:"ml",parts:parts(["elephant-breath",1],["echo-jelly",1]),practiceTotal:8,illustration:"effect-twisty",description:"Both ears curl into cheerful spirals and dance a tiny jig."}),
  Object.freeze({id:"lightness",effectId:"gentle-flight",label:"Lightness",dimensionId:"ml",parts:parts(["cloud-fluff",3],["bottled-sneeze",1]),practiceTotal:12,illustration:"effect-lightness",description:"The patron floats just above the floor on a small, fluffy cloud."}),
  Object.freeze({id:"moonlight",effectId:"moon-halo",label:"Moonlight Halo",dimensionId:"ml",parts:parts(["starfall-syrup",1],["moondew-nectar",2]),practiceTotal:12,illustration:"effect-moonlight",description:"A crescent of warm moonlight follows the patron's hat."}),
  Object.freeze({id:"clear-speech",effectId:"ribbon-words",label:"Clear Speech",dimensionId:"ml",parts:parts(["echo-jelly",2],["cloud-fluff",1],["bottled-sneeze",1]),practiceTotal:16,illustration:"effect-clear-speech",description:"Words become neat ribbons and tiny speech balloons."}),
  Object.freeze({id:"aurora",effectId:"aurora-cape",label:"Aurora Cape",dimensionId:"ml",parts:parts(["elephant-breath",1],["echo-jelly",2],["starfall-syrup",1],["moondew-nectar",2]),practiceTotal:18,illustration:"effect-aurora",description:"A gentle curtain of coloured lights unfurls behind the patron."}),
]);
export const LIBRARY_TOOLS:readonly ToolSpec[]=Object.freeze([
  Object.freeze({id:"dropper",dimensionId:"ml",incrementTicks:1,allowedIngredientIds:Object.freeze([])}),
  Object.freeze({id:"scoop",dimensionId:"ml",incrementTicks:2,allowedIngredientIds:Object.freeze([])}),
]);

/** Validate presentation as well as chemistry. No extra answer fields or
 * arbitrary asset URLs. Each authored example is exactly reachable in stock. */
export function validateRecipeLibrary(raw:unknown):Result<RecipeLibrary>{
  if(!isRecord(raw)||!fields(raw,["ingredients","recipes"])||!Array.isArray(raw.ingredients)||
     !Array.isArray(raw.recipes)||raw.ingredients.length<2||raw.ingredients.length>24||
     raw.recipes.length<1||raw.recipes.length>24)return failure("MALFORMED","Invalid recipe library.");
  const ingredients:LibraryIngredient[]=[],recipes:LibraryRecipe[]=[];
  const art=new Set<string>(),ingredientLabels=new Set<string>(),effectLabels=new Set<string>(),effects=new Set<string>();
  for(const item of raw.ingredients){
    if(!isRecord(item)||!fields(item,["id","label","dimensionId","illustration","symbol","description"])||
       !isId(item.id)||!label(item.label)||item.dimensionId!=="ml"||!isId(item.illustration)||
       !item.illustration.startsWith("ingredient-")||!label(item.symbol,8)||!label(item.description,200))
      return failure("MALFORMED","Invalid labelled liquid ingredient.");
    if(art.has(item.illustration)||ingredientLabels.has(item.label.toLowerCase()))
      return failure("DUPLICATE_ID","Duplicate ingredient presentation.");
    art.add(item.illustration);ingredientLabels.add(item.label.toLowerCase());
    ingredients.push(Object.freeze({id:item.id,label:item.label,dimensionId:"ml",illustration:item.illustration,symbol:item.symbol,description:item.description}));
  }
  for(const item of raw.recipes){
    if(!isRecord(item)||!fields(item,["id","effectId","label","dimensionId","parts","practiceTotal","illustration","description"])||
       !isId(item.id)||!isId(item.effectId)||!label(item.label)||item.dimensionId!=="ml"||
       !isId(item.illustration)||!item.illustration.startsWith("effect-")||!label(item.description,200)||
       !isTicks(item.practiceTotal,false)||item.practiceTotal>30||!Array.isArray(item.parts)||
       item.parts.length<2||item.parts.length>4||item.parts.some((p:unknown)=>!isRecord(p)||!fields(p,["ingredientId","parts"])||
         !isId(p.ingredientId)||!isTicks(p.parts,false)||p.parts>20))
      return failure("MALFORMED","Invalid illustrated recipe definition.");
    if(art.has(item.illustration)||effectLabels.has(item.label.toLowerCase())||effects.has(item.effectId))
      return failure("DUPLICATE_ID","Each recipe needs a unique named effect and illustration.");
    art.add(item.illustration);effectLabels.add(item.label.toLowerCase());effects.add(item.effectId);
    recipes.push(Object.freeze({id:item.id,effectId:item.effectId,label:item.label,dimensionId:"ml",
      parts:Object.freeze(item.parts.map((p:RatioPart)=>Object.freeze({ingredientId:p.ingredientId,parts:p.parts}))),
      practiceTotal:item.practiceTotal,illustration:item.illustration,description:item.description}));
  }
  const catalogue=validateCatalogue({
    dimensions:[{id:"ml",label:"Liquid essence",baseUnit:"mL"}],
    ingredients:ingredients.map(({id,label,dimensionId})=>({id,label,dimensionId})),
    effects:recipes.map(({effectId,label})=>({id:effectId,label})),
    recipes:recipes.map(({id,effectId,dimensionId,parts})=>({id,effectId,dimensionId,parts})),
  });
  if(!catalogue.ok)return catalogue;
  const normalized:LibraryRecipe[]=[];
  for(const recipe of recipes){
    const canonical=catalogue.value.recipes.find(r=>r.id===recipe.id)!;
    const order=validateOrder(catalogue.value,{id:"reference-"+recipe.id,recipeId:recipe.id,requestedTotalTicks:recipe.practiceTotal});
    if(!order.ok)return order;
    const target=exactShare(canonical.ratio,recipe.practiceTotal);if(!target.ok)return target;
    const bench=newWorkbench("ml",LIBRARY_TOOLS,canonical.parts.map(p=>({ingredientId:p.ingredientId,dimensionId:"ml",availableTicks:20})),[]);
    if(!bench.ok)return bench;
    const reachable=planAdjustment(bench.value,target.value);if(!reachable.ok)return reachable;
    normalized.push(Object.freeze({...recipe,parts:canonical.parts}));
  }
  return success(Object.freeze({catalogue:catalogue.value,ingredients:Object.freeze(ingredients),recipes:Object.freeze(normalized)}));
}
function required<T>(r:Result<T>):T{
  if(!r.ok)throw Error("Invalid shared recipe catalogue: "+r.error.message);
  return r.value;
}
export const PUBLIC_LIBRARY=required(validateRecipeLibrary({ingredients:LIBRARY_INGREDIENTS,recipes:PUBLIC_RECIPE_DEFINITIONS}));
export function knownPracticeRecipe(id:unknown):LibraryRecipe|undefined{
  return typeof id==="string"?PUBLIC_LIBRARY.recipes.find(r=>r.id===id):undefined;
}
export function publicIngredient(id:string):LibraryIngredient|undefined{
  return PUBLIC_LIBRARY.ingredients.find(i=>i.id===id);
}
export function publicRecipePages(partCount:0|2|3|4=0):readonly LibraryRecipe[]{
  return Object.freeze(PUBLIC_LIBRARY.recipes.filter(r=>partCount===0||r.parts.length===partCount));
}
/** Future discovery can use a supplied allowlist without exposing all records.
 * This is a pure visibility projection, NOT journal state or an unlock operation. */
export function visibleRecipePages(library:RecipeLibrary,knownIds:readonly string[]):readonly LibraryRecipe[]{
  const known=new Set(knownIds);
  return Object.freeze(library.recipes.filter(r=>known.has(r.id)));
}
/** Only public compatible recipes can affect a practice bench. Academy
 * chemistry remains in its existing encounter-local catalogue. */
export function practiceCatalogue(id:string):Result<Catalogue>{
  const selected=knownPracticeRecipe(id);
  if(!selected)return failure("UNKNOWN_REFERENCE","Choose a known practice recipe.");
  const ids=new Set(selected.parts.map(p=>p.ingredientId));
  const recipes:readonly RecipeSpec[]=PUBLIC_LIBRARY.catalogue.recipes.filter(r=>r.parts.every(p=>ids.has(p.ingredientId)));
  const effects=new Set(recipes.map(r=>r.effectId));
  return validateCatalogue({
    dimensions:PUBLIC_LIBRARY.catalogue.dimensions,
    ingredients:PUBLIC_LIBRARY.catalogue.ingredients.filter(i=>ids.has(i.id)),
    effects:PUBLIC_LIBRARY.catalogue.effects.filter(e=>effects.has(e.id)),
    recipes:recipes.map(({id,effectId,dimensionId,parts})=>({id,effectId,dimensionId,parts})),
  });
}
