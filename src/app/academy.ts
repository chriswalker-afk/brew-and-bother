/**
 * PR04 Academy state and optional Pip help. Uses PR02 exact units/order rules.
 * Ephemeral and isolated from practice/campaign; no browser storage or secrets.
 */
import { evaluateOrder, validateCatalogue, validateOrder } from "../domain/catalogue.ts";
import { addMixtures, createMixture, emptyMixture, exactShare, requiredAdditions, sameMixture, failure, success } from "../domain/exact.ts";
import type { Mixture, Result } from "../domain/exact.ts";
import { createWorkbench, newWorkbench } from "../domain/equipment.ts";
import { auditMixedWorkbench, mixedPlans } from "../domain/mixed.ts";
import type { MixedPlan } from "../domain/mixed.ts";
import { wholeBottleSets } from "../domain/premix.ts";
import type { BrewConfig, BrewSession } from "./brew-session.ts";
import { ALL_ACADEMY_ENCOUNTERS, ACADEMY_A, ACADEMY_B, ACADEMY_C, ACADEMY_D, masterEquipment, INGREDIENT_NAMES, academyRankOf, academyRankEncounters, apprenticeEquipment, seniorEquipment, workerEquipment, getAcademyEncounter, ratioLabel, ratioNumbers } from "../data/academy.ts";
import type { AcademyEncounter, ApprenticeEquipment, SeniorEquipment, WorkerEquipment } from "../data/academy.ts";

function required<T>(result: Result<T>): T {
  if (!result.ok) throw new Error("Authored Academy configuration failed: " + result.error.message);
  return result.value;
}
export function academyBrewConfig(spec: AcademyEncounter): BrewConfig {
  const target = "recipe-" + spec.id;
  const mixed=academyRankOf(spec)==="master-alchemist";
  const premix=academyRankOf(spec)==="potionologist"||academyRankOf(spec)==="senior-potionologist";
  const catalogue = required(validateCatalogue({
    dimensions: [{ id: "ml", label: "Liquid essence", baseUnit: "mL" }],
    ingredients: [ACADEMY_A, ACADEMY_B, ACADEMY_C, ACADEMY_D].filter((id) =>
      spec.parts.some((p) => p.ingredientId === id)).map((id) =>
      ({ id, label: INGREDIENT_NAMES[id as keyof typeof INGREDIENT_NAMES], dimensionId: "ml" })),
    effects: [
      { id: "spell-" + spec.id, label: spec.title },
      { id: "twisty-ears", label: "Twisty Ears" },
    ],
    recipes: [
      { id: target, effectId: "spell-" + spec.id, dimensionId: "ml", parts: spec.parts },
      {
        id: "alternative", effectId: "twisty-ears", dimensionId: "ml",
        parts: [ACADEMY_A, ACADEMY_B, ACADEMY_C, ACADEMY_D]
          .filter((id) => spec.parts.some((part) => part.ingredientId === id))
          .map((ingredientId) => ({ ingredientId, parts: 1 })),
      },
    ],
  }));
  const order = required(validateOrder(catalogue, {
    id: "academy-" + spec.id,
    recipeId: target,
    requestedTotalTicks: spec.targetTicks,
  }));
  return Object.freeze({
    mode: "academy", encounterId: spec.id, title: spec.title,
    catalogue, order,
    tools: mixed ? masterEquipment(spec.parts) : premix ? Object.freeze([]) :
      (academyRankOf(spec) === "senior-potion-worker" ||
      academyRankOf(spec) === "potion-worker") ?
      workerEquipment(spec.equipment as WorkerEquipment) :
      academyRankOf(spec) === "senior-apprentice" ?
      seniorEquipment(spec.equipment as SeniorEquipment) :
      academyRankOf(spec) === "apprentice" ?
      apprenticeEquipment(spec.equipment as ApprenticeEquipment) : Object.freeze([
        Object.freeze({ id: "dropper", dimensionId: "ml", incrementTicks: 1, allowedIngredientIds: Object.freeze([]) }),
        Object.freeze({ id: "scoop", dimensionId: "ml", incrementTicks: 2, allowedIngredientIds: Object.freeze([]) }),
      ]),
    stock: mixed ? spec.rawStock! : premix ? Object.freeze([]) :
      Object.freeze([ACADEMY_A, ACADEMY_B, ACADEMY_C, ACADEMY_D]
      .filter((id) => spec.parts.some((part) => part.ingredientId === id))
      .map((ingredientId) =>
        Object.freeze({ ingredientId, dimensionId: "ml", availableTicks: 20 }))),
    bottles: Object.freeze((spec.premixBottles ?? []).map(b=>Object.freeze({
      id:b.id,mixture:required(createMixture("ml",b.parts)),available:true,
    }))),
    ...(premix ? {premixOnly:true} : {}),
    ...(mixed ? {mixedSources:true} : {}),
    ...(spec.startingParts ? {
      startingMixture: required(createMixture("ml", spec.startingParts)),
    } : {}),
  });
}
function validHelp(state: BrewSession): Result<true> {
  if (state.config.mode !== "academy" || state.resetPending ||
      state.phase === "resolved") return failure("INVALID_PHASE", "Pip help is for an active Academy brew.");
  return success(true);
}
/** First four tiers reveal no target component amounts and mark the attempt assisted. */
export function nextPipHint(state: BrewSession): Result<BrewSession> {
  const valid = validHelp(state);
  if (!valid.ok) return valid;
  if (state.solutionPending || state.solutionRevealed || state.hintStep >= 4) {
    return failure("INVALID_PHASE", "The next step requires a separate solution confirmation.");
  }
  return success(Object.freeze({ ...state, assisted: true, hintStep: state.hintStep + 1 }));
}
export function requestPipSolution(state: BrewSession): Result<BrewSession> {
  const valid = validHelp(state);
  if (!valid.ok) return valid;
  if (state.solutionPending || state.solutionRevealed || state.hintStep < 4) {
    return failure("INVALID_PHASE", "Complete the four hint steps before requesting an exact solution.");
  }
  return success(Object.freeze({ ...state, solutionPending: true }));
}
export function cancelPipSolution(state: BrewSession): Result<BrewSession> {
  if (!state.solutionPending) return failure("INVALID_PHASE", "There is no solution confirmation.");
  return success(Object.freeze({ ...state, solutionPending: false }));
}
export function confirmPipSolution(state: BrewSession): Result<BrewSession> {
  if (!state.solutionPending) return failure("INVALID_PHASE", "Confirm the solution reveal first.");
  return success(Object.freeze({
    ...state, solutionPending: false, solutionRevealed: true,
    assisted: true, hintStep: 5,
  }));
}
/** Never calculate the target component amounts for a visible hint unless revealed. */
export function visibleSolution(state: BrewSession): Mixture | null {
  if (state.config.mode !== "academy" || !state.solutionRevealed) return null;
  const recipe = state.config.catalogue.recipes.find((r) => r.id === state.config.order.recipeId);
  if (!recipe) return null;
  return required(exactShare(recipe.ratio, state.config.order.requestedTotalTicks));
}
export function pipHint(spec: AcademyEncounter, step: number): string {
  if(academyRankOf(spec)==="master-alchemist"){
    switch(step){
      case 1:return "Calculate the exact final amount of each named ingredient. Both sealed bottles and raw jars are available.";
      case 2:return "For any candidate set, add the complete bottle contents by name. Reject a set that exceeds any final amount.";
      case 3:return "Subtract the premix amounts from the final shares on paper. Each nonnegative remainder must fit the raw stock AND be reachable with permitted whole tool increments.";
      case 4:return "DIFFERENT example: 15 mL at 2:3 needs 6 and 9 mL. A sealed bottle (2, 3) leaves 4 and 6 mL. Use two 2 mL pairs and two 3 mL scoops. This is not your rack.";
    }
  }
  if(academyRankOf(spec)==="senior-potionologist"){
    switch(step){
      case 1:return "Read all three named ingredients on every sealed bottle. Zero means absent; never divide a bottle.";
      case 2:return "Find the required volume of each ingredient from the ordered ratio "+ratioNumbers(spec)+" ("+ratioLabel(spec)+") and total.";
      case 3:return "Sum each of the three named amounts separately for a candidate set of whole bottles. More than two bottles may be needed. Check the exact total.";
      case 4:return "DIFFERENT example: a 12 mL order at 1:1:4 needs 2, 2, 8 mL. Combine a 4 mL bottle (1, 0, 3) with an 8 mL bottle (1, 2, 5). Read Elephant, Echo, Starfall in that order. Not this rack.";
    }
  }
  switch (step) {
    case 1: if(academyRankOf(spec)==="potionologist")
      return "Only full sealed premixes may be poured. Read both ingredient quantities on each bottle and combine complete labels to match the exact order.";
      return (academyRankOf(spec) === "potion-worker" ||
      academyRankOf(spec) === "senior-potion-worker" ?
      "The liquid already in your cauldron is conserved. Add only; do not try to pour any out. " :
      "") + "Remember the order: brew " + spec.title + " at exactly " +
      spec.targetTicks + " mL. No guesswork from the colour of the cauldron.";
    case 2: return "Read the names from left to right: " + ratioLabel(spec) +
      " at " + ratioNumbers(spec) + ". The order matters.";
    case 3:
      return academyRankOf(spec)==="potionologist" ?
        "Add the two ingredient amounts in each candidate pair of WHOLE sealed bottles, " +
        "then compare both component sums with the order's ratio AND the exact requested total. " +
        "Different bottle pairs can sometimes be valid." :
        academyRankOf(spec) === "senior-potion-worker" ?
        "Use the three named final parts, even if the order is reversed or unsimplified. " +
        "Find exact final shares, inspect every amount ALREADY in the cauldron, " +
        "then add only positive differences. Test each against that jar's whole equipment increments." :
        academyRankOf(spec) === "potion-worker" ?
        "Share the FINAL total into the named ratio parts. Look at the liquid already present " +
        "in your cauldron, then work out only the nonnegative additions. Check every proposed " +
        "addition against the tools actually available for that ingredient." :
        academyRankOf(spec) === "senior-apprentice" ?
        "Share the full order among THREE named ratio parts, then check every " +
        "whole measure: Elephant's Breath has sealed 2 mL pairs; Echo Jelly uses 3 mL scoops" +
        (spec.equipment === "triple-press" ? "; " : " or 2 mL scoops; ") +
        "Starfall Syrup needs a 4 mL press" +
        (spec.equipment === "triple-mixed" ? " or a 2 mL spoon.": ".") :
        academyRankOf(spec) === "apprentice" ?
        "First share the total into ratio parts. Then check which positive whole " +
        "tool increments can make each amount: Elephant's Breath comes only " +
        "as an indivisible pair of two 1 mL ampoules, while Echo Jelly has " +
        (spec.equipment === "paired-mixed" ?
          "both a 2 mL scoop and a 3 mL scoop." : "a 3 mL scoop.") :
        "Add the ratio parts, divide the required total by that sum, " +
        "then scale each part before choosing the measuring tools.";
    case 4:
      return academyRankOf(spec)==="potionologist" ?
        "DIFFERENT sealed-bottle example: a 10 mL order at 4:1 could use a 4 mL bottle " +
        "(3 mL Elephant, 1 mL Echo) plus a 6 mL bottle (5 mL Elephant, 1 mL Echo). " +
        "Pour BOTH full bottles to get 8 mL and 2 mL, not just the right colour. " +
        "Those are NOT this customer's bottles." :
        academyRankOf(spec) === "senior-potion-worker" ?
        "DIFFERENT three-ingredient example: to finish 20 mL at 2:3:5, final shares " +
        "are 4, 6 and 10 mL. If the cauldron already holds 2 and 3 mL of the " +
        "first two ingredients but NONE of the third, add 2, 3 and 10 mL " +
        "with the permitted whole measures. That is NOT this customer's order." :
        academyRankOf(spec) === "potion-worker" ?
        "Different add-only example: for 18 mL at 1:5, the final liquid would be " +
        "3 and 15 mL. If a cauldron ALREADY held 1 and 7 mL, add 2 and 8 mL " +
        "without removing anything. That is NOT this customer's potion." :
        academyRankOf(spec) === "senior-apprentice" ?
        "Different three-tool example: 21 mL at 4:9:8 means 21 parts, " +
        "so 4, 9 and 8 mL can be built with 2 whole pairs, 3 deep scoops " +
        "and 2 Starfall presses. That is NOT this customer's potion." :
        academyRankOf(spec) === "apprentice" ?
        "Different restricted example: 26 mL at 4:9 has 13 parts. " +
        "Each part is 2 mL, giving 8 mL of the paired ingredient " +
        "and 18 mL from three-millilitre scoops. That is NOT this customer's order." :
        academyRankOf(spec) === "crafter" ?
        "Different three-part example: 20 mL at 1:1:3 has 5 parts, " +
        "each worth 4 mL. Those different ingredients need 4, 4 and 12 mL. " +
        "Now solve this customer's different recipe." :
        "Different example: for 18 mL at 1:5, there are 6 parts. " +
        "Each part is 3 mL, so the different ingredients need 3 mL and 15 mL. " +
        "Now return to this customer's numbers.";
    default: return "Ask Pip to reveal the solution only if you choose the assisted route.";
  }
}
/** Only explicit, separately confirmed assistance can reveal the required additions. */
export function visibleAdditions(state: BrewSession): Mixture | null {
  if (state.config.mode !== "academy" || !state.solutionRevealed ||
      !state.config.startingMixture) return null;
  const target = visibleSolution(state);
  return target ? required(requiredAdditions(state.config.startingMixture, target)) : null;
}
/** Answer-gated valid FULL-bottle pair derived from actual authored source.
 * Runtime lesson data contains neither witness ids nor intended solutions. */
export function visiblePremixCombination(state:BrewSession):readonly string[] | null{
  if(!state.config.premixOnly || !state.solutionRevealed)return null;
  const final=visibleSolution(state);
  if(!final)return null;
  if(final.components.length===3)return wholeBottleSets(state.config.bottles,final)[0]??null;
  for(let i=0;i<state.config.bottles.length;i++){
    for(let j=i+1;j<state.config.bottles.length;j++){
      const first=state.config.bottles[i]!,second=state.config.bottles[j]!;
      const sum=addMixtures(first.mixture,second.mixture);
      if(sum.ok && sameMixture(sum.value,final))return Object.freeze([first.id,second.id]);
    }
  }
  return null;
}
/** Reveal a computed legal fresh-rack plan only after separate confirmation. */
export function visibleMixedPlan(state:BrewSession):MixedPlan|null{
  if(!state.config.mixedSources||!state.solutionRevealed)return null;
  const target=visibleSolution(state);if(!target)return null;
  const bench=newWorkbench("ml",state.config.tools,state.config.stock,state.config.bottles);
  if(!bench.ok)return null;
  const plans=mixedPlans(bench.value,target);
  return plans.ok?plans.value.find(p=>p.bottles.length&&p.raw.length)??null:null;
}
export interface AcademyRecord {
  readonly id: string;
  readonly attempts: number;
  readonly successfulServes: number;
  readonly assistedCompletions: number;
  readonly independentlyMastered: boolean;
}
export interface AcademyProgress {
  readonly records: readonly AcademyRecord[];
  /** Stable per-tab attempt keys, never student identifiers. */
  readonly recorded: readonly string[];
}
export function newAcademyProgress(): AcademyProgress {
  return Object.freeze({
    records: Object.freeze(ALL_ACADEMY_ENCOUNTERS.map((spec) => Object.freeze({
      id: spec.id, attempts: 0, successfulServes: 0,
      assistedCompletions: 0, independentlyMastered: false,
    }))),
    recorded: Object.freeze([]),
  });
}
export function recordAcademyResult(progress: AcademyProgress, session: BrewSession): Result<AcademyProgress> {
  if (session.config.mode !== "academy" || session.phase !== "resolved" ||
      session.servedCount !== 1 || !session.verdict || session.resetPending ||
      !Number.isSafeInteger(session.attemptNumber) || session.attemptNumber < 1 ||
      !getAcademyEncounter(session.config.encounterId)) {
    return failure("INVALID_PHASE", "Only a served, resolved Academy encounter can be recorded.");
  }
  const key = session.config.encounterId + ":" + session.attemptNumber;
  if (progress.recorded.includes(key)) return success(progress);
  const check = recheckAcademyOutcome(session);
  if (!check.ok) return check;
  if (check.value !== session.verdict.orderAccepted) {
    return failure("MALFORMED", "The reported verdict does not match the actual brewed mixture.");
  }
  const accepted = check.value;
  const spec = getAcademyEncounter(session.config.encounterId)!;
  return success(Object.freeze({
    records: Object.freeze(progress.records.map((record) => record.id === spec.id ?
      Object.freeze({
        ...record,
        attempts: record.attempts + 1,
        successfulServes: record.successfulServes + (accepted ? 1 : 0),
        assistedCompletions: record.assistedCompletions + (accepted && session.assisted ? 1 : 0),
        independentlyMastered: record.independentlyMastered ||
          (accepted && !session.assisted && spec.kind === "challenge"),
      }) : record)),
    recorded: Object.freeze([...progress.recorded, key]),
  }));
}
export function academyRecord(progress: AcademyProgress, id: string): AcademyRecord | undefined {
  return progress.records.find((record) => record.id === id);
}
export function nextAcademyEncounter(id: string): AcademyEncounter | null {
  const spec = getAcademyEncounter(id);
  if (!spec) return null;
  const rank = academyRankEncounters(academyRankOf(spec));
  const current = rank.findIndex((item) => item.id === id);
  return rank[current + 1] ?? null;
}
/** Independent scoring uses the validated order verdict, not the first tool path. */
export function recheckAcademyOutcome(session: BrewSession): Result<boolean> {
  if (session.config.mode !== "academy" || session.phase !== "resolved" || !session.bottled) {
    return failure("INVALID_PHASE", "No Academy bottle has been served.");
  }
  const spec=getAcademyEncounter(session.config.encounterId);
  if(spec&&academyRankOf(spec)==="master-alchemist"){
    const trusted=academyBrewConfig(spec);
    if(!session.config.mixedSources||session.config.premixOnly||session.config.startingMixture||
       session.config.order.id!==trusted.order.id||session.config.order.recipeId!==trusted.order.recipeId||
       session.config.order.requestedTotalTicks!==trusted.order.requestedTotalTicks)
      return failure("MALFORMED","Master Alchemist requires the original authored order and mixed sources.");
    const original=newWorkbench("ml",trusted.tools,trusted.stock,trusted.bottles);
    if(!original.ok)return original;
    const claimed=newWorkbench("ml",session.config.tools,session.config.stock,session.config.bottles);
    if(!claimed.ok)return claimed;
    const checkedConfig=auditMixedWorkbench(original.value,claimed.value);
    if(!checkedConfig.ok)return checkedConfig;
    const actual=auditMixedWorkbench(original.value,session.workbench);
    if(!actual.ok)return actual;
    if(!sameMixture(actual.value,session.bottled))return failure("MALFORMED","Served mixture differs from conserved sources.");
    const verdict=evaluateOrder(trusted.catalogue,trusted.order,session.bottled);
    if(!verdict.ok)return verdict;
    return success(verdict.value.orderAccepted);
  }
  const trusted=spec&&academyRankOf(spec)==="senior-potionologist"?academyBrewConfig(spec):null;
  if(trusted && (!session.config.premixOnly || session.config.tools.length || session.config.stock.length || session.config.startingMixture ||
    session.workbench.tools.length || session.workbench.stock.length || session.config.order.requestedTotalTicks!==trusted.order.requestedTotalTicks || session.config.order.recipeId!==trusted.order.recipeId ||
    session.config.bottles.length!==trusted.bottles.length || trusted.bottles.some(b=>!session.config.bottles.some(c=>c.id===b.id&&c.available&&sameMixture(c.mixture,b.mixture)))))
    return failure("MALFORMED","Senior Potionologist requires original authored sources and exact order.");
  if(session.config.premixOnly){
    const validated=createWorkbench(session.workbench);
    if(!validated.ok)return validated;
    if(session.config.bottles.length!==6 ||
       validated.value.bottles.length!==session.config.bottles.length)
      return failure("MALFORMED","Potionologist's sealed bottle stock is inconsistent.");
    let reconstructed=required(emptyMixture("ml"));
    let poured=0;
    for(const original of session.config.bottles){
      const actual=validated.value.bottles.find(b=>b.id===original.id);
      if(!actual || !original.available || !sameMixture(original.mixture,actual.mixture))
        return failure("MALFORMED","A source bottle was replaced or changed.");
      if(!actual.available){
        const added=addMixtures(reconstructed,actual.mixture);
        if(!added.ok)return added;
        reconstructed=added.value;
        poured++;
      }
    }
    if(poured===0 || !sameMixture(reconstructed,session.bottled) ||
       !sameMixture(reconstructed,session.workbench.mixture) ||
       reconstructed.totalTicks>30 ||
       reconstructed.components.some(x=>x.ticks>20))
      return failure("MALFORMED","Potionologist's served mixture must equal the sum of complete consumed bottles.");
  }
  if (session.config.startingMixture) {
    const delta = requiredAdditions(session.config.startingMixture, session.bottled);
    if (!delta.ok) return delta; // A pre-existing component may never be removed.
    if (delta.value.totalTicks === 0) {
      return failure("INVALID_PHASE", "Potion Worker must add an ingredient before serving.");
    }
  }
  const verdict = evaluateOrder(trusted?.catalogue??session.config.catalogue, trusted?.order??session.config.order, session.bottled);
  if (!verdict.ok) return verdict;
  return success(verdict.value.orderAccepted);
}
