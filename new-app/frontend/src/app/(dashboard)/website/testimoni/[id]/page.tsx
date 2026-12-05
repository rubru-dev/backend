"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { websiteApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Loader2, MessageSquareQuote } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

function getYoutubeId(url: string): string | null {
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^&\n?#]+)/);
  return match ? match[1] : null;
}

const emptyForm = {
  youtube_url: "",
  nama_klien: "",
  jenis_jasa: "",
  is_published: false,
  sort_order: "0",
};

export default function WebsiteTestimoniEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { _hasHydrated, isSuperAdmin, hasPermission } = useAuthStore();
  const [form, setForm] = useState({ ...emptyForm });
  const [loaded, setLoaded] = useState(false);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["website-testimoni"],
    queryFn: websiteApi.listTestimoni,
  });

  const item = (items as any[]).find((i) => String(i.id) === String(params.id));

  useEffect(() => {
    if (item && !loaded) {
      setForm({
        youtube_url: item.youtube_url,
        nama_klien: item.nama_klien,
        jenis_jasa: item.jenis_jasa,
        is_published: item.is_published,
        sort_order: String(item.sort_order),
      });
      setLoaded(true);
    }
  }, [item, loaded]);

  const updateMut = useMutation({
    mutationFn: () => websiteApi.updateTestimoni(params.id as any, { ...form, sort_order: parseInt(form.sort_order) || 0 }),
    onSuccess: () => {
      toast.success("Testimoni diperbarui");
      qc.invalidateQueries({ queryKey: ["website-testimoni"] });
      router.push("/website/testimoni");
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal"),
  });

  if (_hasHydrated && !isSuperAdmin() && !hasPermission("website", "view")) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</div>;
  }

  if (isLoading || !loaded) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin" /></div>;
  }

  if (!item) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Testimoni tidak ditemukan.</div>;
  }

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <div>
        <Button variant="ghost" size="sm" asChild className="mb-2 -ml-2">
          <Link href="/website/testimoni">
            <ArrowLeft size={14} className="mr-1" /> Kembali
          </Link>
        </Button>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <MessageSquareQuote className="text-orange-500" size={24} />
          Edit Testimoni
        </h1>
      </div>

      <div className="space-y-4 rounded-md border p-5">
        <div className="space-y-1">
          <Label>Link YouTube *</Label>
          <Input
            value={form.youtube_url}
            onChange={(e) => setForm(f => ({ ...f, youtube_url: e.target.value }))}
            placeholder="https://youtu.be/xxxxx"
          />
          {form.youtube_url && getYoutubeId(form.youtube_url) && (
            <img
              src={"https://img.youtube.com/vi/" + getYoutubeId(form.youtube_url) + "/mqdefault.jpg"}
              alt="preview"
              className="w-full max-w-sm rounded-lg mt-2 border"
            />
          )}
        </div>
        <div className="space-y-1">
          <Label>Nama Klien *</Label>
          <Input
            value={form.nama_klien}
            onChange={(e) => setForm(f => ({ ...f, nama_klien: e.target.value }))}
          />
        </div>
        <div className="space-y-1">
          <Label>Jenis Jasa *</Label>
          <Input
            value={form.jenis_jasa}
            onChange={(e) => setForm(f => ({ ...f, jenis_jasa: e.target.value }))}
            placeholder="Contoh: Renovasi Rumah"
          />
        </div>
        <div className="space-y-1">
          <Label>Urutan Tampil</Label>
          <Input
            type="number"
            value={form.sort_order}
            onChange={(e) => setForm(f => ({ ...f, sort_order: e.target.value }))}
          />
        </div>
        <div className="flex items-center gap-3">
          <Switch
            checked={form.is_published}
            onCheckedChange={(v) => setForm(f => ({ ...f, is_published: v }))}
          />
          <Label>Tampilkan di website</Label>
        </div>
      </div>

      <div className="flex gap-2">
        <Button variant="outline" asChild>
          <Link href="/website/testimoni">Batal</Link>
        </Button>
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
