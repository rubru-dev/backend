"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { websiteApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Briefcase, Plus, Trash2, Loader2, Edit2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAuthStore } from "@/store/authStore";

function statusBadge(item: { is_published: boolean; scheduled_at?: string | null }) {
  if (!item.is_published) return { label: "Draft", className: "bg-slate-400" };
  if (item.scheduled_at && new Date(item.scheduled_at) > new Date()) {
    return { label: `Terjadwal ${new Date(item.scheduled_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}`, className: "bg-amber-500" };
  }
  return { label: "Publik", className: "bg-green-500" };
}

export default function WebsitePortofolioPage() {
  const qc = useQueryClient();
  const { _hasHydrated, isSuperAdmin, hasPermission } = useAuthStore();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [confirmItem, setConfirmItem] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["website-portfolio", page, search],
    queryFn: () => websiteApi.listPortfolio({ page, per_page: 15, search: search || undefined }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: any) => websiteApi.deletePortfolio(id),
    onSuccess: () => { toast.success("Dihapus"); qc.invalidateQueries({ queryKey: ["website-portfolio"] }); },
    onError: () => toast.error("Gagal menghapus"),
  });

  if (_hasHydrated && !isSuperAdmin() && !hasPermission("website", "view")) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Briefcase className="text-orange-500" size={24} />
            Portofolio
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Kelola proyek selesai yang ditampilkan di website.</p>
        </div>
        <Button asChild className="bg-orange-500 hover:bg-orange-600 text-white">
          <Link href="/website/portofolio/baru">
            <Plus size={16} className="mr-1" /> Tambah
          </Link>
        </Button>
      </div>

      <div className="flex gap-2">
        <Input
          placeholder="Cari nama klien..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="max-w-xs"
        />
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama Klien</TableHead>
              <TableHead>Jenis Jasa</TableHead>
              <TableHead>Luas (m²)</TableHead>
              <TableHead>Budget</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-10"><Loader2 className="animate-spin mx-auto" /></TableCell></TableRow>
            ) : !data?.items?.length ? (
              <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Belum ada data.</TableCell></TableRow>
            ) : data.items.map((item: any) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{item.nama_klien}</TableCell>
                <TableCell><Badge variant="outline">{item.jenis_jasa}</Badge></TableCell>
                <TableCell>{item.luas}</TableCell>
                <TableCell>Rp {Number(item.budget).toLocaleString("id-ID")}</TableCell>
                <TableCell>
                  <Badge className={statusBadge(item).className}>{statusBadge(item).label}</Badge>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" asChild>
                      <Link href={`/website/portofolio/${item.id}`}>
                        <Edit2 size={14} />
                      </Link>
                    </Button>
                    <Button
                      size="icon" variant="ghost"
                      onClick={() => setConfirmItem(item)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {data && data.total_pages > 1 && (
        <div className="flex gap-2 justify-end">
          <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
          <span className="text-sm self-center">{page} / {data.total_pages}</span>
          <Button variant="outline" size="sm" disabled={page === data.total_pages} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmItem}
        onClose={() => setConfirmItem(null)}
        onConfirm={() => { deleteMut.mutate(confirmItem?.id); setConfirmItem(null); }}
        description={`Portofolio "${confirmItem?.nama_klien}" beserta semua fotonya akan dihapus permanen.`}
        loading={deleteMut.isPending}
      />
    </div>
  );
}
