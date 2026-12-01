/**
 * PR09 test-only physically legal measurements. DO NOT IMPORT FROM src/.
 * No witness order, deltas or final target amounts appear in gameplay.
 * These are independently written paths, not derived from game data.
 */
import type { WorkerAction } from "./worker-witnesses.ts";
export type SeniorWorkerAction = WorkerAction;
export interface SeniorWorkerWitness {
  readonly id: string;
  readonly actions: readonly SeniorWorkerAction[];
}
const A="elephant-breath", B="echo-jelly", C="starfall-syrup";
const originals: readonly SeniorWorkerWitness[] = [
  { id:"senior-worker-tutorial", actions:[
    {ingredientId:A,toolId:"pair",uses:1},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:C,toolId:"press4",uses:1},
  ] },
  { id:"senior-worker-1", actions:[
    {ingredientId:A,toolId:"pair",uses:1},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:B,toolId:"scoop",uses:1},
    {ingredientId:C,toolId:"press4",uses:1},
  ] },
  { id:"senior-worker-2", actions:[
    {ingredientId:A,toolId:"pair",uses:1},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:C,toolId:"press4",uses:1},
    {ingredientId:C,toolId:"star-spoon",uses:1},
  ] },
  { id:"senior-worker-3", actions:[
    {ingredientId:A,toolId:"pair",uses:3},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:C,toolId:"press4",uses:2},
  ] },
  { id:"senior-worker-4", actions:[
    {ingredientId:A,toolId:"pair",uses:2},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:B,toolId:"scoop",uses:1},
    {ingredientId:C,toolId:"press4",uses:2},
    {ingredientId:C,toolId:"star-spoon",uses:1},
  ] },
  { id:"senior-worker-5", actions:[
    {ingredientId:A,toolId:"pair",uses:3},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:B,toolId:"scoop",uses:2},
    {ingredientId:C,toolId:"press4",uses:1},
  ] },
  { id:"senior-worker-6", actions:[
    {ingredientId:C,toolId:"press4",uses:1},
    {ingredientId:A,toolId:"pair",uses:1},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:B,toolId:"scoop",uses:2},
  ] },
];
const alternatives: readonly SeniorWorkerWitness[] = [
  { id:"senior-worker-tutorial", actions:[
    {ingredientId:C,toolId:"press4",uses:1},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:A,toolId:"pair",uses:1},
  ] },
  { id:"senior-worker-1", actions:[
    {ingredientId:B,toolId:"scoop",uses:1},
    {ingredientId:C,toolId:"press4",uses:1},
    {ingredientId:A,toolId:"pair",uses:1},
    {ingredientId:B,toolId:"scoop3",uses:1},
  ] },
  { id:"senior-worker-2", actions:[
    {ingredientId:C,toolId:"star-spoon",uses:3},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:A,toolId:"pair",uses:1},
  ] },
  { id:"senior-worker-3", actions:[
    {ingredientId:C,toolId:"press4",uses:1},
    {ingredientId:A,toolId:"pair",uses:2},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:A,toolId:"pair",uses:1},
    {ingredientId:C,toolId:"press4",uses:1},
  ] },
  { id:"senior-worker-4", actions:[
    {ingredientId:C,toolId:"star-spoon",uses:5},
    {ingredientId:B,toolId:"scoop",uses:1},
    {ingredientId:A,toolId:"pair",uses:2},
    {ingredientId:B,toolId:"scoop3",uses:1},
  ] },
  { id:"senior-worker-5", actions:[
    {ingredientId:B,toolId:"scoop",uses:2},
    {ingredientId:C,toolId:"press4",uses:1},
    {ingredientId:A,toolId:"pair",uses:3},
    {ingredientId:B,toolId:"scoop3",uses:1},
  ] },
  { id:"senior-worker-6", actions:[
    {ingredientId:B,toolId:"scoop",uses:2},
    {ingredientId:C,toolId:"star-spoon",uses:2},
    {ingredientId:A,toolId:"pair",uses:1},
    {ingredientId:B,toolId:"scoop3",uses:1},
  ] },
];
const freeze=(rows:readonly SeniorWorkerWitness[]): readonly SeniorWorkerWitness[] =>
  Object.freeze(rows.map(row => Object.freeze({
    id:row.id,actions:Object.freeze(row.actions.map(a=>Object.freeze(a))),
  })));
export const SENIOR_WORKER_WITNESSES = freeze(originals);
export const SENIOR_WORKER_ALTERNATES = freeze(alternatives);
