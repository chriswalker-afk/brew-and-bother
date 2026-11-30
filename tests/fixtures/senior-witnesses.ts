/**
 * PR07 test-only constructive physical witnesses, NEVER imported by src/.
 * These are ways to pour, not hidden authored target amounts or forced
 * button sequences. The PR02 canonical mixture engine judges every result.
 */
export interface SeniorAction {
  readonly ingredientId: "elephant-breath" | "echo-jelly" | "starfall-syrup";
  readonly toolId: "pair" | "scoop3" | "scoop" | "press4" | "star-spoon";
  readonly uses: number;
}
export interface SeniorWitness {
  readonly id: string;
  readonly actions: readonly SeniorAction[];
}
const A = "elephant-breath", B = "echo-jelly", C = "starfall-syrup";
const INPUT: readonly SeniorWitness[] = [
  { id: "senior-tutorial", actions: [
    { ingredientId: A, toolId: "pair", uses: 1 },
    { ingredientId: B, toolId: "scoop3", uses: 1 },
    { ingredientId: C, toolId: "press4", uses: 1 },
  ] },
  { id: "senior-1", actions: [
    { ingredientId: A, toolId: "pair", uses: 2 },
    { ingredientId: B, toolId: "scoop3", uses: 2 },
    { ingredientId: C, toolId: "press4", uses: 1 },
  ] },
  { id: "senior-2", actions: [
    { ingredientId: B, toolId: "scoop3", uses: 1 },
    { ingredientId: B, toolId: "scoop", uses: 1 },
    { ingredientId: C, toolId: "press4", uses: 2 },
    { ingredientId: A, toolId: "pair", uses: 2 },
  ] },
  { id: "senior-3", actions: [
    { ingredientId: C, toolId: "press4", uses: 2 },
    { ingredientId: A, toolId: "pair", uses: 3 },
    { ingredientId: B, toolId: "scoop3", uses: 1 },
  ] },
  { id: "senior-4", actions: [
    { ingredientId: C, toolId: "press4", uses: 3 },
    { ingredientId: B, toolId: "scoop3", uses: 2 },
    { ingredientId: A, toolId: "pair", uses: 2 },
  ] },
  { id: "senior-5", actions: [
    { ingredientId: A, toolId: "pair", uses: 4 },
    { ingredientId: B, toolId: "scoop3", uses: 1 },
    { ingredientId: B, toolId: "scoop", uses: 2 },
    { ingredientId: C, toolId: "press4", uses: 1 },
    { ingredientId: C, toolId: "star-spoon", uses: 1 },
  ] },
  { id: "senior-6", actions: [
    { ingredientId: A, toolId: "pair", uses: 5 },
    { ingredientId: B, toolId: "scoop3", uses: 2 },
    { ingredientId: C, toolId: "press4", uses: 2 },
  ] },
];
export const SENIOR_WITNESSES: readonly SeniorWitness[] = Object.freeze(
  INPUT.map((entry) => Object.freeze({
    id: entry.id,
    actions: Object.freeze(entry.actions.map((item) => Object.freeze(item))),
  })),
);
/** Two alternate legal paths with different tools, order, or grouping. */
const ALT: readonly SeniorWitness[] = [
  { id: "senior-2", actions: [
    { ingredientId: C, toolId: "star-spoon", uses: 4 },
    { ingredientId: A, toolId: "pair", uses: 1 },
    { ingredientId: B, toolId: "scoop", uses: 1 },
    { ingredientId: B, toolId: "scoop3", uses: 1 },
    { ingredientId: A, toolId: "pair", uses: 1 },
  ] },
  { id: "senior-5", actions: [
    { ingredientId: C, toolId: "star-spoon", uses: 3 },
    { ingredientId: B, toolId: "scoop", uses: 2 },
    { ingredientId: A, toolId: "pair", uses: 3 },
    { ingredientId: B, toolId: "scoop3", uses: 1 },
    { ingredientId: A, toolId: "pair", uses: 1 },
  ] },
  { id: "senior-6", actions: [
    { ingredientId: C, toolId: "press4", uses: 2 },
    { ingredientId: A, toolId: "pair", uses: 2 },
    { ingredientId: B, toolId: "scoop3", uses: 2 },
    { ingredientId: A, toolId: "pair", uses: 3 },
  ] },
];
export const SENIOR_ALTERNATES: readonly SeniorWitness[] = Object.freeze(
  ALT.map((entry) => Object.freeze({
    id: entry.id, actions: Object.freeze(entry.actions.map((item) => Object.freeze(item))),
  })),
);
