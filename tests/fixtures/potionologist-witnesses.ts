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
      "vial-t-a",
      "vial-t-b"
    ],
    "alternate": [
      "vial-t-c",
      "vial-t-d"
    ],
    "known": "vial-t-e",
    "wrongVolume": "vial-t-f"
  },
  {
    "id": "potionologist-1",
    "primary": [
      "vial-1-a",
      "vial-1-b"
    ],
    "alternate": [
      "vial-1-c",
      "vial-1-d"
    ],
    "known": "vial-1-e",
    "wrongVolume": "vial-1-f"
  },
  {
    "id": "potionologist-2",
    "primary": [
      "vial-2-a",
      "vial-2-b"
    ],
    "alternate": [
      "vial-2-c",
      "vial-2-d"
    ],
    "known": "vial-2-e",
    "wrongVolume": "vial-2-f"
  },
  {
    "id": "potionologist-3",
    "primary": [
      "vial-3-a",
      "vial-3-b"
    ],
    "alternate": [
      "vial-3-c",
      "vial-3-d"
    ],
    "known": "vial-3-e",
    "wrongVolume": "vial-3-f"
  },
  {
    "id": "potionologist-4",
    "primary": [
      "vial-4-a",
      "vial-4-b"
    ],
    "alternate": [
      "vial-4-c",
      "vial-4-d"
    ],
    "known": "vial-4-e",
    "wrongVolume": "vial-4-f"
  },
  {
    "id": "potionologist-5",
    "primary": [
      "vial-5-a",
      "vial-5-b"
    ],
    "alternate": [
      "vial-5-c",
      "vial-5-d"
    ],
    "known": "vial-5-e",
    "wrongVolume": "vial-5-f"
  },
  {
    "id": "potionologist-6",
    "primary": [
      "vial-6-a",
      "vial-6-b"
    ],
    "alternate": [
      "vial-6-c",
      "vial-6-d"
    ],
    "known": "vial-6-e",
    "wrongVolume": "vial-6-f"
  }
].map(row=>Object.freeze({
  ...row,primary:Object.freeze(row.primary),alternate:Object.freeze(row.alternate),
})));
