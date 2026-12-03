import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { config } from "../config";
import { recordStbUsage } from "../lib/stbUsage";

/**
 * Endpoint PUBLIK (tanpa sesi login admin) untuk cron di tiap STB melapor pemakaian
 * data WAN-nya secara berkala. Diautentikasi dengan shared secret (stbReportSecret),
 * BUKAN JWT — STB bukan sesi pengguna. Sengaja dipisah dari routes/client.ts karena
 * router itu di-mount dengan middleware `authenticate` blanket (lihat index.ts).
 */
const router = Router();

router.post("/stb-usage-report", async (req: Request, res: Response) => {
  const { secret, stb_host, iface, rx_bytes, tx_bytes } = req.body;
  if (!config.stbReportSecret || secret !== config.stbReportSecret) {
    return res.status(401).json({ detail: "secret tidak valid" });
  }
  if (!stb_host || !iface || rx_bytes === undefined || tx_bytes === undefined) {
    return res.status(400).json({ detail: "stb_host, iface, rx_bytes, tx_bytes wajib diisi" });
  }
  const project = await prisma.clientPortalProject.findFirst({ where: { cctv_stb_host: stb_host }, select: { id: true } });
  if (!project) return res.status(404).json({ detail: `Tidak ada proyek dengan cctv_stb_host="${stb_host}"` });
  await recordStbUsage(project.id, String(iface), BigInt(rx_bytes), BigInt(tx_bytes));
  return res.json({ message: "ok" });
});

export default router;
