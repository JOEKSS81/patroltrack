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
