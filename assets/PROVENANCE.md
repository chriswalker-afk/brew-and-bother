# Asset provenance

| Path / reference | Origin | Rights and use | Status |
|---|---|---|---|
| public/favicon.svg | Original simple vector authored for PR00 | Project-authored; no third-party asset | Preview emblem |
| public/art/market.svg, facade.svg | Original programmatically hand-authored vector paths and gradients, PR01, 2026-11-30 | Project-authored; no imported art or fonts | Storefront background and façade layers |
| public/art/shelves.svg, window.svg, pip-lectern.svg | Original programmatically hand-authored vector paths and gradients, PR01, 2026-11-30 | Project-authored; no imported art or fonts | Rear interior layers; Pip design preview |
| public/art/measuring.svg, cauldron.svg, bottling.svg | Original programmatically hand-authored vector paths and gradients, PR01, 2026-11-30 | Project-authored; no imported art or fonts | Static foreground prop studies; illustrative fill, not actual measurements |
| src/ui/styles.css | Original stylesheet; system font stack | No distributed font files or downloaded artwork | Responsive scene layout and physical signs |
| public/art/premix-bottle.svg, public/art/premix-bottle-open.svg | Original project-authored vector vial and uncorked derivative, PR10, 2026-12-01 | Project-authored; no imported art; opened derivative removes cork and seal for transient transfer illustration | Sealed rack and whole-bottle pouring motion |
| Conversation concept illustration | AI-generated design reference, 2026-11-30 | Reference only; not imported or represented as implemented artwork | PR01 design input |

Before adding any art, audio or font, record path, creator/source, date, license/permission, attribution requirements, modifications and intended use. Keep third-party license notices as required. Do not import external game artwork or assume all online images are reusable. Use local, revision-controlled assets; no runtime remote image/font requests.

## PR12 — Master Alchemist

- `public/art/moondew-spoon.svg`: original hand-authored SVG created for the two-millilitre Moondew Nectar tool; no third-party assets or fonts. CSS Moondew jar and mixed shelf styling reuse the established handcrafted palette. All earlier illustrated sealed vials, raw jar/tool art and pour motion are reused unchanged.

## PR13 — The Peculiar Recipe Book
- `public/art/recipe-tome.svg`: original hand-authored open leather-bound book illustration, 2026-12-01.
- `public/art/ingredient-{elephant,echo,starfall,moondew,cloud,sneeze}.svg`: six distinct original hand-authored liquid ingredient bottle plates, stable shapes/symbols and labels in DOM; two new distilled liquid ingredients. No remote images or fonts.
- `public/art/effect-{hearing,twisty,lightness,moonlight,clear-speech,aurora,unknown}.svg`: six original distinct effect plates and generic green freckles, hand-authored vector character rig, original paths and gradients; no external artwork. CSS reaction motion is nonblocking, skippable and respects reduced motion. Same art for book and served effect, never used to signal correctness before serving.
- `assets/reserved-recipes/effect-{night-vision,great-memory,rainmaker,luck}.svg`: four additional original distinct effect plates. Reserved authoring assets only, not copied to the public build. No campaign discovery UI in this PR.
- `src/ui/recipe-book.css`: original leather binding, page paper, bookmark controls, responsive layout and reaction timing; system fonts. All assets project-authored, 2026-12-01, no third-party licensing or attribution required.

## PR14 — Discovery workshop
- `public/art/discovery-journal.svg`: original project-authored hand-drawn vector journal cover, 2026-12-03; no third-party artwork or fonts. Used in the isolated experimental workshop.
- The four staged PR13 effect plates in `assets/reserved-recipes/` are reused unchanged. Their URLs/data are reachable only through the lazy discovery chunk, and the UI renders them only after a committed observation. They are not copied into public/art or displayed by Academy or the practice book. This is a UI isolation boundary, not server-side secrecy.
- `src/ui/discovery.css`: original timber and parchment interface, responsive scroll regions and system fonts; reuses existing ingredient and cauldron art.

## PR15 — Generated customer trials

- Original CSS request slips, customer ledger and responsive trial work area; system fonts and previously accepted local PR01/PR13/PR14 artwork only. No new imported assets.
