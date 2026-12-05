"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ruangkeruangApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Edit2, ImagePlus, Layers, Loader2, Plus, Trash2 } from "lucide-react";

export default function RuangkeruangServicesPage() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const pathname = usePathname();
  const isTitikSkala = pathname.startsWith("/titik-skala/");
  const site = isTitikSkala ? "titik_skala" : "ruangkeruang";
  const [remove, setRemove] = useState<any>(null);
  const [imageTarget, setImageTarget] = useState<any>(null);

  const { data = [], isLoading } = useQuery({ queryKey: ["site-services", site], queryFn: () => ruangkeruangApi.listServices(undefined, site) });
  const refresh = () => qc.invalidateQueries({ queryKey: ["site-services", site] });

  const del = useMutation({
    mutationFn: (id: string) => ruangkeruangApi.deleteService(id, site),
    onSuccess: () => { toast.success("Layanan dihapus"); refresh(); },
    onError: () => toast.error("Layanan gagal dihapus"),
  });

  const upload = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) => { const fd = new FormData(); fd.append("image", file); return ruangkeruangApi.uploadServiceImage(id, fd, site); },
    onSuccess: () => { toast.success("Gambar layanan tersimpan"); refresh(); },
    onError: () => toast.error("Gambar gagal diupload"),
  });

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{isTitikSkala ? "Layanan Titik Skala" : "Layanan Ruangkeruang"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{isTitikSkala ? "Kelola layanan desain untuk situs Titik Skala." : "Kelola layanan interior dan eksterior yang tampil di website."}</p>
        </div>
        <Button asChild>
          <Link href={`${pathname}/baru`}><Plus className="mr-2" size={16} />Tambah layanan</Link>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="p-3 text-left">Layanan</th>
              <th className="p-3 text-left">Kategori</th>
              <th className="p-3 text-left">Status</th>
              <th className="p-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={4} className="p-10 text-center"><Loader2 className="mx-auto animate-spin" /></td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={4} className="p-10 text-center text-muted-foreground">Belum ada layanan. Tambahkan layanan pertama untuk mulai mengisi website.</td></tr>
            ) : data.map((item: any) => (
              <tr key={item.id} className="border-t">
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    {item.image_url ? (
                      <img src={item.image_url} alt="" className="h-12 w-16 rounded object-cover" />
                    ) : (
                      <div className="grid h-12 w-16 place-items-center rounded bg-muted"><Layers size={18} /></div>
                    )}
                    <div>
                      <p className="font-medium">{item.title}</p>
                      <p className="text-xs text-muted-foreground">{item.excerpt || "Tanpa ringkasan"}</p>
                    </div>
                  </div>
                </td>
                <td className="p-3"><Badge variant="outline">{item.category}</Badge></td>
                <td className="p-3"><Badge className={item.is_published ? "bg-green-600" : "bg-slate-400"}>{item.is_published ? "Publik" : "Draft"}</Badge></td>
                <td className="p-3">
                  <div className="flex justify-end gap-1">
                    <Button size="icon" variant="ghost" title="Upload gambar" onClick={() => { setImageTarget(item); fileRef.current?.click(); }}><ImagePlus size={16} /></Button>
                    <Button size="icon" variant="ghost" asChild><Link href={`${pathname}/${item.id}`}><Edit2 size={16} /></Link></Button>
                    <Button size="icon" variant="ghost" className="text-destructive" onClick={() => setRemove(item)}><Trash2 size={16} /></Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <input
        ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={(e) => { const file = e.target.files?.[0]; if (file && imageTarget) upload.mutate({ id: imageTarget.id, file }); e.currentTarget.value = ""; }}
      />

      <ConfirmDialog open={!!remove} onClose={() => setRemove(null)} onConfirm={() => { del.mutate(remove.id); setRemove(null); }} description={`Layanan "${remove?.title}" akan dihapus permanen.`} loading={del.isPending} />
    </div>
  );
}
