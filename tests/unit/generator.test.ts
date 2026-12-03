import test from "node:test";
import assert from "node:assert/strict";
import { generateDay, previewInput, profile, proveOrder, validateGenerationInput } from "../../src/app/generator.ts";
import type { GenerationInput } from "../../src/app/generator.ts";
import { acceptedCount, advanceGenerated, currentGeneratedOrder, currentGeneratedTest, restoreGenerated, startGeneratedPreview, visibleGeneratedRecipes } from "../../src/app/generated-session.ts";
import type { GeneratedSession, PreviewConfig } from "../../src/app/generated-session.ts";
import { newJournal, visibleJournal } from "../../src/app/discovery.ts";
import { COMPLETE_LIBRARY } from "../../src/data/reserved-recipes.ts";
import { addWithTool, newWorkbench } from "../../src/domain/equipment.ts";
import type { Workbench } from "../../src/domain/equipment.ts";
import { exactShare, sameMixture } from "../../src/domain/exact.ts";
import type { Result } from "../../src/domain/exact.ts";
import { evaluateOrder } from "../../src/domain/catalogue.ts";
import type { Order } from "../../src/domain/catalogue.ts";

function ok<T>(r:Result<T>):T{if(!r.ok)throw Error(r.error.code+": "+r.error.message);return r.value;}
const initial=visibleJournal(newJournal()).map(r=>r.id);
const all=COMPLETE_LIBRARY.recipes.map(r=>r.id);
const clue={type:"note",revision:0,noteId:"courier-letter"};
const config:PreviewConfig={seed:19,day:1,preset:"standard",sourceRevision:0};
function orderOnly(o:Order):Order{return {id:o.id,recipeId:o.recipeId,requestedTotalTicks:o.requestedTotalTicks};}
function bench(input:GenerationInput):Workbench{return ok(newWorkbench("ml",input.tools,input.stock));}
function proveAndReplay(b:Workbench,o:Order):Workbench{
  const proof=ok(proveOrder(b,o));let replay=b;
  for(const m of proof.measures){
    const tool=replay.tools.find(t=>t.id===m.toolId)!;
    assert.equal(m.ticks,tool.incrementTicks);
    replay=ok(addWithTool(replay,m.ingredientId,m.ticks,m.toolId));
  }
  assert.deepEqual(replay,proof.bench);
  assert.equal(replay.mixture.totalTicks,o.requestedTotalTicks);
  const r=COMPLETE_LIBRARY.catalogue.recipes.find(x=>x.id===o.recipeId)!;
  assert.ok(sameMixture(replay.mixture,ok(exactShare(r.ratio,o.requestedTotalTicks))));
  assert.equal(ok(evaluateOrder(COMPLETE_LIBRARY.catalogue,orderOnly(o),replay.mixture)).orderAccepted,true);
  for(const before of b.stock){
    const after=replay.stock.find(x=>x.ingredientId===before.ingredientId)!;
    const used=replay.mixture.components.find(x=>x.ingredientId===before.ingredientId)?.ticks??0;
    assert.equal(before.availableTicks-after.availableTicks,used);
    assert.ok(after.availableTicks>=0);
  }
  return replay;
}
function event(s:GeneratedSession,type:string,extra:Record<string,unknown>={}):Record<string,unknown>{
  return {type,revision:s.revision,...extra};
}
function doIt(s:GeneratedSession,type:string,extra:Record<string,unknown>={}):GeneratedSession{
  return ok(advanceGenerated(s,event(s,type,extra)));
}
function brew(s:GeneratedSession,o:Order=currentGeneratedOrder(s)!):GeneratedSession{
  for(const m of ok(proveOrder(s.workbench,o)).measures)s=doIt(s,"pour",{...m});
  return doIt(s,"bottle");
}
function pourOne(s:GeneratedSession,ingredientId="elephant-breath"):GeneratedSession{
  const t=s.workbench.tools[0]!;
  return doIt(s,"pour",{ingredientId,toolId:t.id,ticks:t.incrementTicks});
}
function next(s:GeneratedSession):GeneratedSession{return doIt(s,"next",{confirmed:true});}
function start(overrides:Partial<PreviewConfig>={},source:readonly unknown[]=[]):GeneratedSession{
  return ok(startGeneratedPreview({...config,...overrides},source));
}

test("PR15: 3072 seeded day profiles replay deterministically with a constructive cumulative quota route",()=>{
  const fingerprints=new Set<string>(),seen=new Set<string>();let cases=0;
  for(let seed=0;seed<256;seed++)for(let day=1;day<=12;day++){
    const known=seed%3===0?initial:seed%3===1?[...initial,"night-vision"]:all;
    const input=previewInput(seed,day,seed%3,known,"standard");
    const generated=ok(generateDay(input)),p=profile(day);
    assert.deepEqual(generated,ok(generateDay(input)));
    assert.equal(generated.quota,p.quota);assert.equal(generated.orders.length,p.count);
    assert.equal(new Set(generated.orders.map(o=>o.id)).size,p.count);
    assert.equal(new Set(generated.orders.map(o=>o.patron)).size,p.count);
    assert.equal(generated.orders.filter(o=>o.route==="quota").length,p.quota);
    assert.ok(Object.isFrozen(generated.orders)&&Object.isFrozen(generated.input));
    let remaining=bench(generated.input);const original=remaining;
    for(const [i,o] of generated.orders.entries()){
      assert.ok(known.includes(o.recipeId));assert.ok(o.requestedTotalTicks>0&&o.requestedTotalTicks<=30);
      assert.ok(COMPLETE_LIBRARY.recipes.find(r=>r.id===o.recipeId)!.parts.length<=p.maxParts);
      assert.equal(o.route,i<p.quota?"quota":"surplus");
      assert.deepEqual(Object.keys(o).sort(),["id","patron","recipeId","request","requestedTotalTicks","route"]);
      if(i<p.quota){const served=proveAndReplay(remaining,o);remaining=ok(newWorkbench("ml",served.tools,served.stock));}
      else proveAndReplay(original,o);
      seen.add(o.recipeId);
    }
    fingerprints.add(JSON.stringify(generated.orders.map(o=>[o.recipeId,o.requestedTotalTicks,o.patron])));
    cases++;
  }
  assert.equal(cases,3072);assert.ok(fingerprints.size>2000);assert.equal(seen.size,all.length);
  console.log("PR15 verified generated-day cases: "+cases+"; distinct queue fingerprints: "+fingerprints.size+"; recipes: "+seen.size);
});

test("PR15: every limited-shelf profile uses validated authored fallback without lowering quota",()=>{
  for(let day=1;day<=12;day++){
    const generated=ok(generateDay(previewInput(7,day,0,initial,"limited")));
    assert.equal(generated.fallback,true);assert.equal(generated.quota,profile(day).quota);assert.equal(generated.orders.length,profile(day).count);
    let b=bench(generated.input);
    for(const o of generated.orders.slice(0,generated.quota)){
      assert.equal(o.recipeId,"hearing");assert.equal(o.requestedTotalTicks,10);
      const served=proveAndReplay(b,o);b=ok(newWorkbench("ml",served.tools,served.stock));
    }
    assert.ok(b.stock.every(x=>x.availableTicks===0));
    assert.deepEqual(generated,ok(generateDay(generated.input)));
  }
});

test("PR15: malformed seed, profile, knowledge, units, IDs and stock are rejected",()=>{
  const input=previewInput(1,4,0,initial,"standard");
  const bad:unknown[]=[null,{}, {...input,version:2},{...input,seed:-1},{...input,seed:1.5},{...input,seed:4294967296},
    {...input,day:0},{...input,day:13},{...input,revision:-1},{...input,knownIds:[]},{...input,knownIds:["not-known"]},
    {...input,knownIds:["hearing","hearing"]},{...input,extra:true},{...input,tools:[]},
    {...input,tools:[{...input.tools[0]!,dimensionId:"g"}]},{...input,tools:[{...input.tools[0]!,incrementTicks:0}]},
    {...input,tools:[input.tools[0],input.tools[0]]},{...input,tools:[{...input.tools[0]!,allowedIngredientIds:["invented"]}]},
    {...input,stock:input.stock.slice(1)},{...input,stock:[...input.stock.slice(1),input.stock[1]]},
    {...input,stock:[{...input.stock[0]!,availableTicks:-1},...input.stock.slice(1)]},
    {...input,stock:[{...input.stock[0]!,dimensionId:"g"},...input.stock.slice(1)]}];
  for(const item of bad)assert.equal(generateDay(item).ok,false,JSON.stringify(item));
});

test("PR15: impossible stock or increments fail closed rather than lower quota",()=>{
  const empty=generateDay(previewInput(9,12,0,initial,"empty"));
  assert.equal(empty.ok,false);if(!empty.ok)assert.equal(empty.error.code,"UNATTAINABLE");
  const input=previewInput(9,12,0,["hearing"],"standard");
  const impossible=generateDay({...input,tools:[{id:"large",dimensionId:"ml",incrementTicks:29,allowedIngredientIds:[]}]});
  assert.equal(impossible.ok,false);if(!impossible.ok)assert.equal(impossible.error.code,"UNATTAINABLE");
  assert.equal(startGeneratedPreview({...config,preset:"empty"},[]).ok,false);
});

test("PR15: validated input copies stock and tools and normalizes known recipe ordering",()=>{
  const input=previewInput(41,9,2,initial,"standard");
  const reversed={...input,knownIds:[...input.knownIds].reverse()};
  assert.deepEqual(ok(generateDay(input)),ok(generateDay(reversed)));
  const checked=ok(validateGenerationInput(input));
  assert.notEqual(checked.stock,input.stock);assert.notEqual(checked.tools,input.tools);assert.ok(Object.isFrozen(checked.knownIds));
});

test("PR15: trusted historical clue permits a three-part queue without exposing other recipes",()=>{
  assert.equal(startGeneratedPreview({...config,sourceRevision:1},[]).ok,false);
  assert.equal(startGeneratedPreview(config,[clue]).ok,false);
  assert.equal(startGeneratedPreview({...config,sourceRevision:1},[{...clue,noteId:"forged"}]).ok,false);
  const s=start({day:8,sourceRevision:1},[clue]);
  assert.ok(s.generated.input.knownIds.includes("night-vision"));
  assert.deepEqual(visibleGeneratedRecipes(s).map(p=>p.id),[...initial,"night-vision"]);
  assert.equal(visibleGeneratedRecipes(s).find(p=>p.id==="night-vision")?.illustration,null);
  const earlier=start();
  const replay=ok(restoreGenerated({version:1,config:earlier.config,events:[]},[clue]));
  assert.deepEqual(replay,earlier);
});

test("PR15: only actual committed observation promotes a previously hidden recipe",()=>{
  let s=start();assert.equal(s.levels["night-vision"],undefined);
  for(const [ingredientId,ticks] of [["moondew-nectar",1],["starfall-syrup",2],["elephant-breath",3]] as const)
    for(let i=0;i<ticks;i++)s=pourOne(s,ingredientId);
  assert.equal(s.levels["night-vision"],undefined);s=doIt(s,"bottle");
  assert.equal(s.levels["night-vision"],undefined);
  s=doIt(s,"test",{confirmed:true});assert.equal(s.levels["night-vision"],"observed");
  assert.equal(currentGeneratedTest(s)?.recipeId,"night-vision");assert.equal(acceptedCount(s),0);
  assert.ok(!s.generated.input.knownIds.includes("night-vision"));assert.equal(newJournal().levels["night-vision"],undefined);
});

test("PR15: one test commits no order credit and cannot be duplicated after discard or another request",()=>{
  let s=pourOne(start());s=doIt(s,"bottle");
  assert.equal(advanceGenerated(s,event(s,"test",{confirmed:false})).ok,false);
  s=doIt(s,"test",{confirmed:true});assert.equal(currentGeneratedTest(s)?.recipeId,null);assert.equal(acceptedCount(s),0);
  assert.equal(advanceGenerated(s,event(s,"next",{confirmed:true})).ok,false);
  s=doIt(s,"discard",{confirmed:true});s=doIt(s,"skip",{confirmed:true});s=pourOne(s);s=doIt(s,"bottle");
  assert.equal(advanceGenerated(s,event(s,"test",{confirmed:true})).ok,false);
  assert.equal(currentGeneratedTest(s)?.mixture.totalTicks,1);
});

test("PR15: correct serving credits exactly once; equivalent legal measuring paths agree",()=>{
  const initialState=start();const o=currentGeneratedOrder(initialState)!;
  let s=brew(initialState),alternative=initialState;
  const target=ok(exactShare(COMPLETE_LIBRARY.catalogue.recipes.find(r=>r.id===o.recipeId)!.ratio,o.requestedTotalTicks));
  for(const part of target.components)for(let i=0;i<part.ticks;i++)alternative=pourOne(alternative,part.ingredientId);
  alternative=doIt(alternative,"bottle");
  assert.deepEqual(alternative.workbench.stock,s.workbench.stock);assert.ok(sameMixture(alternative.workbench.mixture,s.workbench.mixture));
  const commit=event(s,"serve",{confirmed:true});s=ok(advanceGenerated(s,commit));
  assert.equal(acceptedCount(s),1);assert.equal(advanceGenerated(s,commit).ok,false);
  assert.equal(advanceGenerated(s,event(s,"serve",{confirmed:true})).ok,false);
  assert.equal(advanceGenerated(s,event(s,"discard",{confirmed:true})).ok,false);
  alternative=doIt(alternative,"serve",{confirmed:true});assert.deepEqual(alternative.records,s.records);
  const advanced=next(s);assert.equal(acceptedCount(advanced),1);assert.deepEqual(advanced.workbench.stock,s.workbench.stock);
});

test("PR15: correct chemistry at wrong volume, alternate chemistry and unknown mixture do not credit quota",()=>{
  let s=start();const order=currentGeneratedOrder(s)!;
  const recipe=COMPLETE_LIBRARY.recipes.find(r=>r.id===order.recipeId)!;
  const sum=recipe.parts.reduce((n,p)=>n+p.parts,0);
  s=brew(s,{id:order.id,recipeId:order.recipeId,requestedTotalTicks:sum});s=doIt(s,"serve",{confirmed:true});
  assert.equal(s.records.at(-1)?.verdict?.reason,"wrong-volume");assert.equal(acceptedCount(s),0);s=next(s);
  const other=COMPLETE_LIBRARY.recipes.find(r=>initial.includes(r.id)&&r.id!==currentGeneratedOrder(s)!.recipeId)!;
  s=brew(s,{id:currentGeneratedOrder(s)!.id,recipeId:other.id,requestedTotalTicks:other.practiceTotal});
  s=doIt(s,"serve",{confirmed:true});assert.equal(s.records.at(-1)?.verdict?.reason,"alternate-effect");s=next(s);
  s=pourOne(s);s=doIt(s,"bottle");s=doIt(s,"serve",{confirmed:true});assert.equal(s.records.at(-1)?.verdict?.reason,"unknown-effect");assert.equal(acceptedCount(s),0);
});

test("PR15: discarded stock is not returned; illegal actions leave the exact state unchanged",()=>{
  let s=start({preset:"limited"});const before=s;
  for(const e of [event(s,"pour",{ingredientId:"elephant-breath",toolId:"scoop",ticks:1}),event(s,"pour",{ingredientId:"moondew-nectar",toolId:"scoop",ticks:2}),
    event(s,"pour",{ingredientId:"elephant-breath",toolId:"dropper",ticks:1}),event(s,"serve",{confirmed:true}),event(s,"bottle"),event(s,"skip",{confirmed:false})])
    assert.equal(advanceGenerated(s,e).ok,false);
  assert.deepEqual(s,before);s=pourOne(s);const spent=s.workbench.stock;
  s=doIt(s,"discard",{confirmed:true});assert.deepEqual(s.workbench.stock,spent);assert.equal(s.workbench.mixture.totalTicks,0);
  assert.equal(s.generated.quota,before.generated.quota);
});

test("PR15: depleted fallback completes a fixed queue with passes and unchanged quota",()=>{
  let s=start({preset:"limited"});
  while(s.index<s.generated.quota){s=brew(s);s=doIt(s,"serve",{confirmed:true});s=next(s);}
  assert.ok(s.workbench.stock.every(x=>x.availableTicks===0));
  assert.equal(advanceGenerated(s,event(s,"pour",{ingredientId:"elephant-breath",toolId:"scoop",ticks:2})).ok,false);
  while(s.phase!=="finished")s=doIt(s,"skip",{confirmed:true});
  assert.equal(acceptedCount(s),s.generated.quota);assert.equal(s.skipped.length,s.generated.orders.length-s.generated.quota);
  assert.equal(currentGeneratedOrder(s),null);assert.equal(advanceGenerated(s,event(s,"next",{confirmed:true})).ok,false);
});

test("PR15: replay reconstructs stock, test and fixed queue, rejects forged credit and stale revisions",()=>{
  let s=start();const events:Record<string,unknown>[]=[];
  function commit(type:string,extra:Record<string,unknown>={}):void{const e=event(s,type,extra);s=ok(advanceGenerated(s,e));events.push(e);}
  commit("pour",{ingredientId:"elephant-breath",toolId:"dropper",ticks:1});commit("bottle");commit("test",{confirmed:true});commit("discard",{confirmed:true});
  const saved={version:1,config:s.config,events};
  assert.deepEqual(ok(restoreGenerated(saved,[])),s);assert.deepEqual(ok(restoreGenerated(saved,[clue])),s);
  for(const bad of [{...saved,version:2},{...saved,accepted:99},{...saved,events:[events[0],events[0]]},{...saved,events:[event(s,"next",{confirmed:true})]},
    {...saved,config:{...s.config,knownIds:all}},{...saved,events:[...events,{type:"serve",revision:s.revision,confirmed:true}]}])
    assert.equal(restoreGenerated(bad,[]).ok,false);
});
