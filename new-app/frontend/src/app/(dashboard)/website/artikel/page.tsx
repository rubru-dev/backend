"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { websiteApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FileText, Plus, Trash2, Loader2, Edit2, ImageIcon, Tags, X } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

function artikelStatusBadge(item: { is_published: boolean; scheduled_at?: string | null }) {
  if (!item.is_published) return { label: "Draft", className: "bg-slate-400" };
  if (item.scheduled_at && new Date(item.scheduled_at) > new Date()) {
    return { label: `Terjadwal ${new Date(item.scheduled_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}`, className: "bg-amber-500" };
  }
  return { label: "Publik", className: "bg-green-500" };
}

// URL relatif agar melewati proxy Next (/api/v1/* → backend). JANGAN pakai NEXT_PUBLIC_API_URL
// di sini: nilainya di-bake saat build (mis. http://localhost:8000) dan di browser production
// jadi src gambar yang broken/mixed-content. Path dari backend berbentuk "/storage/...".
const STORAGE = "/api/v1";

export default function WebsiteArtikelPage() {
  const qc = useQueryClient();
  const { _hasHydrated, isSuperAdmin, hasPermission } = useAuthStore();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [katOpen, setKatOpen] = useState(false);
  const [newKat, setNewKat] = useState("");
  const [confirmArtikel, setConfirmArtikel] = useState<any>(null);
  const [confirmKat, setConfirmKat] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["website-artikel", page, search],
    queryFn: () => websiteApi.listArtikel({ page, per_page: 15, search: search || undefined }),
  });

  const { data: kategoris = [] } = useQuery({
    queryKey: ["artikel-kategori"],
    queryFn: websiteApi.listArtikelKategori,
  });

  const createKatMut = useMutation({
    mutationFn: () => websiteApi.createArtikelKategori(newKat.trim()),
    onSuccess: () => { toast.success("Kategori ditambahkan"); qc.invalidateQueries({ queryKey: ["artikel-kategori"] }); setNewKat(""); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal"),
  });

  const deleteKatMut = useMutation({
    mutationFn: (id: any) => websiteApi.deleteArtikelKategori(id),
    onSuccess: () => { toast.success("Kategori dihapus"); qc.invalidateQueries({ queryKey: ["artikel-kategori"] }); },
  });

  const deleteMut = useMutation({
    mutationFn: (id: any) => websiteApi.deleteArtikel(id),
    onSuccess: () => { toast.success("Artikel dihapus"); qc.invalidateQueries({ queryKey: ["website-artikel"] }); },
  });

  if (_hasHydrated && !isSuperAdmin() && !hasPermission("website", "view")) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="text-orange-500" size={24} />
            Artikel
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Kelola artikel/blog website.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setKatOpen(true)}>
            <Tags size={16} className="mr-1" /> Kelola Kategori
          </Button>
          <Button asChild className="bg-orange-500 hover:bg-orange-600 text-white">
            <Link href="/website/artikel/baru">
              <Plus size={16} className="mr-1" /> Tulis Artikel
            </Link>
          </Button>
        </div>
      </div>

      <Input
        placeholder="Cari judul artikel..."
        value={search}
        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        className="max-w-xs"
      />

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cover</TableHead>
              <TableHead>Judul</TableHead>
              <TableHead>Kategori</TableHead>
              <TableHead>Author</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-10"><Loader2 className="animate-spin mx-auto" /></TableCell></TableRow>
            ) : !data?.items?.length ? (
              <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">Belum ada artikel.</TableCell></TableRow>
            ) : data.items.map((item: any) => (
              <TableRow key={item.id}>
                <TableCell>
                  {item.cover_url ? (
                    <img src={`${STORAGE}${item.cover_url}`} alt="" className="w-14 h-10 object-cover rounded" />
                  ) : (
                    <div className="w-14 h-10 bg-slate-100 rounded flex items-center justify-center">
                      <ImageIcon size={14} className="text-muted-foreground" />
                    </div>
                  )}
                </TableCell>
                <TableCell className="font-medium max-w-xs">
                  <p className="truncate">{item.judul}</p>
                  <p className="text-xs text-muted-foreground truncate">{item.excerpt}</p>
                </TableCell>
                <TableCell><Badge variant="outline">{item.kategori}</Badge></TableCell>
                <TableCell className="text-sm">{item.author}</TableCell>
                <TableCell>
                  <Badge className={artikelStatusBadge(item).className}>
                    {artikelStatusBadge(item).label}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" asChild><Link href={`/website/artikel/${item.id}`}><Edit2 size={14} /></Link></Button>
                    <Button size="icon" variant="ghost" onClick={() => setConfirmArtikel(item)} className="text-red-500 hover:text-red-700">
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

      {/* Kelola Kategori Dialog */}
      <Dialog open={katOpen} onOpenChange={setKatOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Tags size={18} /> Kelola Kategori Artikel</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="flex gap-2">
              <Input
                placeholder="Nama kategori baru..."
                value={newKat}
                onChange={(e) => setNewKat(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && newKat.trim() && createKatMut.mutate()}
              />
              <Button
                className="bg-orange-500 hover:bg-orange-600 text-white"
                onClick={() => newKat.trim() && createKatMut.mutate()}
                disabled={createKatMut.isPending}
              >
                <Plus size={16} />
              </Button>
            </div>
            <div className="space-y-1 max-h-60 overflow-y-auto">
              {(kategoris as any[]).length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Belum ada kategori.</p>
              ) : (kategoris as any[]).map((k: any) => (
                <div key={k.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border">
                  <span className="text-sm font-medium">{k.nama}</span>
                  <button
                    onClick={() => setConfirmKat(k)}
                    className="text-red-400 hover:text-red-600"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmArtikel}
        onClose={() => setConfirmArtikel(null)}
        onConfirm={() => { deleteMut.mutate(confirmArtikel?.id); setConfirmArtikel(null); }}
        description={`Artikel "${confirmArtikel?.judul}" akan dihapus permanen.`}
        loading={deleteMut.isPending}
      />

      <ConfirmDialog
        open={!!confirmKat}
        onClose={() => setConfirmKat(null)}
        onConfirm={() => { deleteKatMut.mutate(confirmKat?.id); setConfirmKat(null); }}
        description={`Kategori "${confirmKat?.nama}" akan dihapus permanen.`}
        loading={deleteKatMut.isPending}
      />
    </div>
  );
}
