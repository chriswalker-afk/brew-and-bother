import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const manifest = JSON.parse(readFileSync("dist/build-manifest.json", "utf8"));
const actual = [];
function walk(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, item.name);
    if (item.isDirectory()) walk(path);
    else if (item.name !== "build-manifest.json") {
      const key = relative("dist", path).split(sep).join("/");
      assert.equal(createHash("sha256").update(readFileSync(path)).digest("hex"), manifest.files[key], key);
      actual.push(key);
    }
  }
}
walk("dist");
assert.deepEqual(actual.sort(), Object.keys(manifest.files).sort());
if (process.env.SOURCE_SHA) assert.equal(manifest.revision, process.env.SOURCE_SHA);
for (const required of ["index.html", "favicon.svg", ".nojekyll"]) assert.ok(actual.includes(required), required);
const html = readFileSync("dist/index.html", "utf8");
for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  assert.ok(path.startsWith("./"), "Non-relative path: " + path);
  assert.ok(actual.includes(path.slice(2)), "Missing target: " + path);
}
console.log("Build manifest and relative asset references verified: " + actual.length + " files.");
