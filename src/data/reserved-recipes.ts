/** PR13 reserved authored content, imported only by the lazy PR14 discovery workshop.
 * Practice and Academy retain their independent catalogues. Reserved illustrations are staged
 * in assets/reserved-recipes and referenced only after an authorized observation. */
import { LIBRARY_INGREDIENTS, PUBLIC_RECIPE_DEFINITIONS, validateRecipeLibrary } from "./recipe-library.ts";
import type { LibraryRecipe } from "./recipe-library.ts";
export const RESERVED_RECIPE_DEFINITIONS:readonly LibraryRecipe[]=Object.freeze([
  {id:"night-vision",effectId:"lantern-eyes",label:"Night Vision",dimensionId:"ml",
    parts:[{ingredientId:"moondew-nectar",parts:1},{ingredientId:"starfall-syrup",parts:2},{ingredientId:"elephant-breath",parts:3}],
    practiceTotal:18,illustration:"effect-night-vision",description:"Two huge, friendly lantern eyes glow like fireflies."},
  {id:"great-memory",effectId:"floating-notes",label:"Great Memory",dimensionId:"ml",
    parts:[{ingredientId:"echo-jelly",parts:3},{ingredientId:"moondew-nectar",parts:2},{ingredientId:"cloud-fluff",parts:1}],
    practiceTotal:18,illustration:"effect-great-memory",description:"Little reminder notes orbit the patron's head."},
  {id:"rainmaker",effectId:"pocket-rain",label:"Pocket Rain",dimensionId:"ml",
    parts:[{ingredientId:"cloud-fluff",parts:2},{ingredientId:"bottled-sneeze",parts:3},{ingredientId:"starfall-syrup",parts:1}],
    practiceTotal:18,illustration:"effect-rainmaker",description:"A miniature raincloud waters a tiny flower above the patron's hat."},
  {id:"luck",effectId:"clover-shower",label:"Lucky Clover",dimensionId:"ml",
    parts:[{ingredientId:"bottled-sneeze",parts:1},{ingredientId:"moondew-nectar",parts:2},{ingredientId:"cloud-fluff",parts:1},{ingredientId:"echo-jelly",parts:2}],
    practiceTotal:24,illustration:"effect-luck",description:"Four-leaf clovers tumble out of an imaginary pocket."},
].map(r=>Object.freeze({...r,dimensionId:"ml" as const,parts:Object.freeze(r.parts.map(p=>Object.freeze(p)))})));
const full=validateRecipeLibrary({ingredients:LIBRARY_INGREDIENTS,recipes:[...PUBLIC_RECIPE_DEFINITIONS,...RESERVED_RECIPE_DEFINITIONS]});
if(!full.ok)throw Error("Invalid complete catalogue: "+full.error.message);
export const COMPLETE_LIBRARY=full.value;
