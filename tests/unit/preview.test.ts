import test from "node:test";
import assert from "node:assert/strict";
import { preview, sceneFromHash, sceneHref } from "../../src/app/preview.ts";

test("preview preserves the proposed title and tagline", () => {
  assert.equal(preview.title, "Brew & Bother");
  assert.equal(preview.subtitle, "A most peculiar potion shop");
  assert.equal(preview.tagline, "Measure carefully. Brew boldly. Expect the unexpected.");
});

test("preview honestly marks all gameplay as unavailable", () => {
  assert.match(preview.status, /Development preview/);
  assert.match(preview.message, /not available yet/);
  assert.match(preview.next, /mathematical engine/);
  assert.ok(Object.isFrozen(preview));
});

test("only the explicit shop route shows the interior", () => {
  for (const hash of ["", "#storefront", "#unknown", "#shop/extra", "#SHOP"]) {
    assert.equal(sceneFromHash(hash), "storefront");
  }
  assert.equal(sceneFromHash("#shop"), "shop");
});

test("both preview routes round trip without server rewrites", () => {
  for (const scene of ["storefront", "shop"] as const) {
    assert.equal(sceneFromHash(sceneHref(scene)), scene);
  }
});
