import test from "node:test";
import assert from "node:assert/strict";
import { evaluateOrder, identifyEffect, validateCatalogue, validateOrder } from "../../src/domain/catalogue.ts";
import {
  MAX_TICKS, addMixtures, canonicalRatio, createMixture, emptyMixture,
  exactShare, gcd, ratioOfMixture, requiredAdditions, sameMixture,
  sameProportions, validateMixture,
} from "../../src/domain/exact.ts";
import type { Result } from "../../src/domain/exact.ts";

function value<T>(result: Result<T>): T {
  assert.equal(result.ok, true, result.ok ? "" : result.error.message);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function error<T>(result: Result<T>, code: string): void {
  assert.equal(result.ok, false, "Expected rejection");
  if (!result.ok) assert.equal(result.error.code, code);
}
const r23 = () => value(canonicalRatio("ml", [
  { ingredientId: "a", parts: 2 }, { ingredientId: "b", parts: 3 },
]));
const mixture = (pairs: readonly [string, number][], dimensionId = "ml") =>
  value(createMixture(dimensionId, pairs.map(([ingredientId, ticks]) => ({ ingredientId, ticks }))));

function catalogue() {
  return value(validateCatalogue({
    dimensions: [
      { id: "ml", label: "Millilitres", baseUnit: "mL" },
      { id: "essence", label: "Essence", baseUnit: "measures" },
    ],
    ingredients: [
      { id: "a", label: "A", dimensionId: "ml" },
      { id: "b", label: "B", dimensionId: "ml" },
      { id: "c", label: "C", dimensionId: "ml" },
      { id: "d", label: "D", dimensionId: "essence" },
    ],
    effects: [
      { id: "ears", label: "Big ears" }, { id: "float", label: "Float" },
    ],
    recipes: [
      { id: "hearing", effectId: "ears", dimensionId: "ml",
        parts: [{ ingredientId: "a", parts: 2 }, { ingredientId: "b", parts: 3 }] },
      { id: "floating", effectId: "float", dimensionId: "ml",
        parts: [{ ingredientId: "a", parts: 1 }, { ingredientId: "c", parts: 1 }] },
      { id: "alt-ears", effectId: "ears", dimensionId: "ml",
        parts: [{ ingredientId: "a", parts: 3 }, { ingredientId: "b", parts: 1 }] },
    ],
  }));
}

test("gcd is exact including zero and negative values", () => {
  assert.equal(gcd(18n, 48n), 6n);
  assert.equal(gcd(-18n, 48n), 6n);
  assert.equal(gcd(0n, 0n), 0n);
  assert.equal(gcd(0n, 45n), 45n);
});

test("canonical ratio reduces scaling, sorts its key but preserves display order", () => {
  const original = r23();
  const reversed = value(canonicalRatio("ml", [
    { ingredientId: "b", parts: 600 }, { ingredientId: "a", parts: 400 },
  ]));
  assert.equal(original.key, reversed.key);
  assert.deepEqual(reversed.parts.map((p) => p.ingredientId), ["b", "a"]);
  assert.deepEqual(reversed.parts.map((p) => p.parts), [3, 2]);
  assert.notEqual(original.key, value(canonicalRatio("essence", [
    { ingredientId: "a", parts: 2 }, { ingredientId: "b", parts: 3 },
  ])).key);
  assert.ok(Object.isFrozen(reversed.parts) && Object.isFrozen(reversed));
});

test("reject empty, zero, negative, duplicate, fractional or malformed ratio definitions", () => {
  error(canonicalRatio("ml", []), "INVALID_RATIO");
  error(canonicalRatio("ml", [{ ingredientId: "a", parts: 0 }]), "INVALID_RATIO");
  error(canonicalRatio("ml", [{ ingredientId: "a", parts: -2 }]), "INVALID_RATIO");
  error(canonicalRatio("ml", [{ ingredientId: "a", parts: 1.5 }]), "INVALID_RATIO");
  error(canonicalRatio("ml", [{ ingredientId: "a", parts: Infinity }]), "INVALID_RATIO");
  error(canonicalRatio("ml", [{ ingredientId: "a", parts: MAX_TICKS + 1 }]), "INVALID_RATIO");
  error(canonicalRatio("ml", [
    { ingredientId: "a", parts: 1 }, { ingredientId: "a", parts: 2 },
  ]), "DUPLICATE_ID");
  error(canonicalRatio("ml", [{ ingredientId: "A", parts: 2 }]), "INVALID_RATIO");
  error(canonicalRatio("bad dimension", [{ ingredientId: "a", parts: 2 }]), "INVALID_DIMENSION");
  error(canonicalRatio("ml", [{ ingredientId: "a", parts: 2, secret: 3 }]), "INVALID_RATIO");
});

test("mixture total is derived, zero components disappear, and empty brews cannot match", () => {
  const made = value(createMixture("ml", [
    { ingredientId: "b", ticks: 6 },
    { ingredientId: "z", ticks: 0 },
    { ingredientId: "a", ticks: 4 },
  ]));
  assert.deepEqual(made.components.map((c) => c.ingredientId), ["a", "b"]);
  assert.equal(made.totalTicks, 10);
  assert.equal(sameProportions(made, r23()), true);
  assert.equal(sameProportions(value(emptyMixture("ml")), r23()), false);
  error(createMixture("ml", []), "EMPTY_MIXTURE");
  error(createMixture("ml", [{ ingredientId: "a", ticks: 0 }]), "EMPTY_MIXTURE");
  error(ratioOfMixture(value(emptyMixture("ml"))), "EMPTY_MIXTURE");
  assert.ok(Object.isFrozen(made) && Object.isFrozen(made.components));
});

test("malformed components, duplicates, fake totals and overflow are rejected", () => {
  error(createMixture("ml", [{ ingredientId: "a", ticks: -1 }]), "INVALID_QUANTITY");
  error(createMixture("ml", [{ ingredientId: "a", ticks: NaN }]), "INVALID_QUANTITY");
  error(createMixture("ml", [{ ingredientId: "a", ticks: 0.5 }]), "INVALID_QUANTITY");
  error(createMixture("ml", [{ ingredientId: "a", ticks: MAX_TICKS + 1 }]), "INVALID_QUANTITY");
  error(createMixture("ml", [{ ingredientId: "a", ticks: 1 }, { ingredientId: "a", ticks: 0 }]), "DUPLICATE_ID");
  error(createMixture("ml", [
    { ingredientId: "a", ticks: MAX_TICKS },
    { ingredientId: "b", ticks: 1 },
  ]), "OVERFLOW");
  error(validateMixture({ dimensionId: "ml", totalTicks: 99, components: [
    { ingredientId: "a", ticks: 2 },
  ] }), "MALFORMED");
  error(validateMixture({ dimensionId: "ml", totalTicks: 2,
    components: [{ ingredientId: "a", ticks: 2 }], extra: 1 }), "MALFORMED");
});

test("sharing uses exact cross products and does not round unreachable totals", () => {
  assert.deepEqual(value(exactShare(r23(), 10)).components, [
    { ingredientId: "a", ticks: 4 }, { ingredientId: "b", ticks: 6 },
  ]);
  error(exactShare(r23(), 9), "UNATTAINABLE");
  error(exactShare(r23(), 1), "UNATTAINABLE");
  error(exactShare(r23(), 0), "INVALID_QUANTITY");
  error(exactShare(r23(), 10.01), "INVALID_QUANTITY");
  const huge = value(canonicalRatio("ml", [
    { ingredientId: "a", parts: MAX_TICKS },
    { ingredientId: "b", parts: MAX_TICKS },
  ]));
  assert.deepEqual(value(exactShare(huge, MAX_TICKS)).components, [
    { ingredientId: "a", ticks: 500_000_000 },
    { ingredientId: "b", ticks: 500_000_000 },
  ]);
  error(exactShare(huge, MAX_TICKS - 1), "UNATTAINABLE");
  error(exactShare({ ...r23(), key: "forged" }, 10), "INVALID_RATIO");
});

test("no absent, extra or wrong-dimension ingredient is ignored when checking proportions", () => {
  assert.equal(sameProportions(mixture([["a", 4], ["b", 6]]), r23()), true);
  assert.equal(sameProportions(mixture([["a", 4]]), r23()), false);
  assert.equal(sameProportions(mixture([["a", 4], ["b", 6], ["c", 1]]), r23()), false);
  assert.equal(sameProportions(mixture([["a", 4], ["b", 6]], "essence"), r23()), false);
  assert.equal(sameProportions(mixture([["a", 5], ["b", 6]]), r23()), false);
});

test("addition conserves exact amounts, is order-independent and preserves inputs", () => {
  const a = mixture([["a", 1], ["b", 3]]);
  const b = mixture([["b", 3], ["a", 3]]);
  const forward = value(addMixtures(a, b));
  const backward = value(addMixtures(b, a));
  assert.equal(forward.totalTicks, 10);
  assert.deepEqual(forward.components, [{ ingredientId: "a", ticks: 4 }, { ingredientId: "b", ticks: 6 }]);
  assert.equal(sameMixture(forward, backward), true);
  assert.deepEqual(a.components, [{ ingredientId: "a", ticks: 1 }, { ingredientId: "b", ticks: 3 }]);
  assert.equal(a.totalTicks, 4);
  error(addMixtures(a, mixture([["a", 1]], "essence")), "DIMENSION_MISMATCH");
  error(addMixtures(mixture([["a", MAX_TICKS]]), mixture([["b", 1]])), "OVERFLOW");
  assert.equal(value(addMixtures(value(emptyMixture("ml")), a)).totalTicks, 4);
});

test("adjustment subtraction is strictly additive and exact", () => {
  const start = mixture([["a", 2], ["b", 6]]);
  const target = mixture([["a", 3], ["b", 6]]);
  assert.deepEqual(value(requiredAdditions(start, target)).components, [{ ingredientId: "a", ticks: 1 }]);
  assert.equal(value(requiredAdditions(target, target)).totalTicks, 0);
  error(requiredAdditions(target, start), "NEGATIVE_ADJUSTMENT");
  error(requiredAdditions(start, mixture([["a", 4]])), "NEGATIVE_ADJUSTMENT");
  error(requiredAdditions(start, mixture([["a", 3], ["b", 6]], "essence")), "DIMENSION_MISMATCH");
});

test("catalogue checks references, duplicate identities and canonical collisions", () => {
  const accepted = catalogue();
  assert.equal(accepted.recipes.length, 3);
  const base = {
    dimensions: [{ id: "ml", label: "mL", baseUnit: "mL" }],
    ingredients: [
      { id: "a", label: "A", dimensionId: "ml" },
      { id: "b", label: "B", dimensionId: "ml" },
    ],
    effects: [{ id: "ears", label: "Big ears" }],
    recipes: [{ id: "one", effectId: "ears", dimensionId: "ml", parts: [
      { ingredientId: "a", parts: 2 }, { ingredientId: "b", parts: 3 },
    ] }],
  };
  error(validateCatalogue({ ...base, ingredients: [...base.ingredients, base.ingredients[0]] }), "DUPLICATE_ID");
  error(validateCatalogue({ ...base, ingredients: [
    ...base.ingredients, { id: "a", label: "Different A", dimensionId: "ml" },
  ] }), "CONFLICTING_ID");
  error(validateCatalogue({ ...base, recipes: [...base.recipes, {
    id: "two", effectId: "ears", dimensionId: "ml", parts: [
      { ingredientId: "b", parts: 9 }, { ingredientId: "a", parts: 6 },
    ],
  }] }), "AMBIGUOUS_RECIPE");
  error(validateCatalogue({ ...base, recipes: [{ ...base.recipes[0],
    parts: [{ ingredientId: "a", parts: 1 }, { ingredientId: "wrong", parts: 2 }],
  }] }), "UNKNOWN_REFERENCE");
  error(validateCatalogue({ ...base, ingredients: [
    { id: "a", label: "A", dimensionId: "bad" }, base.ingredients[1],
  ] }), "UNKNOWN_REFERENCE");
  error(validateCatalogue({ ...base, recipes: [{ ...base.recipes[0], effectId: "missing" }] }),
    "UNKNOWN_REFERENCE");
  error(validateCatalogue({ ...base, recipes: [{ ...base.recipes[0], dimensionId: "unknown" }] }),
    "UNKNOWN_REFERENCE");
  error(validateCatalogue({ ...base, recipes: [{ ...base.recipes[0],
    parts: [{ ingredientId: "a", parts: 0 }],
  }] }), "INVALID_RATIO");
  error(validateCatalogue({ ...base, dimensions: [] }), "MALFORMED");
});

test("dimension-referenced ingredients cannot be combined in one recipe", () => {
  error(validateCatalogue({
    dimensions: [
      { id: "ml", label: "Liquid", baseUnit: "mL" },
      { id: "essence", label: "Solid", baseUnit: "measures" },
    ],
    ingredients: [
      { id: "a", label: "A", dimensionId: "ml" },
      { id: "b", label: "B", dimensionId: "essence" },
    ],
    effects: [{ id: "ears", label: "Ears" }],
    recipes: [{ id: "mixed", effectId: "ears", dimensionId: "ml", parts: [
      { ingredientId: "a", parts: 1 }, { ingredientId: "b", parts: 1 },
    ] }],
  }), "DIMENSION_MISMATCH");
});

test("a correct chemical effect at incorrect volume is still a failed order", () => {
  const c = catalogue();
  const order = value(validateOrder(c, { id: "order-1", recipeId: "hearing", requestedTotalTicks: 10 }));
  const good = value(evaluateOrder(c, order, mixture([["b", 6], ["a", 4]])));
  assert.equal(good.reason, "success");
  assert.equal(good.orderAccepted, true);
  assert.equal(good.effectId, "ears");
  const wrongVolume = value(evaluateOrder(c, order, mixture([["a", 8], ["b", 12]])));
  assert.equal(wrongVolume.reason, "wrong-volume");
  assert.equal(wrongVolume.effectId, "ears");
  assert.equal(wrongVolume.orderAccepted, false);
  assert.equal(wrongVolume.actualTotalTicks, 20);
  assert.equal(wrongVolume.expectedTotalTicks, 10);
  assert.equal(value(identifyEffect(c, mixture([["a", 8], ["b", 12]]))).recipeId, "hearing");
});

test("known alternate effects, known same-effect wrong recipes and unknown mixtures differ", () => {
  const c = catalogue();
  const order = value(validateOrder(c, { id: "order-2", recipeId: "hearing", requestedTotalTicks: 10 }));
  const alternate = value(evaluateOrder(c, order, mixture([["a", 5], ["c", 5]])));
  assert.equal(alternate.reason, "alternate-effect");
  assert.equal(alternate.effectId, "float");
  const sameEffect = value(evaluateOrder(c, order, mixture([["a", 6], ["b", 2]])));
  assert.equal(sameEffect.reason, "wrong-recipe");
  assert.equal(sameEffect.effectId, "ears");
  const unknown = value(evaluateOrder(c, order, mixture([["a", 5], ["b", 5]])));
  assert.equal(unknown.reason, "unknown-effect");
  assert.equal(unknown.effectId, null);
  const wrongDimension = value(evaluateOrder(c, order, mixture([["a", 4], ["b", 6]], "essence")));
  assert.equal(wrongDimension.reason, "wrong-dimension");
  error(evaluateOrder(c, order, value(emptyMixture("ml"))), "EMPTY_MIXTURE");
});

test("orders validate reachability and malformed/future-looking values", () => {
  const c = catalogue();
  error(validateOrder(c, { id: "order", recipeId: "hearing", requestedTotalTicks: 9 }), "UNATTAINABLE");
  error(validateOrder(c, { id: "order", recipeId: "hearing", requestedTotalTicks: 0 }), "MALFORMED");
  error(validateOrder(c, { id: "order", recipeId: "missing", requestedTotalTicks: 10 }), "UNKNOWN_REFERENCE");
  error(validateOrder(c, { id: "order", recipeId: "hearing", requestedTotalTicks: 10.1 }), "MALFORMED");
  error(validateOrder(c, { id: "order", recipeId: "hearing", requestedTotalTicks: 10, extra: true }),
    "MALFORMED");
});

test("seeded exact-ratio corpus preserves scaling, permutation and conservation", () => {
  let seed = 0xdeadbeef;
  function next(): number {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed;
  }
  for (let i = 0; i < 512; i++) {
    const parts = [next() % 11 + 1, next() % 11 + 1, next() % 11 + 1];
    const factor = next() % 50 + 1;
    const total = parts.reduce((sum, part) => sum + part, 0) * factor;
    const r = value(canonicalRatio("ml", parts.map((part, j) =>
      ({ ingredientId: ["a", "b", "c"][j]!, parts: part }))));
    const made = value(exactShare(r, total));
    assert.equal(made.totalTicks, total, "seed iteration " + i);
    assert.equal(sameProportions(made, r), true);
    const scaled = value(canonicalRatio("ml", [...parts].reverse().map((part, j) =>
      ({ ingredientId: ["c", "b", "a"][j]!, parts: part * 7 }))));
    assert.equal(r.key, scaled.key);
    const first = value(createMixture("ml", made.components.map((c) => ({
      ingredientId: c.ingredientId, ticks: Math.floor(c.ticks / 2),
    })).filter((c) => c.ticks > 0)));
    const second = value(requiredAdditions(first, made));
    assert.equal(sameMixture(value(addMixtures(first, second)), made), true);
  }
});
