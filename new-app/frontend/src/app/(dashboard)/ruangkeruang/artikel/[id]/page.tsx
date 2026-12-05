"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ruangkeruangApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, ImagePlus, Loader2 } from "lucide-react";

const blank = { title: "", slug: "", excerpt: "", content: "", category: "Inspirasi", author: "Tim Ruangkeruang", read_time: "5", is_published: false };

export default function RuangkeruangArtikelEditPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const isTitikSkala = pathname.startsWith("/titik-skala/");
  const site = isTitikSkala ? "titik_skala" : "ruangkeruang";
  const listPath = pathname.replace(new RegExp(`/${id}$`), "");
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState(blank);
  const [cover, setCover] = useState<File | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const { data = [], isLoading } = useQuery({
    queryKey: ["site-articles", site],
    queryFn: () => ruangkeruangApi.listArticles(undefined, site),
  });
  const item = data.find((x: any) => String(x.id) === String(id));

  useEffect(() => {
    if (item && !hydrated) {
      setForm({
        title: item.title,
        slug: item.slug ?? "",
        excerpt: item.excerpt ?? "",
        content: item.content ?? "",
        category: item.category,
        author: item.author,
        read_time: String(item.read_time),
        is_published: item.is_published,
      });
      setHydrated(true);
    }
  }, [item, hydrated]);

  const save = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      Object.entries(form).forEach(([key, value]) => fd.append(key, String(value)));
      if (cover) fd.append("cover", cover);
      return ruangkeruangApi.updateArticle(id, fd, site);
    },
    onSuccess: () => {
      toast.success("Artikel tersimpan");
      qc.invalidateQueries({ queryKey: ["site-articles", site] });
      router.push(listPath);
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Artikel gagal disimpan"),
  });

  if (isLoading && !hydrated) {
    return <div className="flex h-64 items-center justify-center"><Loader2 className="animate-spin" /></div>;
  }
  if (!item) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        Artikel tidak ditemukan.
        <div className="mt-3"><Button variant="outline" onClick={() => router.push(listPath)}>Kembali</Button></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.push(listPath)}><ArrowLeft size={18} /></Button>
        <h1 className="text-2xl font-bold">Edit artikel</h1>
      </div>

      <div className="max-w-3xl space-y-4 rounded-lg border bg-card p-5">
        <div className="space-y-1">
          <Label>Judul *</Label>
          <Input value={form.title} onChange={(e) => setForm((x) => ({ ...x, title: e.target.value }))} />
        </div>
        <div className="space-y-1">
          <Label>Slug URL</Label>
          <Input placeholder="contoh-slug-artikel" value={form.slug} onChange={(e) => setForm((x) => ({ ...x, slug: e.target.value }))} />
          <p className="text-xs text-muted-foreground">Kosongkan untuk dibuat otomatis dari judul.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Kategori *</Label>
            <Input value={form.category} onChange={(e) => setForm((x) => ({ ...x, category: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label>Waktu baca (menit)</Label>
            <Input type="number" value={form.read_time} onChange={(e) => setForm((x) => ({ ...x, read_time: e.target.value }))} />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Ringkasan</Label>
          <Textarea rows={2} value={form.excerpt} onChange={(e) => setForm((x) => ({ ...x, excerpt: e.target.value }))} />
        </div>
        <div className="space-y-1">
          <Label>Isi artikel *</Label>
          <Textarea rows={16} value={form.content} onChange={(e) => setForm((x) => ({ ...x, content: e.target.value }))} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}><ImagePlus className="mr-2" size={16} />Ganti cover</Button>
          <span className="text-sm text-muted-foreground">{cover?.name || "Belum ada file baru"}</span>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => setCover(e.target.files?.[0] ?? null)} />
        </div>
        <div className="flex items-center gap-3">
          <Switch checked={form.is_published} onCheckedChange={(value) => setForm((x) => ({ ...x, is_published: value }))} />
          <Label>{isTitikSkala ? "Publikasikan ke situs Titik Skala" : "Publikasikan ke website Ruangkeruang"}</Label>
        </div>
      </div>

      <div className="flex max-w-3xl justify-end gap-2">
        <Button variant="outline" onClick={() => router.push(listPath)}>Batal</Button>
        <Button onClick={() => save.mutate()} disabled={!form.title || !form.content || save.isPending}>
          {save.isPending && <Loader2 className="mr-2 animate-spin" size={14} />}
          Simpan
        </Button>
      </div>
    </div>
  );
}
