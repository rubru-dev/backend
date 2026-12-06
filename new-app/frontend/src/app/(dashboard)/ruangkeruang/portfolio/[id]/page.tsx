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
import { ArrowLeft, ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";

const blank = { title: "", slug: "", category: "HUNIAN", location: "", excerpt: "", description: "", year: "", status: "", area: "", illustrative: true, featured: false, is_published: false, sort_order: "0" };

type Chapter = { title: string; body: string; mediaIndexes: string };
type Material = { name: string; finish: string; reason: string; swatchUrl: string };
type DesignForm = { brief: string; siteContext: string; lightNotes: string; architectQuote: string; architectName: string; chapters: Chapter[]; materials: Material[] };
const blankDesign: DesignForm = { brief: "", siteContext: "", lightNotes: "", architectQuote: "", architectName: "", chapters: [], materials: [] };

type Stage = { title: string; dateRange: string; progressPercent: string; challenge: string; solution: string; contractorNote: string; ownerNote: string; mediaIndexes: string; compareRenderIndex: string; comparePhotoIndex: string };
type KeyMoment = { title: string; body: string; mediaIndex: string };
type JourneyForm = { summary: string; startDate: string; endDate: string; durationLabel: string; ownerDisplayName: string; ownerTestimonial: string; publishConsent: boolean; stages: Stage[]; keyMoments: KeyMoment[] };
const blankJourney: JourneyForm = { summary: "", startDate: "", endDate: "", durationLabel: "", ownerDisplayName: "", ownerTestimonial: "", publishConsent: false, stages: [], keyMoments: [] };
const blankStage: Stage = { title: "", dateRange: "", progressPercent: "", challenge: "", solution: "", contractorNote: "", ownerNote: "", mediaIndexes: "", compareRenderIndex: "", comparePhotoIndex: "" };
const blankMoment: KeyMoment = { title: "", body: "", mediaIndex: "" };
const blankChapter: Chapter = { title: "", body: "", mediaIndexes: "" };
const blankMaterial: Material = { name: "", finish: "", reason: "", swatchUrl: "" };

function toIndexList(value: string): number[] { return value.split(",").map(v => Number(v.trim())).filter(n => Number.isInteger(n) && n >= 0); }
function toIndex(value: string): number | undefined { const n = Number(value.trim()); return value.trim() !== "" && Number.isInteger(n) && n >= 0 ? n : undefined; }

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
  const [designForm, setDesignForm] = useState<DesignForm>(blankDesign);
  const [journeyForm, setJourneyForm] = useState<JourneyForm>(blankJourney);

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
    const design = architecture.design ?? {};
    setDesignForm({
      brief: design.brief ?? "", siteContext: design.siteContext ?? "", lightNotes: design.lightNotes ?? "",
      architectQuote: design.architectQuote ?? "", architectName: design.architectName ?? "",
      chapters: Array.isArray(design.chapters) ? design.chapters.map((c: any) => ({ title: c?.title ?? "", body: c?.body ?? "", mediaIndexes: Array.isArray(c?.mediaIndexes) ? c.mediaIndexes.join(",") : "" })) : [],
      materials: Array.isArray(design.materials) ? design.materials.map((m: any) => ({ name: m?.name ?? "", finish: m?.finish ?? "", reason: m?.reason ?? "", swatchUrl: m?.swatchUrl ?? "" })) : [],
    });
    const journey = architecture.journey ?? {};
    setJourneyForm({
      summary: journey.summary ?? "", startDate: journey.startDate ?? "", endDate: journey.endDate ?? "", durationLabel: journey.durationLabel ?? "",
      ownerDisplayName: journey.ownerDisplayName ?? "", ownerTestimonial: journey.ownerTestimonial ?? "", publishConsent: journey.publishConsent ?? false,
      stages: Array.isArray(journey.stages) ? journey.stages.map((s: any) => ({
        title: s?.title ?? "", dateRange: s?.dateRange ?? "", progressPercent: typeof s?.progressPercent === "number" ? String(s.progressPercent) : "",
        challenge: s?.challenge ?? "", solution: s?.solution ?? "", contractorNote: s?.contractorNote ?? "", ownerNote: s?.ownerNote ?? "",
        mediaIndexes: Array.isArray(s?.mediaIndexes) ? s.mediaIndexes.join(",") : "",
        compareRenderIndex: typeof s?.compareRenderIndex === "number" ? String(s.compareRenderIndex) : "",
        comparePhotoIndex: typeof s?.comparePhotoIndex === "number" ? String(s.comparePhotoIndex) : "",
      })) : [],
      keyMoments: Array.isArray(journey.keyMoments) ? journey.keyMoments.map((m: any) => ({ title: m?.title ?? "", body: m?.body ?? "", mediaIndex: typeof m?.mediaIndex === "number" ? String(m.mediaIndex) : "" })) : [],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  const save = useMutation({
    mutationFn: () => {
      const { year, status, area, illustrative, featured, ...fields } = form;
      const design = {
        brief: designForm.brief || undefined, siteContext: designForm.siteContext || undefined, lightNotes: designForm.lightNotes || undefined,
        architectQuote: designForm.architectQuote || undefined, architectName: designForm.architectName || undefined,
        chapters: designForm.chapters.filter(c => c.title && c.body).map(c => ({ title: c.title, body: c.body, mediaIndexes: toIndexList(c.mediaIndexes) })),
        materials: designForm.materials.filter(m => m.name).map(m => ({ name: m.name, finish: m.finish || undefined, reason: m.reason || undefined, swatchUrl: m.swatchUrl || undefined })),
      };
      const journey = {
        summary: journeyForm.summary || undefined, startDate: journeyForm.startDate || undefined, endDate: journeyForm.endDate || undefined, durationLabel: journeyForm.durationLabel || undefined,
        ownerDisplayName: journeyForm.ownerDisplayName || undefined, ownerTestimonial: journeyForm.ownerTestimonial || undefined, publishConsent: journeyForm.publishConsent,
        stages: journeyForm.stages.filter(s => s.title).map(s => ({
          title: s.title, dateRange: s.dateRange || undefined, progressPercent: s.progressPercent ? Number(s.progressPercent) : undefined,
          challenge: s.challenge || undefined, solution: s.solution || undefined, contractorNote: s.contractorNote || undefined, ownerNote: s.ownerNote || undefined,
          mediaIndexes: toIndexList(s.mediaIndexes), compareRenderIndex: toIndex(s.compareRenderIndex), comparePhotoIndex: toIndex(s.comparePhotoIndex),
        })),
        keyMoments: journeyForm.keyMoments.filter(m => m.title && m.body).map(m => ({ title: m.title, body: m.body, mediaIndex: toIndex(m.mediaIndex) })),
      };
      const payload = {
        ...fields,
        architecture: {
          ...item?.architecture, collection, year: year ? Number(year) : null, status, area, illustrative, featured,
          mediaKinds: item?.architecture?.mediaKinds ?? {},
          ...(isJourney ? { journey } : { design }),
        },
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

  const setTime = useMutation({
    mutationFn: ({ image, timeOfDay }: { image: string; timeOfDay: string }) => ruangkeruangApi.setPortfolioImageTime(id, image, timeOfDay, site, collection),
    onSuccess: () => refresh(),
    onError: () => toast.error("Waktu foto gagal disimpan"),
  });

  const setHotspots = useMutation({
    mutationFn: ({ image, hotspots }: { image: string; hotspots: unknown[] }) => ruangkeruangApi.setPortfolioImageHotspots(id, image, hotspots, site, collection),
    onSuccess: () => refresh(),
    onError: () => toast.error("Hotspot foto gagal disimpan"),
  });

  const removeImage = useMutation({
    mutationFn: (image: string) => ruangkeruangApi.deletePortfolioImage(id, image, site, collection),
    onSuccess: () => { toast.success("Foto dihapus"); refresh(); },
    onError: () => toast.error("Foto gagal dihapus"),
  });

  const images: string[] = Array.isArray(item?.images) ? item.images.filter((v: unknown): v is string => typeof v === "string") : [];
  const mediaViews: Record<string, string> = item?.architecture?.mediaViews ?? {};
  const mediaTimeOfDay: Record<string, string> = item?.architecture?.mediaTimeOfDay ?? {};
  const mediaHotspots: Record<string, { x: number; y: number; title: string; material?: string; note?: string }[]> = item?.architecture?.mediaHotspots ?? {};

  function hotspotsToText(spots: { x: number; y: number; title: string; material?: string; note?: string }[] | undefined) {
    return (spots ?? []).map((s) => [s.x, s.y, s.title, s.material ?? "", s.note ?? ""].join("|")).join("\n");
  }
  function parseHotspotsText(text: string) {
    return text.split("\n").map((line) => line.trim()).filter(Boolean).flatMap((line) => {
      const [x, y, title, material, note] = line.split("|").map((part) => part.trim());
      const nx = Number(x); const ny = Number(y);
      if (!Number.isFinite(nx) || !Number.isFinite(ny) || !title) return [];
      return [{ x: nx, y: ny, title, ...(material ? { material } : {}), ...(note ? { note } : {}) }];
    });
  }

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
              Isi &ldquo;Sudut&rdquo; (contoh: depan, samping-kiri, belakang) pada minimal 2 foto model/maket proyek ini agar muncul di viewer 3D beranda. Angka di pojok setiap foto adalah indeksnya — dipakai pada field &ldquo;indeks foto&rdquo; di bawah.
              {!isJourney && " Isi “Waktu foto” pada minimal 2 foto yang sama posisinya agar muncul di slider pagi/sore/malam. “Hotspot material” menandai titik material pada 1 foto (format per baris: x|y|judul|material|catatan, x dan y dalam persen 0-100)."}
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {images.map((image, index) => (
                <div key={image} className="relative space-y-1 rounded-md border p-2">
                  <span className="absolute left-3 top-3 z-10 rounded bg-black/70 px-1.5 py-0.5 text-xs font-mono text-white">{index}</span>
                  <img src={`/storage/${image}`} alt="" className="aspect-[4/3] w-full rounded object-cover" />
                  <Input
                    placeholder="Sudut (opsional)"
                    defaultValue={mediaViews[image] ?? ""}
                    onBlur={(e) => { if (e.target.value !== (mediaViews[image] ?? "")) setView.mutate({ image, viewKey: e.target.value }); }}
                    className="h-8 text-xs"
                  />
                  {!isJourney && (
                    <>
                      <select
                        className="h-8 w-full rounded-md border bg-background px-2 text-xs"
                        defaultValue={mediaTimeOfDay[image] ?? ""}
                        onBlur={(e) => { if (e.target.value !== (mediaTimeOfDay[image] ?? "")) setTime.mutate({ image, timeOfDay: e.target.value }); }}
                      >
                        <option value="">Waktu foto (opsional)</option>
                        <option value="PAGI">Pagi</option>
                        <option value="SIANG">Siang</option>
                        <option value="SORE">Sore</option>
                        <option value="MALAM">Malam</option>
                      </select>
                      <Textarea
                        placeholder={"Hotspot material (opsional)\nx|y|judul|material|catatan per baris"}
                        defaultValue={hotspotsToText(mediaHotspots[image])}
                        onBlur={(e) => { const next = parseHotspotsText(e.target.value); if (JSON.stringify(next) !== JSON.stringify(mediaHotspots[image] ?? [])) setHotspots.mutate({ image, hotspots: next }); }}
                        rows={2}
                        className="text-xs"
                      />
                    </>
                  )}
                  <Button type="button" variant="ghost" size="sm" className="h-7 w-full text-xs text-destructive" onClick={() => removeImage.mutate(image)} disabled={removeImage.isPending}>
                    Hapus
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {!isJourney && (
        <div className="max-w-2xl space-y-5 rounded-lg border bg-card p-6">
          <div>
            <h2 className="font-semibold">Cerita desain</h2>
            <p className="text-xs text-muted-foreground">Tampil di halaman detail proyek (brief, konsep, material, kutipan arsitek).</p>
          </div>
          <div className="space-y-1">
            <Label>Brief (01)</Label>
            <Textarea rows={3} value={designForm.brief} onChange={(e) => setDesignForm(v => ({ ...v, brief: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label>Konteks tapak (02)</Label>
            <Textarea rows={3} value={designForm.siteContext} onChange={(e) => setDesignForm(v => ({ ...v, siteContext: e.target.value }))} />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Bab konsep (03)</Label>
              <Button type="button" size="sm" variant="outline" onClick={() => setDesignForm(v => ({ ...v, chapters: [...v.chapters, { ...blankChapter }] }))}><Plus size={14} className="mr-1" />Tambah bab</Button>
            </div>
            {designForm.chapters.map((chapter, index) => (
              <div key={index} className="space-y-2 rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">Bab {index + 1}</span>
                  <Button type="button" size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => setDesignForm(v => ({ ...v, chapters: v.chapters.filter((_, i) => i !== index) }))}><Trash2 size={14} /></Button>
                </div>
                <Input placeholder="Judul bab" value={chapter.title} onChange={(e) => setDesignForm(v => ({ ...v, chapters: v.chapters.map((c, i) => i === index ? { ...c, title: e.target.value } : c) }))} />
                <Textarea rows={2} placeholder="Isi bab" value={chapter.body} onChange={(e) => setDesignForm(v => ({ ...v, chapters: v.chapters.map((c, i) => i === index ? { ...c, body: e.target.value } : c) }))} />
                <Input placeholder="Indeks foto, pisah koma (contoh: 0,2)" value={chapter.mediaIndexes} onChange={(e) => setDesignForm(v => ({ ...v, chapters: v.chapters.map((c, i) => i === index ? { ...c, mediaIndexes: e.target.value } : c) }))} />
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Material (04)</Label>
              <Button type="button" size="sm" variant="outline" onClick={() => setDesignForm(v => ({ ...v, materials: [...v.materials, { ...blankMaterial }] }))}><Plus size={14} className="mr-1" />Tambah material</Button>
            </div>
            {designForm.materials.map((material, index) => (
              <div key={index} className="space-y-2 rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">Material {index + 1}</span>
                  <Button type="button" size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => setDesignForm(v => ({ ...v, materials: v.materials.filter((_, i) => i !== index) }))}><Trash2 size={14} /></Button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input placeholder="Nama material" value={material.name} onChange={(e) => setDesignForm(v => ({ ...v, materials: v.materials.map((m, i) => i === index ? { ...m, name: e.target.value } : m) }))} />
                  <Input placeholder="Finishing (opsional)" value={material.finish} onChange={(e) => setDesignForm(v => ({ ...v, materials: v.materials.map((m, i) => i === index ? { ...m, finish: e.target.value } : m) }))} />
                </div>
                <Input placeholder="Alasan pemilihan (opsional)" value={material.reason} onChange={(e) => setDesignForm(v => ({ ...v, materials: v.materials.map((m, i) => i === index ? { ...m, reason: e.target.value } : m) }))} />
                <Input placeholder="URL swatch (opsional)" value={material.swatchUrl} onChange={(e) => setDesignForm(v => ({ ...v, materials: v.materials.map((m, i) => i === index ? { ...m, swatchUrl: e.target.value } : m) }))} />
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <Label>Catatan cahaya (06)</Label>
            <Textarea rows={2} value={designForm.lightNotes} onChange={(e) => setDesignForm(v => ({ ...v, lightNotes: e.target.value }))} />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Kutipan arsitek</Label>
              <Textarea rows={2} value={designForm.architectQuote} onChange={(e) => setDesignForm(v => ({ ...v, architectQuote: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Nama arsitek</Label>
              <Input value={designForm.architectName} onChange={(e) => setDesignForm(v => ({ ...v, architectName: e.target.value }))} />
            </div>
          </div>
        </div>
      )}

      {isJourney && (
        <div className="max-w-2xl space-y-5 rounded-lg border bg-card p-6">
          <div>
            <h2 className="font-semibold">Perjalanan pelanggan</h2>
            <p className="text-xs text-muted-foreground">Tampil di halaman detail Customer Journey dan sebagai testimoni di beranda.</p>
          </div>
          <div className="space-y-1">
            <Label>Ringkasan</Label>
            <Textarea rows={3} value={journeyForm.summary} onChange={(e) => setJourneyForm(v => ({ ...v, summary: e.target.value }))} />
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Tanggal mulai</Label>
              <Input type="date" value={journeyForm.startDate} onChange={(e) => setJourneyForm(v => ({ ...v, startDate: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Tanggal selesai</Label>
              <Input type="date" value={journeyForm.endDate} onChange={(e) => setJourneyForm(v => ({ ...v, endDate: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Label durasi</Label>
              <Input placeholder="contoh: 8 bulan" value={journeyForm.durationLabel} onChange={(e) => setJourneyForm(v => ({ ...v, durationLabel: e.target.value }))} />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Tahapan pembangunan</Label>
              <Button type="button" size="sm" variant="outline" onClick={() => setJourneyForm(v => ({ ...v, stages: [...v.stages, { ...blankStage }] }))}><Plus size={14} className="mr-1" />Tambah tahap</Button>
            </div>
            {journeyForm.stages.map((stage, index) => (
              <div key={index} className="space-y-2 rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">Tahap {index + 1}</span>
                  <Button type="button" size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => setJourneyForm(v => ({ ...v, stages: v.stages.filter((_, i) => i !== index) }))}><Trash2 size={14} /></Button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input placeholder="Judul tahap" value={stage.title} onChange={(e) => setJourneyForm(v => ({ ...v, stages: v.stages.map((s, i) => i === index ? { ...s, title: e.target.value } : s) }))} />
                  <Input placeholder="Rentang tanggal (contoh: Jan–Feb 2026)" value={stage.dateRange} onChange={(e) => setJourneyForm(v => ({ ...v, stages: v.stages.map((s, i) => i === index ? { ...s, dateRange: e.target.value } : s) }))} />
                </div>
                <Input type="number" min="0" max="100" placeholder="Progres % (opsional)" value={stage.progressPercent} onChange={(e) => setJourneyForm(v => ({ ...v, stages: v.stages.map((s, i) => i === index ? { ...s, progressPercent: e.target.value } : s) }))} />
                <Textarea rows={2} placeholder="Kendala (sisi kontraktor, opsional)" value={stage.challenge} onChange={(e) => setJourneyForm(v => ({ ...v, stages: v.stages.map((s, i) => i === index ? { ...s, challenge: e.target.value } : s) }))} />
                <Textarea rows={2} placeholder="Solusi (opsional)" value={stage.solution} onChange={(e) => setJourneyForm(v => ({ ...v, stages: v.stages.map((s, i) => i === index ? { ...s, solution: e.target.value } : s) }))} />
                <Textarea rows={2} placeholder="Catatan kontraktor lain (opsional)" value={stage.contractorNote} onChange={(e) => setJourneyForm(v => ({ ...v, stages: v.stages.map((s, i) => i === index ? { ...s, contractorNote: e.target.value } : s) }))} />
                <Textarea rows={2} placeholder="Catatan pemilik rumah (opsional, tampil bila izin publikasi aktif)" value={stage.ownerNote} onChange={(e) => setJourneyForm(v => ({ ...v, stages: v.stages.map((s, i) => i === index ? { ...s, ownerNote: e.target.value } : s) }))} />
                <div className="grid gap-2 sm:grid-cols-3">
                  <Input placeholder="Indeks foto tahap, pisah koma" value={stage.mediaIndexes} onChange={(e) => setJourneyForm(v => ({ ...v, stages: v.stages.map((s, i) => i === index ? { ...s, mediaIndexes: e.target.value } : s) }))} />
                  <Input placeholder="Indeks foto render (before/after)" value={stage.compareRenderIndex} onChange={(e) => setJourneyForm(v => ({ ...v, stages: v.stages.map((s, i) => i === index ? { ...s, compareRenderIndex: e.target.value } : s) }))} />
                  <Input placeholder="Indeks foto hasil jadi (before/after)" value={stage.comparePhotoIndex} onChange={(e) => setJourneyForm(v => ({ ...v, stages: v.stages.map((s, i) => i === index ? { ...s, comparePhotoIndex: e.target.value } : s) }))} />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Momen penting</Label>
              <Button type="button" size="sm" variant="outline" onClick={() => setJourneyForm(v => ({ ...v, keyMoments: [...v.keyMoments, { ...blankMoment }] }))}><Plus size={14} className="mr-1" />Tambah momen</Button>
            </div>
            {journeyForm.keyMoments.map((moment, index) => (
              <div key={index} className="space-y-2 rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">Momen {index + 1}</span>
                  <Button type="button" size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => setJourneyForm(v => ({ ...v, keyMoments: v.keyMoments.filter((_, i) => i !== index) }))}><Trash2 size={14} /></Button>
                </div>
                <Input placeholder="Judul momen" value={moment.title} onChange={(e) => setJourneyForm(v => ({ ...v, keyMoments: v.keyMoments.map((m, i) => i === index ? { ...m, title: e.target.value } : m) }))} />
                <Textarea rows={2} placeholder="Cerita momen" value={moment.body} onChange={(e) => setJourneyForm(v => ({ ...v, keyMoments: v.keyMoments.map((m, i) => i === index ? { ...m, body: e.target.value } : m) }))} />
                <Input placeholder="Indeks foto (opsional)" value={moment.mediaIndex} onChange={(e) => setJourneyForm(v => ({ ...v, keyMoments: v.keyMoments.map((m, i) => i === index ? { ...m, mediaIndex: e.target.value } : m) }))} />
              </div>
            ))}
          </div>

          <div className="space-y-3 rounded-md border p-3">
            <p className="text-xs font-medium text-muted-foreground">Testimoni pemilik</p>
            <Input placeholder="Nama yang ditampilkan" value={journeyForm.ownerDisplayName} onChange={(e) => setJourneyForm(v => ({ ...v, ownerDisplayName: e.target.value }))} />
            <Textarea rows={3} placeholder="Kutipan testimoni" value={journeyForm.ownerTestimonial} onChange={(e) => setJourneyForm(v => ({ ...v, ownerTestimonial: e.target.value }))} />
            <div className="flex items-center gap-3">
              <Switch id="journey-consent" checked={journeyForm.publishConsent} onCheckedChange={(v) => setJourneyForm(x => ({ ...x, publishConsent: v }))} />
              <Label htmlFor="journey-consent">Pemilik mengizinkan nama &amp; testimoni dipublikasikan</Label>
            </div>
            <p className="text-xs text-muted-foreground">Nama, testimoni, dan catatan pemilik di tahapan hanya tampil di situs bila izin ini aktif.</p>
          </div>

          <div className="flex justify-end">
            <Button onClick={() => save.mutate()} disabled={!form.title || save.isPending}>
              {save.isPending ? "Menyimpan..." : "Simpan perjalanan"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
