"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { ruangkeruangApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft } from "lucide-react";

const blank = { title: "", slug: "", category: "HUNIAN", location: "", excerpt: "", description: "", year: "", status: "", area: "", illustrative: true, featured: false, is_published: false, sort_order: "0" };

export default function RuangkeruangPortfolioCreatePage() {
  const pathname = usePathname();
  const router = useRouter();
  const basePath = pathname.replace(/\/baru$/, "");
  const isTitikSkala = pathname.startsWith("/titik-skala/");
  const site = isTitikSkala ? "titik_skala" : "ruangkeruang";
  const isJourney = pathname.startsWith("/titik-skala/customer-journey");
  const collection = isJourney ? "customer_journey" : "portfolio";
  const [form, setForm] = useState({ ...blank, category: isTitikSkala ? "HUNIAN" : "INTERIOR" });

  const save = useMutation({
    mutationFn: () => {
      const { year, status, area, illustrative, featured, ...fields } = form;
      const payload = {
        ...fields,
        architecture: { collection, year: year ? Number(year) : null, status, area, illustrative, featured, mediaKinds: {} },
        sort_order: Number(form.sort_order) || 0,
      };
      return ruangkeruangApi.createPortfolio(payload, site, collection);
    },
    onSuccess: (created: any) => {
      toast.success(isJourney ? "Customer Journey tersimpan" : "Proyek tersimpan");
      router.push(`${basePath}/${created.id}`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Konten gagal disimpan"),
  });

  return (
    <div className="space-y-6 p-6">
      <div>
        <Link href={basePath} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft size={14} /> Kembali
        </Link>
        <h1 className="mt-2 text-2xl font-bold">{isJourney ? "Tambah Customer Journey" : "Tambah proyek arsitektur"}</h1>
      </div>

      <div className="max-w-2xl space-y-4 rounded-lg border bg-card p-6">
        <div className="space-y-1">
          <Label htmlFor="portfolio-title">{isJourney ? "Judul Customer Journey *" : "Judul proyek *"}</Label>
          <Input id="portfolio-title" value={form.title} onChange={(e) => setForm((v) => ({ ...v, title: e.target.value }))} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="portfolio-slug">Slug URL</Label>
          <Input id="portfolio-slug" placeholder="contoh-slug-proyek" value={form.slug} onChange={(e) => setForm((v) => ({ ...v, slug: e.target.value }))} />
          <p className="text-xs text-muted-foreground">Kosongkan untuk dibuat otomatis dari judul.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="portfolio-category">Kategori *</Label>
            <select id="portfolio-category" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.category} onChange={(e) => setForm((v) => ({ ...v, category: e.target.value }))}>
              {isTitikSkala ? (
                <>
                  <option value="HUNIAN">Hunian</option>
                  <option value="KOMERSIAL">Komersial</option>
                  <option value="HOSPITALITY">Hospitality</option>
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
            <Label htmlFor="portfolio-location">Lokasi</Label>
            <Input id="portfolio-location" value={form.location} onChange={(e) => setForm((v) => ({ ...v, location: e.target.value }))} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="portfolio-year">Tahun desain</Label>
            <Input id="portfolio-year" type="number" min="1900" max="2100" value={form.year} onChange={(e) => setForm((v) => ({ ...v, year: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="portfolio-status">Status desain</Label>
            <Input id="portfolio-status" placeholder="Studi massa" value={form.status} onChange={(e) => setForm((v) => ({ ...v, status: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="portfolio-area">Luas</Label>
            <Input id="portfolio-area" placeholder="opsional" value={form.area} onChange={(e) => setForm((v) => ({ ...v, area: e.target.value }))} />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="portfolio-excerpt">Ringkasan</Label>
          <Input id="portfolio-excerpt" value={form.excerpt} onChange={(e) => setForm((v) => ({ ...v, excerpt: e.target.value }))} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="portfolio-description">Deskripsi</Label>
          <Textarea id="portfolio-description" rows={6} value={form.description} onChange={(e) => setForm((v) => ({ ...v, description: e.target.value }))} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="portfolio-order">Urutan</Label>
            <Input id="portfolio-order" type="number" value={form.sort_order} onChange={(e) => setForm((v) => ({ ...v, sort_order: e.target.value }))} />
          </div>
          <div className="flex items-end gap-3 pb-2">
            <Switch id="portfolio-illustrative" checked={form.illustrative} onCheckedChange={(v) => setForm((x) => ({ ...x, illustrative: v }))} />
            <Label htmlFor="portfolio-illustrative">Studi ilustratif</Label>
          </div>
          {!isJourney && (
            <div className="flex items-end gap-3 pb-2">
              <Switch id="portfolio-featured" checked={form.featured} onCheckedChange={(v) => setForm((x) => ({ ...x, featured: v }))} />
              <Label htmlFor="portfolio-featured">Tampilkan di beranda</Label>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <Switch id="portfolio-published" checked={form.is_published} onCheckedChange={(v) => setForm((x) => ({ ...x, is_published: v }))} />
          <Label htmlFor="portfolio-published">{isTitikSkala ? "Tampilkan di situs Titik Skala" : "Tampilkan di situs Ruangkeruang"}</Label>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" asChild>
            <Link href={basePath}>Batal</Link>
          </Button>
          <Button onClick={() => save.mutate()} disabled={!form.title || save.isPending}>
            {save.isPending ? "Menyimpan..." : "Simpan"}
          </Button>
        </div>
      </div>
    </div>
  );
}
