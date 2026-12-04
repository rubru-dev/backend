"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ruangkeruangApi } from "@/lib/api/website";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Save } from "lucide-react";

const defaults = { name: "Titik Skala", headline: "Ruang yang dirancang untuk hidup.", description: "", company_name: "", address: "", phone: "", email: "", whatsapp: "", location: "" };

export default function TitikSkalaProfilePage() {
  const qc = useQueryClient();
  const [profile, setProfile] = useState(defaults);
  const { data = [], isLoading } = useQuery({ queryKey: ["ruangkeruang-settings"], queryFn: ruangkeruangApi.getSettings });
  useEffect(() => {
    const value = data.find((item: any) => item.key === "titik_skala")?.value;
    if (value && typeof value === "object") setProfile({ ...defaults, ...value });
  }, [data]);
  const save = useMutation({
    mutationFn: () => ruangkeruangApi.saveSetting("titik_skala", profile),
    onSuccess: () => { toast.success("Profil Titik Skala tersimpan"); qc.invalidateQueries({ queryKey: ["ruangkeruang-settings"] }); },
    onError: () => toast.error("Profil belum berhasil disimpan"),
  });
  const change = (key: keyof typeof defaults) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setProfile(current => ({ ...current, [key]: event.target.value }));
  if (isLoading) return <div className="flex h-40 items-center justify-center"><Loader2 className="animate-spin" /></div>;
  return <main className="max-w-3xl space-y-6 p-6">
    <div><h1 className="text-2xl font-bold">Profil Situs Titik Skala</h1><p className="mt-1 text-sm text-muted-foreground">Identitas dan kontak yang dipakai situs Titik Skala. Data ini disimpan terpisah dari profil Ruangkeruang.</p></div>
    <section className="space-y-4 rounded-lg border bg-card p-5">
      <div className="space-y-1"><Label htmlFor="ts-name">Nama studio</Label><Input id="ts-name" value={profile.name} onChange={change("name")} maxLength={100} /></div>
      <div className="space-y-1"><Label htmlFor="ts-headline">Headline beranda</Label><Input id="ts-headline" value={profile.headline} onChange={change("headline")} maxLength={200} /></div>
      <div className="space-y-1"><Label htmlFor="ts-description">Pengantar studio</Label><Textarea id="ts-description" rows={5} value={profile.description} onChange={change("description")} maxLength={3000} /></div>
      <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-1"><Label htmlFor="ts-email">Email</Label><Input id="ts-email" type="email" value={profile.email} onChange={change("email")} maxLength={254} /></div><div className="space-y-1"><Label htmlFor="ts-whatsapp">WhatsApp</Label><Input id="ts-whatsapp" value={profile.whatsapp} onChange={change("whatsapp")} maxLength={50} /></div></div>
      <div className="space-y-1"><Label htmlFor="ts-location">Lokasi studio</Label><Input id="ts-location" value={profile.location} onChange={change("location")} maxLength={200} /></div>
      <div className="space-y-1"><Label htmlFor="ts-company-name">Nama perusahaan</Label><Input id="ts-company-name" value={profile.company_name} onChange={change("company_name")} maxLength={200} /></div>
      <div className="space-y-1"><Label htmlFor="ts-address">Alamat lengkap</Label><Textarea id="ts-address" rows={3} value={profile.address} onChange={change("address")} maxLength={1000} /></div>
      <div className="space-y-1"><Label htmlFor="ts-phone">Telepon perusahaan</Label><Input id="ts-phone" type="tel" value={profile.phone} onChange={change("phone")} maxLength={50} /></div>
    </section>
    <Button onClick={() => save.mutate()} disabled={save.isPending || !profile.name.trim() || !profile.headline.trim()}><Save className="mr-2" size={16} />{save.isPending ? "Menyimpan..." : "Simpan profil"}</Button>
  </main>;
}
