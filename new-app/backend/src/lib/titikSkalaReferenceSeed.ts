import type { Prisma } from "@prisma/client";

export const TITIK_SKALA_SITE = "titik_skala";
export const REFERENCE_SOURCE = "titik-skala-design-2026-12-04";

export const referenceProfile = {
  name: "Titik Skala",
  headline: "Ruang yang dirancang untuk hidup.",
  description: "Arsitektur dan visualisasi 3D fotorealistik dalam satu proses yang terarah, dari gagasan pertama hingga rancangan siap bangun.",
};

export const referenceProjects = [
  {
    slug: "the-courtyard-house", title: "The Courtyard House", category: "HUNIAN",
    location: "Kemang, Jakarta Selatan", year: 2026, status: "Dalam desain", area: "Lahan 480 m² / bangunan 360 m²",
    excerpt: "Halaman dalam sebagai paru-paru termal hunian.",
    description: "Berada di kawasan padat Kemang, rancangan ini membalik orientasi bangunan ke arah dalam. Sebuah halaman tengah bervegetasi tropis dan kolam refleksi menjadi pusat sirkulasi udara silang sekaligus penyaring cahaya matahari pagi.\n\nKisi kayu jati dan beton ekspos bekerja bersama menahan silau tanpa memutus hubungan visual dengan taman.\n\nStudi ilustratif dari mockup desain Titik Skala, bukan dokumentasi proyek terbangun.",
    hasClay: true,
  },
  {
    slug: "the-linear-residence", title: "The Linear Residence", category: "HUNIAN",
    location: "Pondok Indah", year: 2026, status: "Studi massa", area: "",
    excerpt: "Studi massa hunian di Pondok Indah.",
    description: "The Linear Residence merupakan konten studi ilustratif pada arsip referensi desain Titik Skala, dengan kategori hunian, lokasi Pondok Indah, tahun desain 2026, dan status studi massa.\n\nGambar serta narasi proyek dapat dilengkapi oleh studio. Konten ini bukan dokumentasi proyek terbangun.",
    hasClay: false,
  },
  {
    slug: "rumah-sela", title: "Rumah Sela", category: "HUNIAN",
    location: "Dago, Bandung", year: 2026, status: "Dalam desain", area: "",
    excerpt: "Hunian berkontur dengan komposisi batu vulkanik dan paviliun kayu jati yang merespons kabut pagi dataran tinggi.",
    description: "Hunian berkontur dengan komposisi batu vulkanik dan paviliun kayu jati yang merespons kabut pagi dataran tinggi.\n\nStudi ilustratif dari mockup desain Titik Skala, dengan lokasi Dago, Bandung, tahun desain 2026, dan status dalam desain. Bukan dokumentasi proyek terbangun.",
    hasClay: false,
  },
  {
    slug: "sunken-pavilion-ubud", title: "Sunken Pavilion Ubud", category: "HOSPITALITY",
    location: "Ubud, Bali", year: 2025, status: "Gambar kerja", area: "",
    excerpt: "Studi perancangan hospitality di Ubud, Bali.",
    description: "Sunken Pavilion Ubud merupakan studi ilustratif pada arsip referensi desain Titik Skala, dengan kategori hospitality, lokasi Ubud, Bali, tahun desain 2025, dan status gambar kerja.\n\nGambar serta narasi proyek dapat dilengkapi oleh studio. Konten ini bukan dokumentasi proyek terbangun.",
    hasClay: false,
  },
];

export const referenceServices = [
  {
    slug: "desain-arsitektur", title: "Desain Arsitektur",
    description: "Perancangan hunian dan bangunan hospitality berbasis analisis iklim mikro, orientasi matahari, dan tata ruang yang tenang.",
    features: ["Studi tapak, zonasi, dan diagram aksonometri", "Model massa 3D clay & pra-rancangan denah", "Tampak dan potongan arsitektural"],
    hasClay: true,
  },
  {
    slug: "visualisasi-3d", title: "Visualisasi 3D Fotorealistik",
    description: "Simulasi cahaya alami, material batu, kayu, dan beton untuk memastikan hasil rancangan dapat dinilai secara akurat sebelum dibangun.",
    features: ["Render eksterior & interior resolusi tinggi", "Studi perbandingan clay-to-render", "Simulasi pencahayaan pagi dan senja"],
    hasClay: false,
  },
  {
    slug: "desain-interior", title: "Desain Interior",
    description: "Kesinambungan antara cangkang arsitektur dan ruang dalam melalui kurasi material taktil, detail kabinet terpasang, dan pencahayaan arsitektural.",
    features: ["Papan material & spesifikasi finishing", "Gambar detail furnitur built-in", "Rencana titik lampu dan suasana ruang"],
    hasClay: false,
  },
  {
    slug: "gambar-kerja-konsultasi", title: "Gambar Kerja & Konsultasi",
    description: "Penyusunan paket dokumentasi teknis (DED) yang presisi untuk tender kontraktor serta pendampingan desain berkala.",
    features: ["Denah dimensi, pola lantai, dan plafon", "Detail arsitektural pintu, jendela, dan fasad", "Batasan tanggung jawab desain vs pelaksana"],
    hasClay: false,
  },
];

export const referenceArticles = [
  {
    slug: "merancang-rumah-tropis-yang-bernapas", title: "Merancang rumah tropis yang bernapas", category: "ESAI",
    excerpt: "Bagaimana void halaman dalam dan kisi kayu mengurangi panas langsung tanpa mengorbankan privasi.",
  },
  {
    slug: "membaca-cahaya-melalui-model-clay-3d", title: "Membaca cahaya melalui model clay 3D", category: "METODE",
    excerpt: "Menguji proporsi bayangan dan massa bangunan sebelum memilih palet material akhir.",
  },
];

export const referenceJourney = {
  slug: "journey-the-courtyard-house",
  title: "The Courtyard House: Perjalanan Studi Desain",
  excerpt: "Contoh perjalanan studi perancangan berdasarkan tahapan pada mockup Titik Skala.",
  description: [
    "Studi ilustratif berdasarkan referensi desain; bukan riwayat pelanggan atau dokumentasi pekerjaan terbangun.",
    "01. Konsultasi & Brief\nMemahami karakter tapak, kebutuhan ruang, dan aspirasi gaya hidup penghuni.",
    "02. Konsep & Studi Clay\nEksplorasi massa bangunan 3D clay, aksonometri, dan orientasi cahaya matahari.",
    "03. Visualisasi 3D Final\nPenerapan material batu, kayu, dan beton dalam render fotorealistik presisi tinggi.",
    "04. Gambar Kerja\nPenyusunan denah, tampak, potongan, dan detail arsitektural untuk tahap konstruksi.",
  ].join("\n\n"),
};

type SeedClient = Pick<Prisma.TransactionClient,
  "ruangkeruangSetting" | "ruangkeruangPortfolio" | "ruangkeruangService" | "ruangkeruangArticle">;
type Collection = "portfolio" | "customer_journey";
type OwnedRecord = { site: string; architecture?: Prisma.JsonValue | null };

function collectionOf(record: OwnedRecord): Collection {
  const metadata = record.architecture;
  return metadata && typeof metadata === "object" && !Array.isArray(metadata) && metadata.collection === "customer_journey"
    ? "customer_journey" : "portfolio";
}

async function availableSlug(
  slug: string,
  lookup: (slug: string) => Promise<OwnedRecord | null>,
  collection?: Collection,
) {
  for (const candidate of [slug, `titik-skala-${slug}`]) {
    const record = await lookup(candidate);
    if (!record) return { slug: candidate, exists: false };
    if (record.site === TITIK_SKALA_SITE && (!collection || collectionOf(record) === collection)) return { slug: candidate, exists: true };
  }
  throw new Error(`Slug referensi bentrok dengan konten lain: ${slug}. Tidak ada konten yang ditimpa.`);
}

export async function seedTitikSkalaReference(db: SeedClient, options: {
  clayPath: string;
  dryRun?: boolean;
  includeJourney?: boolean;
  now?: Date;
}) {
  const summary = { dryRun: options.dryRun === true, created: { portfolio: 0, journeys: 0, services: 0, articles: 0 }, preserved: 0, profileFieldsAdded: [] as string[] };
  const profile = await db.ruangkeruangSetting.findUnique({ where: { key: TITIK_SKALA_SITE } });
  const existing: Prisma.JsonObject = profile?.value && typeof profile.value === "object" && !Array.isArray(profile.value) ? profile.value : {};
  const value: Record<string, Prisma.InputJsonValue | null | undefined> = { ...existing };
  for (const [key, defaultValue] of Object.entries(referenceProfile)) {
    if (existing[key] == null || (typeof existing[key] === "string" && !existing[key].trim())) {
      value[key] = defaultValue;
      summary.profileFieldsAdded.push(key);
    }
  }
  if (!options.dryRun && summary.profileFieldsAdded.length) {
    await db.ruangkeruangSetting.upsert({ where: { key: TITIK_SKALA_SITE }, create: { key: TITIK_SKALA_SITE, value }, update: { value } });
  }

  for (const [index, entry] of referenceProjects.entries()) {
    const target = await availableSlug(entry.slug, slug => db.ruangkeruangPortfolio.findUnique({ where: { slug } }), "portfolio");
    if (target.exists) { summary.preserved++; continue; }
    if (!options.dryRun) await db.ruangkeruangPortfolio.create({ data: {
      site: TITIK_SKALA_SITE, slug: target.slug, title: entry.title, category: entry.category,
      location: entry.location, excerpt: entry.excerpt, description: entry.description,
      cover_url: entry.hasClay ? options.clayPath : null, images: entry.hasClay ? [options.clayPath] : [],
      architecture: { collection: "portfolio", year: entry.year, status: entry.status, area: entry.area, illustrative: true, featured: index < 3, referenceSource: REFERENCE_SOURCE, mediaKinds: entry.hasClay ? { [options.clayPath]: "CLAY" } : {} },
      is_published: true, sort_order: index,
    } });
    summary.created.portfolio++;
  }

  if (options.includeJourney) {
    const target = await availableSlug(referenceJourney.slug, slug => db.ruangkeruangPortfolio.findUnique({ where: { slug } }), "customer_journey");
    if (target.exists) summary.preserved++;
    else {
      if (!options.dryRun) await db.ruangkeruangPortfolio.create({ data: {
        site: TITIK_SKALA_SITE, slug: target.slug, title: referenceJourney.title, category: "HUNIAN",
        location: "Kemang, Jakarta Selatan", excerpt: referenceJourney.excerpt, description: referenceJourney.description,
        cover_url: options.clayPath, images: [options.clayPath],
        architecture: { collection: "customer_journey", year: 2026, status: "Studi ilustratif", area: "Lahan 480 m² / bangunan 360 m²", illustrative: true, featured: false, referenceSource: REFERENCE_SOURCE, mediaKinds: { [options.clayPath]: "CLAY" } },
        is_published: true, sort_order: 0,
      } });
      summary.created.journeys++;
    }
  }

  for (const [index, entry] of referenceServices.entries()) {
    const target = await availableSlug(entry.slug, slug => db.ruangkeruangService.findUnique({ where: { slug } }));
    if (target.exists) { summary.preserved++; continue; }
    if (!options.dryRun) await db.ruangkeruangService.create({ data: {
      site: TITIK_SKALA_SITE, slug: target.slug, title: entry.title, category: "ARSITEKTUR",
      excerpt: entry.description, description: entry.description, features: entry.features,
      image_url: entry.hasClay ? options.clayPath : null, is_published: true, sort_order: index,
    } });
    summary.created.services++;
  }

  for (const entry of referenceArticles) {
    const target = await availableSlug(entry.slug, slug => db.ruangkeruangArticle.findUnique({ where: { slug } }));
    if (target.exists) { summary.preserved++; continue; }
    if (!options.dryRun) await db.ruangkeruangArticle.create({ data: {
      site: TITIK_SKALA_SITE, slug: target.slug, title: entry.title, category: entry.category,
      excerpt: entry.excerpt, content: `${entry.excerpt}\n\nCatatan awal dari referensi desain Titik Skala.`,
      author: "Titik Skala", read_time: 1, is_published: true, published_at: options.now ?? new Date(),
    } });
    summary.created.articles++;
  }
  return summary;
}
