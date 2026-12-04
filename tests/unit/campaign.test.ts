import test from "node:test";
import assert from "node:assert/strict";
import { CAMPAIGN_VERSION, advanceCampaign, campaignFingerprint, earnedDays, newCampaign, restoreCampaign, campaignClues } from "../../src/app/campaign.ts";
import type { Campaign } from "../../src/app/campaign.ts";
import { acceptedCount, currentGeneratedOrder, currentGeneratedTest, visibleGeneratedRecipes } from "../../src/app/generated-session.ts";
import { profile, proveOrder } from "../../src/app/generator.ts";
import { COMPLETE_LIBRARY } from "../../src/data/reserved-recipes.ts";
import type { Result } from "../../src/domain/exact.ts";
import type { Order } from "../../src/domain/catalogue.ts";

function ok<T>(r:Result<T>):T{if(!r.ok)throw Error(r.error.code+": "+r.error.message);return r.value;}
class Season {
  s:Campaign;
  events:unknown[]=[];
  constructor(seed=19){this.s=ok(newCampaign(seed));}
  event(raw:Record<string,unknown>){const event={revision:this.s.revision,...raw};this.s=ok(advanceCampaign(this.s,event));this.events.push(event);return this;}
  phase(type:string){return this.event({type,confirmed:true});}
  brew(type:string,extra:Record<string,unknown>={}){return this.event({type:"brew",action:{type,revision:this.s.trial.revision,...extra}});}
  confirmed(type:string){return this.brew(type,{confirmed:true});}
  mix(order:Order=currentGeneratedOrder(this.s.trial)!){
    const before=this.s.trial.workbench;
    const proof=ok(proveOrder(before,order));
    for(const m of proof.measures)this.brew("pour",{...m});
    assert.deepEqual(this.s.trial.workbench,proof.bench);
    for(const b of before.stock){
      const left=this.s.trial.workbench.stock.find(x=>x.ingredientId===b.ingredientId)!;
      const used=this.s.trial.workbench.mixture.components.find(x=>x.ingredientId===b.ingredientId)?.ticks??0;
      assert.equal(b.availableTicks-left.availableTicks,used);assert.ok(left.availableTicks>=0);
    }
    return this.brew("bottle");
  }
  serve(){return this.mix().confirmed("serve").confirmed("next");}
  passQuota(){
    while(acceptedCount(this.s.trial)<this.s.trial.generated.quota)this.serve();
    return this.phase("close");
  }
  skipAll(){while(this.s.trial.phase!=="finished")this.confirmed("skip");return this.phase("close");}
  restore(){return ok(restoreCampaign({version:CAMPAIGN_VERSION,seed:this.s.seed,events:this.events}));}
}
test("PR16: 256 complete deterministic seasons, 3072 day boundaries, legal quota routes and terminal seals",()=>{
  let boundaries=0;const fingerprints=new Set<string>(),recipes=new Set<string>();
  for(let seed=0;seed<256;seed++){
    const season=new Season(seed);
    for(let d=1;d<=12;d++){
      const before=season.s,trial=before.trial,p=profile(d);
      assert.equal(before.phase,"briefing");assert.equal(trial.config.day,d);assert.equal(trial.generated.quota,p.quota);
      assert.equal(trial.generated.orders.length,p.count);assert.equal(trial.testRecord,null);
      assert.equal(earnedDays(before),d-1);assert.ok(trial.workbench.stock.every(x=>x.availableTicks===90));
      assert.equal(new Set(trial.generated.orders.map(o=>o.id)).size,p.count);
      for(const id of campaignClues(d))assert.ok(Object.hasOwn(trial.levels,id));
      for(const order of trial.generated.orders){
        assert.ok(Object.hasOwn(trial.levels,order.recipeId));
        const count=COMPLETE_LIBRARY.recipes.find(r=>r.id===order.recipeId)!.parts.length;
        assert.ok(count<=p.maxParts);
        if(d===4||d===7)assert.equal(count,3);if(d===10)assert.equal(count,4);
        recipes.add(order.recipeId);
      }
      const fingerprint=campaignFingerprint(before);fingerprints.add(fingerprint);
      season.phase("open");
      // Real optional observation on a subset of seasons, never required for quota.
      if(d===1&&seed%8===0){season.mix({id:"pip-experiment",recipeId:"twisty",requestedTotalTicks:4}).confirmed("test").confirmed("discard");}
      season.passQuota();assert.equal(season.s.phase,"closing");
      const r=season.s.reports.at(-1)!;assert.equal(r.accepted,p.quota);assert.equal(r.success,true);
      assert.equal(r.unserved,p.count-p.quota);assert.equal(campaignFingerprint(season.s),fingerprint);
      assert.equal(earnedDays(season.s),d);
      const levels=season.s.trial.levels;season.phase("advance");
      for(const [id,level] of Object.entries(levels))assert.equal(season.s.trial.levels[id],level);
      boundaries++;
    }
    assert.equal(season.s.phase,"complete");assert.equal(earnedDays(season.s),12);
    // Replay every legal command, including all pours, rather than trust serialized outcomes.
    assert.deepEqual(season.restore(),season.s);
    assert.equal(advanceCampaign(season.s,{type:"advance",revision:season.s.revision,confirmed:true}).ok,false);
  }
  assert.equal(boundaries,3072);assert.ok(fingerprints.size>2000);assert.equal(recipes.size,10);
  console.log("PR16 verified complete seasons: 256; day boundaries: "+boundaries+"; distinct queue fingerprints: "+fingerprints.size+"; recipes: "+recipes.size);
});
test("PR16: failure replay retains legitimate discovery and one test, identical queue, restored stock and no duplicate credit",()=>{
  const x=new Season();const first=x.s.start,fp=campaignFingerprint(x.s);x.phase("open");
  x.mix({id:"pip-experiment",recipeId:"twisty",requestedTotalTicks:4}).confirmed("test");
  const observation=currentGeneratedTest(x.s.trial)!;
  assert.equal(observation.recipeId,"twisty");assert.equal(acceptedCount(x.s.trial),0);
  x.confirmed("discard").serve().skipAll();
  assert.equal(earnedDays(x.s),0);assert.equal(x.s.reports[0]?.accepted,1);assert.equal(x.s.reports[0]?.success,false);
  assert.equal(advanceCampaign(x.s,{type:"advance",revision:x.s.revision,confirmed:true}).ok,false);
  x.phase("retry");assert.equal(x.s.phase,"briefing");assert.equal(x.s.attempt,2);
  assert.equal(campaignFingerprint(x.s),fp);assert.deepEqual(x.s.trial.workbench,first.workbench);
  assert.equal(currentGeneratedTest(x.s.trial),observation);assert.equal(x.s.trial.levels.twisty,"observed");
  assert.equal(acceptedCount(x.s.trial),0);assert.equal(x.s.observations.length,2);
  x.phase("open").mix();
  assert.equal(advanceCampaign(x.s,{type:"brew",revision:x.s.revision,action:{type:"test",revision:x.s.trial.revision,confirmed:true}}).ok,false);
  x.confirmed("serve").confirmed("next").passQuota().phase("advance");
  assert.equal(x.s.trial.config.day,2);assert.equal(x.s.trial.testRecord,null);assert.equal(x.s.trial.levels.twisty,"observed");
  assert.equal(x.s.observations.filter(o=>o.observation.method==="test").length,1);
  assert.equal(earnedDays(x.s),1);assert.equal(x.s.reports.length,2);assert.deepEqual(x.restore(),x.s);
});
test("PR16: stale, forged, invalid and unconfirmed transitions cannot mutate the season",()=>{
  const x=new Season();const initial=x.s;
  for(const seed of [null,NaN,-1,1.5,4294967296,"1"])assert.equal(newCampaign(seed).ok,false);
  for(const event of [{type:"open",revision:1,confirmed:true},{type:"open",revision:0,confirmed:false},{type:"open",revision:0,confirmed:true,extra:1},{type:"advance",revision:0,confirmed:true},{type:"brew",revision:0,action:{type:"bottle",revision:0}}])assert.equal(advanceCampaign(initial,event).ok,false);
  x.phase("open");assert.equal(advanceCampaign(x.s,{type:"close",revision:x.s.revision,confirmed:true}).ok,false);
  assert.equal(advanceCampaign(x.s,{type:"brew",revision:x.s.revision,action:{type:"pour",revision:0,ingredientId:"echo-jelly",toolId:"dropper",ticks:999}}).ok,false);
  x.serve().serve().serve();assert.equal(acceptedCount(x.s.trial),3);
  x.brew("pour",{ingredientId:"echo-jelly",toolId:"dropper",ticks:1});
  assert.equal(advanceCampaign(x.s,{type:"close",revision:x.s.revision,confirmed:true}).ok,false);
  x.confirmed("discard").phase("close");
  assert.equal(advanceCampaign(x.s,{type:"close",revision:x.s.revision,confirmed:true}).ok,false);
  assert.equal(advanceCampaign(x.s,{type:"retry",revision:x.s.revision,confirmed:true}).ok,false);
  assert.equal(earnedDays(x.s),1);
});
test("PR16: only exact effect and volume credit orders; wrong volume, alternate and unknown still record actual observations",()=>{
  const x=new Season();x.phase("open");
  const o=currentGeneratedOrder(x.s.trial)!;
  const recipe=COMPLETE_LIBRARY.recipes.find(r=>r.id===o.recipeId)!;
  const alternateTotal=recipe.parts.reduce((n,p)=>n+p.parts,0);
  assert.notEqual(alternateTotal,o.requestedTotalTicks);
  x.mix({...o,requestedTotalTicks:alternateTotal}).confirmed("serve");
  assert.equal(x.s.trial.records.at(-1)?.verdict?.reason,"wrong-volume");assert.equal(acceptedCount(x.s.trial),0);
  x.confirmed("next").mix({id:"other",recipeId:"twisty",requestedTotalTicks:4}).confirmed("serve");
  assert.equal(x.s.trial.records.at(-1)?.verdict?.reason,"alternate-effect");assert.equal(acceptedCount(x.s.trial),0);
  x.confirmed("next").brew("pour",{ingredientId:"echo-jelly",toolId:"dropper",ticks:1}).brew("bottle").confirmed("serve");
  assert.equal(x.s.trial.records.at(-1)?.recipeId,null);assert.equal(acceptedCount(x.s.trial),0);
  assert.equal(x.s.observations.length,3);
  assert.equal(advanceCampaign(x.s,{type:"brew",revision:x.s.revision,action:{type:"serve",revision:x.s.trial.revision,confirmed:true}}).ok,false);
});
test("PR16: journal replay rejects corrupted envelopes and events, and never loads preview knowledge",()=>{
  const x=new Season();assert.deepEqual(visibleGeneratedRecipes(x.s.trial).map(p=>p.id).sort(),["hearing","lightness","moonlight"]);
  x.phase("open").mix().confirmed("serve");assert.deepEqual(x.restore(),x.s);
  const envelope={version:1,seed:x.s.seed,events:x.events};
  for(const raw of [null,{}, {...envelope,version:2},{...envelope,levels:{luck:"independent"}},{...envelope,events:[...x.events,{type:"advance",revision:0,confirmed:true}]},{...envelope,events:[{type:"open",revision:0,confirmed:false}]}])assert.equal(restoreCampaign(raw).ok,false);
  assert.equal(newCampaign(x.s.seed).ok,true);assert.equal(ok(newCampaign(x.s.seed)).observations.length,0);
});
