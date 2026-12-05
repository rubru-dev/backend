"use client";

import { useState } from "react";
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
import { ArrowLeft, HardHat, Loader2 } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

const JENIS = ["BANGUN", "RENOVASI", "DESAIN", "INTERIOR"];
const STATUS_LIST = [
  { value: "Dalam Proses", label: "Dalam Proses (Berjalan)" },
  { value: "SELESAI", label: "Selesai" },
  { value: "Ditunda", label: "Ditunda" },
];

const emptyForm = {
  nama_klien: "", slug: "", jenis_jasa: "RENOVASI", lokasi: "", budget: "",
  luas: "", tanggal_mulai: "", tanggal_selesai_estimasi: "",
  progress: "0", progress_desc: "", status: "Dalam Proses", deskripsi: "", is_published: false, scheduled_at: "",
};

export default function WebsiteProjekBerjalanBaruPage() {
  const router = useRouter();
  const { _hasHydrated, isSuperAdmin, hasPermission } = useAuthStore();
  const [form, setForm] = useState({ ...emptyForm });

  function buildPayload() {
    return {
      ...form,
      budget: parseFloat(form.budget) || 0,
      luas: parseFloat(form.luas) || 0,
      scheduled_at: form.scheduled_at ? new Date(form.scheduled_at).toISOString() : "",
    };
  }

  const createMut = useMutation({
    mutationFn: () => websiteApi.createProject(buildPayload()),
    onSuccess: (created: any) => { toast.success("Projek ditambahkan"); router.push(`/website/projek-berjalan/${created.id}`); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal"),
  });

  if (_hasHydrated && !isSuperAdmin() && !hasPermission("website", "view")) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => router.push("/website/projek-berjalan")}><ArrowLeft className="w-5 h-5" /></Button>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <HardHat className="text-orange-500" size={24} />
            Tambah Projek
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Isi detail proyek yang sedang berjalan.</p>
        </div>
      </div>

      <div className="max-w-3xl space-y-4 rounded-md border p-5">
        <div className="space-y-1">
          <Label>Nama Klien *</Label>
          <Input value={form.nama_klien} onChange={(e) => setForm(f => ({ ...f, nama_klien: e.target.value }))} />
        </div>
        <div className="space-y-1">
          <Label>Slug URL</Label>
          <Input placeholder="contoh-slug-projek" value={form.slug} onChange={(e) => setForm(f => ({ ...f, slug: e.target.value }))} />
          <p className="text-xs text-muted-foreground">Kosongkan untuk dibuat otomatis dari nama klien.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>Jenis Jasa</Label>
            <Select value={form.jenis_jasa} onValueChange={(v) => setForm(f => ({ ...f, jenis_jasa: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{JENIS.map(j => <SelectItem key={j} value={j}>{j}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm(f => ({ ...f, status: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{STATUS_LIST.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1">
          <Label>Lokasi</Label>
          <Input value={form.lokasi} onChange={(e) => setForm(f => ({ ...f, lokasi: e.target.value }))} />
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
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>Tanggal Mulai *</Label>
            <Input type="date" value={form.tanggal_mulai} onChange={(e) => setForm(f => ({ ...f, tanggal_mulai: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label>Estimasi Selesai</Label>
            <Input type="date" value={form.tanggal_selesai_estimasi} onChange={(e) => setForm(f => ({ ...f, tanggal_selesai_estimasi: e.target.value }))} />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Progress ({form.progress}%)</Label>
          <Input
            type="range" min={0} max={100}
            value={form.progress}
            onChange={(e) => setForm(f => ({ ...f, progress: e.target.value }))}
          />
        </div>
        <div className="space-y-1">
          <Label>Keterangan Progress</Label>
          <Input
            placeholder="Contoh: Pengerjaan struktur bawah"
            value={form.progress_desc}
            onChange={(e) => setForm(f => ({ ...f, progress_desc: e.target.value }))}
          />
        </div>
        <div className="space-y-1">
          <Label>Deskripsi</Label>
          <Textarea rows={3} value={form.deskripsi} onChange={(e) => setForm(f => ({ ...f, deskripsi: e.target.value }))} />
        </div>
        <div className="flex items-center gap-3">
          <Switch checked={form.is_published} onCheckedChange={(v) => setForm(f => ({ ...f, is_published: v }))} />
          <Label>Tampilkan di website</Label>
        </div>
        {form.is_published && (
          <div className="space-y-1">
            <Label>Jadwalkan Publish (opsional)</Label>
            <Input type="datetime-local" value={form.scheduled_at} onChange={(e) => setForm(f => ({ ...f, scheduled_at: e.target.value }))} />
            <p className="text-xs text-muted-foreground">Kosongkan untuk tampil langsung, atau isi tanggal/jam di masa depan.</p>
          </div>
        )}
      </div>

      <div className="flex max-w-3xl justify-end gap-2">
        <Button variant="outline" onClick={() => router.push("/website/projek-berjalan")}>Batal</Button>
        <Button
          className="bg-orange-500 hover:bg-orange-600 text-white"
          onClick={() => createMut.mutate()}
          disabled={createMut.isPending}
        >
          {createMut.isPending && <Loader2 className="animate-spin mr-2" size={14} />}
          Simpan
        </Button>
      </div>
    </div>
  );
}
