/**
 * PR06 test-only mathematical witnesses. These legal physical actions
 * must NEVER be imported by runtime src/ or the Vite browser bundle.
 */
export interface ApprenticeAction {
  readonly ingredientId: "elephant-breath" | "echo-jelly";
  readonly toolId: "pair" | "scoop3" | "scoop";
  readonly uses: number;
}
export interface ApprenticeWitness {
  readonly id: string;
  readonly actions: readonly ApprenticeAction[];
}
const A = "elephant-breath", B = "echo-jelly";
const INPUT: readonly ApprenticeWitness[] = [
  { id: "apprentice-tutorial", actions: [
    { ingredientId: A, toolId: "pair", uses: 1 },
    { ingredientId: B, toolId: "scoop3", uses: 2 },
  ] },
  { id: "apprentice-1", actions: [
    { ingredientId: A, toolId: "pair", uses: 1 },
    { ingredientId: B, toolId: "scoop3", uses: 4 },
  ] },
  { id: "apprentice-2", actions: [
    { ingredientId: B, toolId: "scoop3", uses: 2 },
    { ingredientId: A, toolId: "pair", uses: 2 },
  ] },
  { id: "apprentice-3", actions: [
    { ingredientId: B, toolId: "scoop3", uses: 2 },
    { ingredientId: A, toolId: "pair", uses: 4 },
  ] },
  { id: "apprentice-4", actions: [
    { ingredientId: A, toolId: "pair", uses: 3 },
    { ingredientId: B, toolId: "scoop", uses: 1 },
  ] },
  { id: "apprentice-5", actions: [
    { ingredientId: B, toolId: "scoop3", uses: 4 },
    { ingredientId: A, toolId: "pair", uses: 5 },
  ] },
  { id: "apprentice-6", actions: [
    { ingredientId: A, toolId: "pair", uses: 5 },
    { ingredientId: B, toolId: "scoop3", uses: 2 },
  ] },
];
export const APPRENTICE_WITNESSES: readonly ApprenticeWitness[] = Object.freeze(
  INPUT.map((entry) => Object.freeze({
    id: entry.id,
    actions: Object.freeze(entry.actions.map((action) => Object.freeze(action))),
  })),
);
/** Two alternate valid strategies with different physical scoop/order paths. */
const ALT_INPUT: readonly ApprenticeWitness[] = [
  { id: "apprentice-2", actions: [
    { ingredientId: A, toolId: "pair", uses: 1 },
    { ingredientId: B, toolId: "scoop", uses: 3 },
    { ingredientId: A, toolId: "pair", uses: 1 },
  ] },
  { id: "apprentice-6", actions: [
    { ingredientId: B, toolId: "scoop", uses: 3 },
    { ingredientId: A, toolId: "pair", uses: 3 },
    { ingredientId: A, toolId: "pair", uses: 2 },
  ] },
];
export const APPRENTICE_ALTERNATES: readonly ApprenticeWitness[] = Object.freeze(
  ALT_INPUT.map((entry) => Object.freeze({
    id: entry.id,
    actions: Object.freeze(entry.actions.map((action) => Object.freeze(action))),
  })),
);
