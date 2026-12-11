import { useCallback, useEffect, useRef, useState } from "react";
import { useC } from "../lib/themes";
import { API } from "../lib/constants";
import Collapsible from "./Collapsible";

// «🎤 Missatges de veu dels grups» (Android): quan arriba la notificació d'un àudio
// d'un grup, MacroDroid copia el fitxer de la nota de veu i l'envia al servidor, que
// el passa a text i el tracta com un missatge escrit. L'àudio no es desa enlloc.
const IS_IOS = typeof navigator !== "undefined" && (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

// Troba la nota de veu més nova (de fa menys de 2 min) i la copia a Descàrregues/pt_audio.opus
const SHELL = `M=/sdcard/Android/media/com.whatsapp/WhatsApp/Media
[ -d "$M" ] || M=/sdcard/WhatsApp/Media
d=$(ls -d "$M/WhatsApp Voice Notes"/*/ 2>/dev/null | sort | tail -n 1)
f=$(ls -t "$d"*.opus "$M/WhatsApp Audio"/*.opus 2>/dev/null | head -n 1)
[ -n "$f" ] || { echo CAP; exit 0; }
a=$(( $(date +%s) - $(stat -c %Y "$f") ))
[ $a -lt 120 ] || { echo VELL; exit 0; }
cp "$f" /sdcard/Download/pt_audio.opus && echo OK`;

// (?is) = sense distingir majúscules (WhatsApp posa «Envió un mensaje de voz.», amb m minúscula)
// i .* als dos costats perquè MacroDroid compara el text sencer.
const TRIGGER_REGEX = "(?is).*(mensaje de voz|missatge de veu|nota de voz|voice message).*";

const OUTCOME = {
  stored: ["🔴 Avís desat", "danger"],
  duplicate: ["Repetit (ja hi era)", "textDim"],
  not_patrol: ["No parla de cap control", "textDim"],
  followup_still: ["Seguiment: segueixen", "text"],
  followup_cleared: ["Seguiment: ja han marxat", "success"],
  followup_ask: ["Pregunten si encara hi són", "text"],
  followup_duplicate: ["Seguiment repetit", "textDim"],
  group_pending: ["Grup pendent d'activar", "warning"],
  group_off: ["Grup desactivat", "textDim"],
  audio_empty: ["No s'hi entén res", "textDim"],
  audio_error: ["Error passant-lo a text", "danger"],
  audio_no_group: ["No ha arribat el nom del grup", "warning"],
  auth_fail: ["Clau incorrecta", "danger"],
};

const hhmm = (iso) => new Date(iso).toLocaleTimeString("ca-ES", { hour: "2-digit", minute: "2-digit" });

export default function AudioIngest({ apiToken, admin }) {
  const C = useC();
  const fileRef = useRef(null);
  const [copied, setCopied] = useState("");
  const [test, setTest] = useState(null); // null | "…" | {text, alert, follow_up} | {error}
  const [recent, setRecent] = useState(null);
  const [diag, setDiag] = useState(null); // {seen, got} darreres 24 h

  const [tick, setTick] = useState(0);
  const loadRecent = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    if (!apiToken) return;
    let alive = true;
    fetch(`${API}/api/audio-recent`, { headers: { "x-ingest-token": apiToken } })
      .then((r) => r.json())
      .then((d) => { if (alive && d.ok) { setRecent(d.items); setDiag({ seen: d.seen_24h ?? 0, got: d.got_24h ?? 0 }); } })
      .catch(() => { /* sense connexió: es queda com estava */ });
    return () => { alive = false; };
  }, [apiToken, tick]);

  if (IS_IOS) return null;

  const base = API || window.location.origin;
  const url = `${base}/api/ingest-audio`;
  const copy = (txt, id) => navigator.clipboard?.writeText(txt).then(() => { setCopied(id); setTimeout(() => setCopied(""), 1500); }).catch(() => {});
  const mini = { background: C.surface, color: C.accent, border: `1px solid ${C.border}`, borderRadius: 6, padding: "3px 8px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" };
  const code = { background: C.surface, color: C.text, border: `1px solid ${C.border}`, borderRadius: 4, padding: "1px 5px", fontSize: 11.5, wordBreak: "break-all" };
  const btn = (bg, fg) => ({ background: bg, color: fg, border: "none", borderRadius: 8, padding: "10px 12px", fontSize: 13.5, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", textAlign: "center", textDecoration: "none", display: "block", width: "100%" });
  const es = (t) => <span style={{ color: C.textMuted }}>({t})</span>;
  const cp = (txt, id, label = "copiar") => <button onClick={() => copy(txt, id)} style={mini}>{copied === id ? "✓ copiat" : label}</button>;

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setTest("…");
    try {
      const r = await fetch(`${API}/api/ingest-audio?preview=1`, { method: "POST", headers: { "x-ingest-token": apiToken }, body: f });
      const d = await r.json().catch(() => ({}));
      setTest(d.ok ? d : { error: d.reason || `error ${r.status}` });
    } catch { setTest({ error: "sense connexió" }); }
  };

  return (
    <Collapsible title="🎤 Missatges de veu dels grups" subtitle="Android · MacroDroid passa els àudios a text" defaultOpen={false}>
      <div style={{ display: "grid", gap: 10, textAlign: "left", fontSize: 12.5, color: C.textDim, lineHeight: 1.5 }}>
        <div>
          Quan algú envia un <b style={{ color: C.text }}>àudio</b> a un grup que segueixes, MacroDroid l'envia a PatrolTrack, que el <b style={{ color: C.text }}>passa a text</b> i el tracta com un missatge escrit. L'àudio no es guarda enlloc, només el text. Els àudios de xats privats no s'envien mai.
        </div>
        {!apiToken ? <div style={{ color: C.warning }}>Primer cal la teva clau (🔑 La meva clau).</div> : (
          <>
            {/* Prova del pas a text, sense MacroDroid */}
            <input ref={fileRef} type="file" accept="audio/*,.opus,.ogg" onChange={onFile} style={{ display: "none" }} />
            <button onClick={() => fileRef.current?.click()} style={{ ...btn("transparent", C.accent), border: `1px dashed ${C.accent}` }}>
              🎧 Prova-ho: tria un àudio i mira què hi entén
            </button>
            {test === "…" && <div>Passant a text…</div>}
            {test && test !== "…" && (
              test.error ? <div style={{ color: C.danger }}>⚠ {test.error}</div> : (
                <div style={{ padding: 10, borderRadius: 8, background: C.bg, border: `1px solid ${C.border}` }}>
                  <div>He entès: <b style={{ color: C.text }}>{test.text ? `«${test.text}»` : "(res)"}</b></div>
                  <div style={{ marginTop: 4, color: test.alert ? C.danger : C.textMuted, fontWeight: test.alert ? 800 : 400 }}>
                    {test.alert ? `🔴 Avís: ${test.alert.type} · ${test.alert.zone}` : test.follow_up ? `Seguiment (${test.follow_up})` : "No parla de cap control"}
                  </div>
                  <div style={{ fontSize: 11, color: C.textMuted, marginTop: 4 }}>Només és una prova: no s'ha desat res.</div>
                </div>
              )
            )}

            <div style={{ fontWeight: 800, color: C.text, marginTop: 4 }}>Fer-ho automàtic amb MacroDroid</div>
            <ol style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
              <li>
                Permís: Configuració d'Android → Aplicacions → MacroDroid → <b>Accés a tots els fitxers</b> {es("Acceso a todos los archivos")} → activat.
                <div style={{ fontSize: 11.5, color: C.textMuted }}>Cal per poder llegir les notes de veu que guarda WhatsApp.</div>
              </li>
              <li>
                <a href="/pt_audio.opus" download="pt_audio.opus" style={{ color: C.accent, fontWeight: 800 }}>⬇ Baixa pt_audio.opus</a>: queda a <b>Descàrregues</b>. Hi anirà a parar una còpia de cada àudio abans d'enviar-lo.
              </li>
              <li>MacroDroid → <b>+</b> nova macro, nom <b>PatrolTrack àudios</b>.</li>
              <li>
                Disparador: <b>Notificació rebuda</b> {es("Notificación recibida")} → app <b>WhatsApp</b> → el text <b>coincideix</b> amb l'expressió regular {es("Usar expresión regular")}:
                <div style={{ marginTop: 4 }}><code style={code}>{TRIGGER_REGEX}</code> {cp(TRIGGER_REGEX, "rx")}</div>
              </li>
              <li>Acció: <b>Esperar</b> {es("Esperar antes de la siguiente acción")} → <b>8 segons</b> (el temps que WhatsApp triga a baixar l'àudio).</li>
              <li>
                Acció: <b>Script de shell</b> {es("Script Shell")} → enganxa-hi això i desa la sortida a una variable de text nova <code style={code}>pt_audio</code>:
                <pre style={{ ...code, display: "block", whiteSpace: "pre-wrap", margin: "4px 0", padding: 6, fontSize: 10.5 }}>{SHELL}</pre>
                {cp(SHELL, "sh", "copiar l'script")}
              </li>
              <li>
                Acció: <b>Si</b> {es("If")} → variable <code style={code}>pt_audio</code> <b>conté</b> <code style={code}>OK</code>. A dins, <b>Petició HTTP</b> {es("Solicitud HTTP")} → mètode <b>POST</b>:
                <div style={{ display: "grid", gap: 4, marginTop: 4 }}>
                  <div>URL: <code style={code}>{url}</code> {cp(url, "url")}</div>
                  <div>Paràmetre de consulta {es("Parámetros de consulta")}: <code style={code}>group_name</code> = <code style={code}>{"{not_title}"}</code> {cp("{not_title}", "nt")}</div>
                  <div>Capçalera <b>x-ingest-token</b> = la teva clau {cp(apiToken, "key", "copiar clau")}</div>
                  <div>Cos {es("Cuerpo del contenido")}: <b>fitxer</b> → tria <b>Descàrregues/pt_audio.opus</b>. Tipus de contingut: <code style={code}>audio/ogg</code>.</div>
                </div>
              </li>
              <li>Desa la macro i deixa-la activada. Comprova que el grup estigui actiu a 👥 Els meus grups.</li>
            </ol>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
              <b style={{ color: C.text }}>Últims àudios rebuts</b>
              <button onClick={loadRecent} style={mini}>↻ actualitzar</button>
            </div>
            {diag && diag.seen > 0 && diag.got === 0 && (
              <div style={{ padding: 8, borderRadius: 8, background: C.bg, border: `1px solid ${C.warning}`, color: C.warning, fontWeight: 700 }}>
                ⚠ Avui hi ha hagut {diag.seen} {diag.seen === 1 ? "àudio" : "àudios"} als grups, però no n'ha arribat cap aquí: la macro d'àudios no funciona. Revisa que el disparador tingui l'expressió d'abans (copia-la de nou).
              </div>
            )}
            {diag && diag.got > 0 && (
              <div style={{ color: C.success, fontWeight: 700 }}>✓ Avui s'han passat a text {diag.got} {diag.got === 1 ? "àudio" : "àudios"}{diag.seen > diag.got ? ` (de ${diag.seen} vistos als grups)` : ""}.</div>
            )}
            {!recent ? <div style={{ color: C.textMuted }}>Carregant…</div> : !recent.length ? (
              <div style={{ color: C.textMuted }}>Encara no n'ha arribat cap. Quan algú enviï un àudio a un grup, sortirà aquí.</div>
            ) : (
              <div style={{ display: "grid", gap: 6 }}>
                {recent.map((it, i) => {
                  const [label, color] = OUTCOME[it.outcome] ?? [it.outcome, "textDim"];
                  return (
                    <div key={i} style={{ padding: "6px 8px", borderRadius: 6, background: C.bg, border: `1px solid ${C.border}` }}>
                      <div><span style={{ color: C.textMuted }}>{hhmm(it.at)}</span> · <b style={{ color: C.text }}>{it.group || "?"}</b> · <span style={{ color: C[color] ?? C.textDim, fontWeight: 700 }}>{label}</span></div>
                      {admin && it.text ? <div style={{ fontSize: 11.5, color: C.textMuted }}>«{it.text.replace(/^🎤\s*/, "")}»</div> : null}
                    </div>
                  );
                })}
              </div>
            )}
            <div style={{ fontSize: 11.5, color: C.textMuted }}>
              Si no n'arriba cap: obre MacroDroid → Registre del sistema {es("Registro del sistema")} i mira si la macro s'ha executat i què ha tornat l'script (CAP = no ha trobat l'àudio, VELL = l'àudio no era nou).
            </div>
          </>
        )}
      </div>
    </Collapsible>
  );
}
