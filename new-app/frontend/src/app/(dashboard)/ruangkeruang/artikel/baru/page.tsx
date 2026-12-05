"use client";

import { useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ruangkeruangApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, ImagePlus, Loader2 } from "lucide-react";

const blank = { title: "", slug: "", excerpt: "", content: "", category: "Inspirasi", author: "Tim Ruangkeruang", read_time: "5", is_published: false };

export default function RuangkeruangArtikelBaruPage() {
  const qc = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const isTitikSkala = pathname.startsWith("/titik-skala/");
  const site = isTitikSkala ? "titik_skala" : "ruangkeruang";
  const listPath = pathname.replace(/\/baru$/, "");
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({ ...blank, author: isTitikSkala ? "Titik Skala" : "Tim Ruangkeruang" });
  const [cover, setCover] = useState<File | null>(null);

  const save = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      Object.entries(form).forEach(([key, value]) => fd.append(key, String(value)));
      if (cover) fd.append("cover", cover);
      return ruangkeruangApi.createArticle(fd, site);
    },
    onSuccess: () => {
      toast.success("Artikel tersimpan");
      qc.invalidateQueries({ queryKey: ["site-articles", site] });
      router.push(listPath);
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Artikel gagal disimpan"),
  });

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.push(listPath)}><ArrowLeft size={18} /></Button>
        <h1 className="text-2xl font-bold">Tambah artikel</h1>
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
          <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}><ImagePlus className="mr-2" size={16} />Pilih cover</Button>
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
