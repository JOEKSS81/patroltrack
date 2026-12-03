// Carretera, PK i lloc d'un avís ("C-13 · km 125 · Embonui").
import { PK_ROADS, pkToLatLng } from "./pk";
import { distKm } from "./utils";

// Nom a la taula de PK quan l'app el diu diferent
const PK_NAME = { "N-II": "A-2", "C-1412": "C-1412B" };

export const ROAD_OPTIONS = [...new Set([...Object.keys(PK_ROADS), "N-II", "L-503", "L-504"])]
  .sort((a, b) => a.localeCompare(b, "ca", { numeric: true }));

export const kmText = (km) => `km ${String(Number(km)).replace(".", ",")}`;

export function placeText(d) {
  if (!d) return "";
  return [d.road, d.km != null ? kmText(d.km) : null, d.place].filter(Boolean).join(" · ");
}

// Punt exacte de carretera + PK (taula oficial de PK). Només si el PK hi és i, si l'avís
// ja té poble, cau a menys de 25 km (si no, la carretera o el PK no lliguen amb el poble).
export function pkPoint(d) {
  if (!d || !d.road || d.km == null) return null;
  const road = PK_NAME[d.road] || d.road;
  const pts = PK_ROADS[road];
  const km = Number(d.km);
  if (!pts || !Number.isFinite(km) || km < pts[0][0] - 1 || km > pts[pts.length - 1][0] + 1) return null;
  const p = pkToLatLng(road, km);
  if (!p) return null;
  if (d.lat != null && d.lng != null && distKm(d.lat, d.lng, p.lat, p.lng) > 25) return null;
  return p;
}

// L'avís amb el punt del PK (mapa i radar el fan servir sense saber res de PK)
export function withPlace(d) {
  const p = pkPoint(d);
  return p ? { ...d, lat: p.lat, lng: p.lng, _pk_point: true } : d;
}
export const withPlaces = (list) => (Array.isArray(list) ? list.map(withPlace) : list);
