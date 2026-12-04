import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../config";
import { seedTitikSkalaReference } from "../lib/titikSkalaReferenceSeed";

const prisma = new PrismaClient();

async function main() {
  const flags = process.argv.slice(2);
  if (flags.some(flag => flag !== "--dry-run")) throw new Error("Gunakan seed:titik-skala atau seed:titik-skala -- --dry-run.");
  const dryRun = flags.includes("--dry-run");

  const columns = await prisma.$queryRaw<Array<{ table_name: string; column_name: string }>>`
    SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('ruangkeruang_portfolios', 'ruangkeruang_services', 'ruangkeruang_articles', 'ruangkeruang_settings')
  `;
  const available = new Set(columns.map(item => `${item.table_name}.${item.column_name}`));
  const missing = [
    "ruangkeruang_portfolios.site", "ruangkeruang_portfolios.architecture",
    "ruangkeruang_services.site", "ruangkeruang_articles.site",
    "ruangkeruang_settings.key", "ruangkeruang_settings.value",
  ].filter(column => !available.has(column));
  if (missing.length) throw new Error(`Schema CMS Titik Skala belum siap: ${missing.join(", ")}. Sinkronkan schema melalui alur deploy yang sudah digunakan; seeder tidak menjalankan migrasi.`);

  const source = path.resolve(__dirname, "../../prisma/seed-assets/titik-skala/reference-clay.png");
  const bytes = await fs.readFile(source);
  if (!bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) throw new Error("Aset clay referensi bukan PNG yang valid.");
  const digest = createHash("sha256").update(bytes).digest("hex");
  const clayPath = `website/titik-skala/reference/reference-clay-${digest.slice(0, 12)}.png`;
  const destination = path.resolve(config.storagePath, ...clayPath.split("/"));
  const relative = path.relative(path.resolve(config.storagePath), destination);
  if (relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("Lokasi aset berada di luar folder storage.");

  if (!dryRun) {
    await fs.mkdir(path.dirname(destination), { recursive: true });
    try {
      await fs.writeFile(destination, bytes, { flag: "wx" });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const stored = await fs.readFile(destination);
      if (createHash("sha256").update(stored).digest("hex") !== digest) throw new Error("Aset pada storage berbeda; file yang ada tidak ditimpa.");
    }
  }

  const summary = await prisma.$transaction(tx => seedTitikSkalaReference(tx, {
    clayPath, dryRun, includeJourney: true,
  }), { maxWait: 10000, timeout: 30000 });
  console.log(JSON.stringify(summary, null, 2));
  console.log(dryRun ? "Pratinjau selesai; tidak ada record atau file storage yang ditulis." : "Seed Titik Skala selesai. Entri yang sudah ada dipertahankan.");
  console.log("Satu gambar clay tersedia dari mockup. Gambar render, interior, dan denah lainnya dapat diunggah melalui CMS.");
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "Seeder Titik Skala gagal.");
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
