/** Exact bounded subset enumeration for six sealed sources. Never imports witnesses. */
import { addMixtures, emptyMixture, sameMixture } from "./exact.ts";
import type { Mixture } from "./exact.ts";

export interface PremixSource { readonly id:string; readonly mixture:Mixture; }
/** Returns complete source sets, in increasing cardinality, for a validated target.
 * Called by authoring/session validation and ONLY after confirmed answer reveal in UI. */
export function wholeBottleSets(sources:readonly PremixSource[],target:Mixture):readonly (readonly string[])[] {
  if(sources.length!==6 || new Set(sources.map(s=>s.id)).size!==6)return Object.freeze([]);
  const initial=emptyMixture(target.dimensionId);
  if(!initial.ok)return Object.freeze([]);
  const matches:string[][]=[];
  for(let mask=1;mask<(1<<sources.length);mask++){
    let mixture=initial.value;
    const ids:string[]=[];
    let legal=true;
    for(let i=0;i<sources.length;i++)if(mask&(1<<i)){
      const source=sources[i]!;
      const combined=addMixtures(mixture,source.mixture);
      if(!combined.ok || combined.value.totalTicks>target.totalTicks || combined.value.components.some(c=>
        c.ticks>(target.components.find(p=>p.ingredientId===c.ingredientId)?.ticks??0))){legal=false;break;}
      mixture=combined.value; ids.push(source.id);
    }
    if(legal && ids.length>=2 && sameMixture(mixture,target))matches.push(ids);
  }
  matches.sort((a,b)=>a.length-b.length);
  return Object.freeze(matches.map(ids=>Object.freeze(ids)));
}
