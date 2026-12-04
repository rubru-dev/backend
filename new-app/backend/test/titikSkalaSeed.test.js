const test = require("node:test");
const assert = require("node:assert/strict");
const { seedTitikSkalaReference } = require("../dist/lib/titikSkalaReferenceSeed");

function fixture(initial = {}) {
  const data = { settings: initial.settings || [], portfolios: initial.portfolios || [], services: initial.services || [], articles: initial.articles || [] };
  let writes = 0;
  const model = key => ({
    findUnique: async ({ where }) => data[key].find(row => row.slug === where.slug) || null,
    create: async ({ data: row }) => { writes++; const record = { id: data[key].length + 1, ...structuredClone(row) }; data[key].push(record); return record; },
  });
  const db = {
    ruangkeruangSetting: {
      findUnique: async ({ where }) => data.settings.find(row => row.key === where.key) || null,
      upsert: async ({ where, create, update }) => { writes++; const existing = data.settings.find(row => row.key === where.key); if (existing) { Object.assign(existing, structuredClone(update)); return existing; } const row = { id: data.settings.length + 1, ...structuredClone(create) }; data.settings.push(row); return row; },
    },
    ruangkeruangPortfolio: model("portfolios"), ruangkeruangService: model("services"), ruangkeruangArticle: model("articles"),
  };
  return { db, data, writes: () => writes };
}

const options = { clayPath: "website/titik-skala/reference/reference-clay-fixture.png", includeJourney: true, now: new Date("2026-12-04T00:00:00Z") };

test("seed creates the reference projects, services, articles, and illustrative journey in Titik Skala only", async () => {
  const f = fixture();
  const summary = await seedTitikSkalaReference(f.db, options);
  assert.deepEqual(summary.created, { portfolio: 4, journeys: 1, services: 4, articles: 2 });
  for (const rows of [f.data.portfolios, f.data.services, f.data.articles]) assert(rows.every(row => row.site === "titik_skala"));
  assert(f.data.portfolios.every(row => row.architecture.illustrative));
  assert.equal(f.data.portfolios.filter(row => row.architecture.featured).length, 3);
  const courtyard = f.data.portfolios.find(row => row.slug === "the-courtyard-house");
  assert.equal(courtyard.architecture.area, "Lahan 480 m² / bangunan 360 m²");
  assert.equal(courtyard.architecture.mediaKinds[options.clayPath], "CLAY");
  const ubud = f.data.portfolios.find(row => row.slug === "sunken-pavilion-ubud");
  assert.equal(ubud.architecture.year, 2025);
  assert.equal(ubud.architecture.status, "Gambar kerja");
  assert.equal(ubud.cover_url, null);
  const journey = f.data.portfolios.find(row => row.architecture.collection === "customer_journey");
  assert.equal(journey.architecture.featured, false);
  assert.match(journey.description, /bukan riwayat pelanggan/);
  assert.equal(f.data.articles[0].published_at.toISOString(), options.now.toISOString());
});

test("running seed twice does not duplicate content or rewrite existing records", async () => {
  const f = fixture();
  await seedTitikSkalaReference(f.db, options);
  const before = structuredClone(f.data), writes = f.writes();
  const summary = await seedTitikSkalaReference(f.db, options);
  assert.deepEqual(summary.created, { portfolio: 0, journeys: 0, services: 0, articles: 0 });
  assert.equal(summary.preserved, 11);
  assert.equal(f.writes(), writes);
  assert.deepEqual(f.data, before);
});

test("dry-run produces a plan without data changes", async () => {
  const f = fixture();
  const before = structuredClone(f.data);
  const summary = await seedTitikSkalaReference(f.db, { ...options, dryRun: true });
  assert.equal(summary.dryRun, true);
  assert.deepEqual(summary.created, { portfolio: 4, journeys: 1, services: 4, articles: 2 });
  assert.equal(f.writes(), 0);
  assert.deepEqual(f.data, before);
});

test("admin edits and publication choices survive re-seeding", async () => {
  const row = { id: 99, site: "titik_skala", slug: "the-courtyard-house", title: "Judul milik pengguna", is_published: false, architecture: { collection: "portfolio", year: 2024 } };
  const f = fixture({ portfolios: [structuredClone(row)] });
  await seedTitikSkalaReference(f.db, options);
  assert.deepEqual(f.data.portfolios.find(item => item.id === 99), row);
});

test("profile fills only missing reference fields and preserves company/contact details", async () => {
  const profile = { name: "Nama studio pengguna", headline: "Headline pengguna", description: "", email: "contact@example.test", whatsapp: "081234567890", company_name: "Perusahaan pengguna", address: "Alamat pengguna", phone: "02112345678" };
  const f = fixture({ settings: [{ key: "titik_skala", value: structuredClone(profile) }] });
  const summary = await seedTitikSkalaReference(f.db, options);
  assert.deepEqual(summary.profileFieldsAdded, ["description"]);
  for (const [key, value] of Object.entries(profile)) if (key !== "description") assert.equal(f.data.settings[0].value[key], value);
  assert.match(f.data.settings[0].value.description, /fotorealistik/);
});

test("Ruangkeruang slug collisions use a Titik Skala slug without changing the other site", async () => {
  const other = { id: 1, site: "ruangkeruang", slug: "the-courtyard-house", title: "Konten Ruangkeruang" };
  const f = fixture({ portfolios: [structuredClone(other)], settings: [{ key: "ruangkeruang", value: { name: "Ruangkeruang" } }] });
  await seedTitikSkalaReference(f.db, options);
  assert.deepEqual(f.data.portfolios[0], other);
  assert(f.data.portfolios.some(row => row.slug === "titik-skala-the-courtyard-house" && row.site === "titik_skala"));
  assert.deepEqual(f.data.settings[0], { key: "ruangkeruang", value: { name: "Ruangkeruang" } });
  const writes = f.writes();
  await seedTitikSkalaReference(f.db, options);
  assert.equal(f.writes(), writes);
});

test("a journey slug already used by portfolio is not reassigned to another collection", async () => {
  const existing = { id: 9, site: "titik_skala", slug: "journey-the-courtyard-house", architecture: { collection: "portfolio" } };
  const f = fixture({ portfolios: [structuredClone(existing)] });
  await seedTitikSkalaReference(f.db, options);
  assert.deepEqual(f.data.portfolios[0], existing);
  assert(f.data.portfolios.some(row => row.slug === "titik-skala-journey-the-courtyard-house" && row.architecture.collection === "customer_journey"));
});

test("placeholder company contacts are not taken from the mockup", async () => {
  const f = fixture();
  await seedTitikSkalaReference(f.db, options);
  const profile = f.data.settings.find(row => row.key === "titik_skala").value;
  for (const key of ["email", "phone", "whatsapp", "address", "company_name", "location"]) assert.equal(profile[key], undefined);
});
