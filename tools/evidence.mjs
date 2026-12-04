import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const supported = ["1440x900", "1280x720", "1024x768", "844x390", "390x844"];
const selected = process.env.VIEWPORT;
if (selected) assert.ok(supported.includes(selected), "Unsupported viewport");
const sizes = selected ? [selected] : supported;
const states = [
  "storefront", "shop", "storefront-focus", "shop-focus",
  "brew-empty", "brew-focus", "brew-book", "brew-prepared-4", "brew-prepared-10", "brew-measured",
  "brew-bottled", "brew-success", "brew-wrong-volume",
  "brew-alternate", "brew-reset-confirm",
  "academy-selector", "academy-selector-focus", "academy-tutorial", "academy-tutorial-pip",
  "academy-lesson-independent", "academy-hint-1", "academy-hint-4",
  "academy-answer-confirm", "academy-revealed", "academy-assisted",
  "academy-mastered-selector", "academy-unknown", "academy-wrong-volume",
  "academy-alternate", "academy-retry",
  "crafter-selector", "crafter-selector-focus", "crafter-tutorial",
  "crafter-tutorial-pip", "crafter-lesson-independent", "crafter-hint-1",
  "crafter-hint-4", "crafter-answer-confirm", "crafter-revealed",
  "crafter-assisted", "crafter-mastered-selector", "crafter-unknown",
  "crafter-wrong-volume", "crafter-alternate", "crafter-retry",
  "apprentice-selector", "apprentice-selector-focus",
  "apprentice-tutorial", "apprentice-tutorial-pip",
  "apprentice-pair-tool", "apprentice-three-scoop", "apprentice-mixed-scoop", "apprentice-glass-15",
  "apprentice-lesson-independent", "apprentice-hint-1", "apprentice-hint-4",
  "apprentice-answer-confirm", "apprentice-revealed", "apprentice-assisted",
  "apprentice-mastered-selector", "apprentice-unknown", "apprentice-wrong-volume",
  "apprentice-alternate", "apprentice-retry",
  "senior-selector", "senior-selector-focus", "senior-tutorial", "senior-tutorial-pip",
  "senior-pair-tool", "senior-press-tool", "senior-three-scoop", "senior-star-spoon",
  "senior-glass-20", "senior-lesson-independent", "senior-hint-1", "senior-hint-4",
  "senior-answer-confirm", "senior-revealed", "senior-assisted", "senior-retry",
  "senior-unknown", "senior-alternate", "senior-wrong-volume", "senior-mastered-selector",
  "worker-selector",   "worker-selector-focus",   "worker-tutorial",   "worker-tutorial-pip",   "worker-seeded",
  "worker-book-start",   "worker-early-measure",   "worker-paired-tool",   "worker-press-tool",   "worker-mixed-tools",
  "worker-prepared-20",   "worker-lesson-independent",   "worker-hint-1",   "worker-hint-4",   "worker-answer-confirm",
  "worker-revealed",   "worker-assisted",   "worker-mastered-selector",   "worker-unknown",   "worker-alternate",
  "worker-wrong-volume",   "worker-retry",   "worker-overflow",   "worker-star-spoon",
  "senior-worker-selector", "senior-worker-selector-focus", "senior-worker-tutorial", "senior-worker-seeded",
  "senior-worker-book-start", "senior-worker-tutorial-pip", "senior-worker-paired-tool", "senior-worker-press-tool",
  "senior-worker-missing-starfall", "senior-worker-lesson-independent", "senior-worker-mastered-selector", "senior-worker-hint-1",
  "senior-worker-hint-4", "senior-worker-answer-confirm", "senior-worker-revealed", "senior-worker-assisted",
  "senior-worker-retry", "senior-worker-unknown", "senior-worker-alternate", "senior-worker-wrong-volume",
  "senior-worker-mixed-tools", "senior-worker-prepared-20", "senior-worker-overflow", "senior-worker-star-spoon",
  "potionologist-selector", "potionologist-selector-focus", "potionologist-tutorial", "potionologist-rack-sealed",
  "potionologist-book", "potionologist-tutorial-pip", "potionologist-selected-bottle", "potionologist-pouring", "potionologist-poured-bottle",
  "potionologist-alternative-solution", "potionologist-lesson-independent", "potionologist-mastered-selector", "potionologist-hint-1",
  "potionologist-hint-4", "potionologist-answer-confirm", "potionologist-revealed", "potionologist-assisted",
  "potionologist-retry", "potionologist-reset-restored", "potionologist-unknown-effect", "potionologist-known-effect",
  "potionologist-wrong-volume", "potionologist-keyboard-selected", "potionologist-keyboard-poured", "potionologist-overfull-rejected",
  "senior-potionologist-selector", "senior-potionologist-selector-focus", "senior-potionologist-tutorial", "senior-potionologist-rack-sealed", "senior-potionologist-book", "senior-potionologist-tutorial-pip", "senior-potionologist-missing-component", "senior-potionologist-selected-bottle", "senior-potionologist-pouring", "senior-potionologist-poured-bottle", "senior-potionologist-three-source-in-progress", "senior-potionologist-alternative-solution", "senior-potionologist-lesson-independent", "senior-potionologist-mastered-selector", "senior-potionologist-hint-1", "senior-potionologist-hint-4", "senior-potionologist-answer-confirm", "senior-potionologist-revealed", "senior-potionologist-assisted", "senior-potionologist-retry", "senior-potionologist-reset-restored", "senior-potionologist-unknown-effect", "senior-potionologist-known-effect", "senior-potionologist-wrong-volume", "senior-potionologist-wrong-ratio-exact-total", "senior-potionologist-keyboard-selected", "senior-potionologist-keyboard-poured", "senior-potionologist-overfull-rejected",
  "master-selector", "master-selector-focus", "master-tutorial-rack", "master-book", "master-tutorial-pip", "master-selected-bottle", "master-pouring", "master-poured-bottle", "master-raw-shelf", "master-prepared-pair", "master-raw-poured", "master-prepared-scoop", "master-missing-component", "master-prepared-press", "master-four-part-rack", "master-four-part-raw", "master-prepared-moon-spoon", "master-multi-source", "master-tutorial-success", "master-alternative-solution", "master-lesson-independent", "master-mastered-selector", "master-hint-1", "master-hint-4", "master-answer-confirm", "master-revealed", "master-assisted", "master-retry", "master-reset-restored", "master-wrong-ratio-exact-total", "master-overstock", "master-keyboard-selected", "master-reduced-motion", "master-raw-overfill", "master-bottle-overfill", "master-known-effect", "master-unknown-effect", "master-wrong-volume",
  "library-entry-home", "library-entry-shop", "library-book-hearing", "library-book-twisty", "library-book-lightness", "library-book-moonlight", "library-book-clear-speech", "library-book-aurora", "library-book-keyboard-focus", "library-filter-2", "library-filter-3", "library-filter-4", "library-practice-hearing-bench", "library-practice-hearing-result", "library-practice-twisty-bench", "library-practice-twisty-result", "library-practice-lightness-bench", "library-practice-lightness-result", "library-practice-moonlight-bench", "library-practice-moonlight-result", "library-practice-clear-speech-bench", "library-practice-clear-speech-result", "library-practice-aurora-bench", "library-practice-aurora-result", "library-practice-draft-book", "library-practice-draft-browse", "library-practice-draft-return", "library-wrong-volume", "library-unknown-effect", "library-alternate-effect", "library-reduced-motion", "library-academy-junior-isolated", "library-academy-master-isolated",
  "discovery-bench", "discovery-initial-journal", "discovery-clue", "discovery-bottled", "discovery-confirmation", "discovery-observed-result", "discovery-observed-folio", "discovery-alternate", "discovery-next-day", "discovery-unknown", "discovery-wrong-volume", "discovery-independent", "discovery-storage-blocked",
  "campaign-entry", "campaign-setup", "campaign-briefing", "campaign-request", "campaign-queue", "campaign-ratio", "campaign-measuring", "campaign-bottled", "campaign-confirmation", "campaign-success", "campaign-close-confirm", "campaign-passed", "campaign-advanced", "campaign-clues", "campaign-restricted", "campaign-four-part", "campaign-complete", "campaign-clued", "campaign-test", "campaign-observed", "campaign-failed", "campaign-replay", "campaign-history", "campaign-replace-confirm", "campaign-storage-blocked",
  "generated-setup", "generated-request", "generated-queue", "generated-ratio", "generated-measuring", "generated-bottled", "generated-confirmation", "generated-success", "generated-complete", "generated-restricted", "generated-clued", "generated-test", "generated-fallback", "generated-depleted", "generated-quota", "generated-wrong-volume", "generated-alternate", "generated-unknown", "generated-failed", "generated-infeasible", "generated-blocked",
];
const build = JSON.parse(readFileSync("dist/build-manifest.json", "utf8"));
const browser = await chromium.launch();
const version = browser.version();
await browser.close();
const screenshots = sizes.flatMap(size => states.map(state => {
  const path = "screenshots/" + size + "-" + state + ".png";
  const bytes = readFileSync("artifacts/" + path);
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  const [width, height] = size.split("x").map(Number);
  assert.equal(bytes.readUInt32BE(16), width);
  assert.equal(bytes.readUInt32BE(20), height);
  return { state, path, width, height, sha256: createHash("sha256").update(bytes).digest("hex") };
}));
writeFileSync("artifacts/manifest.json", JSON.stringify({ revision: build.revision, browser: "Chromium " + version, deviceScaleFactor: 1, screenshots }, null, 2) + "\n");
console.log(readFileSync("artifacts/manifest.json", "utf8"));
// Full-resolution PNGs, SHA-256s and manifests are preserved in Actions artifact ZIPs.
// Legacy base64 log transport is optional and not required for visual inspection.
if (process.env.EVIDENCE_LOG_PNG64 === "1" || process.env.EVIDENCE_LOG_PR14 === "1" || process.env.EVIDENCE_LOG_PR15 === "1" || process.env.EVIDENCE_LOG_PR16 === "1") for (const shot of screenshots) {
  if (process.env.EVIDENCE_LOG_PNG64 !== "1" && !shot.state.startsWith("campaign-") && !shot.state.startsWith("generated-") && !shot.state.startsWith("discovery-") && !["storefront","shop","shop-focus","library-entry-shop"].includes(shot.state)) continue;
  const data = readFileSync("artifacts/" + shot.path).toString("base64");
  const name = shot.path.split("/").at(-1);
  for (let start = 0, part = 0; start < data.length; start += 1600, part++) {
    console.log("PNG64|" + name + "|" + part + "|" + data.slice(start, start + 1600));
  }
}
