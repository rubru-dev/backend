"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ruangkeruangApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Edit2, FileText, Loader2, Plus, Trash2 } from "lucide-react";

export default function RuangkeruangArticlesPage() {
  const qc = useQueryClient();
  const pathname = usePathname();
  const isTitikSkala = pathname.startsWith("/titik-skala/");
  const site = isTitikSkala ? "titik_skala" : "ruangkeruang";
  const [remove, setRemove] = useState<any>(null);

  const { data = [], isLoading } = useQuery({
    queryKey: ["site-articles", site],
    queryFn: () => ruangkeruangApi.listArticles(undefined, site),
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["site-articles", site] });

  const del = useMutation({
    mutationFn: (id: string) => ruangkeruangApi.deleteArticle(id, site),
    onSuccess: () => { toast.success("Artikel dihapus"); refresh(); },
    onError: () => toast.error("Artikel gagal dihapus"),
  });

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{isTitikSkala ? "Jurnal Titik Skala" : "Artikel Ruangkeruang"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isTitikSkala ? "Tulis catatan desain untuk situs Titik Skala." : "Tulis insight yang membantu calon klien mengambil keputusan."}
          </p>
        </div>
        <Button asChild>
          <Link href={`${pathname}/baru`}><Plus className="mr-2" size={16} />Tambah artikel</Link>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[700px] text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="p-3 text-left">Artikel</th>
              <th className="p-3 text-left">Kategori</th>
              <th className="p-3 text-left">Status</th>
              <th className="p-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={4} className="p-10 text-center"><Loader2 className="mx-auto animate-spin" /></td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={4} className="p-10 text-center text-muted-foreground">Belum ada artikel.</td></tr>
            ) : data.map((item: any) => (
              <tr className="border-t" key={item.id}>
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    {item.cover_url ? (
                      <img src={item.cover_url} alt="" className="h-12 w-16 rounded object-cover" />
                    ) : (
                      <div className="grid h-12 w-16 place-items-center rounded bg-muted"><FileText size={18} /></div>
                    )}
                    <div>
                      <p className="font-medium">{item.title}</p>
                      <p className="text-xs text-muted-foreground">{item.author}</p>
                    </div>
                  </div>
                </td>
                <td className="p-3">{item.category}</td>
                <td className="p-3"><Badge className={item.is_published ? "bg-green-600" : "bg-slate-400"}>{item.is_published ? "Publik" : "Draft"}</Badge></td>
                <td className="p-3">
                  <div className="flex justify-end gap-1">
                    <Button size="icon" variant="ghost" asChild><Link href={`${pathname}/${item.id}`}><Edit2 size={16} /></Link></Button>
                    <Button size="icon" variant="ghost" className="text-destructive" onClick={() => setRemove(item)}><Trash2 size={16} /></Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={!!remove}
        onClose={() => setRemove(null)}
        onConfirm={() => { del.mutate(remove.id); setRemove(null); }}
        description={`Artikel "${remove?.title}" akan dihapus permanen.`}
        loading={del.isPending}
      />
    </div>
  );
}
