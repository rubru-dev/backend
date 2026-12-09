const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const express = require("express");

const storage = fs.mkdtempSync(path.join(os.tmpdir(), "content-timeline-e2e-"));
const contentDir = path.join(storage, "content-timeline");
const cachedModules = new Map();
let row;
let server;
let base;

function stub(modulePath, exports) {
  const filename = require.resolve(modulePath);
  cachedModules.set(filename, require.cache[filename]);
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
}

function freshRow() {
  return {
    id: 1,
    user_id: 10,
    judul: "Konten renovasi",
    deskripsi: "Tes bukti per tahap",
    platform: "Instagram",
    tanggal_publish: new Date("2026-12-09T00:00:00.000Z"),
    tanggal_upload: new Date("2026-12-12T00:00:00.000Z"),
    status: "In Progress",
    bulan: 12,
    tahun: 2026,
    planning_status: "approved",
    produksi_status: "approved",
    upload_status: "pending",
    catatan_revisi: null,
    hd_bd_signature: null,
    hd_bd_signed_at: null,
    planning_image: null,
    produksi_image: null,
    upload_image: null,
    created_at: new Date("2026-12-09T00:00:00.000Z"),
    user: { id: 10, name: "Content Creator" },
  };
}

before(async () => {
  stub("../dist/lib/prisma", {
    prisma: {
      contentTimeline: {
        findUnique: async ({ where }) => String(where.id) === String(row.id) ? row : null,
        findMany: async () => [row],
        update: async ({ where, data }) => {
          assert.equal(String(where.id), String(row.id));
          Object.assign(row, data);
          return row;
        },
      },
    },
  });
  stub("../dist/middleware/requireRole", {
    requireRole: () => (_req, _res, next) => next(),
    requirePermission: () => (_req, _res, next) => next(),
  });
  stub("../dist/config", { config: { storagePath: storage } });
  stub("../dist/lib/notify", {
    FRONTEND_URL: "http://localhost:3000",
    sendNotifToRoles: async () => {},
  });
  stub("../dist/lib/socialSync", {
    syncInstagram: async () => [],
    syncTikTok: async () => [],
    syncYouTube: async () => [],
    syncInstagramAccountLevel: async () => ({}),
  });

  const router = require("../dist/routes/contentCreator").default;
  const app = express();
  app.use(express.json());
  app.use("/content-creator", router);
  server = await new Promise(resolve => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  base = `http://127.0.0.1:${server.address().port}/content-creator`;
});

beforeEach(() => {
  row = freshRow();
  fs.rmSync(contentDir, { recursive: true, force: true });
  fs.mkdirSync(contentDir, { recursive: true });
});

after(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
  for (const [filename, previous] of cachedModules) {
    if (previous) require.cache[filename] = previous;
    else delete require.cache[filename];
  }
  fs.rmSync(storage, { recursive: true, force: true });
});

async function uploadEvidence(stage, filename, contents) {
  const form = new FormData();
  form.append("stage", stage);
  form.append("file", new Blob([contents], { type: "image/png" }), filename);
  return fetch(`${base}/timeline/1/image`, { method: "PATCH", body: form });
}

function storedContents(storagePath) {
  const relative = storagePath.replace(/^\/storage\//, "");
  return fs.readFileSync(path.join(storage, relative), "utf8");
}

test("planning, production, and upload evidence remain independent through the HTTP API", async () => {
  const planningResponse = await uploadEvidence("planning", "planning.png", "FILE-A-PLANNING");
  assert.equal(planningResponse.status, 200);
  const planning = await planningResponse.json();
  assert.equal(planning.field, "planning_image");
  assert.equal(row.planning_image, planning.path);

  const productionResponse = await uploadEvidence("produksi", "produksi.png", "FILE-B-PRODUKSI");
  assert.equal(productionResponse.status, 200);
  const production = await productionResponse.json();
  assert.equal(production.field, "produksi_image");
  assert.equal(row.planning_image, planning.path, "bukti planning tidak boleh berubah");
  assert.equal(row.produksi_image, production.path);

  const uploadResponse = await uploadEvidence("upload", "upload.png", "FILE-C-UPLOAD");
  assert.equal(uploadResponse.status, 200);
  const uploaded = await uploadResponse.json();
  assert.equal(uploaded.field, "upload_image");

  const calendarResponse = await fetch(`${base}/calendar?bulan=12&tahun=2026`);
  assert.equal(calendarResponse.status, 200);
  const [calendarItem] = await calendarResponse.json();
  assert.deepEqual(
    [calendarItem.planning_image, calendarItem.produksi_image, calendarItem.upload_image],
    [planning.path, production.path, uploaded.path],
  );
  assert.equal(new Set([planning.path, production.path, uploaded.path]).size, 3);
  assert.equal(storedContents(planning.path), "FILE-A-PLANNING");
  assert.equal(storedContents(production.path), "FILE-B-PRODUKSI");
  assert.equal(storedContents(uploaded.path), "FILE-C-UPLOAD");
});

test("an invalid stage is rejected without changing data or leaving an uploaded file", async () => {
  const beforeFiles = fs.readdirSync(contentDir);
  const response = await uploadEvidence("task_image", "legacy.png", "LEGACY-FILE");
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    detail: "Stage tidak valid (planning/produksi/upload)",
  });
  assert.equal(row.planning_image, null);
  assert.equal(row.produksi_image, null);
  assert.equal(row.upload_image, null);
  assert.deepEqual(fs.readdirSync(contentDir), beforeFiles);
});
