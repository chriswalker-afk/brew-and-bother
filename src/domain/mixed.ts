/** Bounded exact mixed-source planning and independent conservation audit. */
import { addMixtures, createMixture, emptyMixture, failure, sameMixture, success, validateMixture } from "./exact.ts";
import type { Component, Mixture, Result } from "./exact.ts";
import { createWorkbench, planAdjustment, planToolUses, transferWholeBottle } from "./equipment.ts";
import type { AdjustmentStep } from "./equipment.ts";
export interface MixedPlan {
  readonly bottles:readonly string[];
  readonly raw:readonly AdjustmentStep[];
}
/** Every subset, including empty and pure-premix routes; exact residuals
 * must fit stock and be reachable by permitted whole tool increments. */
export function mixedPlans(raw:unknown,desired:unknown):Result<readonly MixedPlan[]>{
  const checked=createWorkbench(raw);if(!checked.ok)return checked;
  const target=validateMixture(desired,false);if(!target.ok)return target;
  const bench=checked.value,final=target.value;
  if(bench.dimensionId!=="ml"||final.dimensionId!=="ml")
    return failure("DIMENSION_MISMATCH","Master Alchemist requires exact mL units.");
  if(bench.bottles.length!==4||bench.bottles.some(b=>!b.available)||bench.mixture.totalTicks!==0||
     final.components.length<2||final.components.length>4||final.totalTicks>30||final.components.some(c=>c.ticks>20)||
     bench.stock.length!==final.components.length||bench.stock.some(s=>s.availableTicks>20||!final.components.some(c=>c.ingredientId===s.ingredientId))||
     bench.tools.length===0||bench.tools.some(t=>!t.allowedIngredientIds.length||t.allowedIngredientIds.some(id=>!final.components.some(c=>c.ingredientId===id)))||
     bench.bottles.some(b=>b.mixture.totalTicks>30||b.mixture.components.length<2||b.mixture.components.some(c=>c.ticks>20||!final.components.some(t=>t.ingredientId===c.ingredientId))))
    return failure("MALFORMED","Invalid bounded mixed-source rack, raw stock or tools.");
  const plans:MixedPlan[]=[];
  for(let mask=0;mask<16;mask++){
    let state=bench;const ids:string[]=[];let valid=true;
    for(let i=0;i<4;i++)if(mask&(1<<i)){
      const source=bench.bottles[i]!;
      const poured=transferWholeBottle(state,source.id);
      if(!poured.ok||poured.value.mixture.totalTicks>final.totalTicks||poured.value.mixture.components.some(c=>
        c.ticks>(final.components.find(t=>t.ingredientId===c.ingredientId)?.ticks??0))){valid=false;break;}
      state=poured.value;ids.push(source.id);
    }
    if(!valid)continue;
    const plan=planAdjustment(state,final);
    if(plan.ok)plans.push(Object.freeze({bottles:Object.freeze(ids),raw:plan.value.steps}));
  }
  return success(Object.freeze(plans));
}
/** Reconstruct all consumed bottles and legal raw-stock debits independently. */
export function auditMixedWorkbench(original:unknown,current:unknown):Result<Mixture>{
  const before=createWorkbench(original);if(!before.ok)return before;
  const after=createWorkbench(current);if(!after.ok)return after;
  const a=before.value,b=after.value;
  if(a.dimensionId!=="ml"||b.dimensionId!=="ml"||a.mixture.totalTicks!==0||a.bottles.length!==4||
     a.bottles.some(x=>!x.available)||b.bottles.length!==a.bottles.length||
     b.tools.length!==a.tools.length||b.stock.length!==a.stock.length||
     a.tools.some(x=>!b.tools.some(y=>x.id===y.id&&x.dimensionId===y.dimensionId&&x.incrementTicks===y.incrementTicks&&
       x.allowedIngredientIds.length===y.allowedIngredientIds.length&&x.allowedIngredientIds.every(id=>y.allowedIngredientIds.includes(id)))))
    return failure("MALFORMED","Original sources, units and tools must be conserved.");
  const raw:Component[]=[];
  for(const source of a.stock){
    const left=b.stock.find(x=>x.ingredientId===source.ingredientId);
    if(!left||left.dimensionId!==source.dimensionId||left.availableTicks>source.availableTicks)
      return failure("MALFORMED","Raw stock cannot be changed or replenished.");
    const used=source.availableTicks-left.availableTicks;
    if(used>0){
      const reachable=planToolUses(used,a.tools,source.ingredientId);
      if(!reachable.ok)return failure("MALFORMED","Raw stock debit does not match legal whole measures.");
      raw.push({ingredientId:source.ingredientId,ticks:used});
    }
  }
  let sum=emptyMixture("ml");
  if(!sum.ok)return sum;
  let reconstructed=sum.value;
  if(raw.length){
    const mixture=createMixture("ml",raw);if(!mixture.ok)return mixture;
    reconstructed=mixture.value;
  }
  for(const source of a.bottles){
    const left=b.bottles.find(x=>x.id===source.id);
    if(!left||!sameMixture(source.mixture,left.mixture))return failure("MALFORMED","Sealed source content changed.");
    if(!left.available){
      sum=addMixtures(reconstructed,source.mixture);if(!sum.ok)return sum;
      reconstructed=sum.value;
    }
  }
  if(reconstructed.totalTicks>30||reconstructed.components.some(c=>c.ticks>20)||!sameMixture(reconstructed,b.mixture))
    return failure("MALFORMED","Mixed cauldron must equal all consumed bottles and raw debits within physical capacity.");
  return success(reconstructed);
}
