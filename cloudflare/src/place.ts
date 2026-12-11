// Lloc exacte d'un avís: carretera, punt quilomètric (PK) i un nom de lloc opcional
// ("Embonui", "rotonda del Condes"). El poble continua sent el de l'avís (zone_norm).

// Carreteres habituals (per al desplegable de l'app; se'n pot escriure qualsevol altra)
export const COMMON_ROADS = [
  "C-13", "C-28", "C-147", "N-260", "N-230", "C-14", "C-26", "C-1412B", "C-12", "C-53",
  "L-503", "L-504", "L-511", "L-512", "N-II", "A-2", "A-22",
];

// "c13", "C 13", "c-1412b" → "C-13", "C-1412B" (com a la taula de PK de l'app). Retorna null si no sembla una carretera.
export function normalizeRoad(raw: unknown): string | null {
  const t = String(raw ?? "").trim().replace(/\s+/g, "").toUpperCase();
  if (!t) return null;
  if (/^N-?(II|2)$/.test(t)) return "N-II";
  const m = t.match(/^([A-Z]{1,3})-?(\d{1,4})([A-Z]?)$/);
  if (!m) return null;
  return `${m[1]}-${m[2]}${m[3]}`;
}

// PK: "125", "125,4", 125.4 → 125.4 (0–999,9). null si no és vàlid.
export function normalizeKm(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = typeof raw === "number" ? raw : Number(String(raw).trim().replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n >= 1000) return null;
  return Math.round(n * 10) / 10;
}

export function normalizePlace(raw: unknown): string | null {
  const t = String(raw ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  return t || null;
}

// Del text d'un missatge: "Mossos C-13 pk 125" → { road: "C-13", km: 125 }.
// La carretera ha d'anar enganxada o amb guió ("C13", "C-13"): "a 2 km" no és l'A-2.
// El PK ha d'anar DARRERE de pk/km ("km 45"); "a 5 km de Sort" és una distància.
const ROAD_RE = /\b(n-?ii|(?:c|n|l|lv|ap|a)-?\d{1,4}[a-z]?)\b/i;
const KM_RE = /\b(?:pk|p\.k\.?|km|k\.m\.?|quil[oò]metre|kil[oó]metro|punt quilom[eè]tric|punto kilom[eé]trico)\s*\.?\s*(\d{1,3}(?:[.,]\d{1,3})?)\b/i;
export function parseRoadKm(text: string): { road: string | null; km: number | null } {
  const r = text.match(ROAD_RE);
  const k = text.match(KM_RE);
  return { road: r ? normalizeRoad(r[1]) : null, km: k ? normalizeKm(k[1]) : null };
}

// Llocs coneguts que diuen més que el poble: "paren a la ITV" → lloc "ITV"
const SPOTS: [RegExp, string][] = [
  [/\bitv\b/i, "ITV"],
];
export function spotFromText(text: string): string | null {
  for (const [re, name] of SPOTS) if (re.test(text)) return name;
  return null;
}
