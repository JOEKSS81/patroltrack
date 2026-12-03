// API URL — prioritats:
//   1) VITE_API_URL (env var de build)
//   2) Dev (Vite a :5173) → wrangler local (http://localhost:8787)
//   3) Mateix origin
export const API = (
  import.meta.env.VITE_API_URL
  || (typeof window !== "undefined" && window.location.port === "5173"
    ? "http://localhost:8787"
    : "")
);

// Llista completa de zones (carreteres + municipis de Lleida) — només per al desplegable de Consulta.
// El mapa OSM usa MAP_ZONES (subset amb coordenades).
export const ZONES = [
  "N-II","C-13","C-14","C-26","C-12","C-25","C-28","A-2","N-260",
  "Lleida - Centre","Lleida - Cappont","Lleida - Balàfia","Lleida - La Bordeta",
  "Lleida - La Magdalena","Lleida - Partida Alta","Lleida - El Corregidor",
  "Mollerussa","Tàrrega","Balaguer","La Seu d'Urgell","Tremp","Cervera",
  "Les Borges Blanques","Ponts","Artesa de Segre","Sort","Vielha",
  "Pont de Suert","La Pobla de Segur","Isona","Esterri d'Àneu","Rialp",
  "Alcarràs","Alguaire","Almacelles","Guissona","Bellpuig","Organyà",
  "Oliana","Calaf","Arbeca","Rosselló","Torrefarrera","Torregrossa",
  "Seròs","Golmés","Verdú","Llavorsí","Camarasa","Menàrguens",
  "Aeroport de Lleida","Alfarràs","Almenar","Artesa de Lleida",
  "Bellcaire d'Urgell","Bell-lloc d'Urgell","Bellvís","Fondarella",
  "La Granadella","La Granja d'Escarp","Maials","Miralcamp","Palau d'Anglesola",
  "Puigverd de Lleida","Sudanell","Sunyer","Torrebesses","Torrent",
  "Vilanova de Segrià","Vila-sana","Guimerà","L'Espluga Calba","Preixana",
  "Sant Martí de Riucorb","Vilagrassa","Àger","Cubells","Os de Balaguer",
  "Santa Linya","Gerri de la Sal","Tírvia","Montblanc",
  // Valls del Pallars Sobirà i Alt Urgell
  "Vall Ferrera (Alins)","Àreu","Vall de Cardós","Tavascan","La Guingueta d'Àneu",
  "Espot","Escaló","Llessui","Senterada","Salàs de Pallars","Coll de Nargó","Talarn","Baró","Rodés","Embonui",
  "Adrall","Castellciutat","Noves de Segre","Pont de Bar","Martinet",
];

// Zones del mapa OSM amb coordenades reals i radi d'influència (km)
export const MAP_ZONES = [
  { id: "N-II",            label: "N-II",     lat: 41.615, lng: 0.620, rKm: 15 },
  { id: "C-13",            label: "C-13",     lat: 41.850, lng: 0.950, rKm: 20 },
  { id: "C-14",            label: "C-14",     lat: 41.990, lng: 1.030, rKm: 18 },
  { id: "C-26",            label: "C-26",     lat: 41.790, lng: 0.810, rKm: 15 },
  { id: "A-2",             label: "A-2",      lat: 41.580, lng: 0.490, rKm: 20 },
  { id: "Lleida - Centre", label: "Lleida",   lat: 41.614, lng: 0.627, rKm: 8 },
  { id: "Mollerussa",      label: "Mollr.",   lat: 41.625, lng: 0.893, rKm: 5 },
  { id: "Tàrrega",         label: "Tàrrega",  lat: 41.645, lng: 1.139, rKm: 5 },
  { id: "Balaguer",        label: "Balaguer", lat: 41.791, lng: 0.811, rKm: 5 },
  { id: "La Seu d'Urgell", label: "Seu U.",   lat: 42.358, lng: 1.457, rKm: 5 },
  { id: "Tremp",           label: "Tremp",    lat: 42.167, lng: 0.900, rKm: 5 },
  { id: "Cervera",         label: "Cervera",  lat: 41.668, lng: 1.272, rKm: 5 },
  { id: "Sort",            label: "Sort",     lat: 42.412, lng: 1.128, rKm: 5 },
  { id: "Vielha",          label: "Vielha",   lat: 42.700, lng: 0.795, rKm: 5 },
  { id: "Artesa de Segre", label: "Artesa",   lat: 41.899, lng: 1.048, rKm: 5 },
  { id: "Ponts",           label: "Ponts",    lat: 41.920, lng: 1.195, rKm: 5 },
  // Pallars i Alt Urgell (coordenades de Mapbox)
  { id: "La Pobla de Segur",    label: "Pobla",    lat: 42.247,  lng: 0.972,  rKm: 5 },
  { id: "Gerri de la Sal",      label: "Gerri",    lat: 42.3235, lng: 1.0648, rKm: 4 },
  { id: "Rialp",                label: "Rialp",    lat: 42.442,  lng: 1.134,  rKm: 4 },
  { id: "Llavorsí",             label: "Llavorsí", lat: 42.490,  lng: 1.215,  rKm: 4 },
  { id: "Vall de Cardós",       label: "Cardós",   lat: 42.5634, lng: 1.2263, rKm: 5 },
  { id: "Vall Ferrera (Alins)", label: "V.Ferrera",lat: 42.5489, lng: 1.3174, rKm: 5 },
  { id: "Esterri d'Àneu",       label: "Esterri",  lat: 42.625,  lng: 1.140,  rKm: 5 },
  { id: "Adrall",               label: "Adrall",   lat: 42.3271, lng: 1.4015, rKm: 4 },
  // Pobles que l'app reconeix als missatges (coordenades verificades amb Mapbox).
  // minor: es dibuixen com un punt discret i surten en gran només si hi ha un avís,
  // un % o si els tries (així el mapa no queda ple de noms).
  { id: "Les Borges Blanques",   label: "Borges",    lat: 41.5199, lng: 0.8682, rKm: 4, minor: true },
  { id: "Pont de Suert",         label: "P. Suert",  lat: 42.4084, lng: 0.7418, rKm: 4, minor: true },
  { id: "Isona",                 label: "Isona",     lat: 42.1183, lng: 1.0447, rKm: 4, minor: true },
  { id: "Alcarràs",              label: "Alcarràs",  lat: 41.5629, lng: 0.5247, rKm: 4, minor: true },
  { id: "Alguaire",              label: "Alguaire",  lat: 41.7363, lng: 0.5855, rKm: 3, minor: true },
  { id: "Almacelles",            label: "Almacelles",lat: 41.7309, lng: 0.4396, rKm: 4, minor: true },
  { id: "Guissona",              label: "Guissona",  lat: 41.7850, lng: 1.2886, rKm: 4, minor: true },
  { id: "Bellpuig",              label: "Bellpuig",  lat: 41.6260, lng: 1.0093, rKm: 4, minor: true },
  { id: "Organyà",               label: "Organyà",   lat: 42.2115, lng: 1.3285, rKm: 4, minor: true },
  { id: "Oliana",                label: "Oliana",    lat: 42.0682, lng: 1.3133, rKm: 4, minor: true },
  { id: "Calaf",                 label: "Calaf",     lat: 41.7326, lng: 1.5132, rKm: 4, minor: true },
  { id: "Arbeca",                label: "Arbeca",    lat: 41.5421, lng: 0.9250, rKm: 3, minor: true },
  { id: "Rosselló",              label: "Rosselló",  lat: 41.6938, lng: 0.5951, rKm: 3, minor: true },
  { id: "Torrefarrera",          label: "Torrefarr.",lat: 41.6736, lng: 0.6070, rKm: 3, minor: true },
  { id: "Torregrossa",           label: "Torregr.",  lat: 41.5802, lng: 0.8321, rKm: 3, minor: true },
  { id: "Seròs",                 label: "Seròs",     lat: 41.4628, lng: 0.4108, rKm: 3, minor: true },
  { id: "Golmés",                label: "Golmés",    lat: 41.6325, lng: 0.9324, rKm: 3, minor: true },
  { id: "Verdú",                 label: "Verdú",     lat: 41.6108, lng: 1.1447, rKm: 3, minor: true },
  { id: "Camarasa",              label: "Camarasa",  lat: 41.8760, lng: 0.8765, rKm: 3, minor: true },
  { id: "Menàrguens",            label: "Menàrg.",   lat: 41.7297, lng: 0.7436, rKm: 3, minor: true },
  { id: "Aeroport de Lleida",    label: "Aeroport",  lat: 41.7285, lng: 0.5435, rKm: 3, minor: true },
  { id: "Àreu",                  label: "Àreu",      lat: 42.5886, lng: 1.3267, rKm: 3, minor: true },
  { id: "Tavascan",              label: "Tavascan",  lat: 42.6434, lng: 1.2567, rKm: 3, minor: true },
  { id: "Tírvia",                label: "Tírvia",    lat: 42.5149, lng: 1.2428, rKm: 3, minor: true },
  { id: "La Guingueta d'Àneu",   label: "Guingueta", lat: 42.5945, lng: 1.1318, rKm: 3, minor: true },
  { id: "Espot",                 label: "Espot",     lat: 42.5754, lng: 1.0897, rKm: 3, minor: true },
  { id: "Escaló",                label: "Escaló",    lat: 42.5497, lng: 1.1563, rKm: 3, minor: true },
  { id: "Llessui",               label: "Llessui",   lat: 42.4511, lng: 1.0735, rKm: 3, minor: true },
  { id: "Coll de Nargó",         label: "Coll Nargó",lat: 42.1719, lng: 1.3133, rKm: 3, minor: true },
  { id: "Pont de Bar",           label: "P. de Bar", lat: 42.3588, lng: 1.6394, rKm: 3, minor: true },
  { id: "Salàs de Pallars",      label: "Salàs",     lat: 42.2113, lng: 0.9322, rKm: 3, minor: true },
  { id: "Senterada",             label: "Senterada", lat: 42.3243, lng: 0.9366, rKm: 3, minor: true },
  { id: "Tornafort",             label: "Tornafort", lat: 42.3687, lng: 1.1398, rKm: 3, minor: true },
  { id: "Castellciutat",         label: "Castellc.", lat: 42.3541, lng: 1.4436, rKm: 3, minor: true },
  { id: "Martinet",              label: "Martinet",  lat: 42.3597, lng: 1.6956, rKm: 3, minor: true },
  { id: "Noves de Segre",        label: "Noves",     lat: 42.2939, lng: 1.3422, rKm: 3, minor: true },
  { id: "Talarn",                label: "Talarn",    lat: 42.1855, lng: 0.9008, rKm: 3, minor: true },
  { id: "Baró",                  label: "Baró",      lat: 42.3596, lng: 1.0796, rKm: 3, minor: true },
  { id: "Rodés",                 label: "Rodés",     lat: 42.4550, lng: 1.1489, rKm: 2, minor: true },
  { id: "Embonui",               label: "Embonui",   lat: 42.3925, lng: 1.1402, rKm: 2, minor: true },
];

// Tipus de patrulla. Els colors s'agafen del tema, només l'estructura és constant.
// Els consumidors fan PT[type].color rebent el tema a través de useC.
export const PT_LABELS = {
  mossos:  { label: "Mossos d'Esquadra", short: "MSE", colorKey: "mossos" },
  guardia: { label: "Guardia Civil",     short: "GC",  colorKey: "guardia" },
  local:   { label: "Policia Local",     short: "PL",  colorKey: "local" },
  unknown: { label: "Cos no identificat", short: "???", colorKey: "textDim" },
};

// Helper: PT amb colors del tema actual
export const ptWith = (theme) => ({
  mossos:  { ...PT_LABELS.mossos,  color: theme.mossos },
  guardia: { ...PT_LABELS.guardia, color: theme.guardia },
  local:   { ...PT_LABELS.local,   color: theme.local },
  unknown: { ...PT_LABELS.unknown, color: theme.textDim },
});

export const DAYS_SHORT = ["Dg", "Dl", "Dt", "Dc", "Dj", "Dv", "Ds"];
export const DAYS_FULL  = ["Diumenge", "Dilluns", "Dimarts", "Dimecres", "Dijous", "Divendres", "Dissabte"];
// Ordre de visualització català: dilluns primer, diumenge al final. Els valors són
// índexs de getDay() (0=Dg) perquè les dades segueixen indexades per getDay().
export const DAYS_ORDER_MON = [1, 2, 3, 4, 5, 6, 0];
export const MONTHS     = ["Gener", "Febrer", "Març", "Abril", "Maig", "Juny", "Juliol", "Agost", "Setembre", "Octubre", "Novembre", "Desembre"];
