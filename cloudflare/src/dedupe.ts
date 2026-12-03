// Detecció de missatges repetits (reenviats, copiats a altres grups o notificacions
// que WhatsApp torna a publicar hores o fins i tot un dia després).

// Clau de comparació d'un missatge: minúscules, sense accents, emojis ni puntuació, i
// espais compactats. Així "Mossos a Sort!!" i "mossos a sort" compten com el mateix.
export function messageKey(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

// Quant de temps enrere es busca el mateix text:
// · missatge curt i genèric ("mossos a sort"): 12 h, perquè l'endemà pot ser un control nou;
// · missatge llarg i concret (detalls, matrícula...): 3 dies. Que torni a arribar idèntic
//   és un reenviament o una notificació repetida, no un control nou.
export const SHORT_DUPLICATE_MS = 12 * 3600_000;
export const LONG_DUPLICATE_MS = 72 * 3600_000;
export function duplicateWindowMs(key: string): number {
  return key.length >= 40 || key.split(" ").length >= 8 ? LONG_DUPLICATE_MS : SHORT_DUPLICATE_MS;
}

// ── La mateixa persona a diversos grups ─────────────────────────────────────
// El títol de la notificació de WhatsApp d'un grup porta qui escriu:
//   "Controlant: ~ Pep", "Controlant (4 mensajes): Vilber", "Vilber @ Controlant"
// En retorna el nom (o null si no n'hi ha, p. ex. un xat d'una sola persona).
export function senderFromTitle(rawTitle: string): string | null {
  const t = rawTitle.replace(/[‎‏‪-‮⁦-⁩]/g, "").replace(/\s+/g, " ")
    .replace(/\s*\(\d+\s+[^)]*\)/gu, "").trim();
  let s = "";
  const at = t.lastIndexOf(" @ ");
  if (at > 0) s = t.slice(0, at);
  else {
    const colon = t.indexOf(": ");
    if (colon > 0) s = t.slice(colon + 2);
  }
  s = s.replace(/^~\s*/, "").trim();
  return s || null;
}

// Mai es desa el nom: només una empremta (hash amb clau secreta) que serveix per
// saber si dos avisos són de la mateixa persona, però no qui és.
export async function senderHash(salt: string, sender: string): Promise<string> {
  const norm = sender.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}|${norm}`));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// La mateixa persona i el mateix poble en menys de 30 min = el mateix avís
// (encara que el torni a escriure diferent a cada grup).
export const SENDER_WINDOW_MS = 30 * 60_000;
