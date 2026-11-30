# Development status — Brew & Bother

## PR03 physical brewing — acceptance pending
Date: 2026-11-30.
Accepted and verified starting main: c21121ab88e681bc2055ca511829254308de82b5,
accepted PR02 tree e5ed5714849aa4ba97a28312626a388ee9469a2c.
[PR02 final handover](https://github.com/chriswalker-afk/brew-and-bother/pull/3#issuecomment-7269267511).
Branch: pr03-physical-brewing. Record GitHub PR, exact-head CI,
per-viewport screenshot manifests and final decision in the PR conversation.

Scope: a single replayable, in-memory 10mL 2:3 physical practice encounter,
using the PR02 engine for all arithmetic; interactive ingredient jars,
explicitly graduated tools, exact measurement preview and commit, cauldron,
whole premix bottle, bottle seal and exactly-once serve, correct-effect
wrong-volume and alternate-effect consequences, explicit practice reset,
keyboard/touch and reduced-motion parity, recipe-book modal and no early
correctness hints. Preserve the original storefront/shop and navigation.
No Academy scoring, generated customer/campaign, 54 encounters, 24-effect
catalogue or save-state system.

Source: docs/PR03.md, README.md, docs/ACCEPTANCE.md and PR02 checkpoint.
PR01 original rendering is affected; inspect fresh actual screenshots
across five viewports, including the 844x390 workbench. Retain PR01
full-resolution storefront/shop/focus evidence only as *comparison*, not
as acceptance evidence for changed PR03 visuals. New CI must pass exact-head
clean build, unit tests, browser journeys and screenshot manifest.

Production Pages/HTTPS not configured at PR02 handover; do not claim deployment.
Next: docs/PR04.md, plan-only Academy starter encounters and fading support.
