# Development status — Brew & Bother

## Current checkpoint
Date: 2026-11-30
Stage: design and roadmap, pre-PR00.
Repository: chriswalker-afk/brew-and-bother, main.
Status: planning documentation only; no application, tests, art assets, deployment or CI exist yet.
Source of truth: [game design and roadmap](README.md), [acceptance standards](docs/ACCEPTANCE.md).
Design decisions proposed for approval: Pip, Alchemy Academy / Open for Business, 9 ranks / 54 independent authored challenges plus tutorials, 24 potion effects, 12-day season, untimed gameplay, no economy in v1, static TypeScript/Vite, five viewport matrix.
Original concept illustration is a conversation reference, not a committed asset; no name/domain clearance performed.
Open issues: finalise art direction through actual rendered PR01, confirm exact ingredient units and equipment limits in PR02, validate campaign targets during generation work. All roadmap stages pending.

## Next step: PR00 — Project foundation
- Start from current main; create focused pr00-scaffold branch.
- Reproducible TypeScript/Vite static app scaffold, package lock, clean build/lint/typecheck/unit test commands and minimal accessible placeholder with clearly marked non-functional future features.
- GitHub Actions scaffold CI and Playwright browser QA across 1440x900, 1280x720, 1024x768, 844x390 and 390x844. Capture actual screenshots and manifest, test relative asset paths and static hosting routing.
- Directory/module skeleton, asset provenance register, contributor instructions and PR checklist; preserve design and acceptance docs.
- No ratio engine, campaign, finished artwork or simulated gameplay yet. Do not add dead-end generic game menus.
- Open focused PR, verify exact-head CI, inspect actual screenshots, record checkpoint, do not merge before all applicable gates pass. Plan PR01 separately after acceptance.
