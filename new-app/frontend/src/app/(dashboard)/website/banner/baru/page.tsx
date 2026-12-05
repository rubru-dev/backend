"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { websiteApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Images, Loader2, Monitor, Smartphone, ArrowLeft } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

export default function WebsiteBannerCreatePage() {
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

  const createMut = useMutation({
    mutationFn: () => {
      if (!file) throw new Error("Pilih gambar desktop terlebih dahulu");
      const fd = new FormData();
      fd.append("image", file);
      if (mobileFile) fd.append("mobile_image", mobileFile);
      fd.append("title", form.title);
      fd.append("subtitle", form.subtitle);
      fd.append("is_active", String(form.is_active));
      return websiteApi.createBanner(fd);
    },
    onSuccess: () => {
      toast.success("Banner berhasil ditambahkan");
      qc.invalidateQueries({ queryKey: ["website-banners"] });
      router.push("/website/banner");
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? e.message ?? "Gagal"),
  });

  if (_hasHydrated && !isSuperAdmin() && !hasPermission("website", "view")) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <Link href="/website/banner" className="text-sm text-muted-foreground flex items-center gap-1 mb-2 hover:text-foreground">
          <ArrowLeft size={14} /> Kembali ke Banner
        </Link>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Images className="text-orange-500" size={24} />
          Tambah Banner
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
          onClick={() => createMut.mutate()}
          disabled={createMut.isPending}
        >
          {createMut.isPending && <Loader2 className="animate-spin mr-2" size={14} />}
          Tambah
        </Button>
      </div>
    </div>
  );
}
