"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { websiteApi } from "@/lib/api/website";
import { useAuthStore } from "@/store/authStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Loader2, Route } from "lucide-react";

function getYoutubeId(url: string) {
  return url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^&\n?#]+)/)?.[1] ?? null;
}

const emptyForm = { judul: "", youtube_url: "", is_published: false, sort_order: "0" };

export default function AlurPesananBaruPage() {
  const router = useRouter();
  const { _hasHydrated, isSuperAdmin, hasPermission } = useAuthStore();
  const [form, setForm] = useState({ ...emptyForm });

  const createMut = useMutation({
    mutationFn: () => websiteApi.createAlurPesanan({ ...form, sort_order: parseInt(form.sort_order) || 0 }),
    onSuccess: () => { toast.success("Video alur pesanan ditambahkan"); router.push("/website/alur-pesanan"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menambahkan video"),
  });

  if (_hasHydrated && !isSuperAdmin() && !hasPermission("website", "view")) return <div className="flex h-64 items-center justify-center text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</div>;

  return <div className="space-y-6 p-6">
    <div>
      <Button variant="ghost" size="sm" asChild className="mb-2 -ml-2"><Link href="/website/alur-pesanan"><ArrowLeft size={16} className="mr-1" /> Kembali</Link></Button>
      <h1 className="flex items-center gap-2 text-2xl font-bold"><Route className="text-orange-500" size={24} /> Tambah Alur Pesanan</h1>
    </div>
    <div className="max-w-xl space-y-4 rounded-lg border bg-card p-5">
      <div className="space-y-1"><Label>Judul *</Label><Input value={form.judul} onChange={(e) => setForm(f => ({ ...f, judul: e.target.value }))} placeholder="Contoh: Proses Pembangunan Rumah" /></div>
      <div className="space-y-1">
        <Label>Link YouTube *</Label>
        <Input value={form.youtube_url} onChange={(e) => setForm(f => ({ ...f, youtube_url: e.target.value }))} placeholder="https://youtu.be/xxxxx" />
        {getYoutubeId(form.youtube_url) && <img src={`https://img.youtube.com/vi/${getYoutubeId(form.youtube_url)}/mqdefault.jpg`} alt="preview" className="mt-2 w-full rounded-lg border" />}
      </div>
      <div className="space-y-1"><Label>Urutan Tampil</Label><Input type="number" value={form.sort_order} onChange={(e) => setForm(f => ({ ...f, sort_order: e.target.value }))} /></div>
      <div className="flex items-center gap-3"><Switch checked={form.is_published} onCheckedChange={(v) => setForm(f => ({ ...f, is_published: v }))} /><Label>Tampilkan di website</Label></div>
    </div>
    <div className="flex max-w-xl justify-end gap-2">
      <Button variant="outline" asChild><Link href="/website/alur-pesanan">Batal</Link></Button>
      <Button disabled={!form.judul || !form.youtube_url || createMut.isPending} onClick={() => createMut.mutate()}>
        {createMut.isPending && <Loader2 className="mr-2 animate-spin" size={14} />}
        Tambah
      </Button>
    </div>
  </div>;
}
