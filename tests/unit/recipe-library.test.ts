import test from "node:test";
import assert from "node:assert/strict";
import { existsSync,readFileSync } from "node:fs";
import { PUBLIC_LIBRARY, PUBLIC_RECIPE_DEFINITIONS, LIBRARY_INGREDIENTS, LIBRARY_TOOLS,
  knownPracticeRecipe, publicRecipePages, publicIngredient, visibleRecipePages, practiceCatalogue, validateRecipeLibrary } from "../../src/data/recipe-library.ts";
import { COMPLETE_LIBRARY, RESERVED_RECIPE_DEFINITIONS } from "../../src/data/reserved-recipes.ts";
import { createMixture, exactShare, sameMixture } from "../../src/domain/exact.ts";
import type { Result } from "../../src/domain/exact.ts";
import { evaluateOrder, identifyEffect, validateOrder } from "../../src/domain/catalogue.ts";
import { newWorkbench,addWithTool } from "../../src/domain/equipment.ts";
import { startPractice,startRecipePractice,selectIngredient,selectTool,selectUses,pourMeasure,bottleBrew,serveBrew,skipReaction,requestReset,confirmReset } from "../../src/app/brew-session.ts";
import type { BrewSession } from "../../src/app/brew-session.ts";
import { academyBrewConfig,newAcademyProgress,recordAcademyResult } from "../../src/app/academy.ts";
import { ALL_ACADEMY_ENCOUNTERS } from "../../src/data/academy.ts";
import { practiceRecipeFromHash,practiceRecipeHref,sceneFromHash } from "../../src/app/preview.ts";

function val<T>(r:Result<T>):T{if(!r.ok)throw Error(r.error.code+": "+r.error.message);return r.value;}
function reject<T>(r:Result<T>,code?:string):void{assert.equal(r.ok,false);if(!r.ok&&code)assert.equal(r.error.code,code);}
const A="elephant-breath",B="echo-jelly",C="starfall-syrup",D="moondew-nectar",E="cloud-fluff",F="bottled-sneeze";
const witnesses:readonly {id:string;effect:string;total:number;amounts:readonly (readonly [string,number])[]}[]=Object.freeze([
  {id:"hearing",effect:"keen-hearing",total:10,amounts:[[A,4],[B,6]]},
  {id:"twisty",effect:"silly-ears",total:8,amounts:[[A,4],[B,4]]},
  {id:"lightness",effect:"gentle-flight",total:12,amounts:[[E,9],[F,3]]},
  {id:"moonlight",effect:"moon-halo",total:12,amounts:[[C,4],[D,8]]},
  {id:"clear-speech",effect:"ribbon-words",total:16,amounts:[[B,8],[E,4],[F,4]]},
  {id:"aurora",effect:"aurora-cape",total:18,amounts:[[A,3],[B,6],[C,3],[D,6]]},
  {id:"night-vision",effect:"lantern-eyes",total:18,amounts:[[D,3],[C,6],[A,9]]},
  {id:"great-memory",effect:"floating-notes",total:18,amounts:[[B,9],[D,6],[E,3]]},
  {id:"rainmaker",effect:"pocket-rain",total:18,amounts:[[E,6],[F,9],[C,3]]},
  {id:"luck",effect:"clover-shower",total:24,amounts:[[F,4],[D,8],[E,4],[B,8]]},
]);
function measure(state:BrewSession,id:string,ticks:number,dropOnly=false):BrewSession{
  let remaining=ticks;
  while(remaining>0){
    const increment=dropOnly||remaining===1?1:2;
    const uses=Math.min(5,Math.floor(remaining/increment));
    state=val(pourMeasure(val(selectUses(val(selectTool(val(selectIngredient(state,id)),increment===1?"dropper":"scoop")),uses))));
    remaining-=increment*uses;
  }
  return state;
}
function serve(state:BrewSession):BrewSession{return val(serveBrew(val(bottleBrew(state))));}
function input(){return JSON.parse(JSON.stringify({ingredients:LIBRARY_INGREDIENTS,recipes:PUBLIC_RECIPE_DEFINITIONS})) as {
  ingredients:{id:string;label:string;dimensionId:string;illustration:string;symbol:string;description:string}[];
  recipes:{id:string;effectId:string;label:string;dimensionId:string;parts:{ingredientId:string;parts:number}[];practiceTotal:number;illustration:string;description:string}[];
};}
test("shared library has ten distinct canonical named effects, six public and four reserved, and six liquid ingredients",()=>{
  assert.equal(COMPLETE_LIBRARY.recipes.length,10);
  assert.equal(PUBLIC_LIBRARY.recipes.length,6);
  assert.equal(RESERVED_RECIPE_DEFINITIONS.length,4);
  assert.equal(COMPLETE_LIBRARY.ingredients.length,6);
  assert.deepEqual(publicRecipePages().map(r=>r.id),witnesses.slice(0,6).map(w=>w.id));
  assert.deepEqual([2,3,4].map(n=>COMPLETE_LIBRARY.recipes.filter(r=>r.parts.length===n).length),[4,4,2]);
  assert.equal(new Set(COMPLETE_LIBRARY.catalogue.recipes.map(r=>r.ratio.key)).size,10);
  assert.equal(new Set(COMPLETE_LIBRARY.recipes.map(r=>r.effectId)).size,10);
  assert.equal(new Set(COMPLETE_LIBRARY.recipes.map(r=>r.illustration)).size,10);
  assert.ok(Object.isFrozen(PUBLIC_LIBRARY)&&Object.isFrozen(PUBLIC_LIBRARY.recipes)&&Object.isFrozen(PUBLIC_LIBRARY.recipes[0]!.parts));
  assert.match(publicIngredient(E)!.description,/Distilled liquid/);
});
test("all ten independent witness compositions identify the exact stable recipe, scaled and permuted",()=>{
  for(const w of witnesses){
    const spec=COMPLETE_LIBRARY.recipes.find(r=>r.id===w.id)!;
    const recipe=COMPLETE_LIBRARY.catalogue.recipes.find(r=>r.id===w.id)!;
    const target=val(createMixture("ml",w.amounts.map(([ingredientId,ticks])=>({ingredientId,ticks}))));
    assert.equal(target.totalTicks,w.total);
    assert.equal(spec.practiceTotal,w.total);
    assert.ok(sameMixture(target,val(exactShare(recipe.ratio,w.total))));
    let bench=val(newWorkbench("ml",LIBRARY_TOOLS,w.amounts.map(([ingredientId])=>({ingredientId,dimensionId:"ml",availableTicks:20})),[]));
    for(const [id,ticks] of w.amounts)bench=val(addWithTool(bench,id,ticks,"dropper"));
    assert.ok(sameMixture(bench.mixture,target));
    const order=val(validateOrder(COMPLETE_LIBRARY.catalogue,{id:"order-"+w.id,recipeId:w.id,requestedTotalTicks:w.total}));
    assert.equal(val(evaluateOrder(COMPLETE_LIBRARY.catalogue,order,bench.mixture)).reason,"success");
    const scaled=val(createMixture("ml",[...w.amounts].reverse().map(([ingredientId,ticks])=>({ingredientId,ticks:2*ticks}))));
    assert.deepEqual(val(identifyEffect(COMPLETE_LIBRARY.catalogue,scaled)),{recipeId:w.id,effectId:w.effect});
    assert.equal(val(evaluateOrder(COMPLETE_LIBRARY.catalogue,order,scaled)).reason,"wrong-volume");
  }
});
for(const w of witnesses.slice(0,6)){
  test("public recipe practice exact physical routes, repeatable independent order: "+w.id,()=>{
    const initial=startRecipePractice(w.id);
    assert.equal(initial.config.mode,"practice");
    assert.equal(initial.config.order.requestedTotalTicks,w.total);
    assert.equal(initial.config.order.recipeId,w.id);
    assert.equal(initial.workbench.stock.length,w.amounts.length);
    assert.equal(initial.workbench.mixture.totalTicks,0);
    assert.deepEqual(initial.config.catalogue.ingredients.map(i=>i.id).sort(),w.amounts.map(([id])=>id).sort());
    for(const dropOnly of [false,true]){
      let state=initial;
      for(const [id,ticks] of [...w.amounts].reverse())state=measure(state,id,ticks,dropOnly);
      const result=serve(state);
      assert.equal(result.verdict?.reason,"success");
      assert.equal(result.verdict?.effectId,w.effect);
      assert.equal(result.servedCount,1);
      reject(serveBrew(result),"INVALID_PHASE");
      const skip=val(skipReaction(result));
      assert.equal(skip.verdict,result.verdict);
      assert.equal(skip.bottled,result.bottled);
      assert.equal(skip.servedCount,1);
      const reset=val(confirmReset(val(requestReset(result))));
      assert.equal(reset.config.order.recipeId,w.id);
      assert.equal(reset.workbench.mixture.totalTicks,0);
      assert.equal(reset.reactionSkipped,false);
      assert.equal(reset.workbench.stock.length,w.amounts.length);
      reject(recordAcademyResult(newAcademyProgress(),result),"INVALID_PHASE");
    }
    assert.equal(initial.workbench.mixture.totalTicks,0);
  });
}
test("strict library rejects malformed fields, incompatible units, missing assets, duplicates and ambiguous canonical ratios",()=>{
  const s=input();
  reject(validateRecipeLibrary({...s,hidden:[1]}),"MALFORMED");
  const wrong=input();wrong.ingredients[0]!.dimensionId="grams";reject(validateRecipeLibrary(wrong),"MALFORMED");
  const missing=input();missing.recipes[0]!.parts[0]!.ingredientId="missing";reject(validateRecipeLibrary(missing),"UNKNOWN_REFERENCE");
  const bad=input();bad.recipes[0]!.parts[0]!.parts=0;reject(validateRecipeLibrary(bad),"MALFORMED");
  const frac=input();frac.recipes[0]!.practiceTotal=2.5;reject(validateRecipeLibrary(frac),"MALFORMED");
  const extra=input();Object.assign(extra.recipes[0]!,{solution:[4,6]});reject(validateRecipeLibrary(extra),"MALFORMED");
  const art=input();art.recipes[0]!.illustration="../remote";reject(validateRecipeLibrary(art),"MALFORMED");
  const dupArt=input();dupArt.recipes[0]!.illustration=dupArt.recipes[1]!.illustration;reject(validateRecipeLibrary(dupArt),"DUPLICATE_ID");
  const dupEffect=input();dupEffect.recipes[0]!.effectId=dupEffect.recipes[1]!.effectId;reject(validateRecipeLibrary(dupEffect),"DUPLICATE_ID");
  const ratio=input();ratio.recipes[1]!.parts=[{ingredientId:B,parts:6},{ingredientId:A,parts:4}];ratio.recipes[1]!.practiceTotal=10;reject(validateRecipeLibrary(ratio),"AMBIGUOUS_RECIPE");
  const repeated=input();repeated.recipes[0]!.parts[1]!.ingredientId=A;reject(validateRecipeLibrary(repeated),"DUPLICATE_ID");
  const badTotal=input();badTotal.recipes[0]!.practiceTotal=11;reject(validateRecipeLibrary(badTotal));
  const unavailable=input();unavailable.recipes[0]!.parts=[{ingredientId:A,parts:1},{ingredientId:B,parts:14}];unavailable.recipes[0]!.practiceTotal=30;reject(validateRecipeLibrary(unavailable),"INSUFFICIENT_STOCK");
});
test("public filtering and future explicit visibility projection reveal no reserved or unknown recipes by default",()=>{
  assert.deepEqual(publicRecipePages(2).map(r=>r.id),["hearing","twisty","lightness","moonlight"]);
  assert.deepEqual(publicRecipePages(3).map(r=>r.id),["clear-speech"]);
  assert.deepEqual(publicRecipePages(4).map(r=>r.id),["aurora"]);
  assert.deepEqual(visibleRecipePages(COMPLETE_LIBRARY,[]),[]);
  assert.deepEqual(visibleRecipePages(COMPLETE_LIBRARY,["hearing","hearing","unknown"]).map(r=>r.id),["hearing"]);
  for(const spec of RESERVED_RECIPE_DEFINITIONS){
    assert.equal(knownPracticeRecipe(spec.id),undefined);
    reject(practiceCatalogue(spec.id),"UNKNOWN_REFERENCE");
    assert.throws(()=>startRecipePractice(spec.id));
    assert.equal(practiceRecipeFromHash("#practice/"+spec.id),null);
    assert.equal(sceneFromHash("#practice/"+spec.id),"book");
  }
  assert.equal(visibleRecipePages(COMPLETE_LIBRARY,["night-vision"])[0]?.id,"night-vision");
  for(const r of PUBLIC_LIBRARY.recipes){
    assert.equal(practiceRecipeFromHash(practiceRecipeHref(r.id)),r.id);
    assert.ok(val(practiceCatalogue(r.id)).recipes.every(x=>knownPracticeRecipe(x.id)));
  }
});
test("classic practice chemistry and all 63 authored Academy catalogues remain isolated",()=>{
  assert.deepEqual(startPractice().config.catalogue.recipes.map(r=>r.id),["hearing","twisty"]);
  assert.equal(ALL_ACADEMY_ENCOUNTERS.length,63);
  for(const spec of ALL_ACADEMY_ENCOUNTERS){
    const config=academyBrewConfig(spec);
    assert.equal(config.catalogue.recipes.length,2);
    assert.equal(config.catalogue.recipes[0]!.id,"recipe-"+spec.id);
    assert.equal(config.catalogue.recipes[1]!.id,"alternative");
    assert.ok(config.catalogue.ingredients.every(i=>[A,B,C,D].includes(i.id)));
    assert.ok(!config.catalogue.effects.some(e=>COMPLETE_LIBRARY.recipes.some(r=>r.effectId===e.id)));
  }
});
test("new practice retains alternate, wrong-volume, unknown effect, and atomic capacity distinctions",()=>{
  const start=startRecipePractice("aurora");
  const alternate=serve(measure(measure(start,A,4),B,6));
  assert.equal(alternate.verdict?.reason,"alternate-effect");
  assert.equal(alternate.verdict?.effectId,"keen-hearing");
  let half=startRecipePractice("lightness");half=measure(half,E,3);half=measure(half,F,1);
  const wrong=serve(half);assert.equal(wrong.verdict?.reason,"wrong-volume");assert.equal(wrong.verdict?.effectId,"gentle-flight");
  const unknown=serve(measure(startRecipePractice("moonlight"),C,1));
  assert.equal(unknown.verdict?.reason,"unknown-effect");assert.equal(unknown.verdict?.effectId,null);
  let filled=measure(measure(start,A,20),B,10);
  filled=val(selectTool(val(selectIngredient(filled,B)),"dropper"));
  const before=JSON.stringify(filled.workbench);
  reject(pourMeasure(filled),"UNATTAINABLE");assert.equal(JSON.stringify(filled.workbench),before);
});
test("each unique authored ingredient and effect SVG exists, reserved assets are not public",()=>{
  const all=[...PUBLIC_LIBRARY.ingredients,...PUBLIC_LIBRARY.recipes];
  for(const entry of all){
    const path="public/art/"+entry.illustration+".svg";
    assert.ok(existsSync(path));assert.match(readFileSync(path,"utf8"),/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  }
  for(const entry of RESERVED_RECIPE_DEFINITIONS){
    assert.ok(existsSync("assets/reserved-recipes/"+entry.illustration+".svg"));
    assert.equal(existsSync("public/art/"+entry.illustration+".svg"),false);
  }
  assert.ok(existsSync("public/art/recipe-tome.svg")&&existsSync("public/art/effect-unknown.svg"));
});
