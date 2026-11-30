/**
 * PR08 test-only legal ADDITIONS to independently authored
 * starting mixtures. Never import from runtime src/.
 * The real PR02 mixture/order evaluator accepts *any* legal path.
 */
export interface WorkerAction {
  readonly ingredientId: "elephant-breath" | "echo-jelly" | "starfall-syrup";
  readonly toolId: "dropper" | "scoop" | "pair" | "scoop3" | "press4" | "star-spoon";
  readonly uses: number;
}
export interface WorkerWitness {
  readonly id: string;
  readonly actions: readonly WorkerAction[];
}
const A="elephant-breath",B="echo-jelly",C="starfall-syrup";
const originals: readonly WorkerWitness[]=[
  {id:"worker-tutorial",actions:[
    {ingredientId:A,toolId:"scoop",uses:1},
    {ingredientId:B,toolId:"scoop",uses:2},
  ]},
  {id:"worker-1",actions:[
    {ingredientId:A,toolId:"dropper",uses:3},
    {ingredientId:B,toolId:"scoop",uses:2},
    {ingredientId:B,toolId:"dropper",uses:1},
  ]},
  {id:"worker-2",actions:[
    {ingredientId:A,toolId:"pair",uses:1},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:B,toolId:"scoop",uses:1},
  ]},
  {id:"worker-3",actions:[
    {ingredientId:B,toolId:"scoop",uses:2},
    {ingredientId:A,toolId:"scoop",uses:1},
  ]},
  {id:"worker-4",actions:[
    {ingredientId:A,toolId:"pair",uses:1},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:C,toolId:"press4",uses:1},
  ]},
  {id:"worker-5",actions:[
    {ingredientId:A,toolId:"pair",uses:3},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:B,toolId:"scoop",uses:1},
    {ingredientId:C,toolId:"press4",uses:1},
    {ingredientId:C,toolId:"star-spoon",uses:1},
  ]},
  {id:"worker-6",actions:[
    {ingredientId:C,toolId:"press4",uses:1},
    {ingredientId:C,toolId:"star-spoon",uses:1},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:B,toolId:"scoop",uses:2},
    {ingredientId:A,toolId:"pair",uses:1},
  ]},
];
export const WORKER_WITNESSES: readonly WorkerWitness[]=Object.freeze(
  originals.map(item=>Object.freeze({
    id:item.id,actions:Object.freeze(item.actions.map(action=>Object.freeze(action))),
  })),
);
const alternatives: readonly WorkerWitness[]=[
  {id:"worker-tutorial",actions:[
    {ingredientId:B,toolId:"dropper",uses:4},
    {ingredientId:A,toolId:"dropper",uses:2},
  ]},
  {id:"worker-1",actions:[
    {ingredientId:B,toolId:"dropper",uses:5},
    {ingredientId:A,toolId:"scoop",uses:1},
    {ingredientId:A,toolId:"dropper",uses:1},
  ]},
  {id:"worker-2",actions:[
    {ingredientId:B,toolId:"scoop",uses:1},
    {ingredientId:A,toolId:"pair",uses:1},
    {ingredientId:B,toolId:"scoop3",uses:1},
  ]},
  {id:"worker-5",actions:[
    {ingredientId:C,toolId:"star-spoon",uses:3},
    {ingredientId:B,toolId:"scoop",uses:1},
    {ingredientId:A,toolId:"pair",uses:2},
    {ingredientId:B,toolId:"scoop3",uses:1},
    {ingredientId:A,toolId:"pair",uses:1},
  ]},
  {id:"worker-6",actions:[
    {ingredientId:B,toolId:"scoop",uses:2},
    {ingredientId:C,toolId:"star-spoon",uses:3},
    {ingredientId:A,toolId:"pair",uses:1},
    {ingredientId:B,toolId:"scoop3",uses:1},
  ]},
];
export const WORKER_ALTERNATES: readonly WorkerWitness[]=Object.freeze(
  alternatives.map(item=>Object.freeze({
    id:item.id,actions:Object.freeze(item.actions.map(action=>Object.freeze(action))),
  })),
);
