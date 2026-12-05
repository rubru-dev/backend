"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { websiteApi } from "@/lib/api/website";
import { useAuthStore } from "@/store/authStore";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Edit2, ExternalLink, Loader2, Plus, Route, Trash2 } from "lucide-react";

function getYoutubeId(url: string) {
  return url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^&\n?#]+)/)?.[1] ?? null;
}

export default function AlurPesananPage() {
  const qc = useQueryClient();
  const { _hasHydrated, isSuperAdmin, hasPermission } = useAuthStore();
  const [confirmItem, setConfirmItem] = useState<any>(null);
  const { data: items = [], isLoading } = useQuery({ queryKey: ["website-alur-pesanan"], queryFn: websiteApi.listAlurPesanan });
  const refresh = () => qc.invalidateQueries({ queryKey: ["website-alur-pesanan"] });
  const deleteMut = useMutation({ mutationFn: (id: any) => websiteApi.deleteAlurPesanan(id), onSuccess: () => { toast.success("Video dihapus"); refresh(); } });

  if (_hasHydrated && !isSuperAdmin() && !hasPermission("website", "view")) return <div className="flex h-64 items-center justify-center text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</div>;

  return <div className="space-y-6 p-6">
    <div className="flex items-center justify-between">
      <div><h1 className="flex items-center gap-2 text-2xl font-bold"><Route className="text-orange-500" size={24} /> Alur Pesanan</h1><p className="mt-1 text-sm text-muted-foreground">Kelola video YouTube pada bagian Bagaimana Rubah Rumah Bekerja?</p></div>
      <Button asChild className="bg-orange-500 text-white hover:bg-orange-600"><Link href="/website/alur-pesanan/baru"><Plus size={16} className="mr-1" /> Tambah Video</Link></Button>
    </div>
    <div className="rounded-md border"><Table><TableHeader><TableRow><TableHead>Video</TableHead><TableHead>Judul</TableHead><TableHead>Urutan</TableHead><TableHead>Status</TableHead><TableHead className="w-24">Aksi</TableHead></TableRow></TableHeader><TableBody>
      {isLoading ? <TableRow><TableCell colSpan={5} className="py-10 text-center"><Loader2 className="mx-auto animate-spin" /></TableCell></TableRow> : !(items as any[]).length ? <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">Belum ada video alur pesanan.</TableCell></TableRow> : (items as any[]).map((item: any) => { const id = getYoutubeId(item.youtube_url); return <TableRow key={item.id}><TableCell>{id ? <img src={`https://img.youtube.com/vi/${id}/mqdefault.jpg`} alt="" className="h-12 w-20 rounded object-cover" /> : "-"}</TableCell><TableCell className="font-medium">{item.judul}</TableCell><TableCell>{item.sort_order}</TableCell><TableCell><Badge className={item.is_published ? "bg-green-500" : "bg-slate-400"}>{item.is_published ? "Publik" : "Draft"}</Badge></TableCell><TableCell><div className="flex gap-1"><Button size="icon" variant="ghost" onClick={() => window.open(item.youtube_url, "_blank")}><ExternalLink size={14} /></Button><Button size="icon" variant="ghost" asChild><Link href={`/website/alur-pesanan/${item.id}`}><Edit2 size={14} /></Link></Button><Button size="icon" variant="ghost" className="text-red-500" onClick={() => setConfirmItem(item)}><Trash2 size={14} /></Button></div></TableCell></TableRow> })}
    </TableBody></Table></div>
    <ConfirmDialog open={!!confirmItem} onClose={() => setConfirmItem(null)} onConfirm={() => { deleteMut.mutate(confirmItem?.id); setConfirmItem(null); }} description={`Video "${confirmItem?.judul ?? ""}" akan dihapus permanen.`} loading={deleteMut.isPending} />
  </div>;
}
