import test from "node:test";
import assert from "node:assert/strict";
import { preview, sceneFromHash, sceneHref } from "../../src/app/preview.ts";

test("preview preserves the proposed title and tagline", () => {
  assert.equal(preview.title, "Brew & Bother");
  assert.equal(preview.subtitle, "A most peculiar potion shop");
  assert.equal(preview.tagline, "Measure carefully. Brew boldly. Expect the unexpected.");
});

test("preview identifies the open Academy and deferred campaign", () => {
  assert.match(preview.status, /Development preview.*PR16/);
  assert.match(preview.message, /Practice brewing, nine Academy ranks and the recipe book are open/);
  assert.match(preview.message, /first campaign season are open/i);
  assert.match(preview.next, /persistent campaign saves/);
  assert.ok(Object.isFrozen(preview));
});

test("only the explicit shop route shows the interior", () => {
  for (const hash of ["", "#storefront", "#unknown", "#shop/extra", "#SHOP"]) {
    assert.equal(sceneFromHash(hash), "storefront");
  }
  assert.equal(sceneFromHash("#shop"), "shop");
  assert.equal(sceneFromHash("#brew"), "brew");
  assert.equal(sceneFromHash("#academy"), "academy");
  assert.equal(sceneFromHash("#academy/crafter"), "academy");
  assert.equal(sceneFromHash("#academy/apprentice"), "academy");
  assert.equal(sceneFromHash("#academy/senior-apprentice"), "academy");
  assert.equal(sceneFromHash("#academy/potion-worker"), "academy");
  assert.equal(sceneFromHash("#academy/senior-potion-worker"), "academy");
  assert.equal(sceneFromHash("#academy/potionologist"), "academy");
  assert.equal(sceneFromHash("#academy/senior-potionologist"), "academy");
  assert.equal(sceneFromHash("#academy/master-alchemist"), "academy");
  assert.equal(sceneFromHash("#lesson/master-alchemist-6"), "lesson");
  assert.equal(sceneFromHash("#lesson/senior-potionologist-6"), "lesson");
  assert.equal(sceneFromHash("#lesson/potionologist-tutorial"), "lesson");
  assert.equal(sceneFromHash("#lesson/potionologist-6"), "lesson");
  assert.equal(sceneFromHash("#lesson/senior-worker-tutorial"), "lesson");
  assert.equal(sceneFromHash("#lesson/senior-worker-6"), "lesson");
  assert.equal(sceneFromHash("#lesson/worker-6"), "lesson");
  assert.equal(sceneFromHash("#lesson/senior-6"), "lesson");
  assert.equal(sceneFromHash("#lesson/apprentice-6"), "lesson");
  assert.equal(sceneFromHash("#lesson/crafter-tutorial"), "lesson");
  assert.equal(sceneFromHash("#lesson/crafter-6"), "lesson");
  assert.equal(sceneFromHash("#lesson/tutorial"), "lesson");
  assert.equal(sceneFromHash("#lesson/junior-6"), "lesson");
  assert.equal(sceneFromHash("#lesson/unknown"), "academy");
});

test("both preview routes round trip without server rewrites", () => {
  for (const scene of ["storefront", "shop", "brew", "academy", "lesson", "book", "discovery", "generated", "campaign"] as const) {
    assert.equal(sceneFromHash(sceneHref(scene)), scene);
  }
});
