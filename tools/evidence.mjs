import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const supported = ["1440x900", "1280x720", "1024x768", "844x390", "390x844"];
const selected = process.env.VIEWPORT;
if (selected) assert.ok(supported.includes(selected), "Unsupported viewport");
const sizes = selected ? [selected] : supported;
const build = JSON.parse(readFileSync("dist/build-manifest.json", "utf8"));
const browser = await chromium.launch();
const version = browser.version();
await browser.close();
const screenshots = sizes.map((size) => {
  const path = "screenshots/" + size + ".png";
  const bytes = readFileSync("artifacts/" + path);
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  const [width, height] = size.split("x").map(Number);
  assert.equal(bytes.readUInt32BE(16), width);
  assert.equal(bytes.readUInt32BE(20), height);
  return { state: "PR00 placeholder at project subpath after reload", path, width, height, sha256: createHash("sha256").update(bytes).digest("hex") };
});
writeFileSync("artifacts/manifest.json", JSON.stringify({ revision: build.revision, browser: "Chromium " + version, deviceScaleFactor: 1, screenshots }, null, 2) + "\n");
console.log(readFileSync("artifacts/manifest.json", "utf8"));
// Read-only transport for visual reviewers unable to open Actions ZIPs directly.
// The identical full-resolution PNGs are also uploaded as ordinary artifacts.
for (const shot of screenshots) {
  const data = readFileSync("artifacts/" + shot.path).toString("base64");
  const name = shot.path.split("/").at(-1);
  for (let start = 0, part = 0; start < data.length; start += 1600, part++) {
    console.log("PNG64|" + name + "|" + part + "|" + data.slice(start, start + 1600));
  }
}
