import { test } from "node:test";
import assert from "node:assert/strict";
import { messageKey, duplicateWindowMs, SHORT_DUPLICATE_MS, LONG_DUPLICATE_MS } from "../src/dedupe.ts";

test("messageKey ignora accents, majúscules i puntuació", () => {
  assert.equal(messageKey("Mossos a SORT!! 🚓"), messageKey("mossos a sort"));
});

test("missatge llarg i concret: es considera repetit durant 3 dies", () => {
  const k = messageKey("mossos al castell de sort, 1 coche patrulla i 1 coche de secreta un kia matrícula 7020MJT");
  assert.equal(duplicateWindowMs(k), LONG_DUPLICATE_MS);
});

test("missatge curt i genèric: només 12 h", () => {
  assert.equal(duplicateWindowMs(messageKey("Mossos a Sort")), SHORT_DUPLICATE_MS);
  assert.equal(duplicateWindowMs(messageKey("Radar arribant a pobla")), SHORT_DUPLICATE_MS);
});
