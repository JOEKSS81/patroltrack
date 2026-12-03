import { test } from "node:test";
import assert from "node:assert/strict";
import { whisperPrompt, cleanTranscript, toBase64, bytesSha256 } from "../src/audio.ts";
import { extractPatrolInfo, ZONE_COORDS } from "../src/extractor.ts";

const PROMPT = whisperPrompt(ZONE_COORDS);

test("la pista per a Whisper porta els pobles i no és massa llarga", () => {
  const p = PROMPT;
  assert.ok(p.includes("Sort") && p.includes("Rialp"));
  assert.ok(!/N-II|C-13/.test(p));
  assert.ok(p.length <= 760);
});

test("cleanTranscript descarta el que Whisper s'inventa amb silenci", () => {
  assert.equal(cleanTranscript("Subtítulos realizados por la comunidad de Amara.org"), "");
  assert.equal(cleanTranscript("¡Gracias por ver el vídeo!"), "");
  assert.equal(cleanTranscript(PROMPT.slice(0, 60), PROMPT), "");
  assert.equal(cleanTranscript(null), "");
  assert.equal(cleanTranscript("  Mossos a la rotonda   de Sort. "), "Mossos a la rotonda de Sort.");
});

test("toBase64 i empremta del fitxer", async () => {
  const bytes = new Uint8Array(70000).map((_, i) => i % 251);
  assert.equal(toBase64(bytes.buffer), Buffer.from(bytes).toString("base64"));
  assert.equal((await bytesSha256(bytes.buffer)).length, 64);
});

test("el text d'un àudio típic es reconeix com a avís", () => {
  const cases: [string, string][] = [
    ["🎤 Compte, que hi ha els Mossos a la rotonda de Sort, de pujada.", "Sort"],
    ["🎤 Ojo, que hay Guardia Civil en la salida de la Pobla de bajada, están parando.", "La Pobla de Segur"],
    ["🎤 Hi ha un radar a Gerri de la Sal.", "Gerri de la Sal"],
  ];
  for (const [t, zone] of cases) {
    const info = extractPatrolInfo(t, "whatsapp");
    assert.ok(info, `no ho detecta: ${t}`);
    assert.equal(info.zone_norm, zone);
  }
});
