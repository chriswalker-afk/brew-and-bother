# Brew & Bother — A Most Peculiar Potion Shop

**Measure carefully. Brew boldly. Expect the unexpected.**

Design specification v0.1, 30 November 2026. PR03 physical practice; PR04–PR05 Junior/Crafter raw ratios; PR06–PR07 Apprentice/Senior Apprentice restricted tools; PR08–PR09 Potion Worker/Senior Potion Worker conserved add-only starting mixtures; PR10–PR11 Potionologist/Senior Potionologist whole sealed premixes. PR12 adds the ninth and final Academy rank **Master Alchemist**: exact mixed-source combinations of whole bottles and restricted raw tools, two to four named ingredients, 63 scrolls and 54 independent challenges across all ranks. PR13 introduces six known illustrated practice recipes, two new fictional distilled liquid ingredients, a shared validated catalogue with four additional reserved recipes, and a physical public recipe book. PR14 adds a separate discovery workshop preview with a trusted clue, exact committed observations and one daily Pip test; PR15 adds a standalone seeded customer-trial preview, cumulative stock and quota proofs, and validated fallback; PR16 introduces the twelve-day campaign with trusted notes, daily seals, finite stock, replay and tab-scoped progress. Persistent saves remain future work. See [development status](DEVELOPMENT_STATUS.md), [PR12 implementation](docs/PR12.md), [PR13 recipe catalogue and book](docs/PR13.md), [PR14 discovery](docs/PR14.md), [PR15 generated trials](docs/PR15.md), [PR16 campaign](docs/PR16.md) and [acceptance](docs/ACCEPTANCE.md).

## 1. Vision and scope

A first-person comedic fantasy apothecary game about sharing into ratios, equivalent ratios and mixture reasoning. Players run a little potion shop, physically measure ridiculous ingredients, combine them and serve customers. Correct potions cause funny, desirable transformations; incorrect potions can cause other harmless magical effects. The maths is the game mechanic, not an interruption.

Audience: secondary mathematics students, initially KS3/IGCSE-level ratio, with challenging extension puzzles. Designed for independent classroom/home play, mouse, touch and keyboard. No mandatory accounts, real-money purchases, real-world potion recipes, student data collection, countdowns or competitive pressure. All concoctions are fictional.

Four pillars: (1) genuine mathematical decisions, (2) tangible diegetic interaction, (3) character comedy, (4) discovery. Avoid worksheet questions in dialogue, generic permanent toolbar buttons, answer-revealing live validation, arbitrary grinding and decoration that obscures tools.

Working brand: **Brew & Bother**, subtitle *A most peculiar potion shop*. Proposed assistant name **Pip** (subject to approval); shop in a crooked, friendly medieval market town. No trademark/domain clearance yet.

## 2. Core loop and modes

Customer arrives -> conversation/order -> consult known recipe or reason from clue -> choose ingredients, measuring tools and optionally premixed bottles -> prepare and inspect quantities -> pour into cauldron -> bottle -> serve -> animate outcome and conversation -> record result/discovery -> reset workbench/call next patron.

A normal order should take roughly 30 seconds to 3 minutes; longer extension puzzles are welcome. Animations must be interruptible without losing state or rewards; reduced-motion presentation is equally functional. No required speed.

- **Alchemy Academy (practice):** fixed, authored challenges in nine ranks. Replay freely; gradually fade support. No monetary/resource penalty, no daily limit, no campaign state mutation. Each rank has a short tutorial and six independent scored challenges as initial content target (54 challenges plus tutorials). First four encounters teach fundamentals, later challenges mix representations; final challenge independent. Earlier ranks selectable; recommend next rank, do not lock teachers out of harder content.
- **Open for Business (full campaign):** seeded customer days, recipe discovery, one free goblin test per day, daily correct-order quotas, premixed stock and shop progression. Start with a handful of known recipes. More difficult customers and equipment unlock over time. Campaign has a finite first season (propose 12 days, with optional endless mode later). Do not introduce an accounting economy in v1: ratio and discovery are the priorities. Inventory constraints only once fair generation is proven.
- **Recipe Book:** shared design and data, but campaign discovery, academy availability and mastery remain logically separate. Known practice recipes must not automatically reveal campaign secrets. In a practice context, recipe access follows the current challenge.
- **Home:** illustrated storefront with Academy, Open for Business/Continue, recipe book and settings. Existing campaign replacement requires explicit confirmation. Continue disabled with clear explanation if no valid save. Avoid unnecessary title-screen controls.

## 3. The physical scene

Landscape concept: wooden counter viewed from shopkeeper's perspective. Left: shelves with recognisable ingredient silhouettes and tags; centre rear: patron at window/door; right rear: Pip and recipe lectern. Foreground: graduated measures, pair dispenser or press, cauldron, ladle, bottle rack and bell. Order slip pinned beside counter; small chalkboard for progress. Actual spatial arrangement adapts by available viewport rather than scaling the entire scene into tiny text.

| Object | Function |
|---|---|
| Hanging shop sign / door | Home, open/close shop or change context with safe return |
| Ingredient jars and baskets | Select an ingredient; inspect label, stock and exact unit/batch size |
| Measuring glass / dropper | Measure discrete amounts with readable tick marks and numeric label |
| Pair tray / scoop / press | Deliver only the advertised increments; humorous visual animation |
| Premixed potion shelf | Inspect exact volume and ordered recipe ratio; pour allowed quantity |
| Cauldron | Inspect the accumulated quantities, mix, empty/reset with appropriate confirmation |
| Ladle / bottle | Fill the requested bottle with a measured, homogeneous mixture |
| Recipe book | Known recipes, order of ingredients, required ratio; discovery album and tutorial pages |
| Order slip | Customer request, potion name (if known) and required total |
| Pip | Contextual hints, conversation, campaign's one free daily test |
| Brass bell | Invite next customer after current outcome is recorded |
| Chalkboard / ledger | Day progress, academy certificates, closing summary |

Use mouse drag/pour animations and an equally capable click/tap-select -> destination interaction, plus keyboard buttons with semantic names and visible focus. No essential hover, drag-only, colour-only or sound-only action. Zoomed recipe/book overlays preserve draft quantities, current focus and scroll. Escape/back closes transient overlays before navigation; modal traps/restores focus. On narrow portrait use clearly named physical zones (ingredients, workbench, book), not a crushed desktop scene; in compact landscape prioritise measuring and current customer, make auxiliary objects accessible via compact shelves. No accidental pour on scroll, double-tap or animation completion.

## 4. Mathematics contract (non-negotiable)

Model quantities as exact non-negative integers in an explicitly chosen base tick, or exact rational numbers when a fractional tick is intentionally taught. No floating-point equality. Each recipe has one compatible measurement dimension (e.g. mL for liquids; count of standard essence measures for solid/odd ingredients). A fictional press converts a whole gingerbread house, shoe or other solid into a displayed fixed number of standard essence measures; this conversion is not implicit. Never silently add mL to arbitrary items or grams. A dropper has a labelled volume per drop, a scoop a labelled capacity, and a pair dispenser delivers exactly two specified units. Teach units and tool restrictions explicitly.

Recipe identity = stable ordered ingredient IDs, canonical positive integer ratio reduced by gcd, dimension, effect ID. Reject zero ratio parts, duplicate ingredient IDs and ambiguous catalog collisions. Mixture = exact vector keyed by ingredient IDs, with total derived from components. Ingredients not in a target recipe must be absent, not ignored. Proportionality is tested by exact cross multiplication across all components; empty mixture cannot match. Exact order success additionally requires the requested total and dimension, and matching requested effect/recipe. A correct ratio but wrong volume is a failed order with appropriate volume feedback, not an incorrect chemical effect. Homogeneous mixtures: allowed portion sizes must yield exact representable component amounts; no rounding or silently preferential pouring. Initial versions use whole-bottle transfer; partial pouring is an explicit later extension only where exact.

For fresh target ratio r and total T, target component i = T*r_i/sum(r). Generator selects attainable targets and equipment. For adjustment, subtract starting vector from target and reject negative or unreachable additions unless a specifically taught removal operation is permitted. For combination, vector addition is component-wise with total conserved. If multiple valid solutions exist, accept all mathematically legal paths; only distinguish efficiency when optional. Actions validate tool increment, quantity, stock and phase atomically before state mutation. Reset/undo policies must not bypass ingredient or test limits; no correctness-driven hints or success colour before committing. Inspect actual amounts freely.

**Example correction:** 8 mL at 1:3 is 2 mL and 6 mL; adding 1 mL of the first yields 3:6 = 1:2, total 9 mL. The original idea's 10 mL version would need 1.25 mL of the first ingredient, not one 1 mL drop.

### Academy curriculum and example encounters

Examples use A/B/C/D for ingredient IDs; the actual game substitutes names and shows recipe cards and physical vessels. Quantities shown here are design/test fixtures, not exposed as answers in scored tasks.

| Rank | Learning target | Example and intended reasoning |
|---|---|---|
| 1 Junior Crafter | Share a total into two parts; equivalent ratios | 10 mL at 2:3 -> 4 and 6; vary target totals and ratio order |
| 2 Crafter | Three-part sharing | 24 essence measures at 2:3:1 -> 8,12,4 |
| 3 Apprentice | Two parts, restricted tool increments | A comes in pairs; 1:6 at total 14 -> 2 A and 12 B, using a 3-unit scoop for B |
| 4 Senior Apprentice | Three parts, restricted increments | 2:3:1, total 24; tools 2,3,1 units -> 8,12,4 |
| 5 Potion Worker | Add to existing two-part mixture | 8 mL at 1:3 -> 9 mL at 1:2, add 1 mL A |
| 6 Senior Potion Worker | Adjust three-part mixture | 12 at 1:2:3 -> 14 at 2:2:3, add 2 A |
| 7 Potionologist | Combine two-part premixes | 4 at 1:3 + 6 at 1:1 -> 10 at 2:3; choose among candidate bottles |
| 8 Senior Potionologist | Combine three-part premixes | 6 at 1:2:3 + 6 at 3:2:1 -> 12 at 1:1:1 |
| 9 Master Alchemist | Select combinations of premixes and raw ingredients, 2–4 parts | 4 at A:B=1:3 + 6 at C:D=1:2 + 2 A -> 12 at A:B:C:D=3:3:2:4 |

Restricted tools matter because the exact requested total is fixed; an unattainable total is not a legitimate order. For instance, A arriving in pairs cannot produce a seven-measure 1:6 batch if A is the first ingredient. Generate a feasible 14-measure batch or offer a clearly taught conversion/alternative tool. Later tasks may ask for smallest attainable volume, but only when explicitly requested.

### Scaffolding and assessment

Use in-world tutorial dialogue and progressively faded worked steps: demonstrate the ratio blocks and total -> guide first step -> prompt for sum of parts -> optional bar model -> independent. Ratio bars align with ingredient symbols and numeric amounts; never rely on colour. Pip's optional ladder: remind objective; identify relevant recipe/quantity; suggest strategy (sum parts, scale, decompose premix); show an analogous worked example with different values; reveal current answer only after learner explicitly opts in and mark assisted. No highlighting correct ingredient choices, previewing expected amounts, live ratio correctness, revealing hidden recipes via labels/DOM/accessible names or auto-selecting correct quantities before attempt. Hints and retries must not punish learning; award mastery separately for an independent success. Record first-attempt success, assisted completion, retry and replay separately; optional three-star criteria based on independent mathematical success, not speed, accessibility settings or input modality.

## 5. Brewing equipment and state

Introduce one genuinely useful tool at a time. Early measure controls allow one mL/essence tick at a time; later tools include 2/3/5-unit scoops, paired items, prefilled ampoules and a press. Display exact increments on each tool. Each operation has a clear pickup, preview of the quantity being transferred (not answer), commit and visual feedback. Allow undo while measuring where pedagogically safe, and explicit reset of unserved practice brew. Campaign reset discards ingredients only if finite stock enabled and user confirms; no reloading to duplicate stock. Default v1 stock is ample with capped quantities rather than a complex economy.

A stable state machine owns the session: home -> arrival -> request -> measuring -> brewing -> bottled -> serving/testing -> resolved -> next/closing. Book and hint are overlays, not independent session states. Brewing locks a snapshot; serve consumes exactly once; no double-counting on rapid clicks, animation skip or reload. Invalid operations do not mutate state. Make all ratios/volumes and screen transitions reproducible from structured state, not DOM position or animation timings. Wrong brews in Academy can be retried after viewing the reaction; full campaign consumes an attempt when delivered. Do not force users to sit through every effect.

## 6. Characters, ingredients and catalogue

Use a small recurring cast with readable silhouettes, distinctive dialogue and reusable expression rigs. Pip is kind, curious and never mocks mathematical mistakes. Proposed first patrons: Aldric the absent-minded baker, Bea the florist, Sir Tiddles the anxious knight, Nessa the town courier, Old Mabel the gossip, and Professor Wobble the self-important wizard. Requests are short and conversational, not question statements. Order slip records exact size and desired potion; recipe book holds the ratio.

Example: "My wife says I never listen. Can you do anything about that?" -> Keen Hearing. On success: ears unfold absurdly; "Good heavens! I can hear the biscuits crumbling!" Customer leaves happy. If wrong mixture: alternate known effect when identified, otherwise harmless green complexion and a puzzled quip; never humiliating, violent or gross.

Initial ingredient families: Elephant's Breath (lavender cloud), Echo Jelly (mint jelly), Cloud Fluff (white puff), Bottled Sneeze (blue swirl), Troll Toenail Dust (amber powder), Concentrated Grumpiness (dark red), Gingerbread House (tiny biscuit building), Dancing Shoes (animated pair), Wizard Hat Shavings (purple), Dragon Hiccups (orange bubbles), Moon Marmalade (silver), bottled giggles (pink). Every ingredient has a stable icon, label, dimension, tool rule and amount indicator. Cross-ingredient conversions explicit.

Proposed catalogue seeds (ratios are design candidates, in order; confirm unique keys and compatible units before content authoring):

| Potion | Ingredients and ratio | Effect |
|---|---|---|
| Keen Hearing | Elephant's Breath : Echo Jelly = 2:3 | Ears expand |
| Great Strength | Troll Toenail Dust : Grumpiness = 1:2 | Giant arms |
| Lightness | Cloud Fluff : Bottled Sneeze = 3:1 | Floats gently |
| Hair Growth | Gingerbread essence : Wizard Hat Shavings = 1:3 | Beard grows and birds nest |
| Confidence | Grumpiness : Dragon Hiccups = 2:1 | Heroic pose, enormous eyebrows |
| Nimble Feet | Dancing Shoe essence : Cloud Fluff = 1:2 | Shoes dance independently |
| Clear Speech | Echo Jelly : Dragon Hiccups : Bottled Sneeze = 2:1:1 | Cartoon speech bubbles become tangible |
| Night Vision | Moon Marmalade : Cloud Fluff : Elephant's Breath = 1:2:3 | Glowing oversized eyes |
| Great Memory | Echo Jelly : Moon Marmalade : Gingerbread essence = 3:2:1 | Floating reminder notes |
| Luck | Dragon Hiccups : bottled giggles : Cloud Fluff : Moon Marmalade = 1:2:1:2 | Four-leaf clovers burst out |

Propose 24 unique effect recipes for v1 (at least 12 two-part, eight three-part, four four-part), with no ratio-key collisions and authored art/animation for each. Add ingredient/recipe art in small tested batches rather than stubs. Reuse rigs/animation primitives with bespoke timing, silhouettes and punchline. Potion effect independent of requested serving size; correct recipe at an incorrect size can still visibly cause the correct transformation but fails order acceptance. No permanently injured characters. Unknown mixtures always produce a benign generic green effect, never random falsely named potions.

## 7. Recipe discovery and experimentation

Campaign starts with three known, simple recipes; additional recipes become discoverable through experimentation or explicit helpful patron clues. A recipe book page can hold **unknown**, **ratio clue**, **observed effect/discovered**, and **independently brewed** state. A trusted complete clue can unlock the recipe and name/ratio (with effect illustration still silhouetted until observed). Partial clues must be unambiguous if used for required quota orders. Unknown brew is stored as its ingredient vector; its secret name/effect stays concealed until a test or serve resolves. A successful test identifies matching recipe and adds name, canonical ratio, effect and illustration; a failed test can record tested composition in an experiment journal without giving the answer. Equivalent ratios collapse to one discovery; wrong serving volume does not prevent identifying the effect.

Pip volunteers one free test per in-game day. Consuming the test happens at commit, not animation end. Pip displays the result until the following day, even after reload; no rerolls or duplication. The player can serve an unknown potion instead: if it has a known catalog effect, show and record that effect, credit only if it matches request and volume; if no match show green and no credit. Explicit warning before experimenting on a customer; no forced risk to finish a day. Discovery only after tested/observed (or trusted full clue); no leaks from names, colour, bottle icons, hidden accessible labels or autocomplete. No arbitrary random correct ratio on each attempt; stable catalogue and deterministic evaluation. Campaign seed determines customer selection/clue order, not underlying recipe definitions. End-of-day journal reports new recipes, confirmed quota, optional experiments and Pip's note.

## 8. Campaign and progression

Proposed initial season of 12 days; daily 5–8 orders with 3–5 correct-order quota scaled to the day, authoring and fairness tests decide exact counts. Start day with a clear known-recipe forecast and useful equipment; first days focus two-part sharing, then three-part, restricted increments, adjustments, combinations, and four-part master requests. Repeat useful skills rather than mechanically unlocking difficulty after every customer. Optional unknown orders, hints from grateful patrons, and experiment slots add variety. No impossible mandatory requests or hidden random win condition. Quota is based on mathematically feasible, discoverable/known (or sufficiently clued) requests; optional experimentation cannot be required to meet it. Verify a constructive feasible quota-completing route using actual reachable actions, stock, tool increments and known state; allow surplus viable orders for error tolerance. Generator caps quantity, candidate count and search steps; deterministic authored fallback only if valid. Never silently reduce a goal or accept wrong maths. Record seed, day and generated orders for replay/bug reports.

Daily goals reward correct orders, not number of clicks; no duplicate credit. Close when order list exhausted or eligible goal achieved (explicit confirmation for early close); closing summary shows correct/target, discoveries, mistakes and optional badges. If quota missed, offer replay of same day or restart at prior stable day boundary (no loss of earned Academy progress); no hard lock, no forced payment. Daily progression unlocks tool sets and optional cosmetic shop upgrades (cosmetics never change maths). No economy, rent, reputation failure or time pressure in initial release. Consider richer shop economy, optional endless days, teacher challenge codes and challenge editor only after core release acceptance. Make seed/share codes local and non-identifying if later added.

## 9. Art, motion and sound

Art direction: hand-illustrated storybook / cosy fantasy; dark warm timber, amber lanterns, aged parchment, brass instruments, forest greens and violet/teal liquids. Maintain strong value separation between background, foreground tools, labels and interactive elements. Ingredient art should be silly but readable at smallest supported size. Layered artwork: background, shelves/props, characters, workbench, particles, UI overlays. Keep logical geometry independent of art. Use original, licensed or generated assets with a provenance register; no ripped game assets or unlicensed fonts. Concept illustration is inspiration, not final UI or exact measurement marks.

Animations: jar lifts, liquid streams/drops, rising measured fill, cauldron swirl and bubbles, bottle cork, handover, distinctive customer transformation, Pip reactions, shop bell, lantern flicker. Animations never change measured amounts themselves. Correctness not telegraphed before committed test/serve; reduced motion swaps movement for poses and text. Optional sound: clink, pour, bubbling, transformation stinger and ambient shop, with mute and volume settings persisted; no sound-only cues and no autoplay surprise.

Home should look like a shop, not a generic menu: academy letter/certificate, open/closed hanging sign, recipe tome and settings gear or physical radio/lantern control. In-game use context-aware hints and physical affordances with focus/hover/touch states, clear labels, action targets and legibility. Actual graphical QA is mandatory, including all visual states across viewports.

## 10. Engineering

Proposed client-only static web application: TypeScript + Vite, semantic DOM for accessible controls and layout, layered SVG/CSS for art and animation, plain modules or lightweight rendering framework only if justified at PR00. GitHub Pages compatible relative paths, no backend or account required; later custom domain subject to approval. Do not claim deployment until HTTPS and deployed checksums verified. Avoid third-party runtime services and dependency bloat. Store settings and progress locally, namespaced and versioned; no personal identifiers or external analytics. Optional offline caching only after stable deployment and update/recovery testing.

Recommended modules: domain/ratio, mixture, equipment, recipe-catalog, order-validation, solver/generator, campaign, academy, persistence; data/ingredients, recipes, customers, encounters; ui/scene, controls, overlays, motion, audio; app/session-state. Pure deterministic domain functions independent from DOM, seeded RNG isolated from rendering, content schemas validated at build/test. Separate visual state from semantic state. No duplication between modes. Use safe integer bounds or BigInt internally as appropriate; serialized exact numbers validated before use. Canonical recipe key sorts IDs with associated amounts then normalises; preserve display order separately. Reject invalid data, wrong dimensions and ambiguous recipe matches. Unit tests for conservation, scaling, zero/missing/extra components, wrong totals, reachable tools, adjustments, solver acceptance, effect discovery, quota and state transitions. Browser tests use genuine public actions, not hidden answer injection; fixture/seed hooks are test-only.

Storage proposal: versioned envelope with campaign slot, academy progress, discoveries by mode, settings, revision and stable snapshot. Save at accepted session boundaries (after committed action/serve/test, closing and explicit start), not midway through animation. Resume deterministic logical state; pending animations may be skipped without repeating effects. Handle unavailable/quota/corrupt/future-version storage with clear message, safe in-memory play and explicit recovery; never silently wipe valid data. Cross-tab revision conflicts prevent stale overwrite; replacement/abandonment confirmations. Validate and migrate versions; reject unknown data and maintain recoverable backup if feasible. Direct reload/back/deep link behavior covered, no resume claim until verified. No student records or sharing by default.

## 11. Incremental development roadmap

PR labels below are logical development stages; GitHub numbers may differ. Each PR preserves every inherited acceptance gate and includes focused scope, exact-head CI, browser evidence when UI touched, and persistent handover. No merging on incomplete evidence. Plan first; no gameplay is implemented by this document.

| Stage | Scope and exit criterion |
|---|---|
| PR00 | Project scaffold: reproducible build, pinned lockfile, TS/test/lint, CI, browser screenshot workflow, static routing base, asset provenance and status docs. Verify actual placeholder across 5 layouts; no gameplay. |
| PR01 | Visual identity, storefront and shop scene baseline: cohesive illustrated props and layout at all sizes; named navigation affordances with no fake working features. |
| PR02 | Pure exact ratio/mixture/equipment engine, content schema, canonical recipe matching and reference fixtures; conservation and reachability tests. |
| PR03 | Physical ingredient selection and measuring, click/tap/keyboard alternatives, pour and reset, cauldron/bottle; verify quantities and responsive scene. |
| PR04 | Customer dialogue, order slip, serving state machine, Pip, successful/alternate/green outcomes and bespoke first transformations; end-to-end vertical slice with at least three recipes. |
| PR05 | **Crafter:** seven authored three-part encounters, original third jar and separate mastery, preserving all earlier ranks. |
| PR06 | **Apprentice:** tutorial and six two-part restricted-tool ratio challenges, illustrated paired ampoules and 3 mL scoop, PR02 reachability validation. |
| PR07 | **Senior Apprentice:** tutorial and six three-part ratio challenges, labelled 4mL Starfall press, pair-only ingredients, discrete reachability and separate mastery. |
| PR08 | **Potion Worker:** tutorial plus six add-only two-/three-part mixtures, real cauldron starting content, strict conserved volumes, exact tools and constructive legal witnesses. |
| PR09 | **Senior Potion Worker:** tutorial + six advanced three-part conserved add-only mixtures, missing initial ingredient, reversed unreduced ratios, precise mixed tools and independent mastery. |
| PR10 | **Potionologist:** seven exact two-part sealed-bottle combination puzzles, independent full-bottle transfers, two distinct valid solutions per scroll, original illustrated rack and isolated mastery. |
| PR11 | **Senior Potionologist:** seven exact three-part sealed-bottle combination puzzles, pair/triple subsets, missing components and isolated mastery. |
| PR12 | **Master Alchemist:** seven mixed whole-premix and raw-tool puzzles across two to four named ingredients, bounded stock and constructive legal paths; final Academy rank. |
| PR13 | **The Peculiar Recipe Book:** shared exact catalogue, six public playable practice folios and four reserved authored recipes, six illustrated ingredients, independent practice bench per recipe, responsive browsing, isolated Academy order leaves and reduced-motion reactions. Expand to 24 finished effects in later focused content batches. |
| PR14 | Campaign discovery journal and one-test-per-day Pip state, clue disclosure, unknown/alternate/incorrect-size outcome tests; Academy isolation. |
| PR15 | Seeded customer generator, mathematically and tool-reachable orders, known/clued quota feasibility and fallback; deterministic corpus simulation. |
| PR16 | 12-day campaign loop, day progression, success/failure/closing/replay, difficulty schedule, persistent Pip effects and campaign rewards. |
| PR17 | Versioned local saves, Continue/replacement/abandonment, cross-tab and corruption/quota/unavailable recovery, direct reload and back coverage. |
| PR18 | Home, recipe book, Academy and campaign navigation polish; animations/sound/settings, tutorial access, compact viewport and keyboard/touch accessibility pass. |
| PR19 | Full release acceptance: complete content and journeys, graphical inspection, performance, deployment checksums/HTTPS and classroom pilot readiness. |

Milestones: vertical slice PR04; fully playable nine-rank Academy PR12; catalogue PR13; discovery/campaign PR16; robust release PR19. Stop and review art at PR01, vertical slice at PR04, and before campaign implementation. Split a stage rather than compress testing or art review. Later optional projects: economy/stock management, endless seeded campaign, custom challenge workshop, teacher-facing challenge links, additional effects/characters, translations and offline caching. These are not v1 commitments.

## 12. Open design choices for review

Proposals, not final approvals: assistant Pip; academy and campaign labels; 54 authored challenges and 24 distinct effects; 12 campaign days with adaptive 5–8 orders; optional star mastery; no mandatory timer/economy; static TypeScript/Vite; five viewport acceptance matrix in companion document. Exact recipe names/ratios, tool units, character art, daily goals, whether to allow partial pours and custom domain remain subject to review and playtesting. The first build should not implement future features or imply they work. Preserve the game's mathematical focus and humour; decide unresolved choices at the relevant stage.
