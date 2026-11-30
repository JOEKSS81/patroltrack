// Colors per nivell: verd (pocs) → groc → taronja → vermell (molts), segons la
// proporció respecte al màxim del mateix gràfic.
export const ORANGE = "#ff8a3d";
export const levelColors = (C) => [C.success, C.warning, ORANGE, C.danger];
export function levelColor(C, r) {
  if (!(r > 0)) return C.border;
  const [g, y, o, red] = levelColors(C);
  return r > 0.75 ? red : r > 0.5 ? o : r > 0.25 ? y : g;
}
// "25/05/2026"
export const fmtDate = (d) => new Date(d).toLocaleDateString("ca-ES", { day: "2-digit", month: "2-digit", year: "numeric" });
// Dilluns d'aquesta setmana a les 00:00 (hora del mòbil)
export function weekStart(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}
