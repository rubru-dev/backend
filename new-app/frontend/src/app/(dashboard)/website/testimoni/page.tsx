"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { websiteApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { MessageSquareQuote, Plus, Trash2, Loader2, Edit2, Play } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

function getYoutubeId(url: string): string | null {
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^&\n?#]+)/);
  return match ? match[1] : null;
}

export default function WebsiteTestimoniPage() {
  const qc = useQueryClient();
  const { _hasHydrated, isSuperAdmin, hasPermission } = useAuthStore();
  const [confirmItem, setConfirmItem] = useState<any>(null);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["website-testimoni"],
    queryFn: websiteApi.listTestimoni,
  });

  const deleteMut = useMutation({
    mutationFn: (id: any) => websiteApi.deleteTestimoni(id),
    onSuccess: () => {
      toast.success("Testimoni dihapus");
      qc.invalidateQueries({ queryKey: ["website-testimoni"] });
    },
  });

  if (_hasHydrated && !isSuperAdmin() && !hasPermission("website", "view")) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageSquareQuote className="text-orange-500" size={24} />
            Testimoni Klien
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Kelola video testimoni YouTube yang ditampilkan di halaman utama.
          </p>
        </div>
        <Button asChild className="bg-orange-500 hover:bg-orange-600 text-white">
          <Link href="/website/testimoni/baru">
            <Plus size={16} className="mr-1" /> Tambah
          </Link>
        </Button>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Thumbnail</TableHead>
              <TableHead>Nama Klien</TableHead>
              <TableHead>Jenis Jasa</TableHead>
              <TableHead>Urutan</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10">
                  <Loader2 className="animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : !(items as any[]).length ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                  Belum ada testimoni.
                </TableCell>
              </TableRow>
            ) : (items as any[]).map((item: any) => {
              const ytId = getYoutubeId(item.youtube_url);
              const thumbUrl = ytId
                ? "https://img.youtube.com/vi/" + ytId + "/mqdefault.jpg"
                : null;
              return (
                <TableRow key={item.id}>
                  <TableCell>
                    {thumbUrl ? (
                      <div className="relative w-20 h-12 rounded overflow-hidden bg-slate-100">
                        <img src={thumbUrl} alt="" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Play size={16} className="text-white drop-shadow" />
                        </div>
                      </div>
                    ) : (
                      <div className="w-20 h-12 bg-slate-100 rounded flex items-center justify-center text-xs text-muted-foreground">
                        No video
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{item.nama_klien}</TableCell>
                  <TableCell>{item.jenis_jasa}</TableCell>
                  <TableCell>{item.sort_order}</TableCell>
                  <TableCell>
                    <Badge className={item.is_published ? "bg-green-500" : "bg-slate-400"}>
                      {item.is_published ? "Publik" : "Draft"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" asChild>
                        <Link href={`/website/testimoni/${item.id}`}>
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
              );
            })}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={!!confirmItem}
        onClose={() => setConfirmItem(null)}
        onConfirm={() => { deleteMut.mutate(confirmItem?.id); setConfirmItem(null); }}
        description={"Testimoni dari " + (confirmItem?.nama_klien ?? "") + " akan dihapus permanen."}
        loading={deleteMut.isPending}
      />
    </div>
  );
}
