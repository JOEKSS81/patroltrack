import { useEffect, useMemo, useState, useCallback } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useC } from "../lib/themes";
import { API } from "../lib/constants";
import { durableGet, durableSet } from "../lib/durable";

// Preus de carburants a la província de Lleida (dades obertes del Ministeri).
// Font principal: el Worker (/api/fuel, amb memòria cau de 30 min).
// Si el Worker falla, es llegeix directament del Ministeri (domini nou energia.serviciosmin
// i, si no, l'antic sedeaplicaciones.minetur).
const MINISTRY_PATH = "/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/FiltroProvincia/25";
const MINISTRY_URLS = [`https://energia.serviciosmin.gob.es${MINISTRY_PATH}`, `https://sedeaplicaciones.minetur.gob.es${MINISTRY_PATH}`];
const FUEL_FIELDS = {
  g95: "Precio Gasolina 95 E5",
  g98: "Precio Gasolina 98 E5",
  diesel: "Precio Gasoleo A",
  dieselp: "Precio Gasoleo Premium",
  glp: "Precio Gases licuados del petróleo",
};
const FUELS = [
  { id: "g95", label: "Gasolina 95" },
  { id: "diesel", label: "Dièsel" },
  { id: "g98", label: "Gasolina 98" },
  { id: "dieselp", label: "Dièsel+" },
];
const AREAS = [
  { id: "all", label: "Tot" },
  { id: "pirineu", label: "Pirineu" },
  { id: "ponent", label: "Ponent" },
];
// Latitud aproximada on comença el Pirineu (Organyà, Tremp, Sort, Vielha queden per sobre).
const PIRINEU_LAT = 42.0;
const REFRESH_MS = 30 * 60 * 1000;
const FAV_KEY = "pt_fuel_fav";
const FAV_AT_KEY = "pt_fuel_fav_at"; // quan l'usuari la va canviar per última vegada
const PREF_KEY = "pt_fuel_prefs";

const num = (v) => {
  const n = Number(String(v ?? "").trim().replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};

function slimMinistry(raw) {
  const stations = (raw?.ListaEESSPrecio || []).map((s) => {
    const prices = {};
    for (const [k, f] of Object.entries(FUEL_FIELDS)) {
      const p = num(s[f]);
      if (p !== null) prices[k] = p;
    }
    return {
      id: String(s.IDEESS || ""),
      name: String(s["Rótulo"] || "").trim(),
      address: String(s["Dirección"] || "").trim(),
      town: String(s.Municipio || "").trim(),
      hours: String(s.Horario || "").trim(),
      lat: num(s.Latitud),
      lng: num(s["Longitud (WGS84)"]),
      prices,
    };
  }).filter((s) => s.id && s.lat !== null && s.lng !== null && Object.keys(s.prices).length);
  return { updated: raw?.Fecha || "", count: stations.length, stations };
}

// Última llista bona guardada al mòbil: si el servidor i el Ministeri fallen alhora,
// s'ensenya aquesta (amb un avís) en lloc de deixar la pestanya buida.
const LAST_KEY = "pt_fuel_last";
const saveLast = (d) => { try { localStorage.setItem(LAST_KEY, JSON.stringify({ ...d, fetched_at: d.fetched_at || new Date().toISOString() })); } catch { /* massa gran o sense espai */ } };

async function loadFuel() {
  try {
    const r = await fetch(`${API}/api/fuel`);
    if (r.ok) {
      const d = await r.json();
      if (Array.isArray(d.stations) && d.stations.length) { if (!d.stale) saveLast(d); return d; }
    }
  } catch { /* prova la font directa */ }
  let err = null;
  for (const url of MINISTRY_URLS) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`Ministeri ${r.status}`);
      const d = slimMinistry(await r.json());
      if (d.stations.length) { saveLast(d); return d; }
      throw new Error("el Ministeri no ha enviat cap gasolinera");
    } catch (e) { err = e; }
  }
  const last = readLS(LAST_KEY, null);
  if (last && Array.isArray(last.stations) && last.stations.length) return { ...last, stale: true };
  const e = err ?? new Error("sense resposta");
  throw new Error(`El servei de preus del Ministeri no respon ara mateix (${e.message}). Torna-ho a provar d'aquí a una estona.`, { cause: e });
}

const readLS = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; }
};
const writeLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sense emmagatzematge */ } };

function kmBetween(a, b) {
  const R = 6371, toR = (x) => (x * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

// Verd (barat) → groc → vermell (car), segons la posició dins el rang visible.
function priceColor(p, min, max) {
  const t = max > min ? (p - min) / (max - min) : 0.5;
  const hue = Math.round(120 * (1 - t));
  return `hsl(${hue} 80% 50%)`;
}

function FlyTo({ target }) {
  const map = useMap();
  useEffect(() => { if (target) map.flyTo([target.lat, target.lng], 13, { duration: 0.6 }); }, [target, map]);
  return null;
}

const fmt = (p) => (p == null ? "—" : `${p.toFixed(3)} €`);

export default function FuelTab({ apiToken = "" }) {
  const C = useC();
  const prefs0 = readLS(PREF_KEY, {});
  const [fuel, setFuel] = useState(prefs0.fuel || "g95");
  const [area, setArea] = useState(prefs0.area || "all");
  const [sortBy, setSortBy] = useState(prefs0.sortBy === "distance" ? "distance" : "price");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fav, setFav] = useState(() => readLS(FAV_KEY, null)); // {id, fuel, lastPrice, target}
  const [drop, setDrop] = useState(null);
  const [me, setMe] = useState(null);
  const [focus, setFocus] = useState(null);
  const [smsPhone, setSmsPhone] = useState(() => readLS("pt_fuel_phone", ""));
  const [smsState, setSmsState] = useState(null); // {ok, msg}
  const [smsBusy, setSmsBusy] = useState(false);
  const [tg, setTg] = useState(null); // {ok, msg, url?} — avís per Telegram
  const [tgBusy, setTgBusy] = useState(false);

  useEffect(() => { writeLS(PREF_KEY, { fuel, area, sortBy }); }, [fuel, area, sortBy]);

  // Compara el preu de la gasolinera preferida amb l'últim vist i avisa si baixa.
  // Es fa en rebre les dades (no en un efecte) i llegeix la preferida de localStorage.
  const applyData = useCallback((d) => {
    setData(d);
    const f = readLS(FAV_KEY, null);
    if (!f) return;
    const st = d.stations.find((s) => s.id === f.id);
    const now = st?.prices?.[f.fuel];
    if (now == null) return;
    const dropped = f.lastPrice != null && now < f.lastPrice - 0.0005;
    const underTarget = f.target != null && now <= f.target;
    if (dropped || underTarget) {
      const msg = dropped
        ? `${st.name} (${st.town}): ${fmt(now)}, ha baixat ${((f.lastPrice - now) * 100).toFixed(1)} cèntims`
        : `${st.name} (${st.town}): ${fmt(now)}, per sota del teu objectiu`;
      setDrop(msg);
      try {
        if ("Notification" in window && Notification.permission === "granted") new Notification("⛽ Preu a la baixa", { body: msg });
      } catch { /* notificacions no disponibles */ }
    }
    if (now !== f.lastPrice) {
      const next = { ...f, lastPrice: now };
      setFav(next); writeLS(FAV_KEY, next);
    }
  }, []);

  const refresh = useCallback(() => {
    setLoading(true); setError(null);
    return loadFuel()
      .then(applyData)
      .catch((e) => setError(e.message || "error"))
      .finally(() => setLoading(false));
  }, [applyData]);

  useEffect(() => {
    let alive = true;
    const run = () => loadFuel()
      .then((d) => { if (alive) { setError(null); applyData(d); } })
      .catch((e) => { if (alive) setError(e.message || "error"); })
      .finally(() => { if (alive) setLoading(false); });
    // Primer es mira la còpia segura: si diu que la preferida es va treure (o canviar)
    // després del que recorda el localStorage, mana ella.
    durableGet(FAV_KEY).then((saved) => {
      const lsAt = readLS(FAV_AT_KEY, 0);
      if (saved && saved.at > lsAt) {
        writeLS(FAV_KEY, saved.v ?? null); writeLS(FAV_AT_KEY, saved.at);
      } else if (!saved && readLS(FAV_KEY, null)) {
        durableSet(FAV_KEY, { v: readLS(FAV_KEY, null), at: lsAt || Date.now() });
      }
      if (alive) setFav(readLS(FAV_KEY, null));
    }).finally(() => { if (alive) run(); });
    const t = setInterval(run, REFRESH_MS);
    return () => { alive = false; clearInterval(t); };
  }, [applyData]);

  // Canvis fets per l'usuari: localStorage + còpia segura amb l'hora del canvi.
  const saveFav = (next) => {
    const at = Date.now(); // eslint-disable-line react-hooks/purity -- només en tocar un botó
    setFav(next); writeLS(FAV_KEY, next); writeLS(FAV_AT_KEY, at);
    durableSet(FAV_KEY, { v: next, at });
  };
  const makeFav = (st) => {
    const next = { id: st.id, fuel, lastPrice: st.prices[fuel] ?? null, target: fav?.id === st.id ? fav.target ?? null : null };
    saveFav(next); setDrop(null);
    try { if ("Notification" in window && Notification.permission === "default") Notification.requestPermission(); } catch { /* */ }
  };
  const clearFav = () => { saveFav(null); setDrop(null); };
  const setTarget = (v) => {
    if (!fav) return;
    saveFav({ ...fav, target: num(v) });
  };

  // Avís per SMS: el Worker revisa el preu cada 30 min encara que l'app estigui tancada.
  // Avís per Telegram (gratis): el bot de PatrolTrack t'escriu quan baixa el preu.
  // La primera vegada cal obrir el bot i tocar INICIAR (enllaça el xat amb tu).
  const activateTelegram = async () => {
    if (!fav) return;
    if (!apiToken) { setTg({ ok: false, msg: "Primer obre l'app amb el teu enllaç personal." }); return; }
    setTgBusy(true); setTg(null);
    try {
      const r = await fetch(`${API}/api/fuel/alerts`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-ingest-token": apiToken },
        body: JSON.stringify({ channel: "telegram", station_id: fav.id, fuel: fav.fuel, target: fav.target ?? undefined }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) setTg({ ok: false, msg: d.reason || `Error ${r.status}` });
      else if (d.telegram_linked) setTg({ ok: true, msg: d.sent ? "Avís actiu. T'he enviat un missatge de prova a Telegram." : "Avís actiu." });
      else if (d.bot_url) {
        setTg({ ok: true, url: d.bot_url, msg: "Avís desat. Falta un pas: obre el bot i toca INICIAR." });
        try { window.open(d.bot_url, "_blank", "noopener"); } catch { /* el botó de sota també ho fa */ }
      } else setTg({ ok: false, msg: "El bot de Telegram no està configurat al servidor." });
    } catch (e) {
      setTg({ ok: false, msg: e.message || "Error de xarxa" });
    }
    setTgBusy(false);
  };

  const activateSms = async () => {
    if (!fav) return;
    if (!apiToken) { setSmsState({ ok: false, msg: "Primer configura el token a la pestanya Config." }); return; }
    setSmsBusy(true); setSmsState(null);
    writeLS("pt_fuel_phone", smsPhone);
    try {
      const r = await fetch(`${API}/api/fuel/alerts`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-ingest-token": apiToken },
        body: JSON.stringify({ phone: smsPhone, station_id: fav.id, fuel: fav.fuel, target: fav.target ?? undefined }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) setSmsState({ ok: false, msg: d.reason || `Error ${r.status}` });
      else if (!d.sms_sent) setSmsState({ ok: false, msg: `Avís desat, però l'SMS de prova no ha sortit: ${d.sms_error || "revisa la configuració de Bird"}` });
      else setSmsState({ ok: true, msg: `Avís actiu per a ${d.phone}. T'hem enviat un SMS de prova.` });
    } catch (e) {
      setSmsState({ ok: false, msg: e.message || "Error de xarxa" });
    }
    setSmsBusy(false);
  };

  // Tendència: mitjana de la zona dels últims dies i el preu de cada gasolinera fa ~7 dies
  const [trend, setTrend] = useState(null);
  useEffect(() => {
    let alive = true;
    fetch(`${API}/api/fuel/trend?fuel=${fuel}`).then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && d && d.ok) setTrend(d); }).catch(() => {});
    return () => { alive = false; };
  }, [fuel]);

  // Ubicació sense preguntar si ja hi ha permís (per a «la més barata a prop»)
  useEffect(() => {
    let alive = true;
    navigator.permissions?.query({ name: "geolocation" }).then((st) => {
      if (!alive || st.state !== "granted") return;
      navigator.geolocation.getCurrentPosition((p) => { if (alive) setMe({ lat: p.coords.latitude, lng: p.coords.longitude }); }, () => {}, { maximumAge: 600000, timeout: 10000 });
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const locate = (sortToo = true) => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (p) => { const pos = { lat: p.coords.latitude, lng: p.coords.longitude }; setMe(pos); if (sortToo) setSortBy("distance"); },
      () => setError("No s'ha pogut obtenir la ubicació"),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const list = useMemo(() => {
    if (!data) return [];
    let l = data.stations.filter((s) => s.prices[fuel] != null);
    if (area === "pirineu") l = l.filter((s) => s.lat >= PIRINEU_LAT);
    if (area === "ponent") l = l.filter((s) => s.lat < PIRINEU_LAT);
    l = l.map((s) => ({ ...s, km: me ? kmBetween(me, s) : null }));
    l.sort(sortBy === "distance" && me ? (a, b) => a.km - b.km : (a, b) => a.prices[fuel] - b.prices[fuel]);
    return l;
  }, [data, fuel, area, me, sortBy]);

  const stats = useMemo(() => {
    const ps = list.map((s) => s.prices[fuel]);
    if (!ps.length) return null;
    const sorted = [...ps].sort((a, b) => a - b);
    return { min: sorted[0], max: sorted[sorted.length - 1], avg: ps.reduce((a, b) => a + b, 0) / ps.length };
  }, [list, fuel]);

  const favStation = fav && data ? data.stations.find((s) => s.id === fav.id) : null;

  const chip = (active) => ({
    flex: 1, padding: "8px 6px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: "inherit",
    fontSize: 12, fontWeight: 700, background: active ? C.accent : "transparent", color: active ? C.bg : C.textDim,
  });
  const card = { background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: 10, marginBottom: 8 };

  return (
    <div>
      <div style={{ display: "flex", gap: 4, background: C.surface, padding: 4, borderRadius: 10, border: `1px solid ${C.border}`, marginBottom: 6 }}>
        {FUELS.map((f) => <button key={f.id} style={chip(fuel === f.id)} onClick={() => setFuel(f.id)}>{f.label}</button>)}
      </div>
      <div style={{ display: "flex", gap: 4, background: C.surface, padding: 4, borderRadius: 10, border: `1px solid ${C.border}`, marginBottom: 8 }}>
        {AREAS.map((a) => <button key={a.id} style={chip(area === a.id)} onClick={() => setArea(a.id)}>{a.label}</button>)}
        <button style={chip(sortBy === "distance")} onClick={me ? () => setSortBy(sortBy === "distance" ? "price" : "distance") : locate}>
          📍 {me ? (sortBy === "distance" ? "A prop" : "Preu") : "A prop"}
        </button>
      </div>

      {/* La més barata a prop teu (10 km) */}
      {data && (() => {
        if (!me) return (
          <button onClick={() => locate(false)} style={{ ...card, width: "100%", textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: C.text, fontSize: 13.5, fontWeight: 700 }}>
            📍 Mira la més barata a prop teu
          </button>
        );
        const near = data.stations.filter((st) => st.prices[fuel] != null).map((st) => ({ ...st, km: kmBetween(me, st) })).filter((st) => st.km <= 10)
          .sort((a, b) => a.prices[fuel] - b.prices[fuel]);
        const best = near[0];
        return (
          <div style={{ ...card, borderColor: C.success }}>
            <div style={{ fontSize: 11, color: C.textMuted }}>📍 LA MÉS BARATA A MENYS DE 10 KM · {FUELS.find((f) => f.id === fuel)?.label}</div>
            {best ? (
              <div onClick={() => setFocus({ lat: best.lat, lng: best.lng, k: Date.now() })} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, marginTop: 3, cursor: "pointer" }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{best.name} · {best.town}</div>
                  <div style={{ fontSize: 11.5, color: C.textDim }}>a {best.km.toFixed(1)} km{near.length > 1 ? ` · ${near.length} gasolineres a prop` : ""}</div>
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, color: C.success }}>{fmt(best.prices[fuel])}</div>
              </div>
            ) : <div style={{ fontSize: 13, color: C.textDim, marginTop: 3 }}>No n'hi ha cap a menys de 10 km.</div>}
          </div>
        );
      })()}

      {/* Tendència de la mitjana de la zona */}
      {trend && trend.area && trend.area.length >= 2 && (() => {
        const a = trend.area, first = a[0], last = a[a.length - 1];
        const diff = (last.avg - first.avg) * 100; // cèntims
        const days = Math.max(1, Math.round((Date.parse(last.day) - Date.parse(first.day)) / 86400000));
        const col = diff < -0.05 ? C.success : diff > 0.05 ? C.danger : C.textDim;
        const max = Math.max(...a.map((x) => x.avg)), min = Math.min(...a.map((x) => x.avg));
        const W = 120, H = 28, px = (i) => (i / (a.length - 1)) * W, py = (v) => (max === min ? H / 2 : H - ((v - min) / (max - min)) * H);
        return (
          <div style={{ ...card, display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 11, color: C.textMuted }}>MITJANA DE LA ZONA · {days} DIES</div>
              <div style={{ fontSize: 14, fontWeight: 800, color: col }}>{diff < -0.05 ? "↓" : diff > 0.05 ? "↑" : "="} {Math.abs(diff).toFixed(1).replace(".", ",")} cèntims <span style={{ fontSize: 12, fontWeight: 600, color: C.textDim }}>· ara {fmt(last.avg)}</span></div>
            </div>
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Mitjana de ${fmt(first.avg)} a ${fmt(last.avg)}`} style={{ flexShrink: 0, overflow: "visible" }}>
              <polyline points={a.map((x, i) => `${px(i)},${py(x.avg)}`).join(" ")} fill="none" stroke={col} strokeWidth="2" strokeLinejoin="round" />
              <circle cx={px(a.length - 1)} cy={py(last.avg)} r="3" fill={col} />
            </svg>
          </div>
        );
      })()}

      {drop && (
        <div style={{ ...card, borderColor: C.success, color: C.success, fontSize: 13, display: "flex", justifyContent: "space-between", gap: 8 }}>
          <span>⬇ {drop}</span>
          <button onClick={() => setDrop(null)} style={{ background: "none", border: "none", color: C.textDim, cursor: "pointer" }}>✕</button>
        </div>
      )}

      {favStation && (
        <div style={{ ...card, borderColor: C.accent }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 11, color: C.textMuted }}>★ LA MEVA · {FUELS.find((f) => f.id === fav.fuel)?.label}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{favStation.name} · {favStation.town}</div>
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: C.accent }}>{fmt(favStation.prices[fav.fuel])}</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, fontSize: 12, color: C.textDim }}>
            <span>Avisa'm per sota de</span>
            <input inputMode="decimal" placeholder="1,450" defaultValue={fav.target != null ? String(fav.target).replace(".", ",") : ""}
              onBlur={(e) => setTarget(e.target.value)}
              style={{ width: 70, padding: "5px 6px", background: C.bg, color: C.text, border: `1px solid ${C.border}`, borderRadius: 6, fontFamily: "inherit", fontSize: 13 }} />
            <span>€</span>
            <button onClick={clearFav} style={{ marginLeft: "auto", background: "none", border: `1px solid ${C.border}`, color: C.textDim, borderRadius: 6, padding: "4px 8px", cursor: "pointer", fontFamily: "inherit", fontSize: 11 }}>Treure</button>
          </div>
          <button onClick={activateTelegram} disabled={tgBusy}
            style={{ width: "100%", marginTop: 10, background: "#229ED9", color: "#fff", border: "none", borderRadius: 8, padding: "10px 12px", cursor: "pointer", fontFamily: "inherit", fontSize: 13.5, fontWeight: 800, opacity: tgBusy ? 0.6 : 1 }}>
            {tgBusy ? "…" : "📲 Avisa'm per Telegram (gratis)"}
          </button>
          <div style={{ fontSize: 10.5, color: C.textMuted, marginTop: 4 }}>T'avisa encara que l'app estigui tancada, de 8 a 22 h (màx. 3 al dia). Desa l'objectiu abans.</div>
          {tg && (
            <div style={{ fontSize: 12, marginTop: 6, color: tg.ok ? C.success : C.danger, lineHeight: 1.45 }}>
              {tg.ok ? "✓" : "⚠"} {tg.msg}
              {tg.url && <a href={tg.url} target="_blank" rel="noopener noreferrer" style={{ display: "block", marginTop: 6, color: "#229ED9", fontWeight: 800 }}>Obrir el bot a Telegram →</a>}
            </div>
          )}
          <details style={{ marginTop: 8 }}>
            <summary style={{ fontSize: 11.5, color: C.textMuted, cursor: "pointer" }}>Per SMS (de pagament)</summary>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6, fontSize: 12, color: C.textDim }}>
            <span>📱 SMS</span>
            <input type="tel" inputMode="tel" placeholder="612 345 678" value={smsPhone} onChange={(e) => setSmsPhone(e.target.value)}
              style={{ flex: 1, minWidth: 0, padding: "5px 6px", background: C.bg, color: C.text, border: `1px solid ${C.border}`, borderRadius: 6, fontFamily: "inherit", fontSize: 13 }} />
            <button onClick={activateSms} disabled={smsBusy || !smsPhone.trim()}
              style={{ background: C.accent, color: C.bg, border: "none", borderRadius: 6, padding: "5px 10px", cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 700, opacity: smsBusy || !smsPhone.trim() ? 0.6 : 1 }}>
              {smsBusy ? "…" : "Activar"}
            </button>
          </div>
          <div style={{ fontSize: 10, color: C.textMuted, marginTop: 4 }}>T'avisa encara que l'app estigui tancada (de 8 a 22 h, màx. 3 SMS al dia). Desa l'objectiu abans d'activar.</div>
          {smsState && <div style={{ fontSize: 12, marginTop: 6, color: smsState.ok ? C.success : C.danger }}>{smsState.ok ? "✓" : "⚠"} {smsState.msg}</div>}
          </details>
        </div>
      )}

      {stats && (
        <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
          {[["Mínim", stats.min, C.success], ["Mitjana", stats.avg, C.text], ["Màxim", stats.max, C.danger]].map(([l, v, col]) => (
            <div key={l} style={{ ...card, flex: 1, marginBottom: 0, textAlign: "center", padding: 8 }}>
              <div style={{ fontSize: 10, color: C.textMuted }}>{l}</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: col }}>{v.toFixed(3)}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ height: 300, borderRadius: 10, overflow: "hidden", border: `1px solid ${C.border}`, marginBottom: 8 }}>
        <MapContainer center={[41.95, 1.05]} zoom={8} style={{ height: "100%", width: "100%" }} scrollWheelZoom>
          <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}" attribution="© Esri, HERE, Garmin, © OpenStreetMap" maxNativeZoom={16} maxZoom={19} />
          <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}" maxNativeZoom={16} maxZoom={19} />
          <FlyTo target={focus} />
          {me && <CircleMarker center={[me.lat, me.lng]} radius={7} pathOptions={{ color: "#fff", fillColor: "#3b82f6", fillOpacity: 1, weight: 2 }} />}
          {stats && list.map((s) => (
            <CircleMarker key={s.id} center={[s.lat, s.lng]} radius={fav?.id === s.id ? 10 : 6}
              pathOptions={{ color: fav?.id === s.id ? C.accent : "#000", weight: fav?.id === s.id ? 3 : 1, fillColor: priceColor(s.prices[fuel], stats.min, stats.max), fillOpacity: 0.9 }}>
              <Popup>
                <b>{s.name}</b><br />{s.address}, {s.town}<br />
                {FUELS.filter((f) => s.prices[f.id] != null).map((f) => <div key={f.id}>{f.label}: <b>{fmt(s.prices[f.id])}</b></div>)}
                <div style={{ fontSize: 11, marginTop: 4 }}>{s.hours}</div>
                <button onClick={() => (fav?.id === s.id ? clearFav() : makeFav(s))} style={{ marginTop: 6, cursor: "pointer" }}>{fav?.id === s.id ? "★ La meva · treure" : "☆ Fer-la meva"}</button>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>

      {loading && !data && <div style={{ ...card, color: C.textDim, fontSize: 13 }}>Carregant preus…</div>}
      {error && <div style={{ ...card, color: C.danger, fontSize: 13 }}>⚠ {error} <button onClick={refresh} style={{ marginLeft: 6, cursor: "pointer" }}>Reintenta</button></div>}
      {data && data.stale && (
        <div style={{ ...card, borderColor: C.warning, color: C.warning, fontSize: 12.5, lineHeight: 1.5 }}>
          ⚠ El servei de preus del Ministeri no respon ara mateix. T'ensenyo l'última llista bona
          {data.fetched_at ? <> (de les <b>{new Date(data.fetched_at).toLocaleString("ca-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</b>)</> : null}: els preus poden haver canviat.
          <button onClick={refresh} style={{ marginLeft: 6, cursor: "pointer" }}>Reintenta</button>
        </div>
      )}

      {list.slice(0, 40).map((s, i) => (
        <div key={s.id} onClick={() => setFocus({ lat: s.lat, lng: s.lng, k: Date.now() })}
          style={{ ...card, display: "flex", alignItems: "center", gap: 10, cursor: "pointer", borderColor: fav?.id === s.id ? C.accent : C.border }}>
          <div style={{ width: 22, fontSize: 12, color: C.textMuted, textAlign: "right" }}>{i + 1}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.name || "Sense nom"}</div>
            <div style={{ fontSize: 11, color: C.textDim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {s.town}{s.km != null ? ` · ${s.km.toFixed(1)} km` : ""}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: priceColor(s.prices[fuel], stats.min, stats.max) }}>{s.prices[fuel].toFixed(3)}</div>
            {trend && trend.ref && trend.ref[s.id] != null && Math.abs(s.prices[fuel] - trend.ref[s.id]) >= 0.0005 && (() => {
              const d = (s.prices[fuel] - trend.ref[s.id]) * 100;
              return <div style={{ fontSize: 10.5, fontWeight: 700, color: d < 0 ? C.success : C.danger }} title="Respecte a fa uns dies">{d < 0 ? "↓" : "↑"}{Math.abs(d).toFixed(1).replace(".", ",")} c</div>;
            })()}
          </div>
          <button onClick={(e) => { e.stopPropagation(); fav?.id === s.id ? clearFav() : makeFav(s); }}
            style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: fav?.id === s.id ? C.accent : C.textMuted }}
            aria-label="Gasolinera preferida">{fav?.id === s.id ? "★" : "☆"}</button>
        </div>
      ))}

      {data && (
        <div style={{ fontSize: 10, color: C.textMuted, textAlign: "center", margin: "8px 0 4px" }}>
          {list.length} gasolineres · Actualitzat {data.updated} · Font: Ministeri per a la Transició Ecològica
        </div>
      )}
    </div>
  );
}
