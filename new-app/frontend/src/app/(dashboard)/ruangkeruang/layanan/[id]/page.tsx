"use client";

import { useEffect, useState } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ruangkeruangApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Loader2 } from "lucide-react";

const blank = { title: "", category: "INTERIOR", excerpt: "", description: "", features: "", is_published: false, sort_order: "0" };

export default function RuangkeruangServiceEditPage() {
  const router = useRouter();
  const pathname = usePathname();
  const { id } = useParams<{ id: string }>();
  const isTitikSkala = pathname.startsWith("/titik-skala/");
  const site = isTitikSkala ? "titik_skala" : "ruangkeruang";
  const listPath = pathname.replace(`/${id}`, "");
  const [form, setForm] = useState(blank);
  const [loaded, setLoaded] = useState(false);

  const { data = [], isLoading } = useQuery({ queryKey: ["site-services", site], queryFn: () => ruangkeruangApi.listServices(undefined, site) });
  const item = data.find((i: any) => String(i.id) === String(id));

  useEffect(() => {
    if (!loaded && item) {
      setForm({
        title: item.title,
        category: item.category,
        excerpt: item.excerpt ?? "",
        description: item.description ?? "",
        features: Array.isArray(item.features) ? item.features.join("\n") : "",
        is_published: item.is_published,
        sort_order: String(item.sort_order ?? 0),
      });
      setLoaded(true);
    }
  }, [item, loaded]);

  const save = useMutation({
    mutationFn: () => {
      const payload = { ...form, features: form.features.split("\n").map((v) => v.trim()).filter(Boolean), sort_order: Number(form.sort_order) || 0 };
      return ruangkeruangApi.updateService(id, payload, site);
    },
    onSuccess: () => { toast.success("Layanan tersimpan"); router.push(listPath); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Layanan gagal disimpan"),
  });

  if (isLoading || !loaded) return <div className="flex h-40 items-center justify-center"><Loader2 className="animate-spin" /></div>;
  if (!item) return <div className="p-6 text-muted-foreground">Layanan tidak ditemukan.</div>;

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.push(listPath)}><ArrowLeft size={18} /></Button>
        <h1 className="text-2xl font-bold">Edit layanan</h1>
      </div>

      <div className="max-w-2xl space-y-4 rounded-lg border bg-card p-5">
        <div className="space-y-1">
          <Label htmlFor="title">Judul *</Label>
          <Input id="title" value={form.title} onChange={(e) => setForm((v) => ({ ...v, title: e.target.value }))} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="category">Kategori *</Label>
          <select id="category" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.category} onChange={(e) => setForm((v) => ({ ...v, category: e.target.value }))}>
            {isTitikSkala ? (
              <>
                <option value="ARSITEKTUR">Arsitektur</option>
                <option value="INTERIOR">Interior</option>
                <option value="VISUALISASI">Visualisasi</option>
              </>
            ) : (
              <>
                <option value="INTERIOR">Interior</option>
                <option value="EKSTERIOR">Eksterior</option>
              </>
            )}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="excerpt">Ringkasan</Label>
          <Input id="excerpt" value={form.excerpt} onChange={(e) => setForm((v) => ({ ...v, excerpt: e.target.value }))} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="description">Deskripsi</Label>
          <Textarea id="description" rows={4} value={form.description} onChange={(e) => setForm((v) => ({ ...v, description: e.target.value }))} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="features">Fitur, satu per baris</Label>
          <Textarea id="features" rows={4} value={form.features} onChange={(e) => setForm((v) => ({ ...v, features: e.target.value }))} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="sort_order">Urutan</Label>
            <Input id="sort_order" type="number" value={form.sort_order} onChange={(e) => setForm((v) => ({ ...v, sort_order: e.target.value }))} />
          </div>
          <div className="flex items-end gap-3 pb-2">
            <Switch id="is_published" checked={form.is_published} onCheckedChange={(v) => setForm((x) => ({ ...x, is_published: v }))} />
            <Label htmlFor="is_published">{isTitikSkala ? "Tampilkan di situs Titik Skala" : "Tampilkan di website Ruangkeruang"}</Label>
          </div>
        </div>
      </div>

      <div className="flex max-w-2xl justify-end gap-2">
        <Button variant="outline" onClick={() => router.push(listPath)}>Batal</Button>
        <Button onClick={() => save.mutate()} disabled={!form.title || save.isPending}>
          {save.isPending && <Loader2 className="mr-2 animate-spin" size={14} />}
          {save.isPending ? "Menyimpan..." : "Simpan"}
        </Button>
      </div>
    </div>
  );
}
