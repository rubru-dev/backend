import { Router, type Request } from "express";
import { Prisma } from "@prisma/client";
import multer from "multer";
import path from "path";
import fs from "fs";
import rateLimit from 'express-rate-limit';
import { createHash } from 'node:crypto';
import { prisma } from "../lib/prisma";
import { requirePermission } from "../middleware/requireRole";
import { config } from "../config";

const router = Router();
const studioLeadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  // Next.js forwards submissions server-side: its IP is shared by all visitors.
  // Limit repeated submissions per destination number without storing that number as a key.
  keyGenerator: req => createHash('sha256').update(String(req.body?.whatsapp ?? '').replace(/\D/g, '')).digest('hex'),
  skip: req => req.body?.source !== 'titik_skala',
  handler: (_req, res) => res.status(429).json({ detail: 'Batas pengiriman brief tercapai. Silakan coba kembali nanti.' }),
});

const uploadDir = path.resolve(config.storagePath, "website", "ruangkeruang");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const imageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const base = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, "_");
      cb(null, `${Date.now()}_${base}${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) return cb(new Error("Hanya JPG, PNG, WEBP yang diizinkan"));
    cb(null, true);
  },
});

async function validImage(file: Express.Multer.File) {
  const bytes = await fs.promises.readFile(file.path);
  const valid = file.mimetype === "image/jpeg"
    ? bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    : file.mimetype === "image/png"
      ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : file.mimetype === "image/webp" && bytes.length > 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  if (!valid) { await fs.promises.unlink(file.path).catch(() => {}); return false; }
  return true;
}

function imageUrl(filePath: string | null | undefined) {
  return filePath ? `/storage/${filePath}` : null;
}

function contentSite(req: Pick<Request, "query">) {
  return req.query.site === "titik_skala" ? "titik_skala" : "ruangkeruang";
}

function portfolioCollection(req: Pick<Request, "query">) {
  return req.query.collection === "customer_journey" ? "customer_journey" : "portfolio";
}

function matchesPortfolioCollection(req: Pick<Request, "query">, architecture: unknown) {
  if (contentSite(req) !== "titik_skala") return true;
  const value = architecture && typeof architecture === "object" && !Array.isArray(architecture)
    ? architecture as Record<string, unknown> : {};
  const collection = value.collection === "customer_journey" ? "customer_journey" : "portfolio";
  return collection === portfolioCollection(req);
}

function siteStoragePrefix(site: string) {
  return site === "titik_skala" ? "website/titik-skala" : "website/ruangkeruang";
}

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 170) || "item";
}

async function uniqueSlug(title: string, currentId?: bigint, manualSlug?: string) {
  const base = slugify(String(manualSlug ?? "").trim() || title);
  let slug = base;
  let counter = 1;
  while (true) {
    const found = await prisma.ruangkeruangPortfolio.findUnique({ where: { slug } });
    if (!found || found.id === currentId) return slug;
    slug = `${base}-${counter++}`;
  }
}

async function uniqueArticleSlug(title: string, currentId?: bigint, manualSlug?: string) {
  const base = slugify(String(manualSlug ?? "").trim() || title);
  let slug = base;
  let counter = 1;
  while (true) {
    const found = await prisma.ruangkeruangArticle.findUnique({ where: { slug } });
    if (!found || found.id === currentId) return slug;
    slug = `${base}-${counter++}`;
  }
}

function publicSetting(value: unknown) {
  return value && typeof value === "object" ? value : {};
}

// Public read API for the Next.js Ruangkeruang website.
router.get("/", async (req, res) => {
  const site = contentSite(req);
  const [settings, services, portfolio] = await Promise.all([
    prisma.ruangkeruangSetting.findMany({ orderBy: { key: "asc" } }),
    prisma.ruangkeruangService.findMany({ where: { site, is_published: true }, orderBy: [{ sort_order: "asc" }, { created_at: "desc" }] }),
    prisma.ruangkeruangPortfolio.findMany({ where: { site, is_published: true }, orderBy: [{ sort_order: "asc" }, { created_at: "desc" }] }),
  ]);

  const config = Object.fromEntries(settings.map((item) => [item.key, publicSetting(item.value)]));
  res.json({
    data: {
      config: site === "titik_skala"
        ? { titik_skala: config.titik_skala ?? {} }
        : Object.fromEntries(Object.entries(config).filter(([key]) => key !== "titik_skala")),
      services: services.map((item) => ({ ...item, image_url: imageUrl(item.image_url) })),
      portfolio: portfolio.map((item) => ({ ...item, cover_url: imageUrl(item.cover_url), images: Array.isArray(item.images) ? item.images.map((value) => imageUrl(String(value))) : [] })),
    },
  });
});

router.get("/portfolio/:slug", async (req, res) => {
  const item = await prisma.ruangkeruangPortfolio.findFirst({
    where: { slug: req.params.slug, site: contentSite(req), is_published: true },
  });
  if (!item) return res.status(404).json({ detail: "Portfolio tidak ditemukan" });
  res.json({ data: { ...item, cover_url: imageUrl(item.cover_url), images: Array.isArray(item.images) ? item.images.map((value) => imageUrl(String(value))) : [] } });
});

// Public service detail is used by future service pages.
router.get("/service/:slug", async (req, res) => {
  const item = await prisma.ruangkeruangService.findFirst({ where: { slug: req.params.slug, site: contentSite(req), is_published: true } });
  if (!item) return res.status(404).json({ detail: "Layanan tidak ditemukan" });
  res.json({ data: { ...item, image_url: imageUrl(item.image_url) } });
});

router.get("/articles", async (req, res) => {
  const site = contentSite(req);
  const search = String(req.query.search ?? "").trim();
  const items = await prisma.ruangkeruangArticle.findMany({
    where: { site, is_published: true, ...(search ? { OR: [{ title: { contains: search, mode: "insensitive" } }, { category: { contains: search, mode: "insensitive" } }] } : {}) },
    orderBy: [{ published_at: "desc" }, { created_at: "desc" }],
  });
  res.json({ data: items.map((item) => ({ ...item, cover_url: imageUrl(item.cover_url) })) });
});

router.get("/articles/:slug", async (req, res) => {
  const item = await prisma.ruangkeruangArticle.findFirst({ where: { slug: req.params.slug, site: contentSite(req), is_published: true } });
  if (!item) return res.status(404).json({ detail: "Artikel tidak ditemukan" });
  res.json({ data: { ...item, cover_url: imageUrl(item.cover_url) } });
});

router.post("/leads", studioLeadLimiter, async (req, res) => {
  const { name, whatsapp, email, service_type, location, budget, detail, message } = req.body;
  const source = req.body.source === "titik_skala" ? "titik_skala" : "ruangkeruang";
  if (!name?.trim() || !whatsapp?.trim()) return res.status(400).json({ detail: "Nama dan WhatsApp wajib diisi" });
  if (email && (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return res.status(400).json({ detail: "Email tidak valid" });
  if (message && (typeof message !== "string" || message.length > 5000)) return res.status(400).json({ detail: "Pesan maksimal 5000 karakter" });
  const lead = await prisma.ruangkeruangLead.create({ data: {
    name: name.trim().slice(0, 255), whatsapp: whatsapp.trim().slice(0, 50), email: typeof email === "string" ? email.trim().toLowerCase() : null,
    service_type: typeof service_type === "string" ? service_type.slice(0, 100) : null, location: typeof location === "string" ? location.slice(0, 1000) : null, budget: typeof budget === "string" ? budget.slice(0, 100) : null,
    message: typeof message === "string" ? message.trim() : null, source,
    detail: { ...(detail && typeof detail === "object" && !Array.isArray(detail) ? detail : {}), source },
  }});
  res.status(201).json({ data: { id: lead.id.toString(), message: "Permintaan konsultasi berhasil dikirim" } });
});

// Dashboard CRUD for services.
router.get("/services", requirePermission("ruangkeruang", "view"), async (req, res) => {
  const site = contentSite(req);
  const search = String(req.query.search ?? "").trim();
  const items = await prisma.ruangkeruangService.findMany({
    where: { site, ...(search ? { OR: [{ title: { contains: search, mode: "insensitive" } }, { category: { contains: search, mode: "insensitive" } }] } : {}) },
    orderBy: [{ sort_order: "asc" }, { created_at: "desc" }],
  });
  res.json({ data: items.map((item) => ({ ...item, image_url: imageUrl(item.image_url) })) });
});

router.post("/services", requirePermission("ruangkeruang", "manage"), async (req, res) => {
  const site = contentSite(req);
  const { title, category, excerpt, description, features, is_published, sort_order } = req.body;
  if (!title || !category) return res.status(400).json({ detail: "title dan category wajib diisi" });
  const base = slugify(title);
  let slug = base;
  let n = 1;
  while (await prisma.ruangkeruangService.findUnique({ where: { slug } })) slug = `${base}-${n++}`;
  const item = await prisma.ruangkeruangService.create({ data: {
    site, slug, title, category, excerpt: excerpt || null, description: description || null,
    features: Array.isArray(features) ? features : [], is_published: is_published === true || is_published === "true",
    sort_order: Number.parseInt(sort_order ?? "0", 10) || 0,
  }});
  res.json({ data: item });
});

router.patch("/services/:id", requirePermission("ruangkeruang", "manage"), async (req, res) => {
  const id = BigInt(req.params.id);
  const site = contentSite(req);
  const { title, category, excerpt, description, features, is_published, sort_order } = req.body;
  const current = await prisma.ruangkeruangService.findFirst({ where: { id, site } });
  if (!current) return res.status(404).json({ detail: "Layanan tidak ditemukan" });
  const item = await prisma.ruangkeruangService.update({ where: { id }, data: {
    ...(title !== undefined ? { title } : {}), ...(category !== undefined ? { category } : {}),
    ...(excerpt !== undefined ? { excerpt: excerpt || null } : {}), ...(description !== undefined ? { description: description || null } : {}),
    ...(features !== undefined ? { features: Array.isArray(features) ? features : [] } : {}),
    ...(is_published !== undefined ? { is_published: is_published === true || is_published === "true" } : {}),
    ...(sort_order !== undefined ? { sort_order: Number.parseInt(sort_order, 10) || 0 } : {}),
  }});
  res.json({ data: item });
});

router.delete("/services/:id", requirePermission("ruangkeruang", "manage"), async (req, res) => {
  const id = BigInt(req.params.id);
  const item = await prisma.ruangkeruangService.findFirst({ where: { id, site: contentSite(req) } });
  if (!item) return res.status(404).json({ detail: "Layanan tidak ditemukan" });
  if (item.image_url) { const file = path.resolve(config.storagePath, item.image_url); if (fs.existsSync(file)) fs.unlinkSync(file); }
  await prisma.ruangkeruangService.delete({ where: { id } });
  res.json({ success: true });
});

router.post("/services/:id/image", requirePermission("ruangkeruang", "manage"), imageUpload.single("image"), async (req, res) => {
  if (!req.file) return res.status(400).json({ detail: "Gambar wajib diisi" });
  if (!await validImage(req.file)) return res.status(400).json({ detail: "Isi file bukan gambar JPG, PNG, atau WebP yang valid" });
  const id = BigInt(req.params.id);
  const current = await prisma.ruangkeruangService.findFirst({ where: { id, site: contentSite(req) } });
  if (!current) return res.status(404).json({ detail: "Layanan tidak ditemukan" });
  if (current.image_url) { const old = path.resolve(config.storagePath, current.image_url); if (fs.existsSync(old)) fs.unlinkSync(old); }
  const image_path = `${siteStoragePrefix(contentSite(req))}/${req.file.filename}`;
  const item = await prisma.ruangkeruangService.update({ where: { id }, data: { image_url: image_path } });
  res.json({ data: { ...item, image_url: imageUrl(item.image_url) } });
});

// Dashboard CRUD for portfolios.
router.get("/portfolios", requirePermission("ruangkeruang", "view"), async (req, res) => {
  const site = contentSite(req);
  const search = String(req.query.search ?? "").trim();
  const items = await prisma.ruangkeruangPortfolio.findMany({
    where: { site, ...(search ? { OR: [{ title: { contains: search, mode: "insensitive" } }, { category: { contains: search, mode: "insensitive" } }, { location: { contains: search, mode: "insensitive" } }] } : {}) },
    orderBy: [{ sort_order: "asc" }, { created_at: "desc" }],
  });
  res.json({ data: items.filter(item => matchesPortfolioCollection(req, item.architecture)).map((item) => ({ ...item, cover_url: imageUrl(item.cover_url), images: Array.isArray(item.images) ? item.images : [] })) });
});

router.post("/portfolios", requirePermission("ruangkeruang", "manage"), async (req, res) => {
  const site = contentSite(req);
  const { title, category, location, excerpt, description, is_published, sort_order, architecture, slug } = req.body;
  if (!title || !category) return res.status(400).json({ detail: "title dan category wajib diisi" });
  if (architecture != null && (typeof architecture !== "object" || Array.isArray(architecture))) return res.status(400).json({ detail: "Metadata arsitektur tidak valid" });
  const item = await prisma.ruangkeruangPortfolio.create({ data: {
    site, slug: await uniqueSlug(title, undefined, slug), title, category, location: location || null, excerpt: excerpt || null, description: description || null,
    architecture: site === "titik_skala" ? { ...(architecture ?? {}), collection: portfolioCollection(req) } : architecture ?? undefined,
    images: [], is_published: is_published === true || is_published === "true", sort_order: Number.parseInt(sort_order ?? "0", 10) || 0,
  }});
  res.json({ data: item });
});

router.patch("/portfolios/:id", requirePermission("ruangkeruang", "manage"), async (req, res) => {
  const id = BigInt(req.params.id);
  const site = contentSite(req);
  const { title, category, location, excerpt, description, is_published, sort_order, architecture, slug } = req.body;
  if (architecture != null && (typeof architecture !== "object" || Array.isArray(architecture))) return res.status(400).json({ detail: "Metadata arsitektur tidak valid" });
  const current = await prisma.ruangkeruangPortfolio.findFirst({ where: { id, site } });
  if (!current || !matchesPortfolioCollection(req, current.architecture)) return res.status(404).json({ detail: "Portfolio tidak ditemukan" });
  const manualSlug = String(slug ?? "").trim();
  const item = await prisma.ruangkeruangPortfolio.update({ where: { id }, data: {
    ...(title !== undefined ? { title } : {}),
    ...(manualSlug || title !== undefined ? { slug: await uniqueSlug(title ?? current.title, id, manualSlug || undefined) } : {}),
    ...(category !== undefined ? { category } : {}),
    ...(location !== undefined ? { location: location || null } : {}), ...(excerpt !== undefined ? { excerpt: excerpt || null } : {}),
    ...(description !== undefined ? { description: description || null } : {}), ...(architecture !== undefined ? { architecture: site === "titik_skala" ? { ...(architecture ?? {}), collection: portfolioCollection(req) } : architecture } : {}),
    ...(is_published !== undefined ? { is_published: is_published === true || is_published === "true" } : {}),
    ...(sort_order !== undefined ? { sort_order: Number.parseInt(sort_order, 10) || 0 } : {}),
  }});
  res.json({ data: item });
});

router.delete("/portfolios/:id", requirePermission("ruangkeruang", "manage"), async (req, res) => {
  const id = BigInt(req.params.id);
  const item = await prisma.ruangkeruangPortfolio.findFirst({ where: { id, site: contentSite(req) } });
  if (!item || !matchesPortfolioCollection(req, item.architecture)) return res.status(404).json({ detail: "Portfolio tidak ditemukan" });
  const images = Array.isArray(item.images) ? item.images.filter((v): v is string => typeof v === "string") : [];
  for (const image of [item.cover_url, ...images]) { if (image) { const file = path.resolve(config.storagePath, image); if (fs.existsSync(file)) fs.unlinkSync(file); } }
  await prisma.ruangkeruangPortfolio.delete({ where: { id } });
  res.json({ success: true });
});

router.post("/portfolios/:id/images", requirePermission("ruangkeruang", "manage"), imageUpload.array("images", 20), async (req, res) => {
  const id = BigInt(req.params.id);
  const item = await prisma.ruangkeruangPortfolio.findFirst({ where: { id, site: contentSite(req) } });
  const files = (req.files as Express.Multer.File[]) ?? [];
  if (!item || !matchesPortfolioCollection(req, item.architecture)) return res.status(404).json({ detail: "Portfolio tidak ditemukan" });
  if (!files.length) return res.status(400).json({ detail: "Minimal 1 gambar" });
  const validResults = await Promise.all(files.map(validImage));
  if (validResults.some((valid) => !valid)) return res.status(400).json({ detail: "Salah satu file bukan gambar JPG, PNG, atau WebP yang valid" });
  const oldImages = Array.isArray(item.images) ? item.images.filter((v): v is string => typeof v === "string") : [];
  const uploaded = files.map((file) => `${siteStoragePrefix(contentSite(req))}/${file.filename}`);
  const cover_url = item.cover_url ?? uploaded[0];
  const kind = ["EXTERIOR", "INTERIOR", "AXONOMETRIC", "FLOOR_PLAN", "CLAY"].includes(String(req.body.kind)) ? String(req.body.kind) : "EXTERIOR";
  const architecture = item.architecture && typeof item.architecture === "object" && !Array.isArray(item.architecture) ? item.architecture as Record<string, unknown> : {};
  const mediaKinds: Record<string, string> = architecture.mediaKinds && typeof architecture.mediaKinds === "object" && !Array.isArray(architecture.mediaKinds) ? architecture.mediaKinds as Record<string, string> : {};
  for (const image of uploaded) mediaKinds[image] = kind;
  const updated = await prisma.ruangkeruangPortfolio.update({ where: { id }, data: { cover_url, images: [...oldImages, ...uploaded], architecture: { ...architecture, mediaKinds } as Prisma.InputJsonObject } });
  res.json({ data: { ...updated, cover_url: imageUrl(updated.cover_url), images: uploaded.map(imageUrl) } });
});

router.patch("/portfolios/:id/images/view", requirePermission("ruangkeruang", "manage"), async (req, res) => {
  const id = BigInt(req.params.id);
  const image = String(req.body.image ?? "");
  const viewKey = String(req.body.viewKey ?? "").trim();
  const item = await prisma.ruangkeruangPortfolio.findFirst({ where: { id, site: contentSite(req) } });
  const images = Array.isArray(item?.images) ? item.images.filter((v): v is string => typeof v === "string") : [];
  if (!item || !image || !images.includes(image) || !matchesPortfolioCollection(req, item.architecture)) return res.status(404).json({ detail: "Gambar tidak ditemukan" });
  const architecture = item.architecture && typeof item.architecture === "object" && !Array.isArray(item.architecture) ? item.architecture as Record<string, unknown> : {};
  const mediaViews: Record<string, string> = architecture.mediaViews && typeof architecture.mediaViews === "object" && !Array.isArray(architecture.mediaViews) ? { ...(architecture.mediaViews as Record<string, string>) } : {};
  if (viewKey) mediaViews[image] = viewKey; else delete mediaViews[image];
  const updated = await prisma.ruangkeruangPortfolio.update({ where: { id }, data: { architecture: { ...architecture, mediaViews } as Prisma.InputJsonObject } });
  res.json({ data: updated });
});

router.patch("/portfolios/:id/images/time", requirePermission("ruangkeruang", "manage"), async (req, res) => {
  const id = BigInt(req.params.id);
  const image = String(req.body.image ?? "");
  const timeOfDay = String(req.body.timeOfDay ?? "").trim().toUpperCase();
  const item = await prisma.ruangkeruangPortfolio.findFirst({ where: { id, site: contentSite(req) } });
  const images = Array.isArray(item?.images) ? item.images.filter((v): v is string => typeof v === "string") : [];
  if (!item || !image || !images.includes(image) || !matchesPortfolioCollection(req, item.architecture)) return res.status(404).json({ detail: "Gambar tidak ditemukan" });
  if (timeOfDay && !["PAGI", "SIANG", "SORE", "MALAM"].includes(timeOfDay)) return res.status(400).json({ detail: "Waktu tidak valid" });
  const architecture = item.architecture && typeof item.architecture === "object" && !Array.isArray(item.architecture) ? item.architecture as Record<string, unknown> : {};
  const mediaTimeOfDay: Record<string, string> = architecture.mediaTimeOfDay && typeof architecture.mediaTimeOfDay === "object" && !Array.isArray(architecture.mediaTimeOfDay) ? { ...(architecture.mediaTimeOfDay as Record<string, string>) } : {};
  if (timeOfDay) mediaTimeOfDay[image] = timeOfDay; else delete mediaTimeOfDay[image];
  const updated = await prisma.ruangkeruangPortfolio.update({ where: { id }, data: { architecture: { ...architecture, mediaTimeOfDay } as Prisma.InputJsonObject } });
  res.json({ data: updated });
});

router.patch("/portfolios/:id/images/hotspots", requirePermission("ruangkeruang", "manage"), async (req, res) => {
  const id = BigInt(req.params.id);
  const image = String(req.body.image ?? "");
  const rawHotspots = Array.isArray(req.body.hotspots) ? req.body.hotspots : [];
  const item = await prisma.ruangkeruangPortfolio.findFirst({ where: { id, site: contentSite(req) } });
  const images = Array.isArray(item?.images) ? item.images.filter((v): v is string => typeof v === "string") : [];
  if (!item || !image || !images.includes(image) || !matchesPortfolioCollection(req, item.architecture)) return res.status(404).json({ detail: "Gambar tidak ditemukan" });
  const hotspots = rawHotspots.flatMap((spot: unknown) => {
    if (!spot || typeof spot !== "object") return [];
    const s = spot as Record<string, unknown>;
    if (typeof s.x !== "number" || typeof s.y !== "number" || typeof s.title !== "string" || !s.title) return [];
    return [{ x: s.x, y: s.y, title: s.title, ...(typeof s.material === "string" && s.material ? { material: s.material } : {}), ...(typeof s.note === "string" && s.note ? { note: s.note } : {}) }];
  });
  const architecture = item.architecture && typeof item.architecture === "object" && !Array.isArray(item.architecture) ? item.architecture as Record<string, unknown> : {};
  const mediaHotspots: Record<string, unknown> = architecture.mediaHotspots && typeof architecture.mediaHotspots === "object" && !Array.isArray(architecture.mediaHotspots) ? { ...(architecture.mediaHotspots as Record<string, unknown>) } : {};
  if (hotspots.length) mediaHotspots[image] = hotspots; else delete mediaHotspots[image];
  const updated = await prisma.ruangkeruangPortfolio.update({ where: { id }, data: { architecture: { ...architecture, mediaHotspots } as Prisma.InputJsonObject } });
  res.json({ data: updated });
});

router.delete("/portfolios/:id/images", requirePermission("ruangkeruang", "manage"), async (req, res) => {
  const id = BigInt(req.params.id);
  const image = String(req.body.image ?? "");
  const item = await prisma.ruangkeruangPortfolio.findFirst({ where: { id, site: contentSite(req) } });
  if (!item || !image || !matchesPortfolioCollection(req, item.architecture)) return res.status(404).json({ detail: "Gambar tidak ditemukan" });
  const images = Array.isArray(item.images) ? item.images.filter((v): v is string => typeof v === "string" && v !== image) : [];
  const file = path.resolve(config.storagePath, image); if (fs.existsSync(file)) fs.unlinkSync(file);
  const cover_url = item.cover_url === image ? (images[0] ?? null) : item.cover_url;
  const architecture = item.architecture && typeof item.architecture === "object" && !Array.isArray(item.architecture) ? item.architecture as Record<string, unknown> : {};
  const mediaKinds: Record<string, string> = architecture.mediaKinds && typeof architecture.mediaKinds === "object" && !Array.isArray(architecture.mediaKinds) ? { ...(architecture.mediaKinds as Record<string, string>) } : {};
  delete mediaKinds[image];
  const mediaViews: Record<string, string> = architecture.mediaViews && typeof architecture.mediaViews === "object" && !Array.isArray(architecture.mediaViews) ? { ...(architecture.mediaViews as Record<string, string>) } : {};
  delete mediaViews[image];
  const mediaTimeOfDay: Record<string, string> = architecture.mediaTimeOfDay && typeof architecture.mediaTimeOfDay === "object" && !Array.isArray(architecture.mediaTimeOfDay) ? { ...(architecture.mediaTimeOfDay as Record<string, string>) } : {};
  delete mediaTimeOfDay[image];
  const mediaHotspots: Record<string, unknown> = architecture.mediaHotspots && typeof architecture.mediaHotspots === "object" && !Array.isArray(architecture.mediaHotspots) ? { ...(architecture.mediaHotspots as Record<string, unknown>) } : {};
  delete mediaHotspots[image];
  const updated = await prisma.ruangkeruangPortfolio.update({ where: { id }, data: { cover_url, images, architecture: { ...architecture, mediaKinds, mediaViews, mediaTimeOfDay, mediaHotspots } as Prisma.InputJsonObject } });
  res.json({ data: updated });
});

// Dashboard CRUD for articles.
router.get("/articles-admin", requirePermission("ruangkeruang", "view"), async (req, res) => {
  const site = contentSite(req);
  const search = String(req.query.search ?? "").trim();
  const items = await prisma.ruangkeruangArticle.findMany({
    where: { site, ...(search ? { OR: [{ title: { contains: search, mode: "insensitive" } }, { category: { contains: search, mode: "insensitive" } }] } : {}) },
    orderBy: [{ updated_at: "desc" }],
  });
  res.json({ data: items.map((item) => ({ ...item, cover_url: imageUrl(item.cover_url) })) });
});

router.post("/articles-admin", requirePermission("ruangkeruang", "manage"), imageUpload.single("cover"), async (req, res) => {
  const site = contentSite(req);
  const { title, excerpt, content, category, author, read_time, is_published, slug } = req.body;
  if (!title || !content || !category) return res.status(400).json({ detail: "title, content, dan category wajib diisi" });
  const item = await prisma.ruangkeruangArticle.create({ data: {
    site, slug: await uniqueArticleSlug(title, undefined, slug), title, excerpt: excerpt || null, content, category, author: author || (site === "titik_skala" ? "Titik Skala" : "Tim Ruangkeruang"),
    read_time: Number.parseInt(read_time ?? "5", 10) || 5, is_published: is_published === true || is_published === "true",
    published_at: is_published === true || is_published === "true" ? new Date() : null,
    cover_url: req.file ? `${siteStoragePrefix(site)}/${req.file.filename}` : null,
  }});
  res.json({ data: { ...item, cover_url: imageUrl(item.cover_url) } });
});

router.patch("/articles-admin/:id", requirePermission("ruangkeruang", "manage"), imageUpload.single("cover"), async (req, res) => {
  const id = BigInt(req.params.id);
  const site = contentSite(req);
  const current = await prisma.ruangkeruangArticle.findFirst({ where: { id, site } });
  if (!current) return res.status(404).json({ detail: "Artikel tidak ditemukan" });
  const { title, excerpt, content, category, author, read_time, is_published, slug } = req.body;
  const published = is_published === true || is_published === "true";
  const manualSlug = String(slug ?? "").trim();
  const update: any = {
    ...(title !== undefined ? { title } : {}),
    ...(manualSlug || title !== undefined ? { slug: await uniqueArticleSlug(title ?? current.title, id, manualSlug || undefined) } : {}),
    ...(excerpt !== undefined ? { excerpt: excerpt || null } : {}),
    ...(content !== undefined ? { content } : {}), ...(category !== undefined ? { category } : {}), ...(author !== undefined ? { author } : {}),
    ...(read_time !== undefined ? { read_time: Number.parseInt(read_time, 10) || 5 } : {}),
    ...(is_published !== undefined ? { is_published: published, published_at: published ? (current.published_at ?? new Date()) : null } : {}),
  };
  if (req.file) {
    if (current.cover_url) { const old = path.resolve(config.storagePath, current.cover_url); if (fs.existsSync(old)) fs.unlinkSync(old); }
    update.cover_url = `${siteStoragePrefix(site)}/${req.file.filename}`;
  }
  const item = await prisma.ruangkeruangArticle.update({ where: { id }, data: update });
  res.json({ data: { ...item, cover_url: imageUrl(item.cover_url) } });
});

router.delete("/articles-admin/:id", requirePermission("ruangkeruang", "manage"), async (req, res) => {
  const id = BigInt(req.params.id);
  const item = await prisma.ruangkeruangArticle.findFirst({ where: { id, site: contentSite(req) } });
  if (!item) return res.status(404).json({ detail: "Artikel tidak ditemukan" });
  if (item.cover_url) { const file = path.resolve(config.storagePath, item.cover_url); if (fs.existsSync(file)) fs.unlinkSync(file); }
  await prisma.ruangkeruangArticle.delete({ where: { id } });
  res.json({ success: true });
});

// Dashboard lead inbox. Leads are created publicly, but read/update requires access.
router.get("/leads", requirePermission("ruangkeruang", "view"), async (req, res) => {
  const status = String(req.query.status ?? "").trim();
  const where = { source: contentSite(req), ...(status ? { status } : {}) };
  const items = await prisma.ruangkeruangLead.findMany({ where, orderBy: { created_at: "desc" } });
  res.json({ data: items });
});

router.patch("/leads/:id", requirePermission("ruangkeruang", "manage"), async (req, res) => {
  const id = BigInt(req.params.id);
  const source = contentSite(req);
  const status = String(req.body.status ?? "").trim();
  if (!["baru", "dihubungi", "survey", "selesai", "arsip"].includes(status)) return res.status(400).json({ detail: "Status lead tidak valid" });
  const current = await prisma.ruangkeruangLead.findFirst({ where: { id, source } });
  if (!current) return res.status(404).json({ detail: "Lead tidak ditemukan" });
  const item = await prisma.ruangkeruangLead.update({ where: { id }, data: { status } });
  res.json({ data: item });
});

// Dashboard settings API. Content CRUD can be added without touching existing website routes.
router.get("/settings", requirePermission("ruangkeruang", "view"), async (_req, res) => {
  const settings = await prisma.ruangkeruangSetting.findMany({ orderBy: { key: "asc" } });
  res.json({ data: settings });
});

router.put("/settings/:key", requirePermission("ruangkeruang", "manage"), async (req, res) => {
  const key = req.params.key.trim();
  if (!key || key.length > 100) return res.status(400).json({ detail: "Key pengaturan tidak valid" });
  const setting = await prisma.ruangkeruangSetting.upsert({
    where: { key },
    update: { value: req.body.value ?? {}, updated_by: req.user?.id },
    create: { key, value: req.body.value ?? {}, updated_by: req.user?.id },
  });
  res.json({ data: setting });
});

router.post("/settings/hero-image", requirePermission("ruangkeruang", "manage"), imageUpload.single("image"), async (req, res) => {
  if (!req.file) return res.status(400).json({ detail: "Gambar hero wajib diisi" });
  const current = await prisma.ruangkeruangSetting.findUnique({ where: { key: "site" } });
  const currentValue = publicSetting(current?.value) as Record<string, unknown>;
  const oldImage = typeof currentValue.hero_image_url === "string" ? currentValue.hero_image_url : null;
  if (oldImage) { const old = path.resolve(config.storagePath, oldImage); if (fs.existsSync(old)) fs.unlinkSync(old); }
  const hero_image_url = `website/ruangkeruang/${req.file.filename}`;
  const value = { ...currentValue, hero_image_url };
  const setting = await prisma.ruangkeruangSetting.upsert({ where: { key: "site" }, update: { value, updated_by: req.user?.id }, create: { key: "site", value, updated_by: req.user?.id } });
  res.json({ data: { ...setting, value: { ...value, hero_image_url: imageUrl(hero_image_url) } } });
});

export default router;
