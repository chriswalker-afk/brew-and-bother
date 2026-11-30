/**
 * PR03/PR04: exact replayable practice and authored Academy brews. No persistence,
 * scoring, campaign state, animations or hidden witness-answer data.
 * All ingredient arithmetic delegates to the PR02 domain.
 */
import { evaluateOrder, validateCatalogue, validateOrder } from "../domain/catalogue.ts";
import type { Catalogue, Order, OrderVerdict } from "../domain/catalogue.ts";
import { exactShare, requiredAdditions, sameMixture, failure, success } from "../domain/exact.ts";
import type { Mixture, Result } from "../domain/exact.ts";
import { addWithTool, newWorkbench, preloadStartingMixture, planToolUses, transferWholeBottle } from "../domain/equipment.ts";
import type { Bottle, StockEntry, ToolSpec, Workbench } from "../domain/equipment.ts";

function required<T>(result: Result<T>): T {
  if (!result.ok) throw new Error("Invalid PR03 authored practice data: " + result.error.message);
  return result.value;
}
export const PRACTICE_CATALOGUE: Catalogue = required(validateCatalogue({
  dimensions: [{ id: "ml", label: "Liquid essence", baseUnit: "mL" }],
  ingredients: [
    { id: "elephant-breath", label: "Elephant's Breath", dimensionId: "ml" },
    { id: "echo-jelly", label: "Echo Jelly", dimensionId: "ml" },
  ],
  effects: [
    { id: "keen-hearing", label: "Keen Hearing" },
    { id: "silly-ears", label: "Twisty Ears" },
  ],
  recipes: [
    {
      id: "hearing", dimensionId: "ml", effectId: "keen-hearing",
      parts: [
        { ingredientId: "elephant-breath", parts: 2 },
        { ingredientId: "echo-jelly", parts: 3 },
      ],
    },
    {
      id: "twisty", dimensionId: "ml", effectId: "silly-ears",
      parts: [
        { ingredientId: "elephant-breath", parts: 1 },
        { ingredientId: "echo-jelly", parts: 1 },
      ],
    },
  ],
}));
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
    selectedIngredientId: null, selectedToolId: null, toolUses: 1,
    bottled: null, verdict: null, servedCount: 0,
    resetPending: false, reactionSkipped: false,
    hintStep: 0, assisted: false, solutionPending: false,
    solutionRevealed: false,
  });
}
export function startPractice(): BrewSession {
  return startConfiguredBrew(PRACTICE_CONFIG);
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
  if (!state.config.catalogue.ingredients.some((item) => item.id === ingredientId)) {
    return failure("UNKNOWN_REFERENCE", "Choose a labelled jar.");
  }
  return success(Object.freeze({
    ...state, selectedIngredientId: ingredientId, selectedToolId: null, toolUses: 1,
  }));
}
export function selectTool(state: BrewSession, toolId: string): Result<BrewSession> {
  const gate = allowed(state);
  if (!gate.ok) return gate;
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
  if (!state.selectedIngredientId || !state.selectedToolId) {
    return failure("INVALID_TOOL", "Select a jar and prepare a tool before pouring.");
  }
  if (state.config.startingMixture &&
      state.workbench.mixture.totalTicks + preparedTicks(state) > 30) {
    return failure("UNATTAINABLE", "The cauldron holds at most 30 mL for this adjustment.");
  }
  const added = addWithTool(state.workbench, state.selectedIngredientId,
    preparedTicks(state), state.selectedToolId);
  if (!added.ok) return added;
  return success(Object.freeze({
    ...state, workbench: added.value, selectedToolId: null, toolUses: 1,
  }));
}
/** PR02 only supports the full sealed bottle. No inferred fractional pouring. */
export function pourWholePremix(state: BrewSession, bottleId: string): Result<BrewSession> {
  const gate = allowed(state);
  if (!gate.ok) return gate;
  const added = transferWholeBottle(state.workbench, bottleId);
  if (!added.ok) return added;
  return success(Object.freeze({ ...state, workbench: added.value, selectedToolId: null, toolUses: 1 }));
}
export function bottleBrew(state: BrewSession): Result<BrewSession> {
  const gate = allowed(state);
  if (!gate.ok) return gate;
  if (state.workbench.mixture.totalTicks === 0) {
    return failure("EMPTY_MIXTURE", "Measure something before sealing the bottle.");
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
