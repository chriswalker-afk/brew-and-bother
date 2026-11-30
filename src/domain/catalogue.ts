/** Validated catalogue and chemical/order evaluation are separate concepts. */
import {
  canonicalRatio, exactShare, failure, isId, isRecord, isTicks, ratioOfMixture,
  success, validateMixture,
} from "./exact.ts";
import type { CanonicalRatio, Mixture, RatioPart, Result } from "./exact.ts";

export interface DimensionSpec {
  readonly id: string;
  readonly label: string;
  readonly baseUnit: string;
}
export interface IngredientSpec {
  readonly id: string;
  readonly label: string;
  readonly dimensionId: string;
}
export interface EffectSpec {
  readonly id: string;
  readonly label: string;
}
export interface RecipeSpec {
  readonly id: string;
  readonly effectId: string;
  readonly dimensionId: string;
  /** Keeps author-defined display order; canonical ratio uses sorted IDs. */
  readonly parts: readonly RatioPart[];
  readonly ratio: CanonicalRatio;
}
export interface Catalogue {
  readonly dimensions: readonly DimensionSpec[];
  readonly ingredients: readonly IngredientSpec[];
  readonly effects: readonly EffectSpec[];
  readonly recipes: readonly RecipeSpec[];
}
export interface Order {
  readonly id: string;
  readonly recipeId: string;
  readonly requestedTotalTicks: number;
}
export type OrderReason =
  | "success" | "wrong-volume" | "wrong-dimension"
  | "alternate-effect" | "wrong-recipe" | "unknown-effect";
export interface OrderVerdict {
  readonly orderAccepted: boolean;
  readonly reason: OrderReason;
  readonly effectId: string | null;
  readonly recipeId: string | null;
  readonly actualTotalTicks: number;
  readonly expectedTotalTicks: number;
}

function fields(value: Record<string, unknown>, names: readonly string[]): boolean {
  return Object.keys(value).length === names.length &&
    names.every((name) => Object.hasOwn(value, name));
}
function label(value: unknown): value is string {
  return typeof value === "string" && value.trim() === value &&
    value.length > 0 && value.length <= 120;
}
function entries(raw: unknown): raw is readonly unknown[] {
  return Array.isArray(raw) && raw.length > 0 && raw.length <= 200;
}
function duplicate<T extends { readonly id: string }>(rows: readonly T[]): Result<true> {
  const seen = new Map<string, T>();
  for (const entry of rows) {
    const old = seen.get(entry.id);
    if (old) {
      return failure(JSON.stringify(old) === JSON.stringify(entry) ? "DUPLICATE_ID" : "CONFLICTING_ID",
        "The ID " + entry.id + " occurs more than once.");
    }
    seen.set(entry.id, entry);
  }
  return success(true);
}

export function validateCatalogue(raw: unknown): Result<Catalogue> {
  if (!isRecord(raw) || !fields(raw, ["dimensions", "ingredients", "effects", "recipes"]) ||
      !entries(raw.dimensions) || !entries(raw.ingredients) ||
      !entries(raw.effects) || !entries(raw.recipes)) {
    return failure("MALFORMED", "Catalogue needs nonempty dimensions, ingredients, effects and recipes.");
  }

  const dimensions: DimensionSpec[] = [];
  for (const d of raw.dimensions) {
    if (!isRecord(d) || !fields(d, ["id", "label", "baseUnit"]) ||
        !isId(d.id) || !label(d.label) || !label(d.baseUnit)) {
      return failure("MALFORMED", "Invalid dimension definition.");
    }
    dimensions.push(Object.freeze({ id: d.id, label: d.label, baseUnit: d.baseUnit }));
  }
  const uniqueDimensions = duplicate(dimensions);
  if (!uniqueDimensions.ok) return uniqueDimensions;
  const knownDimensions = new Set(dimensions.map((d) => d.id));

  const ingredients: IngredientSpec[] = [];
  for (const i of raw.ingredients) {
    if (!isRecord(i) || !fields(i, ["id", "label", "dimensionId"]) ||
        !isId(i.id) || !label(i.label) || !isId(i.dimensionId)) {
      return failure("MALFORMED", "Invalid ingredient definition.");
    }
    if (!knownDimensions.has(i.dimensionId)) {
      return failure("UNKNOWN_REFERENCE", "Unknown ingredient dimension: " + i.dimensionId);
    }
    ingredients.push(Object.freeze({ id: i.id, label: i.label, dimensionId: i.dimensionId }));
  }
  const uniqueIngredients = duplicate(ingredients);
  if (!uniqueIngredients.ok) return uniqueIngredients;
  const knownIngredients = new Map(ingredients.map((i) => [i.id, i]));

  const effects: EffectSpec[] = [];
  for (const e of raw.effects) {
    if (!isRecord(e) || !fields(e, ["id", "label"]) || !isId(e.id) || !label(e.label)) {
      return failure("MALFORMED", "Invalid effect definition.");
    }
    effects.push(Object.freeze({ id: e.id, label: e.label }));
  }
  const uniqueEffects = duplicate(effects);
  if (!uniqueEffects.ok) return uniqueEffects;
  const knownEffects = new Set(effects.map((e) => e.id));

  const recipes: RecipeSpec[] = [];
  const usedKeys = new Set<string>();
  for (const r of raw.recipes) {
    if (!isRecord(r) || !fields(r, ["id", "effectId", "dimensionId", "parts"]) ||
        !isId(r.id) || !isId(r.effectId) || !isId(r.dimensionId)) {
      return failure("MALFORMED", "Invalid recipe definition.");
    }
    if (!knownEffects.has(r.effectId) || !knownDimensions.has(r.dimensionId)) {
      return failure("UNKNOWN_REFERENCE", "Unknown recipe effect or dimension.");
    }
    const ratio = canonicalRatio(r.dimensionId, r.parts);
    if (!ratio.ok) return ratio;
    for (const part of ratio.value.parts) {
      const ingredient = knownIngredients.get(part.ingredientId);
      if (!ingredient) return failure("UNKNOWN_REFERENCE", "Unknown recipe ingredient: " + part.ingredientId);
      if (ingredient.dimensionId !== r.dimensionId) {
        return failure("DIMENSION_MISMATCH", "Recipe combines incompatible ingredient dimensions.");
      }
    }
    if (usedKeys.has(ratio.value.key)) {
      return failure("AMBIGUOUS_RECIPE", "Two recipes have the same canonical ingredients and ratio.");
    }
    usedKeys.add(ratio.value.key);
    recipes.push(Object.freeze({
      id: r.id, effectId: r.effectId, dimensionId: r.dimensionId,
      parts: ratio.value.parts, ratio: ratio.value,
    }));
  }
  const uniqueRecipes = duplicate(recipes);
  if (!uniqueRecipes.ok) return uniqueRecipes;
  return success(Object.freeze({
    dimensions: Object.freeze(dimensions),
    ingredients: Object.freeze(ingredients),
    effects: Object.freeze(effects),
    recipes: Object.freeze(recipes),
  }));
}

/** Never infer the desired order from chemistry: known effects can fail volume/order checks. */
export function identifyEffect(catalogue: Catalogue, mixture: Mixture):
  Result<Readonly<{ effectId: string | null; recipeId: string | null }>> {
  const valid = validateMixture(mixture, false);
  if (!valid.ok) return valid;
  const ratio = ratioOfMixture(valid.value);
  if (!ratio.ok) return ratio;
  const recipe = catalogue.recipes.find((item) => item.ratio.key === ratio.value.key);
  return success(Object.freeze({
    effectId: recipe?.effectId ?? null, recipeId: recipe?.id ?? null,
  }));
}

export function validateOrder(catalogue: Catalogue, raw: unknown): Result<Order> {
  if (!isRecord(raw) || !fields(raw, ["id", "recipeId", "requestedTotalTicks"]) ||
      !isId(raw.id) || !isId(raw.recipeId) || !isTicks(raw.requestedTotalTicks, false)) {
    return failure("MALFORMED", "Order must specify an ID, recipe and exact positive total.");
  }
  const recipe = catalogue.recipes.find((item) => item.id === raw.recipeId);
  if (!recipe) return failure("UNKNOWN_REFERENCE", "Order refers to an unknown recipe.");
  const possible = exactShare(recipe.ratio, raw.requestedTotalTicks);
  if (!possible.ok) return possible;
  return success(Object.freeze({
    id: raw.id, recipeId: raw.recipeId, requestedTotalTicks: raw.requestedTotalTicks,
  }));
}

export function evaluateOrder(catalogue: Catalogue, order: Order, mixture: Mixture): Result<OrderVerdict> {
  const request = validateOrder(catalogue, order);
  if (!request.ok) return request;
  const brewed = validateMixture(mixture, false);
  if (!brewed.ok) return brewed;
  const recipe = catalogue.recipes.find((item) => item.id === request.value.recipeId);
  if (!recipe) return failure("UNKNOWN_REFERENCE", "Unknown requested recipe.");
  const actual = identifyEffect(catalogue, brewed.value);
  if (!actual.ok) return actual;
  const matches = actual.value.recipeId === recipe.id;
  let reason: OrderReason;
  if (recipe.dimensionId !== brewed.value.dimensionId) reason = "wrong-dimension";
  else if (matches) reason = brewed.value.totalTicks === request.value.requestedTotalTicks ?
    "success" : "wrong-volume";
  else if (actual.value.effectId === null) reason = "unknown-effect";
  else if (actual.value.effectId === recipe.effectId) reason = "wrong-recipe";
  else reason = "alternate-effect";
  return success(Object.freeze({
    orderAccepted: reason === "success", reason,
    effectId: actual.value.effectId, recipeId: actual.value.recipeId,
    actualTotalTicks: brewed.value.totalTicks,
    expectedTotalTicks: request.value.requestedTotalTicks,
  }));
}
