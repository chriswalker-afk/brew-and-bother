/** Independent test-only constructive Master Alchemist paths. */
export interface MasterPath {
  readonly bottles:readonly string[];
  readonly raw:readonly {readonly ingredientId:string;readonly toolId:string;readonly uses:number}[];
}
export interface MasterWitness {readonly id:string;readonly primary:MasterPath;readonly alternate:MasterPath;readonly known:string;readonly wrongVolume:string;}
export const MASTER_WITNESSES:readonly MasterWitness[]=
[
  {
    "id": "master-alchemist-tutorial",
    "primary": {
      "bottles": [
        "master-vial-0-amber"
      ],
      "raw": [
        {
          "ingredientId": "elephant-breath",
          "toolId": "pair",
          "uses": 1
        },
        {
          "ingredientId": "echo-jelly",
          "toolId": "scoop3",
          "uses": 1
        }
      ]
    },
    "alternate": {
      "bottles": [
        "master-vial-0-cedar",
        "master-vial-0-dusk"
      ],
      "raw": [
        {
          "ingredientId": "elephant-breath",
          "toolId": "pair",
          "uses": 1
        }
      ]
    },
    "known": "master-vial-0-dusk",
    "wrongVolume": "master-vial-0-amber"
  },
  {
    "id": "master-alchemist-1",
    "primary": {
      "bottles": [
        "master-vial-1-fern"
      ],
      "raw": [
        {
          "ingredientId": "elephant-breath",
          "toolId": "pair",
          "uses": 2
        }
      ]
    },
    "alternate": {
      "bottles": [
        "master-vial-1-hazel"
      ],
      "raw": [
        {
          "ingredientId": "elephant-breath",
          "toolId": "pair",
          "uses": 1
        },
        {
          "ingredientId": "echo-jelly",
          "toolId": "scoop3",
          "uses": 1
        }
      ]
    },
    "known": "master-vial-1-gleam",
    "wrongVolume": "master-vial-1-elm"
  },
  {
    "id": "master-alchemist-2",
    "primary": {
      "bottles": [
        "master-vial-2-indigo"
      ],
      "raw": [
        {
          "ingredientId": "elephant-breath",
          "toolId": "pair",
          "uses": 1
        },
        {
          "ingredientId": "echo-jelly",
          "toolId": "scoop3",
          "uses": 1
        },
        {
          "ingredientId": "starfall-syrup",
          "toolId": "press4",
          "uses": 1
        }
      ]
    },
    "alternate": {
      "bottles": [
        "master-vial-2-indigo",
        "master-vial-2-kite"
      ],
      "raw": [
        {
          "ingredientId": "elephant-breath",
          "toolId": "pair",
          "uses": 1
        }
      ]
    },
    "known": "master-vial-2-larch",
    "wrongVolume": "master-vial-2-indigo"
  },
  {
    "id": "master-alchemist-3",
    "primary": {
      "bottles": [
        "master-vial-3-mint"
      ],
      "raw": [
        {
          "ingredientId": "starfall-syrup",
          "toolId": "press4",
          "uses": 1
        }
      ]
    },
    "alternate": {
      "bottles": [
        "master-vial-3-nacre",
        "master-vial-3-pearl"
      ],
      "raw": [
        {
          "ingredientId": "elephant-breath",
          "toolId": "pair",
          "uses": 1
        }
      ]
    },
    "known": "master-vial-3-pearl",
    "wrongVolume": "master-vial-3-opal"
  },
  {
    "id": "master-alchemist-4",
    "primary": {
      "bottles": [
        "master-vial-4-silk"
      ],
      "raw": [
        {
          "ingredientId": "elephant-breath",
          "toolId": "pair",
          "uses": 1
        },
        {
          "ingredientId": "echo-jelly",
          "toolId": "scoop3",
          "uses": 1
        },
        {
          "ingredientId": "moondew-nectar",
          "toolId": "moon-spoon",
          "uses": 2
        }
      ]
    },
    "alternate": {
      "bottles": [
        "master-vial-4-quartz",
        "master-vial-4-topaz"
      ],
      "raw": [
        {
          "ingredientId": "echo-jelly",
          "toolId": "scoop3",
          "uses": 1
        },
        {
          "ingredientId": "moondew-nectar",
          "toolId": "moon-spoon",
          "uses": 1
        }
      ]
    },
    "known": "master-vial-4-reed",
    "wrongVolume": "master-vial-4-topaz"
  },
  {
    "id": "master-alchemist-5",
    "primary": {
      "bottles": [
        "master-vial-5-umber",
        "master-vial-5-vale"
      ],
      "raw": [
        {
          "ingredientId": "elephant-breath",
          "toolId": "pair",
          "uses": 1
        },
        {
          "ingredientId": "moondew-nectar",
          "toolId": "moon-spoon",
          "uses": 1
        }
      ]
    },
    "alternate": {
      "bottles": [
        "master-vial-5-umber",
        "master-vial-5-willow",
        "master-vial-5-yarrow"
      ],
      "raw": [
        {
          "ingredientId": "elephant-breath",
          "toolId": "pair",
          "uses": 1
        }
      ]
    },
    "known": "master-vial-5-willow",
    "wrongVolume": "master-vial-5-vale"
  },
  {
    "id": "master-alchemist-6",
    "primary": {
      "bottles": [
        "master-vial-6-zinc",
        "master-vial-6-aster",
        "master-vial-6-beryl"
      ],
      "raw": [
        {
          "ingredientId": "elephant-breath",
          "toolId": "pair",
          "uses": 1
        },
        {
          "ingredientId": "moondew-nectar",
          "toolId": "moon-spoon",
          "uses": 1
        }
      ]
    },
    "alternate": {
      "bottles": [
        "master-vial-6-aster",
        "master-vial-6-coral"
      ],
      "raw": [
        {
          "ingredientId": "echo-jelly",
          "toolId": "scoop3",
          "uses": 1
        },
        {
          "ingredientId": "moondew-nectar",
          "toolId": "moon-spoon",
          "uses": 2
        }
      ]
    },
    "known": "master-vial-6-aster",
    "wrongVolume": "master-vial-6-zinc"
  }
];
