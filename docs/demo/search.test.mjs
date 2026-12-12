import test from "node:test";
import assert from "node:assert/strict";
import "./listings.js";
import "./search.js";

const { contains, filter, group, limaBounds, toUSD } = globalThis.VivaSearch;
const listings = globalThis.VivaListings;
const ids = rows => rows.map(item => item.id);
const pacific = { west: 170, east: -170, south: -10, north: 10 };

test("the same USD budget includes equivalent PEN and COP amounts", () => {
  assert.equal(toUSD(637500, "PEN"), 170000);
  assert.equal(toUSD(680000000, "COP"), 170000);
  assert.deepEqual(ids(filter(listings, { minUSD: 170000, maxUSD: 170000 })), ["lime", "cloud"]);
  // A price displayed as 170,000 after rounding can still exceed the exact budget.
  const above = { ...listings[0], price: 637501 };
  assert.deepEqual(filter([above], { maxUSD: 170000 }), []);
});

test("unsupported currencies and invalid amounts fail explicitly", () => {
  for (const invalid of ["EUR", "constructor", undefined]) {
    assert.throws(() => toUSD(1, invalid), RangeError);
  }
  for (const invalid of [Infinity, NaN, -1, "25000"]) {
    assert.throws(() => toUSD(invalid, "USD"), RangeError);
  }
  assert.equal(toUSD(0, "USD"), 0);
});

test("price, bedrooms and viewport filter together without changing source order", () => {
  const before = JSON.stringify(listings);
  assert.deepEqual(filter(listings), listings);
  assert.equal(filter(listings, { bounds: limaBounds }).length, 6);
  const options = { bounds: limaBounds, minBedrooms: 2, maxUSD: 200000 };
  assert.deepEqual(ids(filter(listings, options)), ["lime", "dune"]);
  assert.deepEqual(filter(listings, { ...options, minUSD: 200001 }), []);
  assert.deepEqual(ids(filter(listings, { maxUSD: 95000 })), ["jacaranda"]);
  assert.equal(JSON.stringify(listings), before);
});

test("viewport includes its corners and understands longitude wraparound", () => {
  for (const lng of [170, 179, 180, -180, -179, -170]) {
    assert.equal(contains(pacific, { lat: -10, lng }), true);
    assert.equal(contains(pacific, { lat: 10, lng }), true);
  }
  for (const lng of [-181, -169, 0, 169, 181, NaN, "179"]) {
    assert.equal(contains(pacific, { lat: 0, lng }), false);
  }
  assert.equal(contains(pacific, { lat: 10.01, lng: 180 }), false);
  assert.equal(contains(pacific, { lat: null, lng: 180 }), false);
  assert.equal(contains({ ...pacific, west: -180 }, { lat: 0, lng: 180 }), true);
});

test("the demo map groups two nearby pairs and omits out-of-view homes", () => {
  const view = { bounds: limaBounds, width: 640, height: 400 };
  const groups = group(listings, view);
  assert.deepEqual(groups.map(g => ids(g.items)), [
    ["lime", "canopy"], ["salt"], ["indigo", "jacaranda"], ["dune"]
  ]);
  assert.deepEqual(group(listings, view), groups);
  assert.deepEqual(group([], view), []);
});

test("projection follows the short arc across the date line, with north at the top", () => {
  const view = { bounds: pacific, width: 100, height: 100, cellSize: 50 };
  const points = [
    { lng: 170, lat: 10 }, { lng: 178, lat: 6 },
    { lng: -180, lat: 0 }, { lng: -170, lat: -10 }
  ];
  assert.deepEqual(group(points, view), [
    { x: 20, y: 10, items: points.slice(0, 2) },
    { x: 75, y: 75, items: points.slice(2) }
  ]);
});

test("zero-area viewports and nonpositive or infinite dimensions are rejected", () => {
  const view = { bounds: limaBounds, width: 640, height: 400 };
  for (const bad of [{ width: 0 }, { height: Infinity }, { cellSize: -1 },
    { bounds: { ...limaBounds, east: limaBounds.west } },
    { bounds: { ...limaBounds, north: limaBounds.south } }]) {
    assert.throws(() => group([], { ...view, ...bad }), RangeError);
  }
});
