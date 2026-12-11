import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeRoad, normalizeKm, normalizePlace, parseRoadKm, spotFromText } from "../src/place.ts";

test("normalizeRoad", () => {
  assert.equal(normalizeRoad("c13"), "C-13");
  assert.equal(normalizeRoad(" C 28 "), "C-28");
  assert.equal(normalizeRoad("c-1412b"), "C-1412B");
  assert.equal(normalizeRoad("n2"), "N-II");
  assert.equal(normalizeRoad("N-II"), "N-II");
  assert.equal(normalizeRoad("l-504"), "L-504");
  assert.equal(normalizeRoad("Sort"), null);
  assert.equal(normalizeRoad(""), null);
});

test("normalizeKm i normalizePlace", () => {
  assert.equal(normalizeKm("125,4"), 125.4);
  assert.equal(normalizeKm(125), 125);
  assert.equal(normalizeKm("-3"), null);
  assert.equal(normalizeKm("1200"), null);
  assert.equal(normalizeKm(""), null);
  assert.equal(normalizePlace("  Embonui  "), "Embonui");
  assert.equal(normalizePlace("   "), null);
});

test("parseRoadKm treu carretera i PK del missatge", () => {
  assert.deepEqual(parseRoadKm("Mossos a la C-13 pk 125 de pujada"), { road: "C-13", km: 125 });
  assert.deepEqual(parseRoadKm("control c28 km 7,5"), { road: "C-28", km: 7.5 });
  assert.deepEqual(parseRoadKm("Radar km 50"), { road: null, km: 50 });
  assert.deepEqual(parseRoadKm("Mossos a 2 km de Sort"), { road: null, km: null });
  assert.deepEqual(parseRoadKm("Mossos a la rotonda de Sort"), { road: null, km: null });
  assert.deepEqual(parseRoadKm("GC N-260 a Adrall"), { road: "N-260", km: null });
});

test("spotFromText: la ITV", () => {
  assert.equal(spotFromText("Si, paren a la ITV de baixada"), "ITV");
  assert.equal(spotFromText("A l' itv tbe"), "ITV");
  assert.equal(spotFromText("Mossos a Sort"), null);
});
