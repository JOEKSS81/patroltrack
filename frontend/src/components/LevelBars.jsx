import { useC } from "../lib/themes";
import { levelColor, levelColors } from "../lib/levels";

// Barres amb color per nivell (verd → groc → taronja → vermell). Totes surten de la
// mateixa línia de base; les etiquetes van en una fila a part, a sota.
//   values: números · labels: text sota cada barra (o "" per no posar-n'hi)
//   nowIndex: barra d'ara (amb contorn) · selected/onSelect: tocar per filtrar
export default function LevelBars({ values, labels = [], selected = -1, onSelect, nowIndex = -1, height = 70, showValues = true, gap = 2 }) {
  const C = useC();
  const max = Math.max(...values, 1);
  return (
    <div>
      <div style={{ display: "flex", gap, alignItems: "flex-end", height, borderBottom: `1px solid ${C.border}` }}>
        {values.map((n, i) => {
          const r = n / max, isSel = i === selected, isNow = i === nowIndex;
          return (
            <div key={i} onClick={onSelect ? () => onSelect(isSel ? -1 : i) : undefined} title={`${labels[i] || i}: ${n}`}
              style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", cursor: onSelect ? "pointer" : "default", minWidth: 0 }}>
              {showValues && n > 0 && <span style={{ fontSize: 9.5, fontWeight: 800, color: isSel ? C.accent : C.textDim, lineHeight: "12px" }}>{n}</span>}
              <div style={{
                width: "100%", height: n > 0 ? Math.max(4, Math.round(r * (height - (showValues ? 14 : 4)))) : 2,
                background: levelColor(C, r), opacity: n > 0 ? 1 : 0.5, borderRadius: "2px 2px 0 0",
                outline: isNow ? `2px solid ${C.text}` : isSel ? `2px solid ${C.accent}` : "none", outlineOffset: 1, transition: "height .3s",
              }} />
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap, marginTop: 3 }}>
        {values.map((_, i) => (
          <div key={i} style={{ flex: 1, minWidth: 0, textAlign: "center", fontSize: 10, color: i === nowIndex ? C.text : C.textMuted, fontWeight: i === nowIndex ? 800 : 400, whiteSpace: "nowrap", overflow: "visible" }}>{labels[i] || ""}</div>
        ))}
      </div>
    </div>
  );
}

// Llegenda curta dels colors
export function LevelLegend({ extra }) {
  const C = useC();
  const cols = levelColors(C);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: C.textMuted, marginTop: 6, flexWrap: "wrap" }}>
      <span>Pocs</span>
      {cols.map((c) => <span key={c} style={{ width: 14, height: 8, borderRadius: 2, background: c, display: "inline-block" }} />)}
      <span>Molts</span>
      {extra && <span style={{ marginLeft: 6 }}>{extra}</span>}
    </div>
  );
}
