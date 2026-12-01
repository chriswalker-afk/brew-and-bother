/** PR10 test-only independent exact whole-bottle witness choices.
 * No paths or solutions appear anywhere in runtime authored lesson data.
 * The PR02 transferWholeBottle and evaluateOrder judge arbitrary legal sets.
 */
export interface PotionologistWitness {
  readonly id:string;
  readonly primary:readonly string[];
  readonly alternate:readonly string[];
  readonly known:string;
  readonly wrongVolume:string;
}
export const POTIONOLOGIST_WITNESSES:readonly PotionologistWitness[]=Object.freeze(
[
  {
    "id": "potionologist-tutorial",
    "primary": [
      "vial-t-cedar",
      "vial-t-copper"
    ],
    "alternate": [
      "vial-t-saffron",
      "vial-t-moonstone"
    ],
    "known": "vial-t-willow",
    "wrongVolume": "vial-t-glasswing"
  },
  {
    "id": "potionologist-1",
    "primary": [
      "vial-1-amber",
      "vial-1-pearl"
    ],
    "alternate": [
      "vial-1-garnet",
      "vial-1-flint"
    ],
    "known": "vial-1-ivy",
    "wrongVolume": "vial-1-frost"
  },
  {
    "id": "potionologist-2",
    "primary": [
      "vial-2-tansy",
      "vial-2-opal"
    ],
    "alternate": [
      "vial-2-coral",
      "vial-2-moss"
    ],
    "known": "vial-2-quartz",
    "wrongVolume": "vial-2-reed"
  },
  {
    "id": "potionologist-3",
    "primary": [
      "vial-3-fern",
      "vial-3-birch"
    ],
    "alternate": [
      "vial-3-slate",
      "vial-3-topaz"
    ],
    "known": "vial-3-hazel",
    "wrongVolume": "vial-3-dew"
  },
  {
    "id": "potionologist-4",
    "primary": [
      "vial-4-jade",
      "vial-4-sage"
    ],
    "alternate": [
      "vial-4-aster",
      "vial-4-onyx"
    ],
    "known": "vial-4-clove",
    "wrongVolume": "vial-4-ash"
  },
  {
    "id": "potionologist-5",
    "primary": [
      "vial-5-mint",
      "vial-5-dusk"
    ],
    "alternate": [
      "vial-5-beryl",
      "vial-5-elm"
    ],
    "known": "vial-5-ruby",
    "wrongVolume": "vial-5-lark"
  },
  {
    "id": "potionologist-6",
    "primary": [
      "vial-6-clover",
      "vial-6-thyme"
    ],
    "alternate": [
      "vial-6-silver",
      "vial-6-citrine"
    ],
    "known": "vial-6-briar",
    "wrongVolume": "vial-6-jet"
  }
].map(row=>Object.freeze({
  ...row,primary:Object.freeze(row.primary),alternate:Object.freeze(row.alternate),
})));
