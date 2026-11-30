"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { contentApi } from "@/lib/api/content";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { FileSpreadsheet, Plus, Pencil, Trash2, ExternalLink } from "lucide-react";

// ── Mengikuti kolom "Report Sosmed Template.xlsx" — satu tab per akun Instagram ──

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const STATUS_OPTIONS = ["Draft", "Siap Publish", "Done", "Revisi"];
const FORMAT_OPTIONS = ["Feed (IG)", "Reels (IG)", "Story (IG)", "Carousel (IG)"];

interface Account {
  id: string;
  platform: string;
  account_name: string;
}

interface ReportRow {
  id: string;
  account_id: string;
  judul_konten: string | null;
  link_konten: string | null;
  tanggal: string | null;
  tanggal_produksi: string | null;
  status: string | null;
  pilar: string | null;
  format: string | null;
  views: number;
  likes: number;
  comments: number;
  reposts: number;
  shares: number;
  saves: number;
  data_source: string;
}

function bulanLabel(tanggal: string | null) {
  if (!tanggal) return "—";
  const d = new Date(`${tanggal}T00:00:00`);
  return `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

const EMPTY_FORM = {
  judul_konten: "",
  link_konten: "",
  tanggal: new Date().toISOString().split("T")[0],
  tanggal_produksi: "",
  status: "Draft",
  pilar: "",
  format: "Feed (IG)",
  views: "0",
  likes: "0",
  comments: "0",
  reposts: "0",
  shares: "0",
  saves: "0",
};

function RowDialog({
  open, onClose, accountId, existing,
}: {
  open: boolean;
  onClose: () => void;
  accountId: string;
  existing?: ReportRow | null;
}) {
  const qc = useQueryClient();
  const isEdit = !!existing;
  const [form, setForm] = useState(
    existing
      ? {
          judul_konten: existing.judul_konten ?? "",
          link_konten: existing.link_konten ?? "",
          tanggal: existing.tanggal ?? "",
          tanggal_produksi: existing.tanggal_produksi ?? "",
          status: existing.status ?? "Draft",
          pilar: existing.pilar ?? "",
          format: existing.format ?? "Feed (IG)",
          views: String(existing.views ?? 0),
          likes: String(existing.likes ?? 0),
          comments: String(existing.comments ?? 0),
          reposts: String(existing.reposts ?? 0),
          shares: String(existing.shares ?? 0),
          saves: String(existing.saves ?? 0),
        }
      : EMPTY_FORM,
  );
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const createMut = useMutation({
    mutationFn: (data: any) => contentApi.createPostMetric(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["social-report", accountId] }); toast.success("Baris ditambahkan"); onClose(); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menyimpan"),
  });
  const updateMut = useMutation({
    mutationFn: (data: any) => contentApi.updatePostMetric(existing!.id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["social-report", accountId] }); toast.success("Baris diperbarui"); onClose(); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menyimpan"),
  });
  const busy = createMut.isPending || updateMut.isPending;

  function submit() {
    const payload: any = {
      account_id: accountId,
      judul_konten: form.judul_konten || null,
      link_konten: form.link_konten || null,
      tanggal: form.tanggal,
      tanggal_produksi: form.tanggal_produksi || null,
      status: form.status || null,
      pilar: form.pilar || null,
      format: form.format || null,
      views: parseInt(form.views) || 0,
      likes: parseInt(form.likes) || 0,
      comments: parseInt(form.comments) || 0,
      reposts: parseInt(form.reposts) || 0,
      shares: parseInt(form.shares) || 0,
      saves: parseInt(form.saves) || 0,
    };
    if (isEdit) updateMut.mutate(payload);
    else createMut.mutate(payload);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Konten" : "Tambah Konten"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label>Judul Konten</Label>
            <Input value={form.judul_konten} onChange={(e) => set("judul_konten", e.target.value)} placeholder="Judul konten..." />
          </div>
          <div className="space-y-1">
            <Label>Link Konten</Label>
            <Input value={form.link_konten} onChange={(e) => set("link_konten", e.target.value)} placeholder="https://instagram.com/..." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Tanggal Produksi</Label>
              <Input type="date" value={form.tanggal_produksi} onChange={(e) => set("tanggal_produksi", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Tanggal Publish *</Label>
              <Input type="date" value={form.tanggal} onChange={(e) => set("tanggal", e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Format</Label>
              <Select value={form.format} onValueChange={(v) => set("format", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FORMAT_OPTIONS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label>Pilar</Label>
            <Input value={form.pilar} onChange={(e) => set("pilar", e.target.value)} placeholder="Contoh: PROGRESS, EDUKASI, TESTIMONI..." />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1"><Label>Views</Label><Input type="number" min={0} value={form.views} onChange={(e) => set("views", e.target.value)} /></div>
            <div className="space-y-1"><Label>Likes</Label><Input type="number" min={0} value={form.likes} onChange={(e) => set("likes", e.target.value)} /></div>
            <div className="space-y-1"><Label>Comments</Label><Input type="number" min={0} value={form.comments} onChange={(e) => set("comments", e.target.value)} /></div>
            <div className="space-y-1"><Label>Repost</Label><Input type="number" min={0} value={form.reposts} onChange={(e) => set("reposts", e.target.value)} /></div>
            <div className="space-y-1"><Label>Share</Label><Input type="number" min={0} value={form.shares} onChange={(e) => set("shares", e.target.value)} /></div>
            <div className="space-y-1"><Label>Save</Label><Input type="number" min={0} value={form.saves} onChange={(e) => set("saves", e.target.value)} /></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Batal</Button>
          <Button onClick={submit} disabled={busy || !form.tanggal}>
            {busy ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Tambah"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AccountSheet({ account }: { account: Account }) {
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRow, setEditRow] = useState<ReportRow | null>(null);
  const [deleteRow, setDeleteRow] = useState<ReportRow | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["social-report", account.id],
    queryFn: () => contentApi.listPostMetrics({ account_id: account.id, per_page: 200 }),
  });
  const rows: ReportRow[] = (data?.items ?? []).slice().sort((a: ReportRow, b: ReportRow) => (a.tanggal ?? "").localeCompare(b.tanggal ?? ""));

  const deleteMut = useMutation({
    mutationFn: (id: string) => contentApi.deletePostMetric(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["social-report", account.id] }); toast.success("Baris dihapus"); setDeleteRow(null); },
    onError: () => toast.error("Gagal menghapus baris"),
  });

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          Isi konten yang sudah/akan publish di akun <strong>{account.account_name}</strong>. Data ini manual (bukan dari API Instagram) dan tampil berdampingan dengan data otomatis di BD Report &amp; Analytics.
        </p>
        <Button size="sm" onClick={() => { setEditRow(null); setDialogOpen(true); }}>
          <Plus className="h-4 w-4 mr-1.5" /> Tambah Konten
        </Button>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <p className="text-center text-muted-foreground py-12 text-sm">Memuat...</p>
          ) : rows.length === 0 ? (
            <p className="text-center text-muted-foreground py-12 text-sm">Belum ada konten untuk akun ini.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>No.</TableHead>
                  <TableHead>Bulan</TableHead>
                  <TableHead>Tgl Produksi</TableHead>
                  <TableHead>Tgl Publish</TableHead>
                  <TableHead>Judul Konten</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Pilar</TableHead>
                  <TableHead>Format</TableHead>
                  <TableHead className="text-right">Views</TableHead>
                  <TableHead className="text-right">Likes</TableHead>
                  <TableHead className="text-right">Comments</TableHead>
                  <TableHead className="text-right">Repost</TableHead>
                  <TableHead className="text-right">Share</TableHead>
                  <TableHead className="text-right">Save</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, idx) => (
                  <TableRow key={row.id}>
                    <TableCell>{idx + 1}</TableCell>
                    <TableCell className="whitespace-nowrap">{bulanLabel(row.tanggal)}</TableCell>
                    <TableCell className="whitespace-nowrap">{row.tanggal_produksi ?? "—"}</TableCell>
                    <TableCell className="whitespace-nowrap">{row.tanggal ?? "—"}</TableCell>
                    <TableCell className="max-w-[220px]">
                      <div className="truncate">{row.judul_konten ?? "—"}</div>
                      {row.link_konten && (
                        <a href={row.link_konten} target="_blank" rel="noreferrer" className="text-xs text-blue-600 hover:underline flex items-center gap-1">
                          <ExternalLink className="h-3 w-3" /> Buka
                        </a>
                      )}
                    </TableCell>
                    <TableCell>{row.status ?? "—"}</TableCell>
                    <TableCell>{row.pilar ?? "—"}</TableCell>
                    <TableCell>{row.format ?? "—"}</TableCell>
                    <TableCell className="text-right font-mono">{row.views.toLocaleString("id-ID")}</TableCell>
                    <TableCell className="text-right font-mono">{row.likes.toLocaleString("id-ID")}</TableCell>
                    <TableCell className="text-right font-mono">{row.comments.toLocaleString("id-ID")}</TableCell>
                    <TableCell className="text-right font-mono">{row.reposts.toLocaleString("id-ID")}</TableCell>
                    <TableCell className="text-right font-mono">{row.shares.toLocaleString("id-ID")}</TableCell>
                    <TableCell className="text-right font-mono">{row.saves.toLocaleString("id-ID")}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditRow(row); setDialogOpen(true); }}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => setDeleteRow(row)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <RowDialog open={dialogOpen} onClose={() => { setDialogOpen(false); setEditRow(null); }} accountId={account.id} existing={editRow} />

      <Dialog open={!!deleteRow} onOpenChange={() => setDeleteRow(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Hapus Baris Konten?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Baris yang dihapus tidak bisa dikembalikan.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteRow(null)}>Batal</Button>
            <Button variant="destructive" disabled={deleteMut.isPending} onClick={() => deleteRow && deleteMut.mutate(deleteRow.id)}>
              {deleteMut.isPending ? "Menghapus..." : "Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function SocialReportPage() {
  const { data: accounts = [], isLoading } = useQuery<Account[]>({
    queryKey: ["social-accounts"],
    queryFn: () => contentApi.listAccounts(),
  });
  const igAccounts = accounts.filter((a) => a.platform === "INSTAGRAM");
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const currentTab = activeTab ?? igAccounts[0]?.id;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <FileSpreadsheet className="h-6 w-6 text-orange-500" />
          Social Media Report
        </h1>
        <p className="text-muted-foreground text-sm">Input manual konten per akun Instagram — dibandingkan dengan data otomatis di BD Report &amp; Analytics.</p>
      </div>

      {isLoading ? (
        <p className="text-center text-muted-foreground py-12">Memuat akun...</p>
      ) : igAccounts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Belum ada akun Instagram yang terdaftar. Minta Content Creator/Admin menambahkan akun lewat menu <strong>Sosial Media</strong> terlebih dahulu.
          </CardContent>
        </Card>
      ) : (
        <Tabs value={currentTab} onValueChange={setActiveTab}>
          <TabsList className="flex-wrap h-auto">
            {igAccounts.map((acc) => (
              <TabsTrigger key={acc.id} value={acc.id}>{acc.account_name}</TabsTrigger>
            ))}
          </TabsList>
          {igAccounts.map((acc) => (
            <TabsContent key={acc.id} value={acc.id} className="mt-4">
              <AccountSheet account={acc} />
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}
