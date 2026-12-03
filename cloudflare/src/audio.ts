// Missatges de veu dels grups: el mòbil (MacroDroid) envia l'àudio, el servidor el
// passa a text (Whisper, a Cloudflare) i el text segueix el mateix camí que un
// missatge escrit. L'àudio no es desa mai: només el text.

export const WHISPER_MODEL = "@cf/openai/whisper-large-v3-turbo";
export const MAX_AUDIO_BYTES = 2 * 1024 * 1024; // ~2 MB: uns quants minuts de nota de veu
export const MIN_AUDIO_BYTES = 400;
export const AUDIO_REPEAT_MS = 12 * 3600_000; // el mateix fitxer (reenviat / notificació repetida)

// Pista per a Whisper: de què va i com s'escriuen els pobles (així no s'inventa noms).
// Primer els més propers al Pallars (Sort); sense carreteres ni barris de Lleida.
const CENTER: [number, number] = [42.41, 1.13];
export function whisperPrompt(zones: Record<string, [number, number]>): string {
  const towns = Object.entries(zones)
    .filter(([z]) => !/\d|^[A-Z]{1,2}-|^Lleida - |Aeroport/.test(z))
    .sort((a, b) => Math.hypot(a[1][0] - CENTER[0], a[1][1] - CENTER[1]) - Math.hypot(b[1][0] - CENTER[0], b[1][1] - CENTER[1]))
    .map(([z]) => z);
  let p = "Avís de control de trànsit al Pallars. Mossos, Guàrdia Civil, radar, control, rotonda, de pujada, de baixada. ";
  for (const t of towns) {
    if (p.length + t.length > 700) break;
    p += `${t}, `;
  }
  return p.replace(/, $/, ".");
}

// Frases que Whisper s'inventa quan hi ha silenci o soroll
const HALLUCINATIONS = [
  /subt[ií]tulos? (realizados|por|de)/i, /amara\.org/i, /gracias por ver/i, /suscr[ií]bete/i,
  /gr[àa]cies per (veure|mirar)/i, /^\W*(m[uú]sica|music)\W*$/i, /thank you for watching/i,
];

export function cleanTranscript(raw: unknown, prompt = ""): string {
  let t = typeof raw === "string" ? raw : "";
  t = t.replace(/\s+/g, " ").trim();
  if (!t) return "";
  if (HALLUCINATIONS.some((re) => re.test(t))) return "";
  // Amb silenci, de vegades retorna la mateixa pista
  if (prompt && t.length > 20 && prompt.startsWith(t.slice(0, 40))) return "";
  return t.slice(0, 1000);
}

export function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function bytesSha256(buf: ArrayBuffer): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
