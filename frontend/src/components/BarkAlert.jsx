import { useState } from "react";
import { useC } from "../lib/themes";
import { API } from "../lib/constants";
import Collapsible from "./Collapsible";

// «Lladruc amb l'app tancada» (Android): MacroDroid pregunta al servidor cada 2 minuts
// si hi ha un control actiu a prop (/api/near amb la teva ubicació) i, si n'hi ha un de
// nou, fa sonar el lladruc i mostra una notificació. Funciona amb el mòbil bloquejat.
const IS_IOS = typeof navigator !== "undefined" && (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export default function BarkAlert({ apiToken }) {
  const C = useC();
  const [copied, setCopied] = useState("");
  const [test, setTest] = useState(null);
  if (IS_IOS) return null;

  const base = API || window.location.origin;
  const nearUrl = `${base}/api/near?km=10&lat={last_loc_lat}&lng={last_loc_long}`;
  const copy = (txt, id) => navigator.clipboard?.writeText(txt).then(() => { setCopied(id); setTimeout(() => setCopied(""), 1500); }).catch(() => {});
  const mini = { background: C.surface, color: C.accent, border: `1px solid ${C.border}`, borderRadius: 6, padding: "3px 8px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" };
  const code = { background: C.surface, color: C.text, border: `1px solid ${C.border}`, borderRadius: 4, padding: "1px 5px", fontSize: 11.5, wordBreak: "break-all" };
  const btn = (bg, fg) => ({ background: bg, color: fg, border: "none", borderRadius: 8, padding: "10px 12px", fontSize: 13.5, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", textAlign: "center", textDecoration: "none", display: "block" });
  const es = (t) => <span style={{ color: C.textMuted }}>({t})</span>;

  const runTest = async () => {
    setTest("…");
    try {
      const r = await fetch(`${API}/api/near-test`, { method: "POST", headers: { "x-ingest-token": apiToken } });
      const d = await r.json().catch(() => ({}));
      setTest(r.ok && d.ok ? "ok" : "error");
    } catch { setTest("error"); }
  };

  return (
    <Collapsible title="🐕 Lladruc amb l'app tancada" subtitle="Android · amb MacroDroid, també amb el mòbil bloquejat" defaultOpen={false}>
      <div style={{ display: "grid", gap: 10, textAlign: "left", fontSize: 12.5, color: C.textDim, lineHeight: 1.5 }}>
        <div>
          MacroDroid pregunta cada 2 minuts si hi ha un <b style={{ color: C.text }}>control actiu a menys de 10 km</b> d'on ets. Si n'hi ha un de nou, <b style={{ color: C.text }}>lladra i surt una notificació</b>, encara que tinguis l'app tancada i el mòbil bloquejat. Cada avís només lladra un cop.
        </div>
        {!apiToken ? <div style={{ color: C.warning }}>Primer cal la teva clau (🔑 La meva clau).</div> : (
          <>
            <a href="/bark.mp3" download="lladruc.mp3" style={{ ...btn(C.surface, C.text), border: `1px solid ${C.border}` }}>⬇ 1. Baixa el so del lladruc</a>
            <ol style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
              <li>MacroDroid → <b>+</b> nova macro, nom <b>PatrolTrack lladruc</b>.</li>
              <li>Disparador: <b>Interval regular</b> {es("Intervalo regular")} → cada <b>2 minuts</b>.</li>
              <li>Acció: <b>Forçar actualització de la ubicació</b> {es("Forzar actualización de ubicación")}.</li>
              <li>
                Acció: <b>Petició HTTP</b> {es("Solicitud HTTP")} → mètode <b>GET</b>:
                <div style={{ display: "grid", gap: 4, marginTop: 4 }}>
                  <div>URL: <code style={code}>{nearUrl}</code> <button onClick={() => copy(nearUrl, "url")} style={mini}>{copied === "url" ? "✓ copiat" : "copiar"}</button></div>
                  <div>Capçalera <b>x-ingest-token</b> = la teva clau <button onClick={() => copy(apiToken, "key")} style={mini}>{copied === "key" ? "✓ copiat" : "copiar clau"}</button></div>
                  <div>Desa la resposta a una variable de text nova: <code style={code}>pt_radar</code> {es("Guardar respuesta en variable")}.</div>
                </div>
              </li>
              <li>
                Acció: <b>Si</b> {es("If")} → condició: variable <code style={code}>pt_radar</code> <b>conté</b> <code style={code}>ALERTA</code>. A dins:
                <div style={{ marginTop: 4 }}>· <b>Reproduir so</b> {es("Reproducir sonido")} → tria el <b>lladruc.mp3</b> del pas 1.</div>
                <div>· <b>Mostrar notificació</b> {es("Mostrar notificación")} amb el text <code style={code}>{"{v=pt_radar}"}</code>.</div>
              </li>
              <li>Desa la macro i deixa-la activada.</li>
            </ol>
            <button onClick={runTest} style={btn(C.accent, "#000")}>🐕 Prova-ho: lladra en els propers 2 minuts</button>
            {test === "ok" && <div style={{ color: C.success }}>✓ Enviat. En menys de 2 minuts el teu mòbil hauria de lladrar i mostrar «Prova de PatrolTrack».</div>}
            {test === "error" && <div style={{ color: C.danger }}>⚠ No s'ha pogut enviar la prova.</div>}
            <div style={{ fontSize: 11.5, color: C.textMuted }}>Si no lladra: comprova que MacroDroid tingui permís d'ubicació «sempre» i que no estigui en estalvi de bateria.</div>
          </>
        )}
      </div>
    </Collapsible>
  );
}
