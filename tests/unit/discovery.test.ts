import test from "node:test";
import assert from "node:assert/strict";
import { advanceJournal, currentTest, newJournal, restoreJournal, unseenCount, visibleJournal } from "../../src/app/discovery.ts";
import type { DiscoveryJournal } from "../../src/app/discovery.ts";
import type { Result } from "../../src/domain/exact.ts";
function ok<T>(r:Result<T>):T{if(!r.ok)throw Error(r.error.message);return r.value;}
function doIt(s:DiscoveryJournal,type:string,extra:Record<string,unknown>={}):DiscoveryJournal{return ok(advanceJournal(s,{type,revision:s.revision,...extra}));}
function pour(s:DiscoveryJournal,id:string,n:number):DiscoveryJournal{
  while(n>=2){s=doIt(s,"pour",{ingredientId:id,toolId:"scoop",ticks:2});n-=2;}
  if(n)s=doIt(s,"pour",{ingredientId:id,toolId:"dropper",ticks:1});return s;
}
function brew(s:DiscoveryJournal,parts:readonly [string,number][]):DiscoveryJournal{
  for(const [id,ticks] of parts)s=pour(s,id,ticks);
  return doIt(s,"bottle");
}
const night:readonly [string,number][]=[["moondew-nectar",1],["starfall-syrup",2],["elephant-breath",3]];
const hearing:readonly [string,number][]=[["elephant-breath",4],["echo-jelly",6]];
test("initial known projection is separate, unknown IDs and effects omitted",()=>{
  const s=newJournal();assert.deepEqual(visibleJournal(s).map(r=>r.id),["hearing","lightness","moonlight"]);assert.equal(unseenCount(s),7);
  assert.ok(visibleJournal(s).every(r=>r.level==="clue"&&r.illustration===null&&r.description===null));
  assert.ok(!JSON.stringify(visibleJournal(s)).includes("night-vision"));
});
test("trusted clue discloses ratio, never art or effect description, and cannot be forged",()=>{
  const s=newJournal();for(const event of [{type:"note",noteId:"forged"},{type:"note",noteId:"courier-letter",recipeId:"luck"},{type:"order",recipeId:"night-vision"}])assert.equal(advanceJournal(s,{revision:s.revision,...event}).ok,false);
  const n=doIt(s,"note",{noteId:"courier-letter"});const p=visibleJournal(n).find(r=>r.id==="night-vision")!;
  assert.equal(p.level,"clue");assert.deepEqual(p.parts.map(r=>r.parts),[1,2,3]);assert.equal(p.illustration,null);assert.equal(advanceJournal(n,{revision:n.revision,type:"note",noteId:"courier-letter"}).ok,false);
});
test("canonical observation unlocks hidden ratio and art only after committed test",()=>{
  const bottled=brew(newJournal(),night);assert.equal(unseenCount(bottled),7);
  const s=doIt(bottled,"test",{confirmed:true});assert.equal(unseenCount(s),6);assert.equal(currentTest(s)?.recipeId,"night-vision");assert.equal(visibleJournal(s).find(r=>r.id==="night-vision")?.illustration,"effect-night-vision");
  assert.equal(s.levels["night-vision"],"observed");assert.equal(s.records[0]?.mixture.totalTicks,6);
});
test("equivalent ratios collapse, daily test stays spent across batches, duplicate and stale commits fail",()=>{
  let s=doIt(brew(newJournal(),night),"test",{confirmed:true});const old=s.revision;
  assert.equal(advanceJournal(s,{revision:old-1,type:"test",confirmed:true}).ok,false);
  s=doIt(s,"new-batch",{confirmed:true});s=brew(s,night.map(([id,n])=>[id,2*n]));
  assert.equal(advanceJournal(s,{revision:s.revision,type:"test",confirmed:true}).ok,false);
  s=doIt(s,"serve",{confirmed:true});assert.equal(s.records.length,2);assert.equal(unseenCount(s),6);assert.equal(currentTest(s)?.mixture.totalTicks,6);
  assert.equal(s.records[1]?.verdict?.reason,"alternate-effect");
});
test("unknown mixture logs actual composition, not an arbitrary recipe",()=>{
  const s=doIt(brew(newJournal(),[["echo-jelly",1]]),"test",{confirmed:true});
  assert.equal(s.records[0]?.recipeId,null);assert.equal(s.records[0]?.mixture.totalTicks,1);assert.equal(unseenCount(s),7);
});
test("correct effect at wrong volume is observed, exact independent serving promotes",()=>{
  let s=doIt(brew(newJournal(),[["elephant-breath",2],["echo-jelly",3]]),"serve",{confirmed:true});
  assert.equal(s.records[0]?.verdict?.reason,"wrong-volume");assert.equal(s.levels.hearing,"observed");
  s=doIt(s,"new-batch",{confirmed:true});s=doIt(brew(s,hearing),"serve",{confirmed:true});
  assert.equal(s.records[1]?.verdict?.orderAccepted,true);assert.equal(s.levels.hearing,"independent");
});
test("a clue cannot downgrade an observed discovery",()=>{
  const s=doIt(brew(newJournal(),night),"test",{confirmed:true});
  assert.equal(doIt(s,"note",{noteId:"courier-letter"}).levels["night-vision"],"observed");
});
test("only completed trial day can advance, new day resets test but preserves records and discoveries",()=>{
  const first=newJournal();assert.equal(advanceJournal(first,{type:"next-day",confirmed:true,revision:0}).ok,false);
  const tested=doIt(brew(first,night),"test",{confirmed:true});
  const next=doIt(tested,"next-day",{confirmed:true});assert.equal(next.day,2);assert.equal(currentTest(next),null);assert.equal(next.records.length,1);assert.equal(next.levels["night-vision"],"observed");
  const second=doIt(brew(next,night),"test",{confirmed:true});assert.equal(second.records.length,2);assert.equal(unseenCount(second),6);
});
test("invalid tools, increments, ingredient, phase and unconfirmed actions are atomic",()=>{
  const s=newJournal();
  for(const a of [{type:"pour",ingredientId:"echo-jelly",ticks:1,toolId:"scoop"},{type:"pour",ingredientId:"forged",ticks:1,toolId:"dropper"},{type:"pour",ingredientId:"echo-jelly",ticks:1,toolId:"ml"},{type:"bottle"},{type:"serve",confirmed:true},{type:"new-batch",confirmed:false},{type:"pour",ingredientId:"echo-jelly",ticks:1.5,toolId:"dropper"},{type:"pour",ingredientId:"echo-jelly",ticks:1,toolId:"dropper",dimensionId:"g"}])assert.equal(advanceJournal(s,{revision:0,...a}).ok,false);
  assert.equal(s.workbench.mixture.totalTicks,0);
  const full=pour(s,"echo-jelly",30);assert.equal(advanceJournal(full,{revision:full.revision,type:"pour",ingredientId:"elephant-breath",ticks:1,toolId:"dropper"}).ok,false);
  const b=doIt(full,"bottle");assert.equal(advanceJournal(b,{revision:b.revision,type:"pour",ingredientId:"echo-jelly",ticks:1,toolId:"dropper"}).ok,false);
});
test("tab reload replays exact events including spent test, rejects malformed and forged states",()=>{
  const events=[{type:"pour",revision:0,ingredientId:"echo-jelly",toolId:"dropper",ticks:1},{type:"bottle",revision:1},{type:"test",revision:2,confirmed:true}];
  const s=ok(restoreJournal({version:1,events}));assert.equal(currentTest(s)?.mixture.totalTicks,1);assert.equal(s.phase,"resolved");
  for(const bad of [{version:2,events},{version:1,events,levels:{luck:"independent"}},{version:1,events:[events[2]]},{version:1,events:[...events,events[2]]}])assert.equal(restoreJournal(bad).ok,false);
});
test("visible clue order can be served independently, hidden order cannot be selected",()=>{
  let s=doIt(newJournal(),"note",{noteId:"courier-letter"});s=doIt(s,"order",{recipeId:"night-vision"});
  s=doIt(brew(s,night.map(([id,n])=>[id,3*n])),"serve",{confirmed:true});
  assert.equal(s.levels["night-vision"],"independent");assert.equal(s.records[0]?.verdict?.orderAccepted,true);
  assert.equal(newJournal().levels["night-vision"],undefined);
});
