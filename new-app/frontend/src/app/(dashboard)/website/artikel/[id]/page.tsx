"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { websiteApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { FileText, ImageIcon, Loader2, ArrowLeft } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { compressImageFile } from "@/lib/compress-image";

const STORAGE = "/api/v1";

// "YYYY-MM-DDTHH:mm" lokal untuk <input type="datetime-local"> — dari/ke ISO string backend
function toLocalInput(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const emptyForm = {
  judul: "", slug: "", excerpt: "", konten: "", kategori: "",
  author: "", read_time: "5", is_published: false, scheduled_at: "",
};

export default function WebsiteArtikelEditPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { _hasHydrated, isSuperAdmin, hasPermission } = useAuthStore();
  const [form, setForm] = useState({ ...emptyForm });
  const [loaded, setLoaded] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: item, isLoading } = useQuery({
    queryKey: ["website-artikel-detail", id],
    queryFn: () => websiteApi.getArtikel(Number(id)),
    enabled: !!id,
  });

  const { data: kategoris = [] } = useQuery({
    queryKey: ["artikel-kategori"],
    queryFn: websiteApi.listArtikelKategori,
  });

  useEffect(() => {
    if (!item || loaded) return;
    setForm({
      judul: item.judul, slug: item.slug ?? "", excerpt: item.excerpt ?? "",
      konten: item.konten ?? "", kategori: item.kategori,
      author: item.author, read_time: String(item.read_time),
      is_published: item.is_published,
      scheduled_at: toLocalInput(item.scheduled_at),
    });
    setCoverPreview(item.cover_url ? `${STORAGE}${item.cover_url}` : null);
    setLoaded(true);
  }, [item, loaded]);

  function buildFormData() {
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (k === "scheduled_at") {
        fd.append(k, v ? new Date(v as string).toISOString() : "");
      } else {
        fd.append(k, String(v));
      }
    });
    if (coverFile) fd.append("cover", coverFile);
    return fd;
  }

  const updateMut = useMutation({
    mutationFn: () => websiteApi.updateArtikel(Number(id), buildFormData()),
    onSuccess: () => toast.success("Artikel diperbarui"),
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal"),
  });

  async function uploadInlineImage(file: File): Promise<string> {
    const fd = new FormData();
    fd.append("image", file);
    const url = await websiteApi.uploadImage(fd);
    return `${STORAGE}${url}`;
  }

  if (_hasHydrated && !isSuperAdmin() && !hasPermission("website", "view")) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</div>;
  }

  if (isLoading || !loaded) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin" /></div>;
  }

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div>
        <Link href="/website/artikel" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-2">
          <ArrowLeft size={14} /> Kembali ke daftar artikel
        </Link>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <FileText className="text-orange-500" size={24} />
          Edit Artikel
        </h1>
        <p className="text-muted-foreground text-sm mt-1">Kelola artikel/blog website.</p>
      </div>

      <div className="space-y-4">
        {/* Cover */}
        <div
          className="border-2 border-dashed border-slate-200 rounded-lg cursor-pointer overflow-hidden bg-slate-50"
          onClick={() => fileRef.current?.click()}
        >
          {coverPreview ? (
            <img src={coverPreview} alt="cover" className="w-full h-auto block" />
          ) : (
            <div className="h-32 flex items-center justify-center">
              <div className="text-center text-muted-foreground text-sm">
                <ImageIcon size={24} className="mx-auto mb-1 opacity-50" />
                Klik untuk pilih foto cover
              </div>
            </div>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return;
          const compressed = await compressImageFile(f);
          setCoverFile(compressed); setCoverPreview(URL.createObjectURL(compressed));
        }} />

        <div className="space-y-1">
          <Label>Judul *</Label>
          <Input value={form.judul} onChange={(e) => setForm(f => ({ ...f, judul: e.target.value }))} />
        </div>

        <div className="space-y-1">
          <Label>Slug URL</Label>
          <Input placeholder="contoh-slug-artikel" value={form.slug} onChange={(e) => setForm(f => ({ ...f, slug: e.target.value }))} />
          <p className="text-xs text-muted-foreground">Kosongkan untuk mempertahankan slug saat ini.</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>Kategori *</Label>
            <Select
              value={form.kategori}
              onValueChange={(v) => setForm(f => ({ ...f, kategori: v }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Pilih kategori..." />
              </SelectTrigger>
              <SelectContent>
                {(kategoris as any[]).map((k: any) => (
                  <SelectItem key={k.id} value={k.nama}>{k.nama}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Author</Label>
            <Input value={form.author} onChange={(e) => setForm(f => ({ ...f, author: e.target.value }))} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>Estimasi Baca (menit)</Label>
            <Input type="number" min={1} value={form.read_time} onChange={(e) => setForm(f => ({ ...f, read_time: e.target.value }))} />
          </div>
        </div>

        <div className="space-y-1">
          <Label>Ringkasan (Excerpt)</Label>
          <Textarea rows={2} placeholder="Ringkasan singkat artikel..." value={form.excerpt} onChange={(e) => setForm(f => ({ ...f, excerpt: e.target.value }))} />
        </div>

        <div className="space-y-1">
          <Label>Konten *</Label>
          <RichTextEditor
            value={form.konten}
            onChange={(html) => setForm(f => ({ ...f, konten: html }))}
            uploadImageFn={uploadInlineImage}
          />
        </div>

        <div className="flex items-center gap-3">
          <Switch checked={form.is_published} onCheckedChange={(v) => setForm(f => ({ ...f, is_published: v }))} />
          <Label>Publish (tampilkan di website)</Label>
        </div>

        {form.is_published && (
          <div className="space-y-1">
            <Label>Jadwalkan Publish (opsional)</Label>
            <Input
              type="datetime-local"
              value={form.scheduled_at}
              onChange={(e) => setForm(f => ({ ...f, scheduled_at: e.target.value }))}
            />
            <p className="text-xs text-muted-foreground">
              Kosongkan untuk tampil langsung. Isi tanggal/jam di masa depan supaya artikel baru muncul di website otomatis saat waktunya tiba.
            </p>
          </div>
        )}
      </div>

      <div className="flex gap-2 justify-end border-t pt-4">
        <Button variant="outline" onClick={() => router.push("/website/artikel")}>Kembali</Button>
        <Button
          className="bg-orange-500 hover:bg-orange-600 text-white"
          onClick={() => updateMut.mutate()}
          disabled={updateMut.isPending}
        >
          {updateMut.isPending && <Loader2 className="animate-spin mr-2" size={14} />}
          Simpan Perubahan
        </Button>
      </div>
    </div>
  );
}
