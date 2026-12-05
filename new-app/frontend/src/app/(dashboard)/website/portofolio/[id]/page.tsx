"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { websiteApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Briefcase, ArrowLeft, Loader2, Plus, Trash2, Star } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

// URL relatif agar melewati proxy Next (/api/v1/* → backend). JANGAN pakai NEXT_PUBLIC_API_URL
// di sini: nilainya di-bake saat build (mis. http://localhost:8000) dan di browser production
// jadi src gambar yang broken/mixed-content. Path dari backend berbentuk "/storage/...".
const STORAGE = "/api/v1";
const JENIS = ["BANGUN", "RENOVASI", "DESAIN", "INTERIOR"];
const GROUPS = [
  { key: "cover",   label: "Cover"    },
  { key: "termin1", label: "Termin 1" },
  { key: "termin2", label: "Termin 2" },
  { key: "termin3", label: "Termin 3" },
];

function toLocalInput(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const emptyForm = {
  nama_klien: "", slug: "", jenis_jasa: "RENOVASI", deskripsi: "", budget: "",
  luas: "", tanggal_selesai: "", is_published: false, sort_order: "0", scheduled_at: "",
};

export default function WebsitePortofolioEditPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const qc = useQueryClient();
  const { _hasHydrated, isSuperAdmin, hasPermission } = useAuthStore();
  const [form, setForm] = useState({ ...emptyForm });
  const [activeGroup, setActiveGroup] = useState("cover");
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: item, isLoading, refetch } = useQuery({
    queryKey: ["website-portfolio-detail", id],
    queryFn: () => websiteApi.getPortfolio(id),
    enabled: !!id,
  });

  useEffect(() => {
    if (!item) return;
    setForm({
      nama_klien: item.nama_klien,
      slug: item.slug ?? "",
      jenis_jasa: item.jenis_jasa,
      deskripsi: item.deskripsi ?? "",
      budget: String(item.budget),
      luas: String(item.luas),
      tanggal_selesai: item.tanggal_selesai?.split("T")[0] ?? "",
      is_published: item.is_published,
      sort_order: String(item.sort_order),
      scheduled_at: toLocalInput(item.scheduled_at),
    });
  }, [item]);

  const updateMut = useMutation({
    mutationFn: () => websiteApi.updatePortfolio(id, {
      ...form,
      budget: parseFloat(form.budget) || 0,
      luas: parseFloat(form.luas) || 0,
      scheduled_at: form.scheduled_at ? new Date(form.scheduled_at).toISOString() : "",
    }),
    onSuccess: () => {
      toast.success("Portofolio diperbarui");
      qc.invalidateQueries({ queryKey: ["website-portfolio"] });
      refetch();
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal"),
  });

  const uploadImgMut = useMutation({
    mutationFn: ({ files, group }: { files: FileList; group: string }) => {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append("images", f));
      fd.append("group", group);
      return websiteApi.uploadPortfolioImages(id, fd);
    },
    onSuccess: () => { toast.success("Foto diupload"); refetch(); },
    onError: () => toast.error("Gagal upload"),
  });

  const setCoverMut = useMutation({
    mutationFn: (imgId: any) => websiteApi.setPortfolioCover(id, imgId),
    onSuccess: () => refetch(),
  });

  const delImgMut = useMutation({
    mutationFn: (imgId: any) => websiteApi.deletePortfolioImage(id, imgId),
    onSuccess: () => refetch(),
  });

  if (_hasHydrated && !isSuperAdmin() && !hasPermission("website", "view")) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</div>;
  }

  if (isLoading || !item) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin" /></div>;
  }

  const images = item.images ?? [];
  const groupImages = images.filter((img: any) => img.group === activeGroup);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/website/portofolio"><ArrowLeft size={18} /></Link>
        </Button>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Briefcase className="text-orange-500" size={24} />
          Edit Portofolio
        </h1>
      </div>

      <div className="max-w-2xl space-y-4 rounded-lg border bg-card p-5">
        <div className="space-y-1">
          <Label>Nama Klien *</Label>
          <Input value={form.nama_klien} onChange={(e) => setForm(f => ({ ...f, nama_klien: e.target.value }))} />
        </div>
        <div className="space-y-1">
          <Label>Slug URL</Label>
          <Input placeholder="contoh-slug-portofolio" value={form.slug} onChange={(e) => setForm(f => ({ ...f, slug: e.target.value }))} />
          <p className="text-xs text-muted-foreground">Kosongkan untuk tetap pakai slug saat ini.</p>
        </div>
        <div className="space-y-1">
          <Label>Jenis Jasa *</Label>
          <Select value={form.jenis_jasa} onValueChange={(v) => setForm(f => ({ ...f, jenis_jasa: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{JENIS.map(j => <SelectItem key={j} value={j}>{j}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>Luas (m²)</Label>
            <Input type="number" value={form.luas} onChange={(e) => setForm(f => ({ ...f, luas: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label>Budget (Rp)</Label>
            <Input type="number" value={form.budget} onChange={(e) => setForm(f => ({ ...f, budget: e.target.value }))} />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Tanggal Selesai *</Label>
          <Input type="date" value={form.tanggal_selesai} onChange={(e) => setForm(f => ({ ...f, tanggal_selesai: e.target.value }))} />
        </div>
        <div className="space-y-1">
          <Label>Deskripsi</Label>
          <Textarea rows={3} value={form.deskripsi} onChange={(e) => setForm(f => ({ ...f, deskripsi: e.target.value }))} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>Urutan</Label>
            <Input type="number" value={form.sort_order} onChange={(e) => setForm(f => ({ ...f, sort_order: e.target.value }))} />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Switch checked={form.is_published} onCheckedChange={(v) => setForm(f => ({ ...f, is_published: v }))} />
          <Label>Tampilkan di website (Publik)</Label>
        </div>
        {form.is_published && (
          <div className="space-y-1">
            <Label>Jadwalkan Publish (opsional)</Label>
            <Input type="datetime-local" value={form.scheduled_at} onChange={(e) => setForm(f => ({ ...f, scheduled_at: e.target.value }))} />
            <p className="text-xs text-muted-foreground">Kosongkan untuk tampil langsung, atau isi tanggal/jam di masa depan.</p>
          </div>
        )}
      </div>

      <div className="flex max-w-2xl justify-end gap-2">
        <Button variant="outline" asChild>
          <Link href="/website/portofolio">Kembali</Link>
        </Button>
        <Button
          className="bg-orange-500 hover:bg-orange-600 text-white"
          onClick={() => updateMut.mutate()}
          disabled={updateMut.isPending || !form.nama_klien || !form.tanggal_selesai}
        >
          {updateMut.isPending && <Loader2 className="animate-spin mr-2" size={14} />}
          Simpan Perubahan
        </Button>
      </div>

      {/* Galeri Foto */}
      <div className="space-y-4 rounded-lg border bg-card p-5">
        <h2 className="text-lg font-semibold">Foto Portofolio</h2>

        <div className="flex gap-1 border-b pb-2">
          {GROUPS.map((g) => {
            const count = images.filter((img: any) => img.group === g.key).length;
            return (
              <button
                key={g.key}
                onClick={() => setActiveGroup(g.key)}
                className={`px-3 py-1.5 text-sm rounded-t font-medium transition-colors ${
                  activeGroup === g.key
                    ? "bg-orange-500 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {g.label}
                {count > 0 && <span className="ml-1 text-xs opacity-80">({count})</span>}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={uploadImgMut.isPending}>
            {uploadImgMut.isPending ? <Loader2 className="animate-spin mr-2" size={14} /> : <Plus size={14} className="mr-1" />}
            Upload ke {GROUPS.find(g => g.key === activeGroup)?.label}
          </Button>
          <span className="text-xs text-muted-foreground">
            {groupImages.length} foto
          </span>
        </div>
        <input
          ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden"
          onChange={(e) => { if (e.target.files?.length) uploadImgMut.mutate({ files: e.target.files, group: activeGroup }); e.currentTarget.value = ""; }}
        />
        <div className="grid grid-cols-3 gap-2 max-h-96 overflow-y-auto">
          {groupImages.length === 0 ? (
            <div className="col-span-3 text-center py-8 text-muted-foreground text-sm">
              Belum ada foto untuk {GROUPS.find(g => g.key === activeGroup)?.label}
            </div>
          ) : groupImages.map((img: any) => (
            <Card key={img.id} className={`overflow-hidden ${img.is_cover ? "ring-2 ring-orange-500" : ""}`}>
              <div className="relative aspect-video">
                <img src={`${STORAGE}${img.image_url}`} alt="" className="w-full h-full object-cover" />
                {img.is_cover && (
                  <div className="absolute top-1 left-1">
                    <Badge className="bg-orange-500 text-xs px-1 py-0"><Star size={10} className="mr-0.5" />Cover</Badge>
                  </div>
                )}
              </div>
              <CardContent className="p-1 flex gap-1">
                <Button size="sm" variant="ghost" className="flex-1 text-xs h-7" onClick={() => setCoverMut.mutate(img.id)} disabled={img.is_cover}>
                  Set Cover
                </Button>
                <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500" onClick={() => delImgMut.mutate(img.id)}>
                  <Trash2 size={12} />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
