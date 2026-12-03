import { Router, Request, Response } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { prisma } from "../lib/prisma";
import { hashPassword } from "../lib/security";
import { config } from "../config";
import { paidClientInvoiceWhere, resolveClientPortalScope, visibleClientInvoiceWhere } from "../lib/clientPortalScope";
import { requirePermission } from "../middleware/requireRole";

const router = Router();

// ── Multer setup ───────────────────────────────────────────────────────────────
const clientUploadDir = path.resolve(config.storagePath, "client-portal");
const galeriDir = path.join(clientUploadDir, "galeri");
const dokumenDir = path.join(clientUploadDir, "dokumen");
const aktivitasDir = path.join(clientUploadDir, "aktivitas");
for (const dir of [clientUploadDir, galeriDir, dokumenDir, aktivitasDir]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function makeStorage(dest: string) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, dest),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      const base = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, "_");
      cb(null, `${Date.now()}_${base}${ext}`);
    },
  });
}

const IMAGE_MIME = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const DOC_MIME = [
  "image/jpeg", "image/png", "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

const galeriUpload = multer({
  storage: makeStorage(galeriDir),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (IMAGE_MIME.includes(file.mimetype)) cb(null, true);
    else cb(new Error("Hanya file gambar (JPG, PNG, WEBP, GIF) yang diizinkan."));
  },
});

const dokumenUpload = multer({
  storage: makeStorage(dokumenDir),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (DOC_MIME.includes(file.mimetype)) cb(null, true);
    else cb(new Error("Hanya PDF, gambar, dan dokumen Office yang diizinkan."));
  },
});

const aktivitasUpload = multer({
  storage: makeStorage(path.join(clientUploadDir, "aktivitas")),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (IMAGE_MIME.includes(file.mimetype)) cb(null, true);
    else cb(new Error("Hanya file gambar yang diizinkan untuk foto progress."));
  },
});

// ── Helpers ───────────────────────────────────────────────────────────────────
function toNum(v: unknown) { return parseFloat(String(v ?? 0)); }

function isSuperAdmin(req: Request) {
  return req.user?.roles?.some((r: any) => r.role.name === "Super Admin") ?? false;
}

async function _recalcProgress(projectId: bigint) {
  const [total, selesai] = await Promise.all([
    prisma.clientPortalAktivitas.count({ where: { project_id: projectId } }),
    prisma.clientPortalAktivitas.count({ where: { project_id: projectId, status: "Selesai" } }),
  ]);
  const persen = total > 0 ? Math.round((selesai / total) * 100) : 0;
  await prisma.clientPortalProject.update({ where: { id: projectId }, data: { progress_persen: persen } });
}

function progressFromCounts(done: number, total: number) {
  return total > 0 ? Math.round((done / total) * 100) : null;
}

async function getLiveProjectSummary(leadId: bigint | null | undefined) {
  if (!leadId) return null;

  const [sipilProyeks, interiorProyeks] = await Promise.all([
    prisma.proyekBerjalan.findMany({
      where: { lead_id: leadId },
      include: { termins: { include: { tasks: { select: { status: true } } } } },
      orderBy: { updated_at: "desc" },
    }),
    prisma.proyekInterior.findMany({
      where: { lead_id: leadId },
      include: { termins: { include: { tasks: { select: { status: true } } } } },
      orderBy: { updated_at: "desc" },
    }),
  ]);

  const allProjects = [
    ...sipilProyeks.map((p) => ({ ...p, type: "sipil" as const })),
    ...interiorProyeks.map((p) => ({ ...p, type: "interior" as const })),
  ].sort((a, b) => b.updated_at.getTime() - a.updated_at.getTime());

  if (allProjects.length === 0) return null;

  const taskStatuses = allProjects.flatMap((p) => p.termins.flatMap((t) => t.tasks.map((task) => task.status)));
  let progress = progressFromCounts(taskStatuses.filter((status) => status === "Selesai").length, taskStatuses.length);

  if (progress === null) {
    const sipilIds = sipilProyeks.map((p) => p.id);
    const interiorIds = interiorProyeks.map((p) => p.id);
    const [checklistSipilTotal, checklistSipilDone, checklistInteriorTotal, checklistInteriorDone] = await Promise.all([
      sipilIds.length ? prisma.checklistSipil.count({ where: { proyek_id: { in: sipilIds } } }) : 0,
      sipilIds.length ? prisma.checklistSipil.count({ where: { proyek_id: { in: sipilIds }, is_checked: true } }) : 0,
      interiorIds.length ? prisma.checklistInterior.count({ where: { proyek_id: { in: interiorIds } } }) : 0,
      interiorIds.length ? prisma.checklistInterior.count({ where: { proyek_id: { in: interiorIds }, is_checked: true } }) : 0,
    ]);
    progress = progressFromCounts(checklistSipilDone + checklistInteriorDone, checklistSipilTotal + checklistInteriorTotal);
  }

  const primary = allProjects[0];
  return {
    nama_proyek: primary.nama_proyek,
    alamat: primary.lokasi,
    tanggal_mulai: primary.tanggal_mulai,
    tanggal_selesai: primary.tanggal_selesai,
    progress_persen: progress,
    status_proyek: progress !== null && progress >= 100 ? "Selesai" : "Berjalan",
  };
}

async function projectDetail(p: any, includeConnections = true) {
  const live = await getLiveProjectSummary(p.lead_id);
  const scope = includeConnections ? await resolveClientPortalScope(p) : null;
  const [invoiceCount, paidInvoiceCount] = scope
    ? await Promise.all([
        prisma.invoice.count({ where: visibleClientInvoiceWhere(scope) }),
        prisma.invoice.count({ where: paidClientInvoiceWhere(scope) }),
      ])
    : [0, 0];
  const admProject = scope?.admProject ?? null;
  return {
    id: p.id,
    lead_id: p.lead_id,
    adm_finance_project_id: admProject?.id ?? p.adm_finance_project_id,
    nama_proyek: live?.nama_proyek ?? p.nama_proyek,
    klien: p.klien,
    alamat: live?.alamat ?? p.alamat,
    tanggal_mulai: live?.tanggal_mulai ?? p.tanggal_mulai,
    tanggal_selesai: p.tanggal_selesai ?? live?.tanggal_selesai,
    status_proyek: live?.progress_persen !== null && live?.progress_persen !== undefined && live.progress_persen >= 100 ? "Selesai" : p.status_proyek,
    progress_persen: live?.progress_persen ?? p.progress_persen,
    live_project: live ? {
      nama_proyek: live.nama_proyek,
      alamat: live.alamat,
      tanggal_mulai: live.tanggal_mulai,
      tanggal_selesai: live.tanggal_selesai,
      progress_persen: live.progress_persen,
      status_proyek: live.status_proyek,
    } : null,
    catatan: p.catatan,
    cctv_stb_host: p.cctv_stb_host,
    created_at: p.created_at,
    lead: p.lead ? { id: p.lead.id, nama: p.lead.nama, nomor_telepon: p.lead.nomor_telepon } : null,
    account: p.lead?.client_portal_account
      ? { username: p.lead.client_portal_account.username, is_active: p.lead.client_portal_account.is_active, last_login_at: p.lead.client_portal_account.last_login_at }
      : null,
    portal_url: `${config.clientUrl.replace(/\/+$/, "")}/`,
    connections: scope ? {
      operational_projects: scope.operationalProjects,
      adm_finance_project: admProject ? {
        id: admProject.id,
        nama_proyek: admProject.nama_proyek ?? admProject.lokasi,
        jenis: admProject.jenis,
        status: admProject.status,
      } : null,
      invoices: { total: invoiceCount, lunas: paidInvoiceCount },
    } : undefined,
  };
}

// ── GET /adm-projects-dropdown ────────────────────────────────────────────────
// Daftar AdmFinanceProject untuk dropdown link ke ClientPortalProject
router.get("/adm-projects-dropdown", async (_req: Request, res: Response) => {
  const items = await prisma.admFinanceProject.findMany({
    select: { id: true, nama_proyek: true, klien: true },
    orderBy: { id: "desc" },
  });
  return res.json(items.map((p) => ({ id: p.id, label: p.nama_proyek ?? `Projek #${p.id}`, klien: p.klien })));
});

// ── GET /leads-dropdown ───────────────────────────────────────────────────────
// Leads dengan status "Client" yang belum punya portal project
router.get("/leads-dropdown", async (_req: Request, res: Response) => {
  const leads = await prisma.lead.findMany({
    where: {
      status: "Client",
      client_portal_project: null,
    },
    select: { id: true, nama: true, nomor_telepon: true, jenis: true, alamat: true },
    orderBy: { nama: "asc" },
  });
  const items = await Promise.all(leads.map(async (lead) => {
    const live = await getLiveProjectSummary(lead.id);
    return {
      ...lead,
      proyek: live ? {
        nama_proyek: live.nama_proyek,
        lokasi: live.alamat,
        tanggal_mulai: live.tanggal_mulai,
        tanggal_selesai: live.tanggal_selesai,
      } : null,
    };
  }));
  return res.json(items);
});

// ── GET /projects ─────────────────────────────────────────────────────────────
router.get("/projects", async (_req: Request, res: Response) => {
  const projects = await prisma.clientPortalProject.findMany({
    include: {
      lead: {
        select: {
          id: true, nama: true, nomor_telepon: true,
          client_portal_account: { select: { username: true, is_active: true, last_login_at: true } },
        },
      },
    },
    orderBy: { created_at: "desc" },
  });
  return res.json(await Promise.all(projects.map((project) => projectDetail(project, false))));
});

// ── POST /projects ────────────────────────────────────────────────────────────
router.post("/projects", async (req: Request, res: Response) => {
  const {
    lead_id, adm_finance_project_id, nama_proyek, klien, alamat,
    tanggal_mulai, tanggal_selesai, status_proyek, progress_persen, catatan,
    username, password,
  } = req.body;

  if (!lead_id || !username || !password) {
    res.status(400).json({ detail: "lead_id, username, dan password wajib diisi" });
    return;
  }

  const leadId = BigInt(lead_id);

  // Cek lead exists
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) { res.status(404).json({ detail: "Lead tidak ditemukan" }); return; }
  const [live, scope] = await Promise.all([
    getLiveProjectSummary(leadId),
    resolveClientPortalScope({
      id: BigInt(0),
      lead_id: leadId,
      adm_finance_project_id: adm_finance_project_id ? BigInt(adm_finance_project_id) : null,
    }),
  ]);

  // Cek belum ada project/account untuk lead ini
  const existing = await prisma.clientPortalProject.findUnique({ where: { lead_id: leadId } });
  if (existing) { res.status(400).json({ detail: "Lead ini sudah memiliki portal project" }); return; }

  const existingAccount = await prisma.clientPortalAccount.findUnique({ where: { username } });
  if (existingAccount) { res.status(400).json({ detail: "Username sudah digunakan" }); return; }

  const createdById = req.user?.id ?? null;

  // Buat project + account dalam satu transaksi
  const [project] = await prisma.$transaction([
    prisma.clientPortalProject.create({
      data: {
        lead_id: leadId,
        adm_finance_project_id: adm_finance_project_id ? BigInt(adm_finance_project_id) : scope.admProject?.id ?? null,
        nama_proyek: nama_proyek || live?.nama_proyek || lead.nama,
        klien: klien ?? lead.nama,
        alamat: alamat ?? live?.alamat ?? lead.alamat ?? null,
        tanggal_mulai: tanggal_mulai ? new Date(tanggal_mulai) : live?.tanggal_mulai ?? null,
        tanggal_selesai: tanggal_selesai ? new Date(tanggal_selesai) : live?.tanggal_selesai ?? null,
        status_proyek: status_proyek ?? live?.status_proyek ?? "Berjalan",
        progress_persen: progress_persen ?? live?.progress_persen ?? 0,
        catatan: catatan ?? null,
        created_by: createdById,
      },
    }),
    prisma.clientPortalAccount.create({
      data: {
        lead_id: leadId,
        username,
        password: hashPassword(password),
        is_active: true,
      },
    }),
  ]);

  return res.status(201).json({ id: project.id, message: "Portal project dan akun berhasil dibuat" });
});

// ── GET /projects/:id ─────────────────────────────────────────────────────────
router.get("/projects/:id", async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const project = await prisma.clientPortalProject.findUnique({
    where: { id },
    include: {
      lead: {
        select: {
          id: true, nama: true, nomor_telepon: true,
          client_portal_account: { select: { username: true, is_active: true, last_login_at: true } },
        },
      },
    },
  });
  if (!project) { res.status(404).json({ detail: "Project tidak ditemukan" }); return; }
  return res.json(await projectDetail(project));
});

// ── PATCH /projects/:id ───────────────────────────────────────────────────────
router.patch("/projects/:id", async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const {
    nama_proyek, klien, alamat, tanggal_mulai, tanggal_selesai,
    status_proyek, progress_persen, catatan, adm_finance_project_id,
    cctv_stb_host,
  } = req.body;

  const project = await prisma.clientPortalProject.update({
    where: { id },
    data: {
      ...(nama_proyek !== undefined && { nama_proyek }),
      ...(klien !== undefined && { klien }),
      ...(alamat !== undefined && { alamat }),
      ...(tanggal_mulai !== undefined && { tanggal_mulai: tanggal_mulai ? new Date(tanggal_mulai) : null }),
      ...(tanggal_selesai !== undefined && { tanggal_selesai: tanggal_selesai ? new Date(tanggal_selesai) : null }),
      ...(status_proyek !== undefined && { status_proyek }),
      ...(progress_persen !== undefined && { progress_persen: parseInt(progress_persen) }),
      ...(catatan !== undefined && { catatan }),
      ...(adm_finance_project_id !== undefined && { adm_finance_project_id: adm_finance_project_id ? BigInt(adm_finance_project_id) : null }),
      // Hostname/IP Tailscale STB CCTV proyek ini — kosongkan (null) kalau belum ada STB terpasang.
      ...(cctv_stb_host !== undefined && { cctv_stb_host: cctv_stb_host || null }),
    },
  });
  return res.json({ id: project.id, message: "Project berhasil diupdate" });
});

// ── PATCH /projects/:id/account ───────────────────────────────────────────────
router.patch("/projects/:id/account", async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const { password, is_active } = req.body;

  const project = await prisma.clientPortalProject.findUnique({ where: { id } });
  if (!project) { res.status(404).json({ detail: "Project tidak ditemukan" }); return; }

  const account = await prisma.clientPortalAccount.findUnique({ where: { lead_id: project.lead_id } });
  if (!account) { res.status(404).json({ detail: "Akun tidak ditemukan" }); return; }

  await prisma.clientPortalAccount.update({
    where: { id: account.id },
    data: {
      ...(password && { password: hashPassword(password) }),
      ...(is_active !== undefined && { is_active: Boolean(is_active) }),
    },
  });
  return res.json({ message: "Akun berhasil diupdate" });
});

// ── DELETE /projects/:id (Super Admin only) ───────────────────────────────────
router.delete("/projects/:id", async (req: Request, res: Response) => {
  if (!isSuperAdmin(req)) {
    res.status(403).json({ detail: "Hanya Super Admin yang dapat menghapus data klien" });
    return;
  }
  const id = BigInt(req.params.id);
  const project = await prisma.clientPortalProject.findUnique({
    where: { id },
    include: { lead: { select: { id: true } } },
  });
  if (!project) { res.status(404).json({ detail: "Project tidak ditemukan" }); return; }

  // Hapus file-file galeri & dokumen fisik
  const [galeris, dokumens, aktivitas] = await Promise.all([
    prisma.clientPortalGaleri.findMany({ where: { project_id: id } }),
    prisma.clientPortalDokumen.findMany({ where: { project_id: id } }),
    prisma.clientPortalAktivitas.findMany({ where: { project_id: id } }),
  ]);
  for (const g of galeris) { if (g.file_path && fs.existsSync(g.file_path)) fs.unlinkSync(g.file_path); }
  for (const d of dokumens) { if (d.file_path && fs.existsSync(d.file_path)) fs.unlinkSync(d.file_path); }
  for (const a of aktivitas) { if ((a as any).foto_progress && fs.existsSync((a as any).foto_progress)) fs.unlinkSync((a as any).foto_progress); }

  // Hapus akun portal (berdasarkan lead_id)
  await prisma.clientPortalAccount.deleteMany({ where: { lead_id: project.lead_id } });
  // Hapus project (cascade deletes terkait)
  await prisma.clientPortalProject.delete({ where: { id } });
  return res.json({ message: "Data klien berhasil dihapus" });
});

// ── PAYMENTS ──────────────────────────────────────────────────────────────────

router.get("/projects/:id/payments", async (req: Request, res: Response) => {
  const projectId = BigInt(req.params.id);
  const payments = await prisma.clientPortalPayment.findMany({
    where: { project_id: projectId },
    orderBy: { termin_ke: "asc" },
  });
  return res.json(payments.map((p) => ({ ...p, tagihan: toNum(p.tagihan), retensi: toNum(p.retensi) })));
});

router.post("/projects/:id/payments", async (req: Request, res: Response) => {
  const projectId = BigInt(req.params.id);
  const { termin_ke, nama_termin, tagihan, retensi, status, jatuh_tempo, tanggal_bayar, catatan } = req.body;
  if (!termin_ke || !nama_termin) {
    res.status(400).json({ detail: "termin_ke dan nama_termin wajib diisi" }); return;
  }
  const payment = await prisma.clientPortalPayment.create({
    data: {
      project_id: projectId,
      termin_ke: parseInt(termin_ke),
      nama_termin,
      tagihan: tagihan ?? 0,
      retensi: retensi ?? 0,
      status: status ?? "Belum Dibayar",
      jatuh_tempo: jatuh_tempo ? new Date(jatuh_tempo) : null,
      tanggal_bayar: tanggal_bayar ? new Date(tanggal_bayar) : null,
      catatan: catatan ?? null,
    },
  });
  return res.status(201).json({ id: payment.id, message: "Payment berhasil ditambahkan" });
});

router.patch("/projects/:id/payments/:pid", async (req: Request, res: Response) => {
  const pid = BigInt(req.params.pid);
  const { termin_ke, nama_termin, tagihan, retensi, status, jatuh_tempo, tanggal_bayar, catatan } = req.body;
  const payment = await prisma.clientPortalPayment.update({
    where: { id: pid },
    data: {
      ...(termin_ke !== undefined && { termin_ke: parseInt(termin_ke) }),
      ...(nama_termin !== undefined && { nama_termin }),
      ...(tagihan !== undefined && { tagihan }),
      ...(retensi !== undefined && { retensi }),
      ...(status !== undefined && { status }),
      ...(jatuh_tempo !== undefined && { jatuh_tempo: jatuh_tempo ? new Date(jatuh_tempo) : null }),
      ...(tanggal_bayar !== undefined && { tanggal_bayar: tanggal_bayar ? new Date(tanggal_bayar) : null }),
      ...(catatan !== undefined && { catatan }),
    },
  });
  return res.json({ id: payment.id, message: "Payment berhasil diupdate" });
});

router.delete("/projects/:id/payments/:pid", async (req: Request, res: Response) => {
  const pid = BigInt(req.params.pid);
  await prisma.clientPortalPayment.delete({ where: { id: pid } });
  return res.json({ message: "Payment berhasil dihapus" });
});

// ── GALERI ────────────────────────────────────────────────────────────────────

router.get("/projects/:id/galeri", async (req: Request, res: Response) => {
  const projectId = BigInt(req.params.id);
  const items = await prisma.clientPortalGaleri.findMany({
    where: { project_id: projectId },
    orderBy: { tanggal_foto: "desc" },
  });
  return res.json(items.map((g) => ({
    ...g,
    file_url: g.file_path ? `/storage/client-portal/galeri/${path.basename(g.file_path)}` : null,
  })));
});

router.post("/projects/:id/galeri", galeriUpload.array("foto", 20), async (req: Request, res: Response) => {
  const projectId = BigInt(req.params.id);
  const { judul, deskripsi, tanggal_foto } = req.body;
  const files = req.files as Express.Multer.File[] | undefined;
  if (!files || files.length === 0) { res.status(400).json({ detail: "File foto wajib diupload" }); return; }

  const created = await Promise.all(files.map((file) =>
    prisma.clientPortalGaleri.create({
      data: {
        project_id: projectId,
        judul: judul ?? null,
        deskripsi: deskripsi ?? null,
        file_path: file.path,
        tanggal_foto: tanggal_foto ? new Date(tanggal_foto) : new Date(),
        created_by: req.user?.id ?? null,
      },
    })
  ));
  return res.status(201).json({ ids: created.map((g) => g.id), message: `${created.length} foto berhasil diupload` });
});

router.delete("/projects/:id/galeri/:gid", async (req: Request, res: Response) => {
  const gid = BigInt(req.params.gid);
  const galeri = await prisma.clientPortalGaleri.findUnique({ where: { id: gid } });
  if (!galeri) { res.status(404).json({ detail: "Foto tidak ditemukan" }); return; }
  if (galeri.file_path && fs.existsSync(galeri.file_path)) fs.unlinkSync(galeri.file_path);
  await prisma.clientPortalGaleri.delete({ where: { id: gid } });
  return res.json({ message: "Foto berhasil dihapus" });
});

// ── DOKUMEN ───────────────────────────────────────────────────────────────────

router.get("/projects/:id/dokumen", async (req: Request, res: Response) => {
  const projectId = BigInt(req.params.id);
  const items = await prisma.clientPortalDokumen.findMany({
    where: { project_id: projectId },
    orderBy: { tanggal_upload: "desc" },
  });
  return res.json(items.map((d) => ({
    ...d,
    folder_name: d.folder_name ?? null,
    file_url: d.file_path ? `/storage/client-portal/dokumen/${path.basename(d.file_path)}` : null,
  })));
});

router.post("/projects/:id/dokumen", dokumenUpload.array("file", 20), async (req: Request, res: Response) => {
  const projectId = BigInt(req.params.id);
  const { nama_file, deskripsi, kategori, folder_name, tanggal_upload } = req.body;
  const files = req.files as Express.Multer.File[] | undefined;
  if (!files || files.length === 0) { res.status(400).json({ detail: "File wajib diupload" }); return; }

  const created = await Promise.all(files.map((file) =>
    prisma.clientPortalDokumen.create({
      data: {
        project_id: projectId,
        nama_file: files.length === 1 ? (nama_file ?? file.originalname) : file.originalname,
        folder_name: folder_name ?? null,
        deskripsi: deskripsi ?? null,
        kategori: kategori ?? "Umum",
        file_path: file.path,
        file_type: path.extname(file.originalname).replace(".", ""),
        tanggal_upload: tanggal_upload ? new Date(tanggal_upload) : new Date(),
        created_by: req.user?.id ?? null,
      },
    })
  ));
  return res.status(201).json({ ids: created.map((d) => d.id), message: `${created.length} dokumen berhasil diupload` });
});

router.delete("/projects/:id/dokumen/:did", async (req: Request, res: Response) => {
  const did = BigInt(req.params.did);
  const dok = await prisma.clientPortalDokumen.findUnique({ where: { id: did } });
  if (!dok) { res.status(404).json({ detail: "Dokumen tidak ditemukan" }); return; }
  if (dok.file_path && fs.existsSync(dok.file_path)) fs.unlinkSync(dok.file_path);
  await prisma.clientPortalDokumen.delete({ where: { id: did } });
  return res.json({ message: "Dokumen berhasil dihapus" });
});

// ── AKTIVITAS ─────────────────────────────────────────────────────────────────

router.get("/projects/:id/aktivitas", async (req: Request, res: Response) => {
  const projectId = BigInt(req.params.id);
  const items = await prisma.clientPortalAktivitas.findMany({
    where: { project_id: projectId },
    orderBy: [{ tanggal_mulai: "desc" }, { tanggal: "desc" }],
  });
  return res.json(items.map((a) => ({
    ...a,
    foto_url: a.foto_progress ? `/storage/client-portal/aktivitas/${path.basename(a.foto_progress)}` : null,
  })));
});

router.post("/projects/:id/aktivitas", aktivitasUpload.single("foto_progress"), async (req: Request, res: Response) => {
  const projectId = BigInt(req.params.id);
  const { judul, deskripsi, status, tanggal_mulai, tanggal_selesai } = req.body;
  if (!judul) { res.status(400).json({ detail: "judul wajib diisi" }); return; }
  const mulai = tanggal_mulai ? new Date(tanggal_mulai) : null;
  const item = await prisma.clientPortalAktivitas.create({
    data: {
      project_id: projectId,
      tanggal: mulai ?? new Date(),
      tanggal_mulai: mulai,
      tanggal_selesai: tanggal_selesai ? new Date(tanggal_selesai) : null,
      judul,
      deskripsi: deskripsi ?? null,
      status: status ?? "Dalam Proses",
      foto_progress: req.file?.path ?? null,
      created_by: req.user?.id ?? null,
    },
  });
  // Auto-update project progress
  await _recalcProgress(projectId);
  return res.status(201).json({ id: item.id, message: "Aktivitas berhasil ditambahkan" });
});

router.patch("/projects/:id/aktivitas/:aid", aktivitasUpload.single("foto_progress"), async (req: Request, res: Response) => {
  const aid = BigInt(req.params.aid);
  const projectId = BigInt(req.params.id);
  const { judul, deskripsi, status, tanggal_mulai, tanggal_selesai } = req.body;
  const item = await prisma.clientPortalAktivitas.update({
    where: { id: aid },
    data: {
      ...(tanggal_mulai !== undefined && { tanggal_mulai: tanggal_mulai ? new Date(tanggal_mulai) : null, tanggal: tanggal_mulai ? new Date(tanggal_mulai) : undefined }),
      ...(tanggal_selesai !== undefined && { tanggal_selesai: tanggal_selesai ? new Date(tanggal_selesai) : null }),
      ...(judul !== undefined && { judul }),
      ...(deskripsi !== undefined && { deskripsi }),
      ...(status !== undefined && { status }),
      ...(req.file && { foto_progress: req.file.path }),
    },
  });
  // Auto-update project progress
  await _recalcProgress(projectId);
  return res.json({ id: item.id, message: "Aktivitas berhasil diupdate" });
});

router.delete("/projects/:id/aktivitas/:aid", async (req: Request, res: Response) => {
  const aid = BigInt(req.params.aid);
  const projectId = BigInt(req.params.id);
  const item = await prisma.clientPortalAktivitas.findUnique({ where: { id: aid } });
  if (item?.foto_progress && fs.existsSync(item.foto_progress)) fs.unlinkSync(item.foto_progress);
  await prisma.clientPortalAktivitas.delete({ where: { id: aid } });
  await _recalcProgress(projectId);
  return res.json({ message: "Aktivitas berhasil dihapus" });
});

// ── GANTT ─────────────────────────────────────────────────────────────────────

router.get("/projects/:id/gantt", async (req: Request, res: Response) => {
  const projectId = BigInt(req.params.id);
  const items = await prisma.clientPortalGanttItem.findMany({
    where: { project_id: projectId },
    orderBy: { urutan: "asc" },
  });
  return res.json(items);
});

router.post("/projects/:id/gantt", async (req: Request, res: Response) => {
  const projectId = BigInt(req.params.id);
  const { nama_pekerjaan, tanggal_mulai, tanggal_selesai, status, urutan } = req.body;
  if (!nama_pekerjaan) { res.status(400).json({ detail: "nama_pekerjaan wajib diisi" }); return; }
  const item = await prisma.clientPortalGanttItem.create({
    data: {
      project_id: projectId,
      nama_pekerjaan,
      tanggal_mulai: tanggal_mulai ? new Date(tanggal_mulai) : null,
      tanggal_selesai: tanggal_selesai ? new Date(tanggal_selesai) : null,
      status: status ?? "Dalam Proses",
      urutan: urutan ?? 0,
    },
  });
  return res.status(201).json({ id: item.id, message: "Item Gantt berhasil ditambahkan" });
});

router.patch("/projects/:id/gantt/:gid", async (req: Request, res: Response) => {
  const gid = BigInt(req.params.gid);
  const { nama_pekerjaan, tanggal_mulai, tanggal_selesai, status, urutan } = req.body;
  const item = await prisma.clientPortalGanttItem.update({
    where: { id: gid },
    data: {
      ...(nama_pekerjaan !== undefined && { nama_pekerjaan }),
      ...(tanggal_mulai !== undefined && { tanggal_mulai: tanggal_mulai ? new Date(tanggal_mulai) : null }),
      ...(tanggal_selesai !== undefined && { tanggal_selesai: tanggal_selesai ? new Date(tanggal_selesai) : null }),
      ...(status !== undefined && { status }),
      ...(urutan !== undefined && { urutan: parseInt(urutan) }),
    },
  });
  return res.json({ id: item.id, message: "Item Gantt berhasil diupdate" });
});

router.delete("/projects/:id/gantt/:gid", async (req: Request, res: Response) => {
  const gid = BigInt(req.params.gid);
  await prisma.clientPortalGanttItem.delete({ where: { id: gid } });
  return res.json({ message: "Item Gantt berhasil dihapus" });
});

// ── KONTAK ────────────────────────────────────────────────────────────────────

router.get("/projects/:id/kontak", async (req: Request, res: Response) => {
  const projectId = BigInt(req.params.id);
  const items = await prisma.clientPortalKontak.findMany({
    where: { project_id: projectId },
    orderBy: { urutan: "asc" },
  });
  return res.json(items);
});

router.post("/projects/:id/kontak", async (req: Request, res: Response) => {
  const projectId = BigInt(req.params.id);
  const { role, nama, telepon, whatsapp, email, urutan } = req.body;
  if (!role || !nama) { res.status(400).json({ detail: "role dan nama wajib diisi" }); return; }
  const item = await prisma.clientPortalKontak.create({
    data: {
      project_id: projectId,
      role, nama,
      telepon: telepon ?? null,
      whatsapp: whatsapp ?? null,
      email: email ?? null,
      urutan: urutan ?? 0,
    },
  });
  return res.status(201).json({ id: item.id, message: "Kontak berhasil ditambahkan" });
});

router.patch("/projects/:id/kontak/:kid", async (req: Request, res: Response) => {
  const kid = BigInt(req.params.kid);
  const { role, nama, telepon, whatsapp, email, urutan } = req.body;
  const item = await prisma.clientPortalKontak.update({
    where: { id: kid },
    data: {
      ...(role !== undefined && { role }),
      ...(nama !== undefined && { nama }),
      ...(telepon !== undefined && { telepon }),
      ...(whatsapp !== undefined && { whatsapp }),
      ...(email !== undefined && { email }),
      ...(urutan !== undefined && { urutan: parseInt(urutan) }),
    },
  });
  return res.json({ id: item.id, message: "Kontak berhasil diupdate" });
});

router.delete("/projects/:id/kontak/:kid", async (req: Request, res: Response) => {
  const kid = BigInt(req.params.kid);
  await prisma.clientPortalKontak.delete({ where: { id: kid } });
  return res.json({ message: "Kontak berhasil dihapus" });
});

// ── INVOICES dari Finance (hanya yg sudah ditandatangani keduanya) ────────────

router.get("/projects/:id/invoices", async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const project = await prisma.clientPortalProject.findUnique({
    where: { id },
    include: { lead: { select: { id: true } } },
  });
  if (!project?.lead_id) { return res.json([]); }

  const invoices = await prisma.invoice.findMany({
    where: {
      lead_id: project.lead_id,
      client_portal_project_id: id,
      status: { in: ["Terbit", "Lunas"] },
    },
    orderBy: { created_at: "desc" },
  });

  return res.json(invoices.map((inv) => ({
    id: inv.id,
    invoice_number: inv.invoice_number,
    status: inv.status,
    grand_total: toNum(inv.grand_total),
    tanggal: inv.tanggal,
    created_at: inv.created_at,
    head_finance_at: inv.head_finance_at,
    admin_finance_at: inv.admin_finance_at,
    is_assigned: inv.client_portal_project_id !== null,
  })));
});

// ── KEHADIRAN TUKANG (dari AbsenTukang via adm_finance_project_id) ────────────

router.get("/projects/:id/kehadiran", async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const project = await prisma.clientPortalProject.findUnique({ where: { id } });
  if (!project) {
    return res.json([]);
  }
  const scope = await resolveClientPortalScope(project);
  const admProjectId = scope.admProject?.id;
  if (!admProjectId) return res.json([]);

  const { tanggal_mulai, tanggal_selesai } = req.query;
  const absen = await prisma.absenTukang.findMany({
    where: {
      adm_finance_project_id: admProjectId,
      ...(tanggal_mulai && tanggal_selesai && {
        tanggal: { gte: new Date(tanggal_mulai as string), lte: new Date(tanggal_selesai as string) },
      }),
    },
    include: { items: true },
    orderBy: { tanggal: "desc" },
  });

  return res.json(absen.map((a) => ({
    id: a.id,
    tanggal: a.tanggal,
    keterangan: a.keterangan,
    items: a.items.map((item) => ({
      id: item.id,
      tukang_name: item.tukang_name,
      hadir: item.hadir,
      keterangan: item.keterangan,
    })),
  })));
});

// ── INVOICE ASSIGN ke Client Portal ──────────────────────────────────────────
// GET /projects/:id/assignable-invoices — daftar invoice Terbit/Lunas dari lead yang bisa di-assign
router.get("/projects/:id/assignable-invoices", async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const project = await prisma.clientPortalProject.findUnique({ where: { id } });
  if (!project) return res.status(404).json({ detail: "Project tidak ditemukan" });

  const invoices = await prisma.invoice.findMany({
    where: {
      lead_id: project.lead_id,
      status: { in: ["Terbit", "Lunas"] },
    },
    orderBy: { created_at: "desc" },
  });
  return res.json(invoices.map((inv) => ({
    id: inv.id,
    invoice_number: inv.invoice_number,
    grand_total: toNum(inv.grand_total),
    status: inv.status,
    tanggal: inv.tanggal,
    is_assigned: inv.client_portal_project_id === id,
  })));
});

// POST /projects/:id/invoices/:invId/assign
router.post("/projects/:id/invoices/:invId/assign", async (req: Request, res: Response) => {
  const projectId = BigInt(req.params.id);
  const invId = BigInt(req.params.invId);
  const project = await prisma.clientPortalProject.findUnique({ where: { id: projectId }, select: { lead_id: true } });
  if (!project) return res.status(404).json({ detail: "Project tidak ditemukan" });
  const invoice = await prisma.invoice.findFirst({
    where: { id: invId, lead_id: project.lead_id, status: { in: ["Terbit", "Lunas"] } },
  });
  if (!invoice) return res.status(404).json({ detail: "Invoice Terbit/Lunas untuk project ini tidak ditemukan" });

  await prisma.invoice.update({
    where: { id: invId },
    data: { client_portal_project_id: projectId },
  });
  return res.json({ message: "Invoice berhasil di-assign ke portal klien" });
});

// DELETE /projects/:id/invoices/:invId/assign
router.delete("/projects/:id/invoices/:invId/assign", async (req: Request, res: Response) => {
  const invId = BigInt(req.params.invId);
  await prisma.invoice.update({
    where: { id: invId },
    data: { client_portal_project_id: null },
  });
  return res.json({ message: "Invoice berhasil di-unassign dari portal klien" });
});

// ── CCTV STREAMS ──────────────────────────────────────────────────────────────
// MediaMTX berjalan di STB edge server per proyek (lihat ClientPortalProject.cctv_stb_host),
// bukan di server backend ini. Admin hanya menyimpan konfigurasi; registrasi path ke
// MediaMTX dilakukan lewat tailnet. Lihat lib/mediamtx.ts untuk detail arsitekturnya.
import { registerPath, replacePath, removePath, adminProxyHlsUrl, fetchHlsFile } from "../lib/mediamtx";
import { cameraHostFromRtspUrl, ptzMove, ptzStop, getIrCutFilter, setIrCutFilter } from "../lib/onvif";
import { getStbUsageSince, getLastStbReportAt } from "../lib/stbUsage";

router.get("/projects/:id/cctv", requirePermission("client", "view"), async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const streams = await (prisma as any).clientPortalCctvStream.findMany({
    where: { project_id: id },
    orderBy: { urutan: "asc" },
  });
  return res.json(streams.map((s: any) => ({
    id: s.id,
    nama: s.nama,
    stream_url: s.stream_url,
    stream_type: s.stream_type,
    stream_path: s.stream_path,
    hls_url: s.stream_path ? adminProxyHlsUrl(id, s.id) : null,
    is_active: s.is_active,
    urutan: s.urutan,
  })));
});

router.post("/projects/:id/cctv", requirePermission("client", "manage"), async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const { nama, stream_url, stream_type, is_active, urutan } = req.body;
  if (!nama || !stream_url) return res.status(400).json({ detail: "nama dan stream_url wajib diisi" });
  if (stream_type === "rtsp" && !stream_url.startsWith("rtsp://")) {
    return res.status(400).json({ detail: "RTSP URL harus diawali rtsp://" });
  }

  const project = await prisma.clientPortalProject.findUnique({ where: { id }, select: { cctv_stb_host: true } });
  if (!project) return res.status(404).json({ detail: "Project tidak ditemukan" });
  if (stream_type === "rtsp" && !project.cctv_stb_host) {
    return res.status(400).json({
      detail: "Set alamat Tailscale STB proyek ini dulu (field cctv_stb_host) sebelum menambah kamera RTSP.",
    });
  }

  let streamPath: string | undefined;
  if (stream_type === "rtsp") {
    streamPath = `cam_${id}_${Date.now()}`;
  }

  const stream = await (prisma as any).clientPortalCctvStream.create({
    data: {
      project_id: id,
      nama,
      stream_url,
      stream_type: stream_type ?? "youtube",
      stream_path: streamPath ?? null,
      is_active: is_active !== false,
      urutan: urutan ?? 0,
    },
  });

  if (streamPath) {
    try {
      await registerPath(project.cctv_stb_host, streamPath, stream_url);
    } catch (err) {
      console.warn("[MediaMTX] registerPath failed (STB mungkin belum online):", (err as Error).message);
    }
  }

  return res.status(201).json({
    id: stream.id,
    stream_path: streamPath ?? null,
    hls_url: streamPath ? adminProxyHlsUrl(id, stream.id) : null,
    message: "CCTV stream berhasil ditambahkan",
  });
});

router.patch("/projects/:id/cctv/:sid", requirePermission("client", "manage"), async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const sid = BigInt(req.params.sid);
  const { nama, stream_url, stream_type, is_active, urutan } = req.body;

  // Pastikan stream ini benar milik proyek :id di URL, bukan milik proyek lain.
  const existing = await (prisma as any).clientPortalCctvStream.findFirst({ where: { id: sid, project_id: id } });
  if (!existing) return res.status(404).json({ detail: "Stream tidak ditemukan" });

  const stream = await (prisma as any).clientPortalCctvStream.update({
    where: { id: sid },
    data: {
      ...(nama !== undefined && { nama }),
      ...(stream_url !== undefined && { stream_url }),
      ...(stream_type !== undefined && { stream_type }),
      ...(is_active !== undefined && { is_active }),
      ...(urutan !== undefined && { urutan }),
    },
  });

  // URL RTSP berubah pada stream yang sudah punya path di MediaMTX → replace, bukan add
  // (add gagal karena path sudah ada — ini bug lama yang membuat update RTSP tak pernah berlaku).
  if (stream_url !== undefined && stream.stream_path && stream_url !== existing.stream_url) {
    try {
      const project = await prisma.clientPortalProject.findUnique({ where: { id }, select: { cctv_stb_host: true } });
      await replacePath(project?.cctv_stb_host, stream.stream_path, stream_url);
    } catch (err) {
      console.warn("[MediaMTX] replacePath failed:", (err as Error).message);
    }
  }

  return res.json({ id: stream.id, message: "CCTV stream berhasil diupdate" });
});

router.delete("/projects/:id/cctv/:sid", requirePermission("client", "manage"), async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const sid = BigInt(req.params.sid);
  const existing = await (prisma as any).clientPortalCctvStream.findFirst({ where: { id: sid, project_id: id } });
  if (!existing) return res.status(404).json({ detail: "Stream tidak ditemukan" });
  await (prisma as any).clientPortalCctvStream.delete({ where: { id: sid } });
  if (existing.stream_path) {
    try {
      const project = await prisma.clientPortalProject.findUnique({ where: { id }, select: { cctv_stb_host: true } });
      await removePath(project?.cctv_stb_host, existing.stream_path);
    } catch (err) {
      console.warn("[MediaMTX] removePath failed:", (err as Error).message);
    }
  }
  return res.json({ message: "CCTV stream berhasil dihapus" });
});

// ── PTZ & IR CUT FILTER (ONVIF) ─────────────────────────────────────────────────
// Berbeda dari jalur video (proxy lewat MediaMTX di STB): backend menghubungi IP LAN
// kamera LANGSUNG lewat subnet route Tailscale yang di-advertise STB (`tailscale up
// --advertise-routes=<subnet LAN kamera>`, di-approve di admin console Tailscale).
// Lihat lib/onvif.ts. Kamera harus di subnet yang sama dengan yang di-advertise STB.
async function getCctvCameraHost(id: bigint, sid: bigint) {
  const stream = await (prisma as any).clientPortalCctvStream.findFirst({
    where: { id: sid, project_id: id, stream_type: "rtsp" },
  });
  if (!stream) return null;
  return cameraHostFromRtspUrl(stream.stream_url);
}

router.post("/projects/:id/cctv/:sid/ptz", requirePermission("client", "manage"), async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const sid = BigInt(req.params.sid);
  const { pan, tilt } = req.body;
  const host = await getCctvCameraHost(id, sid);
  if (!host) return res.status(404).json({ detail: "Stream RTSP tidak ditemukan" });
  try {
    await ptzMove(host, Number(pan) || 0, Number(tilt) || 0);
    return res.json({ message: "ok" });
  } catch (err) {
    return res.status(502).json({ detail: `Gagal mengirim perintah PTZ: ${(err as Error).message}` });
  }
});

router.post("/projects/:id/cctv/:sid/ptz/stop", requirePermission("client", "manage"), async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const sid = BigInt(req.params.sid);
  const host = await getCctvCameraHost(id, sid);
  if (!host) return res.status(404).json({ detail: "Stream RTSP tidak ditemukan" });
  try {
    await ptzStop(host);
    return res.json({ message: "ok" });
  } catch (err) {
    return res.status(502).json({ detail: `Gagal menghentikan PTZ: ${(err as Error).message}` });
  }
});

router.get("/projects/:id/cctv/:sid/ir", requirePermission("client", "view"), async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const sid = BigInt(req.params.sid);
  const host = await getCctvCameraHost(id, sid);
  if (!host) return res.status(404).json({ detail: "Stream RTSP tidak ditemukan" });
  try {
    const mode = await getIrCutFilter(host);
    return res.json({ mode });
  } catch (err) {
    return res.status(502).json({ detail: `Gagal membaca mode IR: ${(err as Error).message}` });
  }
});

router.post("/projects/:id/cctv/:sid/ir", requirePermission("client", "manage"), async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const sid = BigInt(req.params.sid);
  const { mode } = req.body;
  if (!["ON", "OFF", "AUTO"].includes(mode)) return res.status(400).json({ detail: "mode harus ON, OFF, atau AUTO" });
  const host = await getCctvCameraHost(id, sid);
  if (!host) return res.status(404).json({ detail: "Stream RTSP tidak ditemukan" });
  try {
    await setIrCutFilter(host, mode);
    return res.json({ message: "ok" });
  } catch (err) {
    return res.status(502).json({ detail: `Gagal mengubah mode IR: ${(err as Error).message}` });
  }
});

// ── PEMAKAIAN DATA STB (estimasi, bukan angka resmi provider SIM) ──────────────
// Endpoint PUBLIK untuk cron STB melapor (POST /stb-usage-report, auth pakai
// stbReportSecret) ada di routes/stbUsageReport.ts — TIDAK di file ini, karena
// router "client" di-mount dengan middleware `authenticate` (wajib JWT admin)
// yang berlaku untuk semua route di file ini, dan STB bukan sesi admin login.

// GET /stb-usage: ringkasan pemakaian data semua proyek yang punya STB — satu halaman
// supaya tidak perlu cek satu-satu per proyek (atau 10 HP/SIM kalau 10 proyek).
router.get("/stb-usage", requirePermission("client", "view"), async (_req: Request, res: Response) => {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const projects = await prisma.clientPortalProject.findMany({
    where: { cctv_stb_host: { not: null } },
    select: { id: true, nama_proyek: true, cctv_stb_host: true },
  });

  const result = await Promise.all(
    projects.map(async (p) => {
      const [today, bulan_ini, lastReportAt] = await Promise.all([
        getStbUsageSince(p.id, startOfToday),
        getStbUsageSince(p.id, startOfMonth),
        getLastStbReportAt(p.id),
      ]);
      return {
        project_id: p.id,
        nama_proyek: p.nama_proyek,
        cctv_stb_host: p.cctv_stb_host,
        today_bytes: today.total_bytes,
        bulan_ini_bytes: bulan_ini.total_bytes,
        last_report_at: lastReportAt,
        online: lastReportAt ? Date.now() - lastReportAt.getTime() < 30 * 60 * 1000 : false,
      };
    })
  );

  return res.json(result);
});

// GET /projects/:id/cctv/:sid/hls/* — proxy preview untuk ADMIN internal (dashboard).
// Browser admin tidak pernah menghubungi STB secara langsung; semua lewat server ini.
router.get("/projects/:id/cctv/:sid/hls/*", requirePermission("client", "view"), async (req: Request, res: Response) => {
  const id = BigInt(req.params.id);
  const sid = BigInt(req.params.sid);
  const subPath = (req.params as Record<string, string>)[0] || "index.m3u8";

  const stream = await (prisma as any).clientPortalCctvStream.findFirst({
    where: { id: sid, project_id: id, stream_type: "rtsp" },
    include: { project: { select: { cctv_stb_host: true } } },
  });
  if (!stream || !stream.stream_path) return res.status(404).json({ detail: "Stream tidak ditemukan" });
  if (!stream.project.cctv_stb_host) return res.status(503).json({ detail: "STB proyek ini belum dikonfigurasi" });

  try {
    const qs = new URLSearchParams(req.query as Record<string, string>).toString();
    const upstream = await fetchHlsFile(stream.project.cctv_stb_host, stream.stream_path, subPath, qs);
    if (!upstream || upstream.status >= 400) return res.status(upstream?.status ?? 502).end();
    res.set("Cache-Control", "no-store");
    if (upstream.contentType) res.set("Content-Type", upstream.contentType);
    res.send(upstream.body);
  } catch (err) {
    console.warn("[MediaMTX] admin proxy fetch failed:", (err as Error).message);
    res.status(502).json({ detail: "Gagal menghubungi STB" });
  }
});

// ── GET /projects/:id/aktivitas-projek ───────────────────────────────────────
// Live data dari ProyekBerjalanTask + ProyekInteriorTask via lead_id.
// Admin melihat tanggal asli (tanpa offset +4 hari seperti di portal klien).
router.get("/projects/:id/aktivitas-projek", async (req: Request, res: Response) => {
  const pid = BigInt(req.params.id);
  const project = await prisma.clientPortalProject.findUnique({ where: { id: pid } });
  if (!project?.lead_id) return res.json([]);

  const leadId = project.lead_id;

  const [sipilProyeks, interiorProyeks] = await Promise.all([
    prisma.proyekBerjalan.findMany({
      where: { lead_id: leadId },
      include: {
        termins: {
          orderBy: { urutan: "asc" },
          include: { tasks: { orderBy: { created_at: "asc" } } },
        },
      },
    }),
    prisma.proyekInterior.findMany({
      where: { lead_id: leadId },
      include: {
        termins: {
          orderBy: { urutan: "asc" },
          include: { tasks: { orderBy: { created_at: "asc" } } },
        },
      },
    }),
  ]);

  const result: any[] = [];

  const [laporanSipil, laporanInterior] = await Promise.all([
    prisma.laporanPicProjek.findMany({ where: { project_type: "sipil", project_id: { in: sipilProyeks.map((p) => p.id) } }, include: { user: { select: { name: true } }, image_files: true, tasks: { orderBy: { id: "asc" } } }, orderBy: { tanggal: "desc" } }),
    prisma.laporanPicProjek.findMany({ where: { project_type: "interior", project_id: { in: interiorProyeks.map((p) => p.id) } }, include: { user: { select: { name: true } }, image_files: true, tasks: { orderBy: { id: "asc" } } }, orderBy: { tanggal: "desc" } }),
  ]);

  for (const p of sipilProyeks) {
    for (const t of p.termins) {
      for (const task of t.tasks) {
        result.push({
          id: `sipil_${task.id}`,
          type: "sipil",
          task_id: Number(task.id),
          proyek_nama: p.nama_proyek,
          termin_nama: t.nama,
          judul: task.nama_pekerjaan,
          tanggal_mulai: task.tanggal_mulai,
          tanggal_selesai: task.tanggal_selesai,
          status: task.status,
        });
      }
    }
  }

  for (const p of interiorProyeks) {
    for (const t of p.termins) {
      for (const task of t.tasks) {
        result.push({
          id: `interior_${task.id}`,
          type: "interior",
          task_id: Number(task.id),
          proyek_nama: p.nama_proyek,
          termin_nama: t.nama,
          judul: task.nama_pekerjaan,
          tanggal_mulai: task.tanggal_mulai,
          tanggal_selesai: task.tanggal_selesai,
          status: task.status,
        });
      }
    }
  }

  for (const report of [...laporanSipil, ...laporanInterior]) {
    const pekerjaanNames = report.tasks.length ? report.tasks.map((task) => task.pekerjaan_nama).filter(Boolean) : [report.pekerjaan_nama].filter(Boolean);
    const pekerjaanLabel = pekerjaanNames.join(", ") || "Laporan Harian PIC";
    result.push({
      id: `laporan_pic_${report.id}`,
      type: report.project_type,
      is_laporan_pic: true,
      report_id: Number(report.id),
      proyek_nama: report.project_nama,
      termin_nama: report.termin_nama,
      pekerjaan_nama: pekerjaanLabel,
      pekerjaan: report.tasks.map((task) => ({ id: String(task.task_id), nama: task.pekerjaan_nama })),
      judul: pekerjaanLabel,
      tanggal: report.tanggal,
      tanggal_mulai: report.tanggal,
      tanggal_selesai: report.tanggal,
      status: "Laporan PIC",
      deskripsi: report.kegiatan,
      kendala: report.kendala,
      pic_nama: report.user?.name ?? "PIC",
      images: report.image_files.map((image) => image.file_path),
    });
  }

  result.sort((a, b) => {
    const done = (s: string) => s === "Selesai";
    if (a.is_laporan_pic !== b.is_laporan_pic) return a.is_laporan_pic ? -1 : 1;
    if (done(a.status) !== done(b.status)) return done(a.status) ? 1 : -1;
    if (!a.tanggal_selesai) return 1;
    if (!b.tanggal_selesai) return -1;
    return new Date(a.tanggal_selesai).getTime() - new Date(b.tanggal_selesai).getTime();
  });

  return res.json(result);
});

// ── PATCH /projects/:id/aktivitas-projek/:type/:taskId ────────────────────────
// Update status/tanggal task langsung di tabel projek sipil/interior.
router.patch("/projects/:id/aktivitas-projek/:type/:taskId", async (req: Request, res: Response) => {
  const { type, taskId } = req.params;
  const { status, tanggal_mulai, tanggal_selesai } = req.body;

  const id = BigInt(taskId);
  const data: Record<string, unknown> = {};
  if (status !== undefined) data.status = status;
  if (tanggal_mulai !== undefined) data.tanggal_mulai = tanggal_mulai ? new Date(tanggal_mulai) : null;
  if (tanggal_selesai !== undefined) data.tanggal_selesai = tanggal_selesai ? new Date(tanggal_selesai) : null;

  if (Object.keys(data).length === 0) {
    res.status(400).json({ detail: "Tidak ada field yang diubah" }); return;
  }

  if (type === "sipil") {
    await prisma.proyekBerjalanTask.update({ where: { id }, data });
  } else if (type === "interior") {
    await prisma.proyekInteriorTask.update({ where: { id }, data });
  } else {
    res.status(400).json({ detail: "Type harus sipil atau interior" }); return;
  }

  return res.json({ ok: true });
});

export default router;
