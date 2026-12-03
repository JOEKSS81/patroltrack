import { test } from "node:test";
import assert from "node:assert/strict";
import { messageKey, duplicateWindowMs, SHORT_DUPLICATE_MS, LONG_DUPLICATE_MS, senderFromTitle, senderHash } from "../src/dedupe.ts";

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

test("senderFromTitle treu qui escriu del títol de WhatsApp", () => {
  assert.equal(senderFromTitle("Controlant: ~ Pep"), "Pep");
  assert.equal(senderFromTitle("Controlant (4 mensajes): Vilber"), "Vilber");
  assert.equal(senderFromTitle("Vilber @ Gossos Pallars"), "Vilber");
  assert.equal(senderFromTitle("Gossos Pallars"), null);
  assert.equal(senderFromTitle("Grup (2 messages)"), null);
});

test("senderHash: la mateixa persona dona la mateixa empremta a tots els grups, i no conté el nom", async () => {
  const a = await senderHash("sal", senderFromTitle("Controlant: ~ Pep") ?? "");
  const b = await senderHash("sal", senderFromTitle("Pep @ Gossos Pallars") ?? "");
  const c = await senderHash("sal", "Vilber");
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.ok(!a.includes("pep"));
  assert.notEqual(a, await senderHash("una-altra-sal", "Pep"));
});
