/**
 * PR03/PR04: exact replayable practice and authored Academy brews. No persistence,
 * scoring, campaign state, animations or hidden witness-answer data.
 * All ingredient arithmetic delegates to the PR02 domain.
 */
import { evaluateOrder, validateOrder } from "../domain/catalogue.ts";
import type { Catalogue, Order, OrderVerdict } from "../domain/catalogue.ts";
import { addMixtures, exactShare, requiredAdditions, sameMixture, failure, success } from "../domain/exact.ts";
import type { Mixture, Result } from "../domain/exact.ts";
import { addWithTool, newWorkbench, preloadStartingMixture, planToolUses, transferWholeBottle } from "../domain/equipment.ts";
import type { Bottle, StockEntry, ToolSpec, Workbench } from "../domain/equipment.ts";
import { wholeBottleSets } from "../domain/premix.ts";
import { mixedPlans } from "../domain/mixed.ts";
import { knownPracticeRecipe, practiceCatalogue, LIBRARY_TOOLS } from "../data/recipe-library.ts";

function required<T>(result: Result<T>): T {
  if (!result.ok) throw new Error("Invalid PR03 authored practice data: " + result.error.message);
  return result.value;
}
export const PRACTICE_CATALOGUE: Catalogue = required(practiceCatalogue("hearing"));
export const PRACTICE_ORDER: Order = required(validateOrder(PRACTICE_CATALOGUE, {
  id: "practice-hearing", recipeId: "hearing", requestedTotalTicks: 10,
}));
export const PRACTICE_BOTTLE_ID = "moonlit-sample";
export const PRACTICE_MAX_USES = 5;

export interface BrewConfig {
  readonly mode: "practice" | "academy";
  readonly encounterId: string;
  readonly title: string;
  readonly catalogue: Catalogue;
  readonly order: Order;
  readonly tools: readonly ToolSpec[];
  readonly stock: readonly StockEntry[];
  readonly bottles: readonly Bottle[];
  /** PR08 pre-existing potion, with raw stock charged exactly once on setup. */
  readonly startingMixture?: Mixture;
  /** PR10: sealed full premixes are the ONLY measuring apparatus. */
  readonly premixOnly?: boolean;
  /** PR12: whole sealed sources and bounded raw tools in the same cauldron. */
  readonly mixedSources?: boolean;
}
export type BrewPhase = "measuring" | "bottled" | "resolved";
export interface BrewSession {
  readonly config: BrewConfig;
  readonly attemptNumber: number;
  /** Opt-in Pip help only: automatic initial guidance does not count as a request. */
  readonly hintStep: number;
  readonly assisted: boolean;
  readonly solutionPending: boolean;
  readonly solutionRevealed: boolean;
  readonly phase: BrewPhase;
  readonly workbench: Workbench;
  readonly selectedIngredientId: string | null;
  readonly selectedToolId: string | null;
  readonly selectedBottleId: string | null;
  readonly toolUses: number;
  readonly bottled: Mixture | null;
  readonly verdict: OrderVerdict | null;
  readonly servedCount: number;
  readonly resetPending: boolean;
  /** View-only; toggling or skipping motion cannot alter an order. */
  readonly reactionSkipped: boolean;
}

const PRACTICE_CONFIG: BrewConfig = Object.freeze({
  mode: "practice", encounterId: "practice", title: "Keen Hearing",
  catalogue: PRACTICE_CATALOGUE, order: PRACTICE_ORDER,
  tools: Object.freeze([
    { id: "dropper", dimensionId: "ml", incrementTicks: 1, allowedIngredientIds: [] },
    { id: "scoop", dimensionId: "ml", incrementTicks: 2, allowedIngredientIds: [] },
  ]),
  stock: Object.freeze([
    { ingredientId: "elephant-breath", dimensionId: "ml", availableTicks: 20 },
    { ingredientId: "echo-jelly", dimensionId: "ml", availableTicks: 20 },
  ]),
  bottles: Object.freeze([
    { id: PRACTICE_BOTTLE_ID, mixture: requiredMix(), available: true },
  ]),
});
/** All session creation uses the same validated PR02 equipment engine. */
export function startConfiguredBrew(config: BrewConfig, attemptNumber = 1): BrewSession {
  if (!Number.isSafeInteger(attemptNumber) || attemptNumber < 1) {
    throw new Error("Invalid attempt number.");
  }
  required(validateOrder(config.catalogue, config.order));
  const empty = required(newWorkbench("ml", config.tools, config.stock, config.bottles));
  let workbench = empty;
  if(config.mixedSources){
    if(config.mode!=="academy"||config.premixOnly||config.startingMixture)
      throw Error("Master Alchemist cannot mix Academy source modes.");
    const recipe=config.catalogue.recipes.find(r=>r.id===config.order.recipeId);
    if(!recipe)throw Error("Missing mixed-source recipe.");
    const target=required(exactShare(recipe.ratio,config.order.requestedTotalTicks));
    const plans=required(mixedPlans(empty,target));
    if(plans.length<2||plans.some(p=>!p.bottles.length||!p.raw.length))
      throw Error("Master Alchemist requires two legal genuinely mixed-source paths.");
  }
  if (config.premixOnly) {
    if(config.mode!=="academy" || config.startingMixture ||
       config.tools.length!==0 || config.stock.length!==0 ||
       workbench.bottles.length!==6) {
      throw new Error("Potionologist scroll must have six sealed premixes and no raw measurement tools.");
    }
    const recipe=config.catalogue.recipes.find(x=>x.id===config.order.recipeId);
    if(!recipe) throw new Error("Potionologist target recipe is missing.");
    const target=required(exactShare(recipe.ratio,config.order.requestedTotalTicks));
    if(target.totalTicks>30 || target.components.some(x=>x.ticks>20))
      throw new Error("Potionologist target exceeds cauldron capacity.");
    let combinations=0;
    for(let i=0;i<workbench.bottles.length;i++){
      const first=workbench.bottles[i]!;
      if(!first.available) throw new Error("Potionologist premixes must begin sealed.");
      if(first.mixture.totalTicks>30 || first.mixture.components.some(c=>c.ticks>20))throw new Error("Bottle exceeds cauldron capacity.");
      if(target.components.length===3 && (first.mixture.components.length<2 || first.mixture.components.some(c=>!target.components.some(t=>t.ingredientId===c.ingredientId))))throw new Error("Senior Potionologist requires two or three known components per sealed source.");
      for(let j=i+1;j<workbench.bottles.length;j++){
        const sum=addMixtures(first.mixture,workbench.bottles[j]!.mixture);
        if(sum.ok && sameMixture(sum.value,target))combinations++;
      }
    }
    if(target.components.length===3)combinations=wholeBottleSets(workbench.bottles,target).length;
    if(combinations<2)throw new Error("Potionologist authoring requires two legal whole-bottle solutions.");
  }
  if (config.startingMixture) {
    const recipe = config.catalogue.recipes.find((item) =>
      item.id === config.order.recipeId);
    if (!recipe) throw new Error("Starting mixture has no valid target recipe.");
    const target = required(exactShare(recipe.ratio, config.order.requestedTotalTicks));
    const requiredDelta = required(requiredAdditions(config.startingMixture, target));
    if (requiredDelta.totalTicks === 0 || config.startingMixture.totalTicks >= target.totalTicks ||
        target.totalTicks > 30 || target.components.some((part) => part.ticks > 20)) {
      throw new Error("A Potion Worker scroll must require positive, bounded additions.");
    }
    for (const part of requiredDelta.components) {
      required(planToolUses(part.ticks, config.tools, part.ingredientId));
    }
    workbench = required(preloadStartingMixture(empty, config.startingMixture));
  }
  return Object.freeze({
    config, attemptNumber, phase: "measuring", workbench,
    selectedIngredientId: null, selectedToolId: null, selectedBottleId: null, toolUses: 1,
    bottled: null, verdict: null, servedCount: 0,
    resetPending: false, reactionSkipped: false,
    hintStep: 0, assisted: false, solutionPending: false,
    solutionRevealed: false,
  });
}
export function startPractice(): BrewSession {
  return startConfiguredBrew(PRACTICE_CONFIG);
}
/** Explicit practice order selection, entirely separate from Academy and
 * future campaign visibility. Classic PR03 remains the same two-recipe bench. */
export function startRecipePractice(id:string):BrewSession{
  if(id==="hearing")return startPractice();
  const spec=knownPracticeRecipe(id);
  if(!spec)throw Error("Choose a known practice recipe.");
  const catalogue=required(practiceCatalogue(id));
  const order=required(validateOrder(catalogue,{id:"practice-"+id,recipeId:id,requestedTotalTicks:spec.practiceTotal}));
  return startConfiguredBrew(Object.freeze({
    mode:"practice",encounterId:"practice-"+id,title:spec.label,catalogue,order,tools:LIBRARY_TOOLS,
    stock:Object.freeze(catalogue.ingredients.map(i=>Object.freeze({ingredientId:i.id,dimensionId:i.dimensionId,availableTicks:20}))),
    bottles:id==="twisty"?PRACTICE_CONFIG.bottles:Object.freeze([]),
  }));
}
function requiredMix(): Mixture {
  const ratio = PRACTICE_CATALOGUE.recipes.find((item) => item.id === "twisty");
  if (!ratio) throw new Error("Missing premix recipe");
  const { exactShare } = ratioTools();
  return required(exactShare(ratio.ratio, 4));
}
/** Keep the fixture independent of the answer-bearing Academy witness file. */
function ratioTools(): { exactShare: typeof import("../domain/exact.ts").exactShare } {
  return { exactShare: exactShareReference };
}
import { exactShare as exactShareReference } from "../domain/exact.ts";

function allowed(session: BrewSession, phase: BrewPhase = "measuring"): Result<true> {
  if (session.resetPending || session.phase !== phase) {
    return failure("INVALID_PHASE", "Finish or cancel the current step first.");
  }
  return success(true);
}
export function selectIngredient(state: BrewSession, ingredientId: string): Result<BrewSession> {
  const gate = allowed(state);
  if (!gate.ok) return gate;
  if (state.config.premixOnly) return failure("INVALID_PHASE", "Use only sealed whole bottles in Potionologist.");
  if (!state.config.catalogue.ingredients.some((item) => item.id === ingredientId)) {
    return failure("UNKNOWN_REFERENCE", "Choose a labelled jar.");
  }
  return success(Object.freeze({
    ...state, selectedIngredientId: ingredientId, selectedToolId: null, toolUses: 1,
    ...(state.config.mixedSources?{selectedBottleId:null}:{}),
  }));
}
export function selectTool(state: BrewSession, toolId: string): Result<BrewSession> {
  const gate = allowed(state);
  if (!gate.ok) return gate;
  if (state.config.premixOnly) return failure("INVALID_PHASE", "Use only sealed whole bottles in Potionologist.");
  if (!state.selectedIngredientId) return failure("INVALID_TOOL", "Choose a jar before measuring.");
  const tool = state.workbench.tools.find((item) => item.id === toolId);
  if (!tool || (tool.allowedIngredientIds.length > 0 &&
    !tool.allowedIngredientIds.includes(state.selectedIngredientId))) {
    return failure("INVALID_TOOL", "That tool cannot measure the selected ingredient.");
  }
  return success(Object.freeze({ ...state, selectedToolId: toolId, toolUses: 1 }));
}
export function selectUses(state: BrewSession, uses: number): Result<BrewSession> {
  const gate = allowed(state);
  if (!gate.ok) return gate;
  if (state.config.premixOnly) return failure("INVALID_PHASE", "Use only sealed whole bottles in Potionologist.");
  if (!state.selectedToolId || !Number.isSafeInteger(uses) ||
      uses < 1 || uses > PRACTICE_MAX_USES) {
    return failure("INVALID_QUANTITY", "Choose between one and five complete measures.");
  }
  return success(Object.freeze({ ...state, toolUses: uses }));
}
export function preparedTicks(state: BrewSession): number {
  const tool = state.workbench.tools.find((item) => item.id === state.selectedToolId);
  return tool && state.selectedIngredientId ? tool.incrementTicks * state.toolUses : 0;
}

/** One explicit commit per newly prepared measure; double activation is rejected. */
export function pourMeasure(state: BrewSession): Result<BrewSession> {
  const gate = allowed(state);
  if (!gate.ok) return gate;
  if (state.config.premixOnly) return failure("INVALID_PHASE", "Use only sealed whole bottles in Potionologist.");
  if (!state.selectedIngredientId || !state.selectedToolId) {
    return failure("INVALID_TOOL", "Select a jar and prepare a tool before pouring.");
  }
  if(state.config.mixedSources && (!Number.isSafeInteger(state.toolUses)||state.toolUses<1||state.toolUses>PRACTICE_MAX_USES||state.selectedBottleId))
    return failure("INVALID_QUANTITY","Prepare one to five legal raw measures, separately from sealed bottles.");
  if (state.config.startingMixture &&
      state.workbench.mixture.totalTicks + preparedTicks(state) > 30) {
    return failure("UNATTAINABLE", "The cauldron holds at most 30 mL for this adjustment.");
  }
  const added = addWithTool(state.workbench, state.selectedIngredientId,
    preparedTicks(state), state.selectedToolId);
  if (!added.ok) return added;
  if((state.config.mixedSources||state.config.encounterId.startsWith("practice-"))&&(added.value.mixture.totalTicks>30||added.value.mixture.components.some(c=>c.ticks>20)))
    return failure("UNATTAINABLE","The cauldron holds only 30 mL total and 20 mL of each ingredient.");
  return success(Object.freeze({
    ...state, workbench: added.value, selectedToolId: null, toolUses: 1,
  }));
}
/** Selecting a labelled bottle does not commit its contents.
 * The student can inspect the source and deliberately pour it whole. */
export function selectPremixBottle(state:BrewSession,bottleId:string):Result<BrewSession>{
  const gate=allowed(state);
  if(!gate.ok)return gate;
  if(!state.config.premixOnly&&!state.config.mixedSources)return failure("INVALID_PHASE","This Academy scroll has no sealed bottle rack.");
  const source=state.workbench.bottles.find(x=>x.id===bottleId);
  if(!source)return failure("UNKNOWN_BOTTLE","This bottle is not on the shelf.");
  if(!source.available)return failure("BOTTLE_CONSUMED","This sealed bottle has already been poured.");
  return success(Object.freeze({...state,selectedBottleId:bottleId,...(state.config.mixedSources?{selectedIngredientId:null,selectedToolId:null,toolUses:1}:{})}));
}
export function pourSelectedPremix(state:BrewSession):Result<BrewSession>{
  if((!state.config.premixOnly&&!state.config.mixedSources) || !state.selectedBottleId)
    return failure("INVALID_PHASE","Select a complete labelled bottle before pouring.");
  return pourWholePremix(state,state.selectedBottleId);
}
/** PR02 only supports the full sealed bottle. No inferred fractional pouring. */
export function pourWholePremix(state: BrewSession, bottleId: string): Result<BrewSession> {
  const gate = allowed(state);
  if (!gate.ok) return gate;
  if((state.config.premixOnly||state.config.mixedSources) && state.selectedBottleId!==bottleId)
    return failure("INVALID_PHASE","Choose the sealed bottle before the complete transfer.");
  const added = transferWholeBottle(state.workbench, bottleId);
  if (!added.ok) return added;
  if((state.config.premixOnly||state.config.mixedSources) &&
     (added.value.mixture.totalTicks>30 ||
      added.value.mixture.components.some(x=>x.ticks>20))){
    return failure("UNATTAINABLE","The cauldron can hold only 30 mL total and 20 mL of each ingredient.");
  }
  return success(Object.freeze({
    ...state,workbench:added.value,selectedBottleId:null,selectedToolId:null,toolUses:1,
  }));
}
export function bottleBrew(state: BrewSession): Result<BrewSession> {
  const gate = allowed(state);
  if (!gate.ok) return gate;
  if (state.workbench.mixture.totalTicks === 0) {
    return failure("EMPTY_MIXTURE", "Measure something before sealing the bottle.");
  }
  if(state.config.premixOnly && !state.workbench.bottles.some(b=>!b.available)){
    return failure("INVALID_PHASE","Pour at least one whole sealed bottle first.");
  }
  if (state.config.startingMixture &&
      sameMixture(state.workbench.mixture, state.config.startingMixture)) {
    return failure("INVALID_PHASE", "Add a measured ingredient before sealing the prepared potion.");
  }
  return success(Object.freeze({
    ...state, phase: "bottled", bottled: state.workbench.mixture,
    selectedToolId: null, toolUses: 1,
  }));
}
export function serveBrew(state: BrewSession): Result<BrewSession> {
  const gate = allowed(state, "bottled");
  if (!gate.ok) return gate;
  if (!state.bottled || state.servedCount !== 0) {
    return failure("INVALID_PHASE", "This brew has already been served.");
  }
  const outcome = evaluateOrder(state.config.catalogue, state.config.order, state.bottled);
  if (!outcome.ok) return outcome;
  return success(Object.freeze({
    ...state, phase: "resolved", verdict: outcome.value, servedCount: 1,
  }));
}
export function skipReaction(state: BrewSession): Result<BrewSession> {
  if (state.phase !== "resolved") return failure("INVALID_PHASE", "No reaction to skip.");
  if (state.reactionSkipped) return success(state);
  return success(Object.freeze({ ...state, reactionSkipped: true }));
}
export function requestReset(state: BrewSession): Result<BrewSession> {
  if (state.resetPending) return success(state);
  return success(Object.freeze({ ...state, resetPending: true }));
}
export function cancelReset(state: BrewSession): Result<BrewSession> {
  if (!state.resetPending) return failure("INVALID_PHASE", "No reset requested.");
  return success(Object.freeze({ ...state, resetPending: false }));
}
export function confirmReset(state: BrewSession): Result<BrewSession> {
  if (!state.resetPending) return failure("INVALID_PHASE", "Confirm the reset first.");
  // Practice stock is local to this attempt, never a campaign resource.
  return success(startConfiguredBrew(state.config, state.attemptNumber + 1));
}
