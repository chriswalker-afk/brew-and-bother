# Exact mathematical domain (PR02)

These modules are pure, deterministic TypeScript, independent of the DOM, animation,
browser storage, random generation and campaign state.

- exact.ts: bounded non-negative integer base ticks (maximum 1,000,000,000 per
  component **and** per mixture); exact BigInt intermediate arithmetic; stable
  lowercase IDs; gcd-canonical ratios; immutable mixtures and exact sharing,
  addition, proportional matching and non-negative adjustment.
- catalogue.ts: independently validates dimensions, ingredient/effect/recipe IDs
  and references. Colliding canonical recipes are rejected. Recipe/effect matching
  is deliberately separate from exact customer order approval. An authentic
  effect at the wrong volume is **not** an accepted order.
- equipment.ts: validated immutable workbenches, stock-limited raw measuring
  in actual increments, all-or-nothing whole-bottle premix transfer, an
  exact additive plan, and constructive bounded shortest-residue tool witnesses
  (not a false gcd-only sufficiency test).

All operations return Result<T> rather than mutating/throwing on normal invalid
input. They copy and freeze validated inputs. Stored quantities, additions,
inventory and bottle volumes must be whole base ticks of *the same explicit
dimension*. The fictional press/other cross-unit conversions are not implicit.
A deliberately empty workbench is allowed; an empty potion, recipe, or served
order is not. Zero-valued components disappear from canonical mixtures.
Recipe display order is retained separately from the canonical sorted key.

The upper limit is a v1 safety bound, **not** a fractional-quantity feature.
Tool increments are additionally bounded to 10,000 ticks so exact residue
reachability stays finite. PR03 may call this API from physical controls but
must not put answer-bearing witness data into client bundles or label correct
answers before a commit. Later phases may add phase management,
undo/recovery and campaign inventory without weakening these invariants.
