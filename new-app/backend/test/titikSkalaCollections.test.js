const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const express = require("express");

const storage = fs.mkdtempSync(path.join(os.tmpdir(), "titikskala-collection-test-"));
let rows, server, base;
const cachedModules = new Map();
const find = where => rows.find(row => String(row.id) === String(where.id) && row.site === where.site);

function stub(modulePath, exports) {
  const filename = require.resolve(modulePath);
  cachedModules.set(filename, require.cache[filename]);
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
}

before(async () => {
  // Test collection isolation with in-memory records; no real database or accounts.
  stub("../dist/lib/prisma", { prisma: { ruangkeruangPortfolio: {
    findMany: async ({ where }) => rows.filter(row => row.site === where.site),
    findFirst: async ({ where }) => find(where),
    findUnique: async ({ where }) => rows.find(row => row.slug === where.slug),
    create: async ({ data }) => { const row = { id: 100 + rows.length, ...data }; rows.push(row); return row; },
    update: async ({ where, data }) => { const row = rows.find(item => String(item.id) === String(where.id)); Object.assign(row, data); return row; },
    delete: async ({ where }) => { rows = rows.filter(row => String(row.id) !== String(where.id)); return {}; },
  } } });
  stub("../dist/middleware/requireRole", { requirePermission: () => (_req, _res, next) => next() });
  stub("../dist/config", { config: { storagePath: storage } });
  const router = require("../dist/routes/ruangkeruang").default;
  const app = express();
  app.use(express.json());
  app.use("/cms", router);
  server = await new Promise(resolve => { const listener = app.listen(0, "127.0.0.1", () => resolve(listener)); });
  base = `http://127.0.0.1:${server.address().port}/cms/portfolios`;
});

beforeEach(() => {
  rows = [
    { id: 1, site: "titik_skala", slug: "legacy-null", architecture: null },
    { id: 2, site: "titik_skala", slug: "legacy-object", architecture: { year: 2025 } },
    { id: 3, site: "titik_skala", slug: "portfolio", architecture: { collection: "portfolio" } },
    { id: 4, site: "titik_skala", slug: "journey", architecture: { collection: "customer_journey" } },
    { id: 5, site: "ruangkeruang", slug: "other-site", architecture: { collection: "customer_journey" } },
  ];
});

after(async () => {
  if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
  for (const [filename, previous] of cachedModules) {
    if (previous) require.cache[filename] = previous;
    else delete require.cache[filename];
  }
  assert.equal(path.dirname(storage), os.tmpdir());
  assert(path.basename(storage).startsWith("titikskala-collection-test-"));
  fs.rmSync(storage, { recursive: true, force: true });
});

test("legacy projects remain in portfolio and journeys have a separate list", async () => {
  const portfolio = await (await fetch(`${base}?site=titik_skala`)).json();
  const journey = await (await fetch(`${base}?site=titik_skala&collection=customer_journey`)).json();
  assert.deepEqual(portfolio.data.map(row => row.id), [1, 2, 3]);
  assert.deepEqual(journey.data.map(row => row.id), [4]);
});

test("collection selection does not change Ruangkeruang listing behavior", async () => {
  const result = await (await fetch(`${base}?site=ruangkeruang&collection=customer_journey`)).json();
  assert.deepEqual(result.data.map(row => row.id), [5]);
});

test("journey creation stores the collection selected by the CMS endpoint", async () => {
  const response = await fetch(`${base}?site=titik_skala&collection=customer_journey`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Journey test fixture", category: "HUNIAN", architecture: { collection: "portfolio", year: 2026 } }),
  });
  assert.equal(response.status, 200);
  const { data } = await response.json();
  assert.equal(data.architecture.collection, "customer_journey");
  assert.equal(data.architecture.year, 2026);
  const portfolio = await (await fetch(`${base}?site=titik_skala`)).json();
  assert(!portfolio.data.some(row => row.id === data.id));
});

test("journeys cannot be edited, deleted, or have images changed through portfolio endpoints", async () => {
  for (const [method, suffix, body] of [
    ["PATCH", "", { title: "should not change" }],
    ["DELETE", "", undefined],
    ["POST", "/images", undefined],
    ["DELETE", "/images", { image: "fixture.jpg" }],
  ]) {
    const response = await fetch(`${base}/4${suffix}?site=titik_skala`, {
      method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined,
    });
    assert.equal(response.status, 404, `${method} ${suffix}`);
  }
  assert.equal(rows.length, 5);
  assert.equal(rows.find(row => row.id === 4).slug, "journey");
  assert.equal(rows.find(row => row.id === 4).title, undefined);
});

test("portfolio records cannot be mutated through journey endpoints", async () => {
  const response = await fetch(`${base}/1?site=titik_skala&collection=customer_journey`, {
    method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "should not change" }),
  });
  assert.equal(response.status, 404);
  assert.equal(rows[0].architecture, null);
});

test("journey updates preserve collection isolation even if metadata requests another collection", async () => {
  const response = await fetch(`${base}/4?site=titik_skala&collection=customer_journey`, {
    method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ architecture: { collection: "portfolio", area: "120 m²" } }),
  });
  assert.equal(response.status, 200);
  const { data } = await response.json();
  assert.equal(data.architecture.collection, "customer_journey");
  assert.equal(data.architecture.area, "120 m²");
});
