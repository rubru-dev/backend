"use client";

import { useRef, useState, useEffect } from "react";
import Link from "next/link";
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

const blank = { title: "", slug: "", category: "HUNIAN", location: "", excerpt: "", description: "", year: "", status: "", area: "", illustrative: true, featured: false, is_published: false, sort_order: "0" };

export default function RuangkeruangPortfolioEditPage() {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const basePath = pathname.slice(0, pathname.length - `/${id}`.length);
  const isTitikSkala = pathname.startsWith("/titik-skala/");
  const site = isTitikSkala ? "titik_skala" : "ruangkeruang";
  const isJourney = pathname.startsWith("/titik-skala/customer-journey");
  const collection = isJourney ? "customer_journey" : "portfolio";
  const [imageKind, setImageKind] = useState("EXTERIOR");
  const [form, setForm] = useState(blank);

  const { data = [], isLoading } = useQuery({
    queryKey: ["portfolio-items", site, collection],
    queryFn: () => ruangkeruangApi.listPortfolios(undefined, site, collection),
  });
  const item = data.find((entry: any) => String(entry.id) === String(id));
  const refresh = () => qc.invalidateQueries({ queryKey: ["portfolio-items", site, collection] });

  useEffect(() => {
    if (!item) return;
    const architecture = item.architecture ?? {};
    setForm({
      title: item.title,
      slug: item.slug ?? "",
      category: item.category,
      location: item.location ?? "",
      excerpt: item.excerpt ?? "",
      description: item.description ?? "",
      year: architecture.year ? String(architecture.year) : "",
      status: architecture.status ?? "",
      area: architecture.area ?? "",
      illustrative: architecture.illustrative ?? false,
      featured: architecture.featured ?? false,
      is_published: item.is_published,
      sort_order: String(item.sort_order ?? 0),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  const save = useMutation({
    mutationFn: () => {
      const { year, status, area, illustrative, featured, ...fields } = form;
      const payload = {
        ...fields,
        architecture: { ...item?.architecture, collection, year: year ? Number(year) : null, status, area, illustrative, featured, mediaKinds: item?.architecture?.mediaKinds ?? {} },
        sort_order: Number(form.sort_order) || 0,
      };
      return ruangkeruangApi.updatePortfolio(id, payload, site, collection);
    },
    onSuccess: () => { toast.success(isJourney ? "Customer Journey tersimpan" : "Proyek tersimpan"); refresh(); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Konten gagal disimpan"),
  });

  const upload = useMutation({
    mutationFn: ({ files }: { files: FileList }) => {
      const fd = new FormData();
      fd.append("kind", imageKind);
      Array.from(files).forEach((file) => fd.append("images", file));
      return ruangkeruangApi.uploadPortfolioImages(id, fd, site, collection);
    },
    onSuccess: () => { toast.success("Foto tersimpan"); refresh(); },
    onError: () => toast.error("Foto gagal diupload"),
  });

  const setView = useMutation({
    mutationFn: ({ image, viewKey }: { image: string; viewKey: string }) => ruangkeruangApi.setPortfolioImageView(id, image, viewKey, site, collection),
    onSuccess: () => refresh(),
    onError: () => toast.error("Sudut foto gagal disimpan"),
  });

  const removeImage = useMutation({
    mutationFn: (image: string) => ruangkeruangApi.deletePortfolioImage(id, image, site, collection),
    onSuccess: () => { toast.success("Foto dihapus"); refresh(); },
    onError: () => toast.error("Foto gagal dihapus"),
  });

  const images: string[] = Array.isArray(item?.images) ? item.images.filter((v: unknown): v is string => typeof v === "string") : [];
  const mediaViews: Record<string, string> = item?.architecture?.mediaViews ?? {};

  if (isLoading) return <div className="flex h-64 items-center justify-center"><Loader2 className="animate-spin" /></div>;
  if (!item) return <div className="p-6 text-muted-foreground">Konten tidak ditemukan. <Link href={basePath} className="underline">Kembali</Link></div>;

  return (
    <div className="space-y-6 p-6">
      <div>
        <Link href={basePath} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft size={14} /> Kembali
        </Link>
        <h1 className="mt-2 text-2xl font-bold">{isJourney ? "Edit Customer Journey" : "Edit proyek arsitektur"}</h1>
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
            <Link href={basePath}>Kembali</Link>
          </Button>
          <Button onClick={() => save.mutate()} disabled={!form.title || save.isPending}>
            {save.isPending ? "Menyimpan..." : "Simpan"}
          </Button>
        </div>
      </div>

      <div className="max-w-2xl space-y-3 rounded-lg border bg-card p-6">
        <h2 className="font-semibold">Foto</h2>
        {item.cover_url ? (
          <img src={item.cover_url} alt={item.title} className="aspect-[4/3] w-full max-w-sm rounded object-cover" />
        ) : (
          <p className="text-sm text-muted-foreground">Belum ada foto cover.</p>
        )}
        <label className="flex max-w-xs items-center gap-2 text-sm">
          Jenis dokumentasi
          <select className="h-10 flex-1 rounded-md border bg-background px-3" value={imageKind} onChange={(e) => setImageKind(e.target.value)}>
            <option value="EXTERIOR">Eksterior / render</option>
            <option value="INTERIOR">Interior</option>
            <option value="AXONOMETRIC">Aksonometri</option>
            <option value="FLOOR_PLAN">Denah</option>
            <option value="CLAY">Model clay</option>
          </select>
        </label>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => { if (e.target.files?.length) upload.mutate({ files: e.target.files }); e.currentTarget.value = ""; }}
        />
        <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={upload.isPending}>
          <ImagePlus className="mr-2" size={16} />
          {upload.isPending ? "Mengupload..." : "Upload foto"}
        </Button>

        {images.length > 0 && (
          <div className="space-y-2 pt-2">
            <Label>Semua foto ({images.length})</Label>
            <p className="text-xs text-muted-foreground">
              Isi &ldquo;Sudut&rdquo; (contoh: depan, samping-kiri, belakang) pada minimal 2 foto model/maket proyek ini agar muncul di viewer 3D beranda.
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {images.map((image) => (
                <div key={image} className="space-y-1 rounded-md border p-2">
                  <img src={`/storage/${image}`} alt="" className="aspect-[4/3] w-full rounded object-cover" />
                  <Input
                    placeholder="Sudut (opsional)"
                    defaultValue={mediaViews[image] ?? ""}
                    onBlur={(e) => { if (e.target.value !== (mediaViews[image] ?? "")) setView.mutate({ image, viewKey: e.target.value }); }}
                    className="h-8 text-xs"
                  />
                  <Button type="button" variant="ghost" size="sm" className="h-7 w-full text-xs text-destructive" onClick={() => removeImage.mutate(image)} disabled={removeImage.isPending}>
                    Hapus
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
