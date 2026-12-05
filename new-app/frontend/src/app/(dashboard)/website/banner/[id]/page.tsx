"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { websiteApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Images, Loader2, Monitor, Smartphone, ArrowLeft } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

// URL relatif agar melewati proxy Next (/api/v1/* → backend). JANGAN pakai NEXT_PUBLIC_API_URL
// di sini: nilainya di-bake saat build (mis. http://localhost:8000) dan di browser production
// jadi src gambar yang broken/mixed-content. Path dari backend berbentuk "/storage/...".
const STORAGE = "/api/v1";

export default function WebsiteBannerEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { _hasHydrated, isSuperAdmin, hasPermission } = useAuthStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const mobileFileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({ title: "", subtitle: "", is_active: true });
  const [file, setFile] = useState<File | null>(null);
  const [mobileFile, setMobileFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [mobilePreview, setMobilePreview] = useState<string | null>(null);
  const [prefilled, setPrefilled] = useState(false);

  // Tidak ada endpoint GET per-item untuk banner — ambil dari query list yang sama
  // dengan halaman daftar (biasanya sudah ter-cache), lalu cari berdasarkan id.
  const { data: banners = [], isLoading } = useQuery({
    queryKey: ["website-banners"],
    queryFn: websiteApi.listBanners,
  });
  const editing = banners.find((b: any) => String(b.id) === String(params.id));

  useEffect(() => {
    if (!editing || prefilled) return;
    setForm({ title: editing.title ?? "", subtitle: editing.subtitle ?? "", is_active: editing.is_active });
    setPreview(editing.image_url ? `${STORAGE}${editing.image_url}` : null);
    setMobilePreview(editing.mobile_image_url ? `${STORAGE}${editing.mobile_image_url}` : null);
    setPrefilled(true);
  }, [editing, prefilled]);

  const updateMut = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      if (file) fd.append("image", file);
      if (mobileFile) fd.append("mobile_image", mobileFile);
      fd.append("title", form.title);
      fd.append("subtitle", form.subtitle);
      fd.append("is_active", String(form.is_active));
      return websiteApi.updateBanner(editing.id, fd);
    },
    onSuccess: () => {
      toast.success("Banner berhasil diperbarui");
      qc.invalidateQueries({ queryKey: ["website-banners"] });
      router.push("/website/banner");
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal"),
  });

  if (_hasHydrated && !isSuperAdmin() && !hasPermission("website", "view")) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</div>;
  }

  if (isLoading) {
    return <div className="flex justify-center h-40 items-center"><Loader2 className="animate-spin text-muted-foreground" /></div>;
  }

  if (!editing) {
    return (
      <div className="p-6 text-center text-muted-foreground py-20">
        Banner tidak ditemukan. <Link href="/website/banner" className="underline">Kembali ke daftar</Link>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <Link href="/website/banner" className="text-sm text-muted-foreground flex items-center gap-1 mb-2 hover:text-foreground">
          <ArrowLeft size={14} /> Kembali ke Banner
        </Link>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Images className="text-orange-500" size={24} />
          Edit Banner
        </h1>
      </div>

      <div className="max-w-2xl space-y-4">
        {/* Desktop image */}
        <div>
          <Label className="flex items-center gap-1 mb-1"><Monitor size={14} /> Gambar Desktop *</Label>
          <p className="text-xs text-muted-foreground mb-2">Ukuran optimal: <strong>1440 × 500 px</strong> (rasio 2.88:1, JPG/PNG/WEBP, maks 10 MB)</p>
          <div
            className="border-2 border-dashed border-slate-200 rounded-lg aspect-video flex items-center justify-center cursor-pointer overflow-hidden bg-slate-50"
            onClick={() => fileRef.current?.click()}
          >
            {preview ? (
              <img src={preview} alt="preview" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center text-muted-foreground text-sm">
                <Images size={28} className="mx-auto mb-2 opacity-50" />
                Klik untuk pilih gambar desktop
              </div>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => {
            const f = e.target.files?.[0]; if (!f) return;
            setFile(f); setPreview(URL.createObjectURL(f));
          }} />
        </div>

        {/* Mobile image */}
        <div>
          <Label className="flex items-center gap-1 mb-1"><Smartphone size={14} /> Gambar Mobile (opsional)</Label>
          <p className="text-xs text-muted-foreground mb-2">Ukuran optimal: <strong>640 × 400 px</strong> (rasio 1.6:1, portrait/square OK)</p>
          <div
            className="border-2 border-dashed border-slate-200 rounded-lg h-32 flex items-center justify-center cursor-pointer overflow-hidden bg-slate-50"
            onClick={() => mobileFileRef.current?.click()}
          >
            {mobilePreview ? (
              <img src={mobilePreview} alt="mobile preview" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center text-muted-foreground text-sm">
                <Smartphone size={24} className="mx-auto mb-1 opacity-50" />
                Klik untuk pilih gambar mobile
              </div>
            )}
          </div>
          <input ref={mobileFileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => {
            const f = e.target.files?.[0]; if (!f) return;
            setMobileFile(f); setMobilePreview(URL.createObjectURL(f));
          }} />
          <p className="text-xs text-muted-foreground mt-1">Jika tidak diisi, gambar desktop juga ditampilkan di layar kecil.</p>
        </div>

        <div className="space-y-1">
          <Label>Judul (opsional)</Label>
          <Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
        </div>
        <div className="flex items-center gap-3">
          <Switch checked={form.is_active} onCheckedChange={(v) => setForm((f) => ({ ...f, is_active: v }))} />
          <Label>Tampilkan di website</Label>
        </div>
      </div>

      <div className="flex max-w-2xl gap-2">
        <Button variant="outline" asChild><Link href="/website/banner">Batal</Link></Button>
        <Button
          className="bg-orange-500 hover:bg-orange-600 text-white"
          onClick={() => updateMut.mutate()}
          disabled={updateMut.isPending}
        >
          {updateMut.isPending && <Loader2 className="animate-spin mr-2" size={14} />}
          Simpan
        </Button>
      </div>
    </div>
  );
}
