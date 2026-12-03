import { useState, useEffect } from "react";
import { useC } from "../lib/themes";
import { ptWith, DAYS_SHORT, DAYS_FULL, MONTHS, DAYS_ORDER_MON } from "../lib/constants";
import DurationCard from "../components/DurationCard";
import LevelBars, { LevelLegend } from "../components/LevelBars";
import { fmtDate, weekStart } from "../lib/levels";
import { placeText } from "../lib/place";

// Lectura/escriptura segura a localStorage (la vista persisteix entre pestanyes
// i recàrregues; les DADES sempre venen de la BD, això només recorda QUÈ mires).
const lsGet = (k, def) => { try { const v = localStorage.getItem(k); return v == null ? def : v; } catch { return def; } };
const lsNum = (k, def) => { const v = Number(lsGet(k, NaN)); return Number.isFinite(v) ? v : def; };
const lsSet = (k, v) => { try { localStorage.setItem(k, String(v)); } catch {} };

// Pestanya ESTADÍSTIQUES — Distribució i Calendari fusionats amb sub-toggle.
export default function StatsTab({ detections, risk, onZoneTap, onDetTap }) {
  const C = useC();
  const PT = ptWith(C);
  const [view, setView] = useState(() => lsGet("pt_stats_view", "dist"));   // "dist" | "cal"
  const [selDay, setSelDay] = useState(() => lsNum("pt_stats_selDay", -1)); // -1 = tots
  const [selHour, setSelHour] = useState(() => lsNum("pt_stats_selHour", -1));
  useEffect(() => lsSet("pt_stats_view", view), [view]);
  useEffect(() => lsSet("pt_stats_selDay", selDay), [selDay]);
  useEffect(() => lsSet("pt_stats_selHour", selHour), [selHour]);

  // ── Agregats globals (per vista Distribució) ─────────────────────────────
  const filtered = detections.filter(d => {
    const dt = d.created_at ? new Date(d.created_at) : null;
    if (!dt) return false;
    if (selDay >= 0 && dt.getDay() !== selDay) return false;
    if (selHour >= 0 && dt.getHours() !== selHour) return false;
    return true;
  });

  const byHour = Array(24).fill(0);
  detections.forEach(d => { if (d.created_at) byHour[new Date(d.created_at).getHours()]++; });


  const byDay = Array(7).fill(0);
  detections.forEach(d => { if (d.created_at) byDay[new Date(d.created_at).getDay()]++; });


  // Avui (per hores) i aquesta setmana (per dies): el "real", separat de l'històric
  const nowD = new Date();
  const todayStr = nowD.toDateString();
  const todayHours = Array(24).fill(0);
  const wkStart = weekStart(nowD).getTime();
  const weekDays = Array(7).fill(0);
  let firstAt = null;
  detections.forEach(d => {
    if (!d.created_at) return;
    const dt = new Date(d.created_at);
    if (dt.toDateString() === todayStr) todayHours[dt.getHours()]++;
    if (dt.getTime() >= wkStart) weekDays[dt.getDay()]++;
    if (!firstAt || dt < firstAt) firstAt = dt;
  });
  const sinceTxt = firstAt ? `des del ${fmtDate(firstAt)}` : "";
  const todayTotal = todayHours.reduce((a, b) => a + b, 0);
  const weekTotal = weekDays.reduce((a, b) => a + b, 0);
  // "els dilluns", "els dissabtes": només dissabte i diumenge fan el plural amb -s
  const dayPlural = (d) => { const n = DAYS_FULL[d].toLowerCase(); return d === 0 || d === 6 ? `${n}s` : n; };
  const avisos = (n) => (n === 1 ? "1 avís" : `${n} avisos`);
  const HOUR_LABELS = Array.from({ length: 24 }, (_, h) => (h % 3 === 0 ? String(h) : ""));
  const DAY_LABELS = DAYS_ORDER_MON.map(d => DAYS_SHORT[d]);

  // Resum global per a la vista Distribució
  const totalDets = detections.filter(d => d.created_at).length;
  const peakHour = byHour.some(n => n > 0) ? byHour.indexOf(Math.max(...byHour)) : -1;
  const peakDay = byDay.some(n => n > 0) ? byDay.indexOf(Math.max(...byDay)) : -1;

  const zoneCount = {};
  detections.forEach(d => { const z = d.zone_norm || d.zone || "?"; zoneCount[z] = (zoneCount[z] || 0) + 1; });
  const topZones = Object.entries(zoneCount).filter(([z]) => z !== "Desconeguda" && z !== "?").sort((a, b) => b[1] - a[1]).slice(0, 5);

  const typeCount = { mossos: 0, guardia: 0, local: 0, unknown: 0 };
  detections.forEach(d => { typeCount[d.patrol_type] = (typeCount[d.patrol_type] || 0) + 1; });

  // ── Estat del calendari (persistit) ───────────────────────────────────────
  const today = new Date();
  const [calYear, setCalYear] = useState(() => lsNum("pt_stats_calY", today.getFullYear()));
  const [calMonth, setCalMonth] = useState(() => lsNum("pt_stats_calM", today.getMonth()));
  const [calDate, setCalDate] = useState(() => { const v = lsNum("pt_stats_calD", 0); return v > 0 ? v : null; });
  useEffect(() => lsSet("pt_stats_calY", calYear), [calYear]);
  useEffect(() => lsSet("pt_stats_calM", calMonth), [calMonth]);
  useEffect(() => lsSet("pt_stats_calD", calDate || 0), [calDate]);

  // Netejar la VISTA d'una subpestanya (només filtres/selecció locals; les dades
  // segueixen a la base de dades i es tornen a mostrar igualment).
  const clearDist = () => { setSelDay(-1); setSelHour(-1); };
  const clearCal = () => { setCalDate(null); setCalYear(today.getFullYear()); setCalMonth(today.getMonth()); };

  const detsByDate = {};
  detections.forEach(d => {
    if (!d.created_at) return;
    const dt = new Date(d.created_at);
    const key = `${dt.getFullYear()}-${dt.getMonth()}-${dt.getDate()}`;
    detsByDate[key] = (detsByDate[key] || []);
    detsByDate[key].push(d);
  });
  // Setmana en dilluns: convertim getDay() (0=Dg) a offset amb diumenge al final.
  const firstDay = (new Date(calYear, calMonth, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  const selKey = calDate ? `${calYear}-${calMonth}-${calDate}` : null;
  const selDets = selKey ? detsByDate[selKey] || [] : [];
  const prevMonth = () => { if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); } else setCalMonth(m => m - 1); setCalDate(null); };
  const nextMonth = () => { if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); } else setCalMonth(m => m + 1); setCalDate(null); };

  return (
    <div>
      <DurationCard risk={risk} />

      {/* Toggle Distribució / Calendari */}
      <div style={{ display: "flex", gap: 6, marginBottom: 8, background: C.surface, padding: 4, borderRadius: 10, border: `1px solid ${C.border}` }}>
        {[["dist", "📊 Distribució"], ["cal", "📅 Calendari"]].map(([k, l]) => (
          <button key={k} onClick={() => setView(k)} style={{ flex: 1, padding: "9px 8px", borderRadius: 8, border: "none", background: view === k ? C.accent : "transparent", color: view === k ? C.bg : C.textDim, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", transition: "all .15s" }}>{l}</button>
        ))}
      </div>

      {/* Acumulat des de la BD + netejar vista d'aquesta subpestanya (no toca la BD) */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, fontSize: 11, color: C.textMuted }}>
        <span>{totalDets} deteccions acumulades · de la base de dades</span>
        <button onClick={view === "dist" ? clearDist : clearCal}
          title="Reinicia els filtres i la selecció d'aquesta subpestanya. NO esborra cap dada de la base de dades."
          style={{ background: "transparent", color: C.textDim, border: `1px solid ${C.border}`, borderRadius: 6, padding: "4px 9px", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
          🧹 Netejar vista
        </button>
      </div>

      {view === "cal" && (
        <>
          {/* Capçalera mes */}
          <div style={{ background: C.surface, borderRadius: 12, padding: 14, border: `1px solid ${C.border}`, marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <button onClick={prevMonth} style={{ background: "none", border: `1px solid ${C.border}`, color: C.text, borderRadius: 6, width: 32, height: 32, cursor: "pointer", fontSize: 18 }}>‹</button>
              <span style={{ fontSize: 16, fontWeight: 700, color: C.accent }}>{MONTHS[calMonth]} {calYear}</span>
              <button onClick={nextMonth} style={{ background: "none", border: `1px solid ${C.border}`, color: C.text, borderRadius: 6, width: 32, height: 32, cursor: "pointer", fontSize: 18 }}>›</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 2, marginBottom: 4 }}>
              {DAYS_ORDER_MON.map(idx => <div key={idx} style={{ textAlign: "center", fontSize: 12, color: C.textDim, padding: "2px 0" }}>{DAYS_SHORT[idx]}</div>)}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 2 }}>
              {cells.map((day, i) => {
                if (!day) return <div key={i} />;
                const key = `${calYear}-${calMonth}-${day}`;
                const dets = detsByDate[key] || [];
                const isToday = day === today.getDate() && calMonth === today.getMonth() && calYear === today.getFullYear();
                const isSel = calDate === day;
                const hasHigh = dets.some(d => d.confidence === "alta");
                const hasMid = dets.some(d => d.confidence === "mitja");
                const dotCol = hasHigh ? C.danger : hasMid ? C.warning : C.success;
                return (
                  <div key={i} onClick={() => setCalDate(isSel ? null : day)} style={{
                    textAlign: "center", padding: "6px 2px", borderRadius: 6, cursor: "pointer",
                    background: isSel ? C.accentDim : isToday ? `${C.accent}15` : "transparent",
                    border: `1px solid ${isSel ? C.accent : isToday ? `${C.accent}44` : C.border}`,
                    position: "relative",
                  }}>
                    <span style={{ fontSize: 15, color: isToday ? C.accent : isSel ? C.accent : C.text, fontWeight: isToday || isSel ? 700 : 400 }}>{day}</span>
                    {dets.length > 0 && (
                      <div style={{ position: "absolute", bottom: 2, left: "50%", transform: "translateX(-50%)", display: "flex", gap: 1 }}>
                        <div style={{ width: 5, height: 5, borderRadius: "50%", background: dotCol }} />
                        {dets.length > 1 && <div style={{ width: 5, height: 5, borderRadius: "50%", background: dotCol, opacity: 0.6 }} />}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {calDate && (() => {
            const byTypeDay = { mossos: 0, guardia: 0, local: 0, unknown: 0 };
            selDets.forEach(d => { byTypeDay[d.patrol_type] = (byTypeDay[d.patrol_type] || 0) + 1; });
            const byHourDay = Array(24).fill(0);
            selDets.forEach(d => { if (d.created_at) byHourDay[new Date(d.created_at).getHours()]++; });
            const topZonesDay = {};
            selDets.forEach(d => { const z = d.zone_norm || d.zone || "?"; topZonesDay[z] = (topZonesDay[z] || 0) + 1; });
            const topZonesArr = Object.entries(topZonesDay).sort((a, b) => b[1] - a[1]).slice(0, 3);
            const dayLabel = `${calDate} de ${MONTHS[calMonth]}`;
            return (
              <div>
                {selDets.length === 0 ? (
                  <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: 16, textAlign: "center" }}>
                    <div style={{ fontSize: 14, color: C.textDim }}>Cap detecció el {dayLabel}</div>
                    <div style={{ fontSize: 13, color: C.success, marginTop: 4 }}>Dia tranquil ✓</div>
                  </div>
                ) : (
                  <>
                    <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 14, marginBottom: 10 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: C.accent }}>📅 {dayLabel}</span>
                        <span style={{ fontSize: 13, color: C.text, fontWeight: 700 }}>{selDets.length} {selDets.length === 1 ? "detecció" : "deteccions"}</span>
                      </div>
                      <div style={{ display: "flex", gap: 6, marginBottom: 12, flexWrap: "wrap" }}>
                        {Object.entries(byTypeDay).filter(([, n]) => n > 0).map(([t, n]) => {
                          const pt = PT[t] || PT.unknown;
                          return (<div key={t} style={{ background: `${pt.color}22`, color: pt.color, padding: "4px 10px", borderRadius: 6, fontSize: 12, fontWeight: 700 }}>{pt.short} · {n}</div>);
                        })}
                      </div>
                      <div style={{ fontSize: 11, color: C.textDim, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 5 }}>Distribució per hora</div>
                      <div style={{ background: C.bg, padding: "6px 8px 2px", borderRadius: 6, border: `1px solid ${C.border}`, marginBottom: 10 }}>
                        <LevelBars values={byHourDay} labels={Array.from({ length: 24 }, (_, h) => (h % 6 === 0 ? String(h) : ""))} height={40} showValues={false} />
                      </div>
                      {topZonesArr.length > 0 && (
                        <>
                          <div style={{ fontSize: 11, color: C.textDim, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 5 }}>Zones del dia</div>
                          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                            {topZonesArr.map(([z, n]) => (
                              <div key={z} onClick={() => onZoneTap && onZoneTap(z)} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontSize: 13, cursor: "pointer" }}>
                                <span style={{ color: C.text }}>{z}</span>
                                <span style={{ color: C.accent, fontWeight: 700 }}>{n}</span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>

                    <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 6, textAlign: "right" }}>Toca una detecció per veure el detall complet</div>
                    {selDets.map((d, i) => {
                      const ptype = PT[d.patrol_type] || PT.unknown;
                      const time = d.created_at ? new Date(d.created_at).toLocaleTimeString("ca-ES", { hour: "2-digit", minute: "2-digit" }) : "??";
                      return (
                        <div key={i} onClick={() => onDetTap && onDetTap(d)} style={{ background: C.surface, border: `1px solid ${C.border}`, borderLeft: `3px solid ${ptype.color}`, borderRadius: 8, padding: 12, marginBottom: 8, cursor: "pointer", transition: "background .15s" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                            <span style={{ fontSize: 12, color: ptype.color, background: `${ptype.color}22`, padding: "2px 7px", borderRadius: 3 }}>{ptype.label}</span>
                            <span style={{ fontSize: 14, color: C.accent, fontWeight: 700 }}>{time}</span>
                          </div>
                          <div style={{ fontSize: 14, color: C.text, marginBottom: 4 }}>{d.zone_norm || d.zone}{placeText(d) && <span style={{ color: C.warning, fontWeight: 700 }}> · 🛣 {placeText(d)}</span>}</div>
                          {d.raw_message && <div style={{ fontSize: 13, color: C.textDim, fontStyle: "italic", marginBottom: 6 }}>"{d.raw_message.substring(0, 65)}"</div>}
                          <div style={{ display: "flex", gap: 8 }}>
                            <span style={{ fontSize: 12, color: C.textMuted, background: C.border, padding: "2px 6px", borderRadius: 3 }}>via {d.source?.toUpperCase()}</span>
                            <span style={{ fontSize: 12, color: d.confidence === "alta" ? C.success : d.confidence === "mitja" ? C.warning : C.textMuted, background: C.border, padding: "2px 6px", borderRadius: 3 }}>conf. {d.confidence}</span>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            );
          })()}
        </>
      )}

      {view === "dist" && (
        <>
          {/* Resum ràpid */}
          <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            {[
              ["Total", totalDets, C.accent],
              ["Hora punta", peakHour >= 0 ? `${peakHour}h` : "—", C.mossos],
              ["Dia punta", peakDay >= 0 ? DAYS_SHORT[peakDay] : "—", C.guardia],
            ].map(([label, val, col]) => (
              <div key={label} style={{ flex: 1, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: "10px 8px", textAlign: "center" }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: col, lineHeight: 1.1 }}>{val}</div>
                <div style={{ fontSize: 10, color: C.textDim, textTransform: "uppercase", letterSpacing: "0.06em", marginTop: 3 }}>{label}</div>
              </div>
            ))}
          </div>

          {/* Per hores: AVUI (real) i HISTÒRIC, en dos gràfics separats */}
          <div style={{ background: C.surface, borderRadius: 12, padding: 14, border: `1px solid ${C.border}`, marginBottom: 10, textAlign: "left" }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: C.accent }}>🕐 Avisos per hora</div>
            {totalDets === 0 ? (
              <div style={{ fontSize: 13, color: C.textDim, textAlign: "center", padding: "12px 0" }}>Encara no hi ha dades</div>
            ) : (
              <>
                <div style={{ fontSize: 12, fontWeight: 700, color: C.text, margin: "10px 0 6px", display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>Avui · {fmtDate(nowD).slice(0, 5)}</span>
                  <span style={{ fontWeight: 400, color: C.textMuted }}>{todayTotal ? avisos(todayTotal) : "cap avís avui"}</span>
                </div>
                <LevelBars values={todayHours} labels={HOUR_LABELS} nowIndex={nowD.getHours()} height={56} />
                <div style={{ fontSize: 12, fontWeight: 700, color: C.text, margin: "10px 0 6px", display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>Històric · {sinceTxt}</span>
                  <span style={{ fontWeight: 400, color: C.textMuted }}>{totalDets} avisos{peakHour >= 0 ? ` · més a les ${peakHour} h` : ""}</span>
                </div>
                <LevelBars values={byHour} labels={HOUR_LABELS} nowIndex={nowD.getHours()} selected={selHour} onSelect={setSelHour} height={72} />
                <LevelLegend extra="· contorn blanc = l'hora d'ara · toca una barra per filtrar" />
              </>
            )}
            {selHour >= 0 && <div onClick={() => setSelHour(-1)} style={{ fontSize: 12, color: C.accent, marginTop: 8, textAlign: "center", cursor: "pointer" }}>Mostrant només de {selHour} a {selHour + 1} h · {byHour[selHour]} avisos — toca aquí per treure el filtre</div>}
          </div>

          {/* Per dia de la setmana: AQUESTA SETMANA (real) i HISTÒRIC */}
          <div style={{ background: C.surface, borderRadius: 12, padding: 14, border: `1px solid ${C.border}`, marginBottom: 10, textAlign: "left" }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: C.accent }}>📅 Avisos per dia de la setmana</div>
            {totalDets === 0 ? (
              <div style={{ fontSize: 13, color: C.textDim, textAlign: "center", padding: "12px 0" }}>Encara no hi ha dades</div>
            ) : (
              <>
                <div style={{ fontSize: 12, fontWeight: 700, color: C.text, margin: "10px 0 6px", display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>Aquesta setmana · des de dilluns {fmtDate(wkStart).slice(0, 5)}</span>
                  <span style={{ fontWeight: 400, color: C.textMuted }}>{avisos(weekTotal)}</span>
                </div>
                <LevelBars values={DAYS_ORDER_MON.map(d => weekDays[d])} labels={DAY_LABELS} nowIndex={DAYS_ORDER_MON.indexOf(nowD.getDay())} height={56} gap={6} />
                <div style={{ fontSize: 12, fontWeight: 700, color: C.text, margin: "10px 0 6px", display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>Històric · {sinceTxt}</span>
                  <span style={{ fontWeight: 400, color: C.textMuted }}>{peakDay >= 0 ? `més els ${dayPlural(peakDay)}` : ""}</span>
                </div>
                <LevelBars values={DAYS_ORDER_MON.map(d => byDay[d])} labels={DAY_LABELS} nowIndex={DAYS_ORDER_MON.indexOf(nowD.getDay())}
                  selected={DAYS_ORDER_MON.indexOf(selDay)} onSelect={(i) => setSelDay(i < 0 ? -1 : DAYS_ORDER_MON[i])} height={72} gap={6} />
                <LevelLegend extra="· contorn blanc = avui" />
              </>
            )}
            {selDay >= 0 && <div onClick={() => setSelDay(-1)} style={{ fontSize: 12, color: C.accent, marginTop: 8, textAlign: "center", cursor: "pointer" }}>Mostrant només els {dayPlural(selDay)} · {avisos(byDay[selDay])} — toca aquí per treure el filtre</div>}
          </div>

          {/* Top zones */}
          <div style={{ background: C.surface, borderRadius: 12, padding: 14, border: `1px solid ${C.border}`, marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: C.accent }}>Zones més actives</div>
              <div style={{ fontSize: 10, color: C.textMuted }}>{sinceTxt} · toca per veure detall</div>
            </div>
            {(zoneCount["Desconeguda"] || 0) > 0 && (
              <div style={{ fontSize: 11.5, color: C.warning, marginBottom: 8 }}>{zoneCount["Desconeguda"]} avisos no diuen cap poble i no compten aquí: tria'ls el poble a Inici → Últimes deteccions.</div>
            )}
            {topZones.length === 0 ? <div style={{ fontSize: 13, color: C.textDim, textAlign: "center" }}>Sense dades</div> :
              topZones.map(([zone, count], i) => (
                <div key={i} onClick={() => onZoneTap && onZoneTap(zone)} style={{ marginBottom: 8, padding: "6px 8px", margin: "0 -8px 4px", borderRadius: 6, cursor: "pointer" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                    <span style={{ fontSize: 14, color: C.text }}>{zone}</span>
                    <span style={{ fontSize: 14, fontWeight: 700, color: C.accent }}>{count}</span>
                  </div>
                  <div style={{ height: 5, background: C.border, borderRadius: 3, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${(count / topZones[0][1]) * 100}%`, background: C.accent, borderRadius: 3 }} />
                  </div>
                </div>
              ))}
          </div>

          {/* Per tipus */}
          <div style={{ background: C.surface, borderRadius: 12, padding: 14, border: `1px solid ${C.border}`, marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: C.accent }}>Per tipus de patrulla</div>
              <div style={{ fontSize: 10, color: C.textMuted }}>{sinceTxt}</div>
            </div>
            {Object.entries(typeCount).filter(([, n]) => n > 0).map(([type, n]) => (
              <div key={type} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: `1px solid ${C.border}` }}>
                <span style={{ fontSize: 14, color: PT[type]?.color || C.textDim }}>{PT[type]?.label || type}</span>
                <span style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{n}</span>
              </div>
            ))}
          </div>

          {/* Deteccions filtrades */}
          {(selDay >= 0 || selHour >= 0) && (
            <div>
              <div style={{ fontSize: 13, color: C.textDim, marginBottom: 8 }}>Deteccions filtrades ({filtered.length})</div>
              {filtered.slice(0, 10).map((d, i) => {
                const ptype = PT[d.patrol_type] || PT.unknown;
                const time = d.created_at ? new Date(d.created_at).toLocaleString("ca-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "??";
                return (
                  <div key={i} style={{ background: C.bg, border: `1px solid ${C.border}`, borderLeft: `3px solid ${ptype.color}`, borderRadius: 8, padding: "8px 10px", marginBottom: 4 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                      <span style={{ fontSize: 12, color: ptype.color }}>[{ptype.short}] {d.zone_norm || d.zone}{placeText(d) && <span style={{ color: C.warning }}> · {placeText(d)}</span>}</span>
                      <span style={{ fontSize: 12, color: C.accent }}>{time}</span>
                    </div>
                    {d.raw_message && <div style={{ fontSize: 12, color: C.textDim, fontStyle: "italic" }}>"{d.raw_message.substring(0, 50)}"</div>}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
