/**
 * Sidebar navigation definition.
 * Diperbarui sesuai struktur menu baru.
 */

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  permission?: string; // item-level: jika diset, user harus punya permission ini untuk melihat item
  roles?: string[];    // optional item-level role allowlist
  hideForRoles?: string[]; // sembunyikan item untuk role tertentu (mis. ["PIC Project"])
  superAdminOnly?: boolean; // hanya Super Admin yang bisa melihat & akses item ini
  external?: boolean; // link keluar aplikasi — dibuka di tab baru, bukan client-side routing
}

export interface NavGroup {
  title: string;
  color: string;
  roles: string[];        // fallback: role-based check (backward compat)
  permission: string;     // primary: show if user has this permission (e.g. "bd.view")
  alwaysShow?: boolean;   // show to all logged-in users regardless of role/permission
  superAdminOnly?: boolean;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  // Ruang diskusi manajemen. Hanya Super Admin yang dapat membuka dashboard ini.
  {
    title: "Dashboard C-Level",
    color: "#0f766e",
    permission: "c_level.view",
    roles: ["Super Admin"],
    superAdminOnly: true,
    items: [
      { label: "Diskusi & Analisa AI", href: "/c-level", icon: "MessageSquareText", permission: "c_level.ai", superAdminOnly: true },
    ],
  },

  // ── BD ───────────────────────────────────────────────────────────────────────
  // Group: bd.view | Items: bd.dashboard, bd.kanban, bd.meta_ads
  {
    title: "BD",
    color: "#6366f1",
    permission: "bd.view",
    roles: ["BD"],
    items: [
      { label: "Dashboard BD",  href: "/bd/dashboard",  icon: "LayoutDashboard", permission: "bd.dashboard" },
      { label: "Report dan Analytics", href: "/bd/report-analytics", icon: "BarChart2", permission: "bd.view" },
      { label: "Kanban BD",     href: "/bd/kanban",     icon: "Kanban",          permission: "bd.kanban" },
      { label: "Meta Ads",      href: "/bd/meta-ads",   icon: "TrendingUp",      permission: "bd.meta_ads" },
    ],
  },

  // ── Content Creator ───────────────────────────────────────────────────────────
  // Group: content.view | Items: content.dashboard_sosmed, content.social_media, content.timelines, content.laporan_harian
  {
    title: "Content Creator",
    color: "#ec4899",
    permission: "content.view",
    roles: ["Content Creator"],
    items: [
      { label: "Dashboard Sosmed",  href: "/content/dashboard-sosmed", icon: "BarChart2",    permission: "content.dashboard_sosmed" },
      { label: "Sosial Media",      href: "/content/social-media",     icon: "Share2",       permission: "content.social_media" },
      { label: "Timeline Konten",   href: "/content/timelines",        icon: "CalendarDays", permission: "content.timelines" },
      { label: "Laporan Harian",    href: "/content/laporan-harian",   icon: "ClipboardList",permission: "content.laporan_harian" },
    ],
  },

  // ── Database Client ───────────────────────────────────────────────────────────
  // Group: sales_admin.view | Input leads database klien mandiri
  {
    title: "Copy Writer",
    color: "#f97316",
    permission: "copy_writer.view",
    roles: ["Copy Writer"],
    items: [
      { label: "Dashboard Sosmed", href: "/copy-writer/dashboard-sosmed", icon: "BarChart2", permission: "copy_writer.dashboard_sosmed" },
      { label: "Social Media Report", href: "/copy-writer/social-report", icon: "FileSpreadsheet", permission: "copy_writer.social_report" },
      { label: "Timeline Konten", href: "/copy-writer/timelines", icon: "CalendarDays", permission: "copy_writer.timelines" },
      { label: "Laporan Harian", href: "/copy-writer/laporan-harian", icon: "ClipboardList", permission: "copy_writer.laporan_harian" },
      { label: "Analytics by Umami", href: "https://analytics.rubru.id/", icon: "Globe", external: true },
    ],
  },

  // Database Client
  {
    title: "Database Client",
    color: "#0ea5e9",
    permission: "sales_admin.view",
    roles: ["Sales Admin", "Telemarketing"],
    items: [
      { label: "Data Klien", href: "/database-client", icon: "Database", permission: "sales_admin.view" },
    ],
  },

  // ── Sales Admin ───────────────────────────────────────────────────────────────
  // Group: sales_admin.view | Items: sales_admin.kanban, sales_admin.follow_up, sales_admin.kalender, sales_admin.laporan_harian
  {
    title: "Sales Admin",
    color: "#f59e0b",
    permission: "sales_admin.view",
    roles: ["Leads", "Sales Admin"],
    items: [
      { label: "Kanban Admin",     href: "/sales-admin/kanban",         icon: "Kanban",       permission: "sales_admin.kanban" },
      { label: "Follow Up Leads",  href: "/sales-admin/follow-up",      icon: "PhoneCall",    permission: "sales_admin.follow_up" },
      { label: "Kalender Survey",  href: "/sales-admin/kalender-survey",icon: "CalendarDays", permission: "sales_admin.kalender" },
      { label: "Laporan Harian",   href: "/sales-admin/laporan-harian", icon: "ClipboardList",permission: "sales_admin.laporan_harian" },
    ],
  },

  // ── Sales Admin Product dan Mitra ─────────────────────────────────────────────
  // Group: telemarketing.view | Items: telemarketing.kanban, telemarketing.follow_up, telemarketing.kalender, telemarketing.laporan_harian
  {
    title: "Sales Admin Product dan Mitra",
    color: "#10b981",
    permission: "telemarketing.view",
    roles: ["Telemarketing"],
    items: [
      { label: "Kanban Admin RKR",                 href: "/telemarketing/kanban",                      icon: "Kanban",       permission: "telemarketing.kanban" },
      { label: "Follow Up Leads RKR",              href: "/telemarketing/follow-up",                   icon: "PhoneCall",    permission: "telemarketing.follow_up" },
      { label: "Kalender Survey RKR",              href: "/telemarketing/kalender-survey",             icon: "CalendarDays", permission: "telemarketing.kalender" },
      { label: "Laporan Harian",                   href: "/telemarketing/laporan-harian",              icon: "ClipboardList",permission: "telemarketing.laporan_harian" },
    ],
  },

  // ── Desain ───────────────────────────────────────────────────────────────────
  // Group: desain.view | Items: desain.follow_up, desain.kanban_paket, desain.laporan_harian, projek_desain.view
  {
    title: "Desain",
    color: "#8b5cf6",
    permission: "desain.view",
    roles: ["Desain"],
    items: [
      { label: "Follow Up After Survey", href: "/desain/follow-up-survey",         icon: "Kanban",          permission: "desain.follow_up" },
      { label: "Projek Desain",          href: "/projek/desain",                    icon: "Palette",         permission: "projek_desain.view" },
      { label: "Laporan Harian",         href: "/desain/laporan-harian",            icon: "ClipboardList",   permission: "desain.laporan_harian" },
    ],
  },

  // ── Sales ────────────────────────────────────────────────────────────────────
  // Group: sales.view | Items: sales.kanban, sales.laporan_harian, sales.addendum
  {
    title: "Sales",
    color: "#3b82f6",
    permission: "sales.view",
    roles: ["Sales"],
    items: [
      { label: "Kanban Sales Rubru",      href: "/sales/kanban",             icon: "Kanban",        permission: "sales.kanban" },
      { label: "Kanban Sales RKR",        href: "/sales/kanban-rkr",         icon: "Kanban",        permission: "sales.kanban" },
      { label: "Follow Up Leads Client",  href: "/sales/follow-up-client",   icon: "PhoneCall",     permission: "sales.view" },
      { label: "Kalender Visit Client",   href: "/sales/kalender-visit-client", icon: "CalendarDays", permission: "sales.view" },
      { label: "Laporan Harian",    href: "/sales/laporan-harian",  icon: "ClipboardList", permission: "sales.laporan_harian" },
      { label: "Addendum Kontrak",  href: "/sales/addendum",         icon: "FileSignature", permission: "sales.addendum", roles: ["Sales", "Sales Admin"] },
    ],
  },

  {
    title: "Penawaran",
    color: "#0ea5e9",
    permission: "penawaran.view",
    roles: ["Sales", "Sales Admin"],
    items: [
      { label: "Penawaran Desain", href: "/penawaran/desain", icon: "FileText", permission: "penawaran.desain" },
      { label: "Penawaran RKR", href: "/penawaran/rkr", icon: "FileText", permission: "penawaran.rkr" },
      { label: "Penawaran Rubru", href: "/penawaran/rubru", icon: "FileText", permission: "penawaran.rubru", roles: ["Sales", "Sales Admin"] },
      { label: "Berita Acara", href: "/penawaran/berita-acara", icon: "FileText", permission: "penawaran.berita_acara" },
    ],
  },

  // ── Projek ───────────────────────────────────────────────────────────────────
  // Group: projek_sipil.view | Items: projek_sipil.view, projek_interior.view, pic.kalender_visit, pic.dokumentasi
  {
    title: "Projek",
    color: "#14b8a6",
    permission: "projek_sipil.view",
    roles: ["Sales", "PIC Project"],
    items: [
      { label: "Projek Sipil",              href: "/projek/sipil",       icon: "Building2",   permission: "projek_sipil.view" },
      { label: "Projek Interior",           href: "/projek/interior",    icon: "Home",         permission: "projek_interior.view" },
      { label: "Gudang/Workshop",           href: "/projek/gudang-workshop", icon: "Warehouse", permission: "projek.gudang_workshop" },
      { label: "Kalender Visit Projek",     href: "/pic/kalender-visit", icon: "CalendarDays", permission: "pic.kalender_visit" },
    ],
  },

  // ── Finance ──────────────────────────────────────────────────────────────────
  // Group: finance.view | Items: finance.invoice, finance.adm_projek, finance.adm_kantor, finance.laporan_harian
  // Tab-level (dalam halaman Adm Projek): finance.cashflow, finance.pr, finance.upload_dokumen, finance.surat_jalan, finance.tukang
  {
    title: "Finance",
    color: "#ef4444",
    permission: "finance.view",
    roles: ["Finance"],
    items: [
      { label: "Invoice & Kwitansi",      href: "/finance/invoice-kwitansi",    icon: "FileText",       permission: "finance.invoice" },
      { label: "AR (Tagihan Outstanding)", href: "/finance/ar-outstanding",      icon: "AlertCircle",    permission: "finance.ar" },
      { label: "Administrasi Projek",     href: "/finance/administrasi-projek", icon: "Calculator",     permission: "finance.adm_projek" },
      { label: "PB Projek",                href: "/finance/pb-projek",           icon: "ClipboardCheck", permission: "finance.pb_projek" },
      { label: "Administrasi Kantor",     href: "/finance/administrasi-kantor", icon: "Folder",         permission: "finance.adm_kantor" },
      { label: "Absen Karyawan",          href: "/finance/absen-karyawan",      icon: "ClipboardCheck", permission: "absen.manage" },
      { label: "Form BAST",               href: "/finance/form-bast",           icon: "FileText",       permission: "projek.form_bast" },
      { label: "Laporan Harian",          href: "/finance/laporan-harian",      icon: "ClipboardList",  permission: "finance.laporan_harian" },
    ],
  },

  // ── PIC Project ───────────────────────────────────────────────────────────────
  // Group: pic.view | Items: pic.laporan_harian (Kalender Visit + Dokumentasi dipindah ke menu Projek)
  {
    title: "PIC Project",
    color: "#f97316",
    permission: "pic.view",
    roles: ["PIC Project"],
    items: [
      { label: "Laporan Harian", href: "/pic/laporan-harian", icon: "ClipboardList", permission: "pic.laporan_harian" },
      { label: "PB Projek", href: "/pic/pb-projek", icon: "PackagePlus", permission: "pic.pb_projek" },
    ],
  },

  // ── Tukang ───────────────────────────────────────────────────────────────────
  // Group: tukang.absen_submit | Items: tukang.absen_submit
  {
    title: "Tukang",
    color: "#f97316",
    permission: "tukang.absen_submit",
    roles: ["Tukang"],
    items: [
      { label: "Absen Harian", href: "/absen", icon: "Camera", permission: "tukang.absen_submit" },
    ],
  },

  // ── Client Portal ────────────────────────────────────────────────────────────
  // Group: client.view | Items: client.manage
  {
    title: "Client Portal",
    color: "#0d9488",
    permission: "client.view",
    roles: [],
    items: [
      { label: "Akun & Data Klien", href: "/client", icon: "Users", permission: "client.manage" },
    ],
  },

  // ── Web Rubah Rumah ───────────────────────────────────────────────────────────
  // Group: website.view | Kelola konten website publik
  {
    title: "Web Rubah Rumah",
    color: "#FF9122",
    permission: "website.view",
    roles: [],
    items: [
      { label: "Kalkulator Harga",     href: "/website/kalkulator",      icon: "Calculator",         permission: "website.kalkulator" },
      { label: "Banner / Hero",        href: "/website/banner",          icon: "Images",             permission: "website.banner" },
      { label: "Projek Berjalan",      href: "/website/projek-berjalan", icon: "HardHat",            permission: "website.projek_berjalan" },
      { label: "Portofolio",           href: "/website/portofolio",      icon: "Briefcase",          permission: "website.portofolio" },
      { label: "Artikel",              href: "/website/artikel",         icon: "FileText",           permission: "website.artikel" },
      { label: "Testimoni",            href: "/website/testimoni",       icon: "MessageSquareQuote", permission: "website.testimoni" },
      { label: "Alur Pesanan",          href: "/website/alur-pesanan",     icon: "Route",              permission: "website.alur_pesanan" },
      { label: "Konfigurasi & Kontak", href: "/website/config",          icon: "Globe",              permission: "website.config" },
    ],
  },

  // ── Web Ruangkeruang ───────────────────────────────────────────────────────
  {
    title: "Web Ruangkeruang",
    color: "#c2410c",
    permission: "ruangkeruang.view",
    roles: [],
    items: [
      { label: "Konfigurasi", href: "/ruangkeruang/config", icon: "Globe", permission: "ruangkeruang.view" },
      { label: "Layanan", href: "/ruangkeruang/layanan", icon: "Layers", permission: "ruangkeruang.view" },
      { label: "Portfolio", href: "/ruangkeruang/portfolio", icon: "Images", permission: "ruangkeruang.view" },
      { label: "Artikel", href: "/ruangkeruang/artikel", icon: "FileText", permission: "ruangkeruang.view" },
      { label: "Leads", href: "/ruangkeruang/leads", icon: "Inbox", permission: "ruangkeruang.view" },
    ],
  },

  {
    title: "Web Titik Skala",
    color: "#7c674f",
    permission: "ruangkeruang.view",
    roles: [],
    items: [
      { label: "Profil Situs", href: "/titik-skala/profil", icon: "Building2", permission: "ruangkeruang.view" },
      { label: "Portofolio", href: "/titik-skala/proyek", icon: "Images", permission: "ruangkeruang.view" },
      { label: "Customer Journey", href: "/titik-skala/customer-journey", icon: "Images", permission: "ruangkeruang.view" },
      { label: "Layanan", href: "/titik-skala/layanan", icon: "Layers", permission: "ruangkeruang.view" },
      { label: "Journal", href: "/titik-skala/jurnal", icon: "FileText", permission: "ruangkeruang.view" },
      { label: "Leads", href: "/titik-skala/leads", icon: "Inbox", permission: "ruangkeruang.view" },
    ],
  },

  // ── RubahrumahxGolden ────────────────────────────────────────────────────────
  // ── Admin (Super Admin only) ──────────────────────────────────────────────────
  // Group: admin.view | Items: admin.users, admin.roles, admin.settings
  {
    title: "Admin",
    color: "#64748b",
    permission: "admin.view",
    roles: [],  // kosong = Super Admin only
    items: [
      { label: "Users",      href: "/admin/users",    icon: "UserCog",    permission: "admin.users" },
      { label: "Roles",      href: "/admin/roles",    icon: "ShieldCheck",permission: "admin.roles" },
      { label: "Pengaturan", href: "/admin/settings", icon: "Settings",   permission: "admin.settings" },
    ],
  },

  // ── Tutorial ──────────────────────────────────────────────────────────────────
  // Group: tutorial.view | Items: tutorial.tutorial_aplikasi, tutorial.api_eksternal, tutorial.deployment
  {
    title: "Tutorial",
    color: "#0ea5e9",
    permission: "tutorial.view",
    roles: [],
    items: [
      { label: "Tutorial Aplikasi",      href: "/tutorial/tutorial-aplikasi", icon: "BookOpen", permission: "tutorial.tutorial_aplikasi" },
      { label: "Tutorial API Eksternal", href: "/tutorial/api-eksternal",     icon: "Globe",    permission: "tutorial.api_eksternal" },
      { label: "Tutorial Deployment",    href: "/tutorial/deployment",        icon: "Server",   permission: "tutorial.deployment" },
      { label: "SOP",                    href: "/tutorial/sop",               icon: "ClipboardList", permission: "tutorial.sop" },
    ],
  },
];
