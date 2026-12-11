// Còpia "segura" a IndexedDB de valors petits que l'usuari tria (p. ex. la gasolinera
// preferida). Motiu: a Android, si es tanca l'app just després de canviar-los, el
// localStorage pot perdre l'últim canvi (es desa a disc amb retard) i en tornar a obrir
// reapareix el valor antic. IndexedDB amb durability "strict" s'escriu a disc al moment.
// Cada valor porta l'hora del canvi (`at`): en obrir, guanya el més recent.
const DB = "pt-durable";
const STORE = "kv";

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("sense IndexedDB")); return; }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function durableGet(key) {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const r = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(undefined);
    });
  } catch { return undefined; }
}

export async function durableSet(key, value) {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      let tx;
      try { tx = db.transaction(STORE, "readwrite", { durability: "strict" }); }
      catch { tx = db.transaction(STORE, "readwrite"); }
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    });
  } catch { /* sense IndexedDB: queda el localStorage */ }
}

// ── Tot el que es tria a les pestanyes, a prova de tancar l'app de cop ───────────────
// Cada canvi al localStorage (tipus de carburant, filtres, pes de l'alcohol...) es copia
// també a IndexedDB amb l'hora del canvi. En obrir l'app, abans de pintar res, si la
// còpia d'IndexedDB és més nova que la del localStorage (perquè Android ha perdut
// l'últim canvi), es recupera. Els valors grans (llistes en memòria cau) no es copien.
const LS_PREFIX = "ls:";
const LS_AT = "pt_ls_at";      // {clau: hora del darrer canvi}, dins el mateix localStorage
const MAX_LEN = 8000;

function lsEntries(db) {
  return new Promise((resolve) => {
    const out = [];
    const range = IDBKeyRange.bound(LS_PREFIX, `${LS_PREFIX}￿`);
    const req = db.transaction(STORE, "readonly").objectStore(STORE).openCursor(range);
    req.onsuccess = () => {
      const c = req.result;
      if (!c) { resolve(out); return; }
      out.push([String(c.key).slice(LS_PREFIX.length), c.value]);
      c.continue();
    };
    req.onerror = () => resolve(out);
  });
}

function idbWrite(db, fn) {
  try {
    let tx;
    try { tx = db.transaction(STORE, "readwrite", { durability: "strict" }); }
    catch { tx = db.transaction(STORE, "readwrite"); }
    fn(tx.objectStore(STORE));
  } catch { /* sense IndexedDB: queda el localStorage */ }
}

const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms));

export async function restoreAndMirrorLocalStorage() {
  let ls;
  try { ls = window.localStorage; if (!ls) return; } catch { return; }
  const proto = Object.getPrototypeOf(ls);
  if (proto.__ptMirror) return;
  const origSet = proto.setItem, origRemove = proto.removeItem, origGet = proto.getItem, origClear = proto.clear;

  let at = {};
  try { at = JSON.parse(origGet.call(ls, LS_AT)) || {}; } catch { at = {}; }

  let db = null;
  try {
    db = await Promise.race([openDb(), timeout(800)]);
    const entries = await Promise.race([lsEntries(db), timeout(800)]);
    let changed = false;
    for (const [k, e] of entries) {
      if (!e || typeof e.at !== "number" || (at[k] ?? 0) >= e.at) continue;
      try {
        if (e.v == null) origRemove.call(ls, k); else origSet.call(ls, k, e.v);
        at[k] = e.at; changed = true;
      } catch { /* sense espai */ }
    }
    if (changed) { try { origSet.call(ls, LS_AT, JSON.stringify(at)); } catch { /* */ } }
  } catch { /* IndexedDB lent o no disponible: es treballa només amb el localStorage */ }

  const mirror = (k, v) => {
    if (k === LS_AT) return;
    const t = Date.now();
    at[k] = t;
    try { origSet.call(ls, LS_AT, JSON.stringify(at)); } catch { /* */ }
    if (!db) return;
    idbWrite(db, (s) => {
      if (v != null && v.length > MAX_LEN) s.delete(LS_PREFIX + k);
      else s.put({ v, at: t }, LS_PREFIX + k);
    });
  };

  proto.setItem = function setItem(k, v) {
    const key = String(k), val = String(v);
    const same = this === ls && origGet.call(this, key) === val;
    origSet.call(this, key, val);
    if (this === ls && !same) mirror(key, val);
  };
  proto.removeItem = function removeItem(k) {
    const key = String(k);
    const had = this === ls && origGet.call(this, key) !== null;
    origRemove.call(this, key);
    if (this === ls && had) mirror(key, null);
  };
  proto.clear = function clear() {
    origClear.call(this);
    if (this === ls) {
      at = {};
      if (db) idbWrite(db, (s) => s.delete(IDBKeyRange.bound(LS_PREFIX, `${LS_PREFIX}￿`)));
    }
  };
  Object.defineProperty(proto, "__ptMirror", { value: true });
}
