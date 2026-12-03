"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { clientApi } from "@/lib/api/clientManage";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Wifi, WifiOff } from "lucide-react";

function fmtBytes(bytes: number): string {
  if (bytes <= 0) return "0 MB";
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

function fmtRelative(iso: string | null): string {
  if (!iso) return "belum pernah lapor";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "baru saja";
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  return `${Math.round(hours / 24)} hari lalu`;
}

/**
 * Ringkasan pemakaian data WAN STB SEMUA proyek dalam satu halaman — supaya tidak
 * perlu cek kuota satu-satu per proyek (lihat diskusi "Opsi 2"). Angka di sini
 * ESTIMASI dari counter interface STB, bukan angka resmi dari provider SIM.
 */
export default function StbUsagePage() {
  const router = useRouter();
  const { data = [], isLoading } = useQuery({
    queryKey: ["client-stb-usage"],
    queryFn: clientApi.getStbUsage,
    refetchInterval: 60_000,
  });

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center gap-3">
        <button onClick={() => router.push("/client")} className="p-1.5 hover:bg-gray-100 rounded-md">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-lg font-semibold">Pemakaian Data STB</h1>
          <p className="text-xs text-gray-400">
            Estimasi dari counter interface STB (bukan angka resmi provider SIM) — semua proyek dalam satu tampilan.
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : data.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-400">
              Belum ada proyek dengan Alamat STB terisi, atau belum ada laporan data masuk.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Proyek</TableHead>
                  <TableHead>Status STB</TableHead>
                  <TableHead>Hari Ini</TableHead>
                  <TableHead>Bulan Ini</TableHead>
                  <TableHead>Lapor Terakhir</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((row: any) => (
                  <TableRow key={row.project_id} className="cursor-pointer hover:bg-gray-50" onClick={() => router.push(`/client/${row.project_id}`)}>
                    <TableCell className="font-medium">{row.nama_proyek}</TableCell>
                    <TableCell>
                      {row.online ? (
                        <Badge className="bg-green-100 text-green-700 gap-1"><Wifi className="w-3 h-3" />Online</Badge>
                      ) : (
                        <Badge variant="outline" className="gap-1 text-gray-500"><WifiOff className="w-3 h-3" />Offline</Badge>
                      )}
                    </TableCell>
                    <TableCell>{fmtBytes(row.today_bytes)}</TableCell>
                    <TableCell>{fmtBytes(row.bulan_ini_bytes)}</TableCell>
                    <TableCell className="text-xs text-gray-400">{fmtRelative(row.last_report_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
