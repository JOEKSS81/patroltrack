import { useState } from "react";
import { useC } from "../lib/themes";
import { API } from "../lib/constants";
import { ROAD_OPTIONS } from "../lib/place";
import PkPicker from "./PkPicker";

// On és un control: poble, carretera, PK i lloc ("Embonui", "rotonda"...).
// Es desa a l'avís per a tothom. El 🗺 obre el mapa de carreteres i n'omple el PK.
export default function PlaceEditor({ d, towns, apiToken, admin, onSaved }) {
  const C = useC();
  const unknown = !d.zone_norm || d.zone_norm === "Desconeguda";
  // Els amics només poden canviar el poble si l'avís no en tenia (o l'havia posat algú a mà)
  const canTown = admin || unknown || /^\(/.test(d.zone || "");
  const [town, setTown] = useState(unknown ? "" : d.zone_norm);
  const [road, setRoad] = useState(d.road || "");
  const [km, setKm] = useState(d.km != null ? String(d.km).replace(".", ",") : "");
  const [place, setPlace] = useState(d.place || "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [map, setMap] = useState(false);

  const save = async () => {
    if (!town && !road.trim() && !km.trim() && !place.trim()) { setMsg({ ok: false, text: "Tria el poble o posa la carretera" }); return; }
    const body = { id: d.id, road: road.trim(), km: km.trim(), place: place.trim() };
    if (town && town !== d.zone_norm) body.zone = town;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`${API}/api/detections/zone`, { method: "POST", headers: { "content-type": "application/json", "x-ingest-token": apiToken }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.reason || `error ${r.status}`);
      setMsg({ ok: true, text: "✓ Desat" });
      onSaved?.(j);
    } catch (e) { setMsg({ ok: false, text: `⚠ ${e.message}` }); }
    finally { setBusy(false); }
  };

  const field = { minWidth: 0, background: C.bg, color: C.text, border: `1px solid ${C.border}`, borderRadius: 6, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", boxSizing: "border-box" };
  const listId = `pt-roads-${d.id}`;
  return (
    <div onClick={(e) => e.stopPropagation()} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6 }}>
      <select value={town} disabled={!canTown} onChange={(e) => setTown(e.target.value)} style={{ ...field, width: "100%", opacity: canTown ? 1 : 0.7 }}>
        <option value="">📍 Poble…</option>
        {!towns.includes(town) && town && <option value={town}>{town}</option>}
        {towns.map((t) => <option key={t} value={t}>{t}</option>)}
      </select>
      <div style={{ display: "flex", gap: 6 }}>
        <input value={road} onChange={(e) => setRoad(e.target.value.toUpperCase())} list={listId} placeholder="Carretera" autoCapitalize="characters" style={{ ...field, width: 104, flexShrink: 0 }} />
        <datalist id={listId}>{ROAD_OPTIONS.map((r) => <option key={r} value={r} />)}</datalist>
        <input value={km} onChange={(e) => setKm(e.target.value)} inputMode="decimal" placeholder="PK" style={{ ...field, width: 58, flexShrink: 0 }} />
        <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Lloc (p. ex. Embonui)" maxLength={60} style={{ ...field, flex: 1 }} />
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={() => setMap(true)} style={{ ...field, flexShrink: 0, color: C.accent, borderColor: C.accent, fontWeight: 700, cursor: "pointer" }}>🗺 Al mapa</button>
        <button onClick={save} disabled={busy} style={{ ...field, flex: 1, background: C.accent, color: C.bg, border: "none", fontWeight: 800, cursor: "pointer" }}>{busy ? "Desant…" : "Desar"}</button>
      </div>
      {msg && <div style={{ fontSize: 11.5, color: msg.ok ? C.success : C.danger }}>{msg.text}</div>}
      {map && (
        <PkPicker zone={road} pkText={km} onClose={() => setMap(false)}
          onUse={(p) => {
            setRoad(p.road); setKm(String(Math.round(p.km * 10) / 10).replace(".", ","));
            if (!town && canTown && towns.includes(p.muni)) setTown(p.muni);
            setMap(false);
          }} />
      )}
    </div>
  );
}
