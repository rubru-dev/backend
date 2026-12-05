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
import { Edit2, Images, Loader2, Plus, Trash2 } from "lucide-react";

export default function RuangkeruangPortfolioPage() {
  const qc = useQueryClient();
  const pathname = usePathname();
  const isTitikSkala = pathname.startsWith("/titik-skala/");
  const site = isTitikSkala ? "titik_skala" : "ruangkeruang";
  const isJourney = pathname === "/titik-skala/customer-journey";
  const collection = isJourney ? "customer_journey" : "portfolio";
  const [remove, setRemove] = useState<any>(null);

  const { data = [], isLoading } = useQuery({ queryKey: ["portfolio-items", site, collection], queryFn: () => ruangkeruangApi.listPortfolios(undefined, site, collection) });
  const refresh = () => qc.invalidateQueries({ queryKey: ["portfolio-items", site, collection] });
  const del = useMutation({ mutationFn: (id: string) => ruangkeruangApi.deletePortfolio(id, site, collection), onSuccess: () => { toast.success("Konten dihapus"); refresh(); }, onError: () => toast.error("Konten gagal dihapus") });

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{isJourney ? "Customer Journey Titik Skala" : isTitikSkala ? "Portofolio Titik Skala" : "Portfolio Ruangkeruang"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{isJourney ? "Kelola dokumentasi perjalanan proyek bersama klien. Konten ini tampil pada halaman Customer Journey." : isTitikSkala ? "Kelola studi arsitektur khusus situs Titik Skala." : "Kelola portfolio yang tampil di website Ruangkeruang."}</p>
        </div>
        <Button asChild>
          <Link href={`${pathname}/baru`}>
            <Plus className="mr-2" size={16} />{isJourney ? "Tambah Customer Journey" : "Tambah proyek"}
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {isLoading ? (
          <div className="col-span-full py-12 text-center"><Loader2 className="mx-auto animate-spin" /></div>
        ) : data.length === 0 ? (
          <div className="col-span-full rounded-lg border border-dashed p-12 text-center text-muted-foreground">
            {isJourney ? "Belum ada Customer Journey. Tambahkan dokumentasi perjalanan proyek pertama." : "Belum ada portfolio. Tambahkan karya pertama untuk mulai mengisi website."}
          </div>
        ) : data.map((item: any) => (
          <article key={item.id} className="overflow-hidden rounded-lg border bg-card">
            {item.cover_url ? (
              <img src={item.cover_url} alt={item.title} className="aspect-[4/3] w-full object-cover" />
            ) : (
              <div className="grid aspect-[4/3] place-items-center bg-muted text-muted-foreground"><Images size={28} /></div>
            )}
            <div className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{item.title}</h2>
                  <p className="text-sm text-muted-foreground">{item.location || "Lokasi belum diisi"}</p>
                </div>
                <Badge variant="outline">{item.category}</Badge>
              </div>
              <p className="line-clamp-2 text-sm text-muted-foreground">{item.excerpt || "Tanpa ringkasan"}</p>
              <div className="flex items-center justify-between gap-2">
                <Badge className={item.is_published ? "bg-green-600" : "bg-slate-400"}>{item.is_published ? "Publik" : "Draft"}</Badge>
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" aria-label={`Edit ${item.title}`} asChild>
                    <Link href={`${pathname}/${item.id}`}><Edit2 size={16} /></Link>
                  </Button>
                  <Button size="icon" variant="ghost" className="text-destructive" aria-label={`Hapus ${item.title}`} onClick={() => setRemove(item)}><Trash2 size={16} /></Button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      <ConfirmDialog open={!!remove} onClose={() => setRemove(null)} onConfirm={() => { del.mutate(remove.id); setRemove(null); }} description={`Portfolio "${remove?.title}" beserta fotonya akan dihapus permanen.`} loading={del.isPending} />
    </div>
  );
}
