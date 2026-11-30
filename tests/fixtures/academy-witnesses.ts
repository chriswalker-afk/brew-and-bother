/**
 * PR04 author-only constructive witnesses. This module NEVER enters the
 * browser entrypoint, route, accessible labels or the release runtime bundle.
 */
export interface AcademyAction {
  readonly ingredientId: "elephant-breath" | "echo-jelly";
  readonly toolId: "dropper" | "scoop";
  readonly uses: number;
}
export interface AcademyWitness {
  readonly id: string;
  readonly actions: readonly AcademyAction[];
}
const a: AcademyAction["ingredientId"] = "elephant-breath";
const b: AcademyAction["ingredientId"] = "echo-jelly";
const FIXTURE_INPUT: readonly AcademyWitness[] = [
  { id: "tutorial", actions: [{ ingredientId: a, toolId: "scoop", uses: 2 }, { ingredientId: b, toolId: "scoop", uses: 3 }] },
  { id: "junior-1", actions: [{ ingredientId: b, toolId: "scoop", uses: 4 }, { ingredientId: a, toolId: "scoop", uses: 2 }] },
  { id: "junior-2", actions: [{ ingredientId: a, toolId: "scoop", uses: 3 }, { ingredientId: b, toolId: "scoop", uses: 2 }] },
  { id: "junior-3", actions: [
    { ingredientId: b, toolId: "scoop", uses: 4 },
    { ingredientId: b, toolId: "dropper", uses: 1 },
    { ingredientId: a, toolId: "dropper", uses: 3 },
  ] },
  { id: "junior-4", actions: [{ ingredientId: a, toolId: "scoop", uses: 2 }, { ingredientId: b, toolId: "scoop", uses: 5 }] },
  { id: "junior-5", actions: [{ ingredientId: b, toolId: "scoop", uses: 4 }, { ingredientId: a, toolId: "scoop", uses: 3 }] },
  { id: "junior-6", actions: [{ ingredientId: a, toolId: "scoop", uses: 5 }, { ingredientId: b, toolId: "scoop", uses: 2 }] },
];
export const ACADEMY_WITNESSES: readonly AcademyWitness[] = Object.freeze(FIXTURE_INPUT.map((item) => Object.freeze({
  id: item.id,
  actions: Object.freeze(item.actions.map((action) => Object.freeze(action))),
})));
const ALTERNATE_INPUT: AcademyWitness = {
  id: "junior-2",
  actions: [
    { ingredientId: b, toolId: "dropper", uses: 4 },
    { ingredientId: a, toolId: "dropper", uses: 5 },
    { ingredientId: a, toolId: "dropper", uses: 1 },
  ],
};
export const ACADEMY_ALTERNATE: AcademyWitness = Object.freeze({
  id: ALTERNATE_INPUT.id, actions: Object.freeze([...ALTERNATE_INPUT.actions]),
});
