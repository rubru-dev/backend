"use client";

import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { websiteApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Images, Plus, Trash2, Loader2, Edit2, Smartphone } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAuthStore } from "@/store/authStore";
import { useState } from "react";

// URL relatif agar melewati proxy Next (/api/v1/* → backend). JANGAN pakai NEXT_PUBLIC_API_URL
// di sini: nilainya di-bake saat build (mis. http://localhost:8000) dan di browser production
// jadi src gambar yang broken/mixed-content. Path dari backend berbentuk "/storage/...".
const STORAGE = "/api/v1";

export default function WebsiteBannerPage() {
  const qc = useQueryClient();
  const { _hasHydrated, isSuperAdmin, hasPermission } = useAuthStore();
  const [confirmBanner, setConfirmBanner] = useState<any>(null);

  const { data: banners = [], isLoading } = useQuery({
    queryKey: ["website-banners"],
    queryFn: websiteApi.listBanners,
  });

  const deleteMut = useMutation({
    mutationFn: (id: any) => websiteApi.deleteBanner(id),
    onSuccess: () => { toast.success("Banner dihapus"); qc.invalidateQueries({ queryKey: ["website-banners"] }); },
    onError: () => toast.error("Gagal menghapus"),
  });

  if (_hasHydrated && !isSuperAdmin() && !hasPermission("website", "view")) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Images className="text-orange-500" size={24} />
            Banner / Hero Carousel
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Kelola gambar banner. Upload gambar desktop dan mobile secara terpisah.
          </p>
        </div>
        <Button asChild className="bg-orange-500 hover:bg-orange-600 text-white">
          <Link href="/website/banner/baru"><Plus size={16} className="mr-1" /> Tambah Banner</Link>
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center h-40 items-center">
          <Loader2 className="animate-spin text-muted-foreground" />
        </div>
      ) : banners.length === 0 ? (
        <div className="text-center text-muted-foreground py-20">Belum ada banner.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {banners.map((b: any) => (
            <Card key={b.id} className="overflow-hidden">
              <div className="relative aspect-video bg-slate-100">
                {b.image_url ? (
                  <img src={`${STORAGE}${b.image_url}`} alt={b.title ?? "Banner"} className="w-full h-full object-cover" />
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Tidak ada gambar</div>
                )}
                <div className="absolute top-2 right-2 flex gap-1">
                  <Badge variant={b.is_active ? "default" : "secondary"} className={b.is_active ? "bg-green-500" : ""}>
                    {b.is_active ? "Aktif" : "Nonaktif"}
                  </Badge>
                  {b.mobile_image_url && (
                    <Badge className="bg-blue-500 text-white"><Smartphone size={10} /></Badge>
                  )}
                </div>
              </div>
              <CardContent className="p-3">
                <p className="font-semibold text-sm truncate">{b.title || <span className="text-muted-foreground italic">Tanpa judul</span>}</p>
                <div className="flex gap-2 mt-3">
                  <Button size="sm" variant="outline" asChild className="flex-1">
                    <Link href={`/website/banner/${b.id}`}><Edit2 size={14} className="mr-1" /> Edit</Link>
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => setConfirmBanner(b)} disabled={deleteMut.isPending}>
                    <Trash2 size={14} />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!confirmBanner}
        onClose={() => setConfirmBanner(null)}
        onConfirm={() => { deleteMut.mutate(confirmBanner?.id); setConfirmBanner(null); }}
        description={`Banner "${confirmBanner?.title || "ini"}" akan dihapus permanen.`}
        loading={deleteMut.isPending}
      />
    </div>
  );
}
