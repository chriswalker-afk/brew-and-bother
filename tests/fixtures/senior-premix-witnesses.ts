/** PR11 test-only independent constructive full-bottle witnesses. */
export interface SeniorPremixWitness {
  readonly id:string;
  readonly primary:readonly string[];
  readonly alternate:readonly string[];
  readonly known:string;
  readonly wrongVolume:string;
}
export const SENIOR_PREMIX_WITNESSES:readonly SeniorPremixWitness[]=Object.freeze(
[
  {
    "id": "senior-potionologist-tutorial",
    "primary": [
      "sr-vial-0-clover",
      "sr-vial-0-rose"
    ],
    "alternate": [
      "sr-vial-0-dawn",
      "sr-vial-0-yew"
    ],
    "known": "sr-vial-0-mica",
    "wrongVolume": "sr-vial-0-iris"
  },
  {
    "id": "senior-potionologist-1",
    "primary": [
      "sr-vial-1-grove",
      "sr-vial-1-moth"
    ],
    "alternate": [
      "sr-vial-1-sable",
      "sr-vial-1-rime"
    ],
    "known": "sr-vial-1-jasper",
    "wrongVolume": "sr-vial-1-fennel"
  },
  {
    "id": "senior-potionologist-2",
    "primary": [
      "sr-vial-2-linen",
      "sr-vial-2-pine"
    ],
    "alternate": [
      "sr-vial-2-ochre",
      "sr-vial-2-holly"
    ],
    "known": "sr-vial-2-lilac",
    "wrongVolume": "sr-vial-2-dune"
  },
  {
    "id": "senior-potionologist-3",
    "primary": [
      "sr-vial-3-cairn",
      "sr-vial-3-silt"
    ],
    "alternate": [
      "sr-vial-3-aloe",
      "sr-vial-3-flax",
      "sr-vial-3-lichen"
    ],
    "known": "sr-vial-3-aloe",
    "wrongVolume": "sr-vial-3-mallow"
  },
  {
    "id": "senior-potionologist-4",
    "primary": [
      "sr-vial-4-brass",
      "sr-vial-4-briar",
      "sr-vial-4-myrtle"
    ],
    "alternate": [
      "sr-vial-4-talc",
      "sr-vial-4-juniper"
    ],
    "known": "sr-vial-4-brass",
    "wrongVolume": "sr-vial-4-sorrel"
  },
  {
    "id": "senior-potionologist-5",
    "primary": [
      "sr-vial-5-acorn",
      "sr-vial-5-nettle",
      "sr-vial-5-sand"
    ],
    "alternate": [
      "sr-vial-5-kelp",
      "sr-vial-5-lotus",
      "sr-vial-5-thistle"
    ],
    "known": "sr-vial-5-nettle",
    "wrongVolume": "sr-vial-5-lotus"
  },
  {
    "id": "senior-potionologist-6",
    "primary": [
      "sr-vial-6-aspen",
      "sr-vial-6-dill",
      "sr-vial-6-peat"
    ],
    "alternate": [
      "sr-vial-6-gorse",
      "sr-vial-6-haze",
      "sr-vial-6-wren"
    ],
    "known": "sr-vial-6-aspen",
    "wrongVolume": "sr-vial-6-gorse"
  }
].map(row=>Object.freeze({...row,primary:Object.freeze(row.primary),alternate:Object.freeze(row.alternate)})));
