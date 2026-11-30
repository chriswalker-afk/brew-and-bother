/**
 * PR03: one deliberately small, replayable practice brew. No persistence,
 * scoring, campaign state, animations or hidden witness-answer data.
 * All ingredient arithmetic delegates to the PR02 domain.
 */
import { evaluateOrder, validateCatalogue, validateOrder } from "../domain/catalogue.ts";
import type { Catalogue, Order, OrderVerdict } from "../domain/catalogue.ts";
import { failure, success } from "../domain/exact.ts";
import type { Mixture, Result } from "../domain/exact.ts";
import { addWithTool, newWorkbench, transferWholeBottle } from "../domain/equipment.ts";
import type { Workbench } from "../domain/equipment.ts";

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

export type BrewPhase = "measuring" | "bottled" | "resolved";
export interface BrewSession {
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

export function startPractice(): BrewSession {
  const premix = required(newWorkbench("ml", [
    { id: "dropper", dimensionId: "ml", incrementTicks: 1, allowedIngredientIds: [] },
    { id: "scoop", dimensionId: "ml", incrementTicks: 2, allowedIngredientIds: [] },
  ], [
    { ingredientId: "elephant-breath", dimensionId: "ml", availableTicks: 20 },
    { ingredientId: "echo-jelly", dimensionId: "ml", availableTicks: 20 },
  ], [
    {
      id: PRACTICE_BOTTLE_ID,
      mixture: requiredMix(),
      available: true,
    },
  ]));
  return Object.freeze({
    phase: "measuring", workbench: premix,
    selectedIngredientId: null, selectedToolId: null,
    toolUses: 1, bottled: null, verdict: null,
    servedCount: 0, resetPending: false, reactionSkipped: false,
  });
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
  if (!PRACTICE_CATALOGUE.ingredients.some((item) => item.id === ingredientId)) {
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
  if (!state.workbench.tools.some((item) => item.id === toolId)) {
    return failure("INVALID_TOOL", "Unknown measuring tool.");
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
  const outcome = evaluateOrder(PRACTICE_CATALOGUE, PRACTICE_ORDER, state.bottled);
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
  return success(startPractice());
}
