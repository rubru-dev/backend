"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { websiteApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Briefcase, ArrowLeft, Loader2 } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

const JENIS = ["BANGUN", "RENOVASI", "DESAIN", "INTERIOR"];

const emptyForm = {
  nama_klien: "", slug: "", jenis_jasa: "RENOVASI", deskripsi: "", budget: "",
  luas: "", tanggal_selesai: "", is_published: false, sort_order: "0", scheduled_at: "",
};

export default function WebsitePortofolioBaruPage() {
  const router = useRouter();
  const { _hasHydrated, isSuperAdmin, hasPermission } = useAuthStore();
  const [form, setForm] = useState({ ...emptyForm });

  const createMut = useMutation({
    mutationFn: () => websiteApi.createPortfolio({
      ...form,
      budget: parseFloat(form.budget) || 0,
      luas: parseFloat(form.luas) || 0,
      scheduled_at: form.scheduled_at ? new Date(form.scheduled_at).toISOString() : "",
    }),
    onSuccess: (created: any) => {
      toast.success("Portofolio ditambahkan");
      router.push(`/website/portofolio/${created.id}`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal"),
  });

  if (_hasHydrated && !isSuperAdmin() && !hasPermission("website", "view")) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/website/portofolio"><ArrowLeft size={18} /></Link>
        </Button>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Briefcase className="text-orange-500" size={24} />
          Tambah Portofolio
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
          <p className="text-xs text-muted-foreground">Kosongkan untuk dibuat otomatis dari nama klien.</p>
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
          <Link href="/website/portofolio">Batal</Link>
        </Button>
        <Button
          className="bg-orange-500 hover:bg-orange-600 text-white"
          onClick={() => createMut.mutate()}
          disabled={createMut.isPending || !form.nama_klien || !form.tanggal_selesai}
        >
          {createMut.isPending && <Loader2 className="animate-spin mr-2" size={14} />}
          Simpan & Lanjut Upload Foto
        </Button>
      </div>
    </div>
  );
}
