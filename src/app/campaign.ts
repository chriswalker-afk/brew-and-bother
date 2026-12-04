/** PR16 season reducer: all brewing transactions use the PR15 exact engine. */
import { COMPLETE_LIBRARY } from "../data/reserved-recipes.ts";
import { INITIAL_KNOWN } from "./discovery.ts";
import type { DiscoveryLevel } from "./discovery.ts";
import { acceptedCount, advanceGenerated, currentGeneratedTest, prepareGenerated } from "./generated-session.ts";
import type { GeneratedObservation, GeneratedSession } from "./generated-session.ts";
import { failure, isRecord, success } from "../domain/exact.ts";
import type { Result } from "../domain/exact.ts";
export const CAMPAIGN_VERSION=1;
export const CAMPAIGN_LIMIT=30000;
export type CampaignPhase="briefing"|"active"|"closing"|"complete";
export interface DayReport {
  readonly day:number;readonly attempt:number;readonly accepted:number;readonly quota:number;
  readonly incorrect:number;readonly passed:number;readonly unserved:number;readonly tested:boolean;
  readonly discoveries:readonly string[];readonly success:boolean;
}
export interface CampaignObservation {readonly day:number;readonly attempt:number;readonly observation:GeneratedObservation;}
export interface Campaign {
  readonly seed:number;readonly revision:number;readonly phase:CampaignPhase;
  readonly attempt:number;readonly start:GeneratedSession;readonly trial:GeneratedSession;
  readonly reports:readonly DayReport[];
  readonly observations:readonly CampaignObservation[];
}
const CLUES:Readonly<Record<number,readonly string[]>>=Object.freeze({4:Object.freeze(["night-vision","great-memory","clear-speech"]),7:Object.freeze(["rainmaker"]),10:Object.freeze(["luck","aurora"])});
export function campaignClues(day:number):readonly string[]{return CLUES[day]??[];}
function blocked(message:string):Result<Campaign>{return failure("INVALID_PHASE",message);}
function fresh(seed:number,day:number,known:GeneratedSession["levels"]):Result<GeneratedSession>{
  const levels:Record<string,DiscoveryLevel>={...known};
  for(const id of campaignClues(day))if(!levels[id])levels[id]="clue";
  // Spotlight days introduce the new part count through reachable orders, not just optional notes.
  const parts=day===4||day===7?3:day===10?4:0;
  const eligible=Object.keys(levels).filter(id=>!parts||COMPLETE_LIBRARY.recipes.some(r=>r.id===id&&r.parts.length===parts));
  return prepareGenerated({seed,day,preset:"standard",sourceRevision:day-1},levels,eligible);
}
export function newCampaign(seed:unknown):Result<Campaign>{
  if(typeof seed!=="number"||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)return failure("MALFORMED","Choose a whole-number seed from 0 to 4294967295.");
  const levels:Record<string,DiscoveryLevel>={};
  for(const id of INITIAL_KNOWN)levels[id]="clue";
  const trial=fresh(seed,1,levels);if(!trial.ok)return trial;
  return success(Object.freeze({seed,revision:0,phase:"briefing",attempt:1,start:trial.value,trial:trial.value,reports:Object.freeze([]),observations:Object.freeze([])}));
}
export function campaignFingerprint(state:Campaign):string{
  return JSON.stringify(state.start.generated.orders.map(o=>[o.id,o.recipeId,o.requestedTotalTicks,o.patron,o.route]));
}
export function earnedDays(state:Campaign):number{return state.reports.filter(r=>r.success).length;}
function report(state:Campaign):DayReport{
  const s=state.trial,accepted=acceptedCount(s),quota=s.generated.quota;
  const served=s.records.filter(r=>r.method==="serve");
  return Object.freeze({day:s.config.day,attempt:state.attempt,accepted,quota,incorrect:served.length-accepted,
    passed:s.skipped.length,unserved:s.generated.orders.length-served.length-s.skipped.length,
    tested:s.testRecord!==null,discoveries:Object.freeze(Object.keys(s.levels).filter(id=>s.levels[id]!=="clue"&&state.start.levels[id]!==s.levels[id])),success:accepted>=quota});
}
function evolve(s:Campaign,patch:Partial<Campaign>):Result<Campaign>{return success(Object.freeze({...s,...patch,revision:s.revision+1}));}
export function advanceCampaign(s:Campaign,raw:unknown):Result<Campaign>{
  if(!isRecord(raw)||raw.revision!==s.revision||typeof raw.type!=="string"||s.revision>=CAMPAIGN_LIMIT)return blocked("Stale or invalid season action.");
  const fields=(...keys:string[])=>Object.keys(raw).length===keys.length+2&&["type","revision",...keys].every(k=>Object.hasOwn(raw,k));
  if(raw.type==="brew"){
    if(!fields("action")||s.phase!=="active"||!isRecord(raw.action))return blocked("Open the shop before brewing.");
    const next=advanceGenerated(s.trial,raw.action);if(!next.ok)return next;
    const observation=next.value.records.length>s.trial.records.length?next.value.records.at(-1):undefined;
    const observations=observation?Object.freeze([...s.observations,Object.freeze({day:s.trial.config.day,attempt:s.attempt,observation})]):s.observations;
    return evolve(s,{trial:next.value,observations});
  }
  if(!fields("confirmed")||raw.confirmed!==true)return blocked("Confirm this season action.");
  switch(raw.type){
    case "open":return s.phase==="briefing"?evolve(s,{phase:"active"}):blocked("This day is already open.");
    case "close":{
      if(s.phase!=="active")return blocked("No active day to close.");
      const trial=s.trial;
      if(trial.phase!=="finished"&&(acceptedCount(trial)<trial.generated.quota||
        (trial.workbench.mixture.totalTicks!==0)))return blocked("Finish the queue or reach quota and clear the bench before closing.");
      return evolve(s,{phase:"closing",reports:Object.freeze([...s.reports,report(s)])});
    }
    case "retry":{
      if(s.phase!=="closing"||s.reports.at(-1)?.success!==false)return blocked("Only a failed day can be replayed.");
      const tested=currentGeneratedTest(s.trial);
      // Retain the real test and all learned levels, but no serving credit or spent attempt stock.
      const trial:GeneratedSession=Object.freeze({...s.start,levels:s.trial.levels,
        records:Object.freeze(tested?[tested]:[]),testRecord:tested?0:null});
      return evolve(s,{phase:"briefing",trial,attempt:s.attempt+1});
    }
    case "advance":{
      if(s.phase!=="closing"||s.reports.at(-1)?.success!==true)return blocked("Meet today's quota before progressing.");
      if(s.trial.config.day===12)return evolve(s,{phase:"complete"});
      const next=fresh(s.seed,s.trial.config.day+1,s.trial.levels);if(!next.ok)return next;
      return evolve(s,{phase:"briefing",start:next.value,trial:next.value,attempt:1});
    }
    default:return blocked("Unknown season action.");
  }
}
export function restoreCampaign(raw:unknown):Result<Campaign>{
  if(!isRecord(raw)||Object.keys(raw).length!==3||!["version","seed","events"].every(k=>Object.hasOwn(raw,k))||raw.version!==CAMPAIGN_VERSION||
    !Array.isArray(raw.events)||raw.events.length>CAMPAIGN_LIMIT)return failure("MALFORMED","Invalid campaign journal.");
  const first=newCampaign(raw.seed);if(!first.ok)return first;
  let s=first.value;
  for(const event of raw.events){const next=advanceCampaign(s,event);if(!next.ok)return next;s=next.value;}
  return success(s);
}
