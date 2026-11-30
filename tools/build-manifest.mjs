import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

const files = {};
function walk(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(dir, item.name);
    if (item.isDirectory()) walk(path);
    else if (item.name !== "build-manifest.json") files[relative("dist", path).split(sep).join("/")] = createHash("sha256").update(readFileSync(path)).digest("hex");
  }
}
walk("dist");
let revision = process.env.SOURCE_SHA;
if (!revision) {
  try { revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(); }
  catch { revision = "unknown-local"; }
}
writeFileSync("dist/build-manifest.json", JSON.stringify({ revision, algorithm: "sha256", files }, null, 2) + "\n");
