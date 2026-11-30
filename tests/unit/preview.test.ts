import test from "node:test";
import assert from "node:assert/strict";
import { preview } from "../../src/app/preview.ts";

test("preview preserves the proposed title and tagline", () => {
  assert.equal(preview.title, "Brew & Bother");
  assert.equal(preview.subtitle, "A most peculiar potion shop");
  assert.equal(preview.tagline, "Measure carefully. Brew boldly. Expect the unexpected.");
});

test("preview honestly marks all gameplay as unavailable", () => {
  assert.match(preview.status, /Development preview/);
  assert.match(preview.message, /not available yet/);
  assert.match(preview.next, /illustrated storefront/);
  assert.ok(Object.isFrozen(preview));
});
