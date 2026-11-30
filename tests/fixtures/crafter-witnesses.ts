/** PR05 test-only legal Crafter witnesses, NEVER imported by runtime sources. */
export interface CrafterAction {
  readonly ingredientId: "elephant-breath" | "echo-jelly" | "starfall-syrup";
  readonly toolId: "dropper" | "scoop";
  readonly uses: number;
}
export interface CrafterWitness {
  readonly id: string;
  readonly actions: readonly CrafterAction[];
}
const A = "elephant-breath", B = "echo-jelly", C = "starfall-syrup";
const WITNESS_INPUT: readonly CrafterWitness[] = [
  { id: "crafter-tutorial", actions: [
    { ingredientId: A, toolId: "scoop", uses: 1 },
    { ingredientId: B, toolId: "scoop", uses: 2 },
    { ingredientId: C, toolId: "scoop", uses: 3 },
  ] },
  { id: "crafter-1", actions: [
    { ingredientId: A, toolId: "scoop", uses: 2 },
    { ingredientId: B, toolId: "scoop", uses: 1 },
    { ingredientId: C, toolId: "scoop", uses: 3 },
  ] },
  { id: "crafter-2", actions: [
    { ingredientId: A, toolId: "scoop", uses: 3 },
    { ingredientId: B, toolId: "scoop", uses: 2 },
    { ingredientId: C, toolId: "scoop", uses: 1 },
  ] },
  { id: "crafter-3", actions: [
    { ingredientId: C, toolId: "scoop", uses: 3 },
    { ingredientId: A, toolId: "scoop", uses: 4 },
    { ingredientId: A, toolId: "dropper", uses: 1 },
    { ingredientId: B, toolId: "dropper", uses: 3 },
  ] },
  { id: "crafter-4", actions: [
    { ingredientId: A, toolId: "scoop", uses: 4 },
    { ingredientId: B, toolId: "scoop", uses: 5 },
    { ingredientId: B, toolId: "scoop", uses: 1 },
    { ingredientId: C, toolId: "scoop", uses: 2 },
  ] },
  { id: "crafter-5", actions: [
    { ingredientId: A, toolId: "dropper", uses: 3 },
    { ingredientId: C, toolId: "scoop", uses: 5 },
    { ingredientId: C, toolId: "scoop", uses: 1 },
    { ingredientId: B, toolId: "scoop", uses: 3 },
  ] },
  { id: "crafter-6", actions: [
    { ingredientId: B, toolId: "scoop", uses: 5 },
    { ingredientId: C, toolId: "scoop", uses: 2 },
    { ingredientId: A, toolId: "scoop", uses: 3 },
  ] },
];
export const CRAFTER_WITNESSES: readonly CrafterWitness[] = Object.freeze(WITNESS_INPUT.map((entry) => Object.freeze({
  id: entry.id,
  actions: Object.freeze(entry.actions.map((a) => Object.freeze(a))),
})));
/** Same exact successful mixture, different tool type, pour order and grouping. */
const ALTERNATE_INPUT: CrafterWitness = {
  id: "crafter-2",
  actions: [
    { ingredientId: C, toolId: "dropper", uses: 2 },
    { ingredientId: B, toolId: "dropper", uses: 4 },
    { ingredientId: A, toolId: "dropper", uses: 5 },
    { ingredientId: A, toolId: "dropper", uses: 1 },
  ],
};
export const CRAFTER_ALTERNATE: CrafterWitness = Object.freeze({
  id: ALTERNATE_INPUT.id, actions: Object.freeze(ALTERNATE_INPUT.actions.map((action) => Object.freeze(action))),
});
