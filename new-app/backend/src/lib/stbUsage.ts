import { prisma } from "./prisma";

/**
 * Estimasi pemakaian data STB (bukan angka resmi dari provider SIM — lihat Opsi 2
 * di diskusi fitur ini). Cron di tiap STB baca counter interface WAN (rx_bytes/tx_bytes
 * kumulatif dari /sys/class/net/<iface>/statistics/) dan POST berkala ke
 * /client/stb-usage-report; di sini kita simpan snapshot mentahnya dan hitung delta
 * saat ditampilkan, supaya reset counter (STB reboot) tidak merusak total historis.
 */

export async function recordStbUsage(projectId: bigint, iface: string, rxBytes: bigint, txBytes: bigint) {
  await (prisma as any).clientPortalStbUsageLog.create({
    data: { project_id: projectId, iface, rx_bytes: rxBytes, tx_bytes: txBytes },
  });
}

export interface StbUsageSummary {
  rx_bytes: number;
  tx_bytes: number;
  total_bytes: number;
}

/** Total pemakaian (rx+tx) proyek ini sejak `since`, menangani reset counter akibat reboot STB. */
export async function getStbUsageSince(projectId: bigint, since: Date): Promise<StbUsageSummary> {
  const logs: Array<{ rx_bytes: bigint; tx_bytes: bigint }> = await (prisma as any).clientPortalStbUsageLog.findMany({
    where: { project_id: projectId, recorded_at: { gte: since } },
    orderBy: { recorded_at: "asc" },
    select: { rx_bytes: true, tx_bytes: true },
  });

  let rx = 0n;
  let tx = 0n;
  let prevRx: bigint | null = null;
  let prevTx: bigint | null = null;
  for (const log of logs) {
    if (prevRx !== null && log.rx_bytes >= prevRx) rx += log.rx_bytes - prevRx;
    else if (prevRx !== null) rx += log.rx_bytes; // counter reset (reboot) — hitung dari 0
    if (prevTx !== null && log.tx_bytes >= prevTx) tx += log.tx_bytes - prevTx;
    else if (prevTx !== null) tx += log.tx_bytes;
    prevRx = log.rx_bytes;
    prevTx = log.tx_bytes;
  }

  return { rx_bytes: Number(rx), tx_bytes: Number(tx), total_bytes: Number(rx + tx) };
}

/** Timestamp data terakhir dilaporkan STB proyek ini — dipakai dashboard untuk tandai "STB offline" kalau sudah lama tidak lapor. */
export async function getLastStbReportAt(projectId: bigint): Promise<Date | null> {
  const last = await (prisma as any).clientPortalStbUsageLog.findFirst({
    where: { project_id: projectId },
    orderBy: { recorded_at: "desc" },
    select: { recorded_at: true },
  });
  return last?.recorded_at ?? null;
}
