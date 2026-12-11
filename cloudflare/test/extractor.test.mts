// Proves del filtre de missatges. Executa: npm test (dins cloudflare/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { extractPatrolInfo } from "../src/extractor.ts";

// [missatge, tipus esperat, zona esperada]
const AVISOS: [string, string, string][] = [
  ["Mossos a la N-II km 45", "mossos", "N-II"],
  ["Mossos a Organyà", "mossos", "Organyà"],
  ["Mossos parats a la sortida de la Seu", "mossos", "La Seu d'Urgell"],
  ["Guardia civil sortint de Sort", "guardia", "Sort"],
  ["GC a la C-13 altura Gerri", "guardia", "C-13"],
  ["Civils a Coll de Nargó", "guardia", "Coll de Nargó"],
  ["Pitufos a Oliana", "mossos", "Oliana"],
  ["Control a la sortida de la Seu", "unknown", "La Seu d'Urgell"],
  ["Ull! verds a la rotonda d'Adrall", "guardia", "Adrall"],
  ["Radar Tremp", "unknown", "Tremp"],
  ["Atestat mossos a Ponts", "mossos", "Ponts"],
  ["Policía local en la rotonda de Balaguer", "local", "Balaguer"],
  ["Alcoholèmia a l'entrada de Mollerussa", "unknown", "Mollerussa"],
  ["Ojo, guardia civil camuflados C-14 dirección Ponts", "guardia", "C-14"],
  ["Hi ha un control de mossos a Organyà", "mossos", "Organyà"],
];

const NO_AVISOS = [
  "Hi ha mossos a Organyà?",
  "Algú sap si hi ha control a la C-14",
  "Ja no hi ha res a la C-14, via lliure",
  "No hi ha mossos a Oliana",
  "Ya se han ido de la N-II",
  "Ahir hi havia mossos a Tremp",
  "Avui la piscina municipal està tancada",
  "Bon dia a tothom",
  "Demà sopar a la Seu?",
  "M'he comprat un full nou per a la impressora",
  "Comprobando si hay mensajes nuevos",
  "Comprovant si hi ha missatges nous",
  "5 mensajes de 3 chats",
];

for (const [msg, tipus, zona] of AVISOS) {
  test(`avís: ${msg}`, () => {
    const r = extractPatrolInfo(msg, "whatsapp");
    assert.ok(r, "hauria de ser un avís");
    assert.equal(r.patrol_type, tipus);
    assert.equal(r.zone_norm, zona);
  });
}

for (const msg of NO_AVISOS) {
  test(`no és avís: ${msg}`, () => {
    assert.equal(extractPatrolInfo(msg, "whatsapp"), null);
  });
}

// Argot: "bruta" = hi ha control, "neta" = ja han marxat
import { classifyFollowUp } from "../src/extractor.ts";
const BRUTA: [string, string][] = [
  ["Rotonda de Sort bruta", "Sort"],
  ["Sortida de Tremp bruta", "Tremp"],
  ["Bruta la rotonda de la Seu", "La Seu d'Urgell"],
  ["Rotonda bruta", "Desconeguda"],
];
for (const [msg, zona] of BRUTA) {
  test(`bruta és avís: ${msg}`, () => {
    const r = extractPatrolInfo(msg, "whatsapp");
    assert.ok(r, "hauria de ser un avís");
    assert.equal(r!.zone_norm, zona);
  });
}
for (const msg of ["La carretera està bruta de neu", "Tinc el cotxe brut", "Quina roba més bruta", "Bruta"]) {
  test(`bruta no és avís: ${msg}`, () => assert.equal(extractPatrolInfo(msg, "whatsapp"), null));
}
test("neta / bruta com a seguiment", () => {
  assert.equal(classifyFollowUp("Rotonda neta")?.kind, "cleared");
  assert.equal(classifyFollowUp("Sort net")?.kind, "cleared");
  assert.equal(classifyFollowUp("Bruta")?.kind, "still");
  assert.equal(classifyFollowUp("Encara bruta?")?.kind, "ask");
});

// Casos reals que no entraven (novembre 2026)
const REALS: [string, string, string][] = [
  ["Creu roja Tremp brutaa", "unknown", "Tremp"],
  ["Tremp GC", "guardia", "Tremp"],
  ["Policia a Sort", "unknown", "Sort"],
  ["Poli a la rotonda de Sort", "unknown", "Sort"],
];
for (const [msg, tipus, zona] of REALS) {
  test(`cas real: ${msg}`, () => {
    const r = extractPatrolInfo(msg, "whatsapp");
    assert.ok(r, "hauria de ser un avís");
    assert.equal(r!.patrol_type, tipus);
    assert.equal(r!.zone_norm, zona);
  });
}
test("lletres allargades: «Sort netaaa» tanca el control", () => assert.equal(classifyFollowUp("Sort netaaa")?.kind, "cleared"));
test("«Polígon» no és «poli»", () => assert.equal(extractPatrolInfo("Anem al polígon de Sort a dinar", "whatsapp"), null));

// Avís fet a mà des de l'app: s'accepta si diu una zona
import { manualReportInfo } from "../src/extractor.ts";
test("manual: «Rock dur Sort» s'accepta (zona Sort)", () => assert.equal(manualReportInfo("Rock dur Sort")?.zone_norm, "Sort"));
test("manual: sense zona no s'accepta", () => assert.equal(manualReportInfo("hola què tal"), null));

// Zones que faltaven o estaven mal situades (avisos reals de novembre)
for (const [msg, zona] of [
  ["Control central talarn", "Talarn"],
  ["Baro brut estació de bus de baixada", "Baró"],
  ["Radar móvil (Coche Azul marino) en D BARÓ", "Baró"],
  ["2 patrulles al Condes de pujada", "Rialp"],
  ["Mossos condes rialp", "Rialp"],
] as const) {
  test(`zona: «${msg}» → ${zona}`, () => assert.equal(extractPatrolInfo(msg, "whatsapp")?.zone_norm, zona));
}
test("Rialp i Isona al seu lloc (no a 10 km)", () => {
  const r = extractPatrolInfo("Mossos a Rialp", "whatsapp")!;
  assert.ok(Math.abs(r.lat! - 42.442) < 0.01 && Math.abs(r.lng! - 1.134) < 0.01);
  const i = extractPatrolInfo("Mossos a Isona", "whatsapp")!;
  assert.ok(Math.abs(i.lat! - 42.118) < 0.01);
});

// Faltes d'ortografia: han d'entrar igualment
test("faltes d'ortografia: avisos que entren", () => {
  const casos: [string, string][] = [
    ["Mosos cruce Rodes dins coche", "mossos"],
    ["Mosos a Sort", "mossos"],
    ["mossus a la rotonda de Sort", "mossos"],
    ["Mpssos a Rialp", "mossos"],
    ["Mossso parats a Gerri", "mossos"],
    ["Guardia sivil a la entrada de Tremp", "guardia"],
    ["guadia civil sortida Sort", "guardia"],
    ["Polisia a la rotonda de Sort", "unknown"],
    ["Contol a Sort", "unknown"],
    ["cntrol alcoholemia a Gerri", "unknown"],
    ["Kontrol a la C-13", "unknown"],
    ["patruya a Llavorsí", "unknown"],
    ["Alcolemia a l'entrada de Sort", "unknown"],
    ["Guardies civils a Rialp", "guardia"],
  ];
  for (const [msg, tipus] of casos) {
    const r = extractPatrolInfo(msg, "whatsapp");
    assert.ok(r, `hauria d'entrar: ${msg}`);
    assert.equal(r.patrol_type, tipus, msg);
  }
});

// Paraules de debò que s'assemblen a "mossos", "guàrdia"...: no són avisos
test("faltes d'ortografia: paraules reals que no fan saltar", () => {
  for (const msg of [
    "Els gossos borden molt a Sort",
    "Tinc mal als ossos, vaig cap a Sort",
    "Cabells rossos a la perruqueria de Sort",
    "Guarda-ho a la nevera de Sort",
    "Les mosses de Rialp fan sopar",
    "Hi ha mostos nous a la cooperativa de Sort",
    "Farem una festa a Sort dissabte",
  ]) assert.equal(extractPatrolInfo(msg, "whatsapp"), null, msg);
});

test("Rodés i Embonui", () => {
  assert.equal(extractPatrolInfo("Mosos cruce Rodes dins coche", "whatsapp")?.zone_norm, "Rodés");
  assert.equal(extractPatrolInfo("Control embonui", "whatsapp")?.zone_norm, "Embonui");
  // "rodes" d'un cotxe no és el poble
  assert.notEqual(extractPatrolInfo("Mossos a Sort mirant les rodes dels cotxes", "whatsapp")?.zone_norm, "Rodés");
});

test("secreta, de paisà i camuflats", () => {
  for (const msg of ["León secreta", "Secreta a Sort", "Mossos secreta", "secretes a la rotonda", "Mossos de paisà a Rialp",
    "Cotxe sense retolar a Gerri", "Golf camuflat sortida de Sort", "secrta a Llavorsí"]) {
    assert.ok(extractPatrolInfo(msg, "whatsapp"), `hauria d'entrar: ${msg}`);
  }
  assert.equal(extractPatrolInfo("Secreta a Sort", "whatsapp")?.zone_norm, "Sort");
  for (const msg of ["Festa secreta dissabte a Sort", "La recepta secreta de l'àvia de Rialp", "Té un secret, ja ho sabràs",
    "Amic invisible: la cosa secreta del sopar de Sort"]) {
    assert.equal(extractPatrolInfo(msg, "whatsapp"), null, msg);
  }
});

test("radar i les seves faltes", () => {
  for (const [msg, zona] of [["Radar a la recta de Gerri", "Gerri de la Sal"], ["Radr a la C-13", "C-13"], ["rdar entrada de Sort", "Sort"],
    ["Trípode a la recta d'Adrall", "Adrall"], ["Cinemòmetre a Sort", "Sort"], ["Pegaso a la C-13", "C-13"]] as [string, string][]) {
    assert.equal(extractPatrolInfo(msg, "whatsapp")?.zone_norm, zona, msg);
  }
  // "radar" tot sol (sense dir on) també és un avís
  assert.ok(extractPatrolInfo("Radar mòbil a la sortida", "whatsapp"));
});

test("verbs en plural: paren, aturen, fan bufar...", () => {
  const casos: [string, string][] = [
    ["Si, paren a la ITV de baixada", "Sort"],
    ["Paren a tothom a la rotonda de Sort", "Sort"],
    ["aturen cotxes a l'entrada de Rialp", "Rialp"],
    ["Estan fent bufar a Gerri", "Gerri de la Sal"],
    ["Fan bufar a la sortida", "Desconeguda"],
    ["demanen papers a Llavorsí", "Llavorsí"],
    ["Paran en la entrada de Tremp", "Tremp"],
    ["Están haciendo soplar en Sort", "Sort"],
    ["Multen a la C-13", "C-13"],
    ["ITV de Tremp paren", "Tremp"],
  ];
  for (const [msg, zona] of casos) {
    const r = extractPatrolInfo(msg, "whatsapp");
    assert.ok(r, `hauria d'entrar: ${msg}`);
    assert.equal(r.zone_norm, zona, msg);
  }
  for (const msg of [
    "No paren de ploure a Sort", "Els nens no paren quiets", "Ja paren taula a casa de Rialp",
    "Sense parar en tot el dia a Sort", "Els busos paren de fer servei a Sort", "Demà passo la ITV a Sort",
  ]) assert.equal(extractPatrolInfo(msg, "whatsapp"), null, msg);
});

test("més sinònims: m'han parat, ens van aturar, sancionen, demanen el carnet...", () => {
  const casos: [string, string][] = [
    ["ens han parat a Gerri", "Gerri de la Sal"],
    ["m'han fet bufar a Rialp", "Rialp"],
    ["Em van parar a la Pobla", "La Pobla de Segur"],
    ["Me han parado en Sort", "Sort"],
    ["Nos pararon en Tremp", "Tremp"],
    ["demanen el carnet a Adrall", "Adrall"],
    ["Sancionen a la C-13", "C-13"],
    ["posen denúncies a Sort", "Sort"],
    ["Inmovilizan coches en Tremp", "Tremp"],
    ["toca bufar a Llavorsí", "Llavorsí"],
  ];
  for (const [msg, zona] of casos) {
    const r = extractPatrolInfo(msg, "whatsapp");
    assert.ok(r, `hauria d'entrar: ${msg}`);
    assert.equal(r.zone_norm, zona, msg);
  }
  for (const msg of [
    "Els busos han parat a Sort", "Ha parat de ploure a Sort", "Fa vent, està bufant fort a Sort",
    "Ens han parat la llum a Sort", "Demà toca bufar les espelmes a Sort",
  ]) assert.equal(extractPatrolInfo(msg, "whatsapp"), null, msg);
});
