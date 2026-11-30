# Development workflow

Use the pinned Node version in .nvmrc, npm ci, npm run check, npx playwright install chromium, npm run test:browser and npm run evidence. npm run dev starts Vite; npm run preview serves the built files at both / and /brew-and-bother/ for static-host testing. Build is relative-path compatible; no server rewrite is assumed. Browser screenshots and evidence live in artifacts/ and are not tracked. CI publishes them with the exact tested revision.

Read README.md, docs/ACCEPTANCE.md and DEVELOPMENT_STATUS.md before work. Keep PRs focused and tests cumulative. Plain TypeScript/semantic DOM; preserve strict typechecking and independent pure domain modules. Keep source lint meaningful; the initial lint script checks formatting and explicit type-safety suppressions, not full ESLint rules. Prefer original/local assets and update assets/PROVENANCE.md.

No gameplay or production deployment in PR00; verify all applicable gates before merge, record deferred gates and plan PR01 separately.
