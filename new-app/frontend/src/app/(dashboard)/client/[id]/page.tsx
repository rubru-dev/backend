"use client";

import { useState, useRef, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { clientApi } from "@/lib/api/clientManage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CameraPlayer } from "@/components/camera-player";
import { CameraControls } from "@/components/camera-controls";
import { useAuthStore } from "@/store/authStore";
import {
  ArrowLeft, Plus, Trash2, Pencil, Save, X, Upload, Image as ImageIcon,
  FileText, Calendar, Phone, User, TrendingUp, Users, Eye, Video, Receipt,
  Folder, FolderOpen, ChevronLeft, Wifi, WifiOff,
} from "lucide-react";

// ─── helpers ──────────────────────────────────────────────────────────────────
// URL relatif agar melewati proxy Next (/api/v1/* → backend). JANGAN pakai NEXT_PUBLIC_API_URL
// di sini: nilainya di-bake saat build (mis. http://localhost:8000) dan di browser production
// jadi src gambar yang broken/mixed-content. file_url dari backend berbentuk "/storage/...".
const API_BASE = "/api/v1";
function fileUrl(p: string | null) { return p ? `${API_BASE}${p}` : null; }
function fmtRp(v: any) { return "Rp " + (Number(v) || 0).toLocaleString("id-ID"); }
function fmtDate(d?: string | null) {
  if (!d) return "-";
  return new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

const STATUS_PEKERJAAN = ["Dalam Proses", "Selesai", "Tertunda"];
const STATUS_PROYEK = ["Berjalan", "Selesai", "Ditunda"];
const STATUS_BAYAR = ["Belum Dibayar", "Sudah Dibayar"];

// ─────────────────────────────────────────────────────────────────────────────
// TAB: INFO PROYEK
// ─────────────────────────────────────────────────────────────────────────────
function TabInfo({ pid, project }: { pid: number; project: any }) {
  const qc = useQueryClient();
  const [editAccount, setEditAccount] = useState(false);
  const [formA, setFormA] = useState({ password: "", is_active: true });
  const connections = project.connections ?? {};
  const operationalProjects = Array.isArray(connections.operational_projects) ? connections.operational_projects : [];
  const admProject = connections.adm_finance_project;
  const invoiceSummary = connections.invoices ?? { total: 0, lunas: 0 };

  const { mutate: saveAccount, isPending: savingA } = useMutation({
    mutationFn: (data: any) => clientApi.updateAccount(pid, data),
    onSuccess: () => { toast.success("Akun diperbarui"); qc.invalidateQueries({ queryKey: ["client-project", pid] }); setEditAccount(false); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menyimpan akun"),
  });

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Info Proyek */}
      <Card>
        <CardContent className="pt-5">
          <div className="mb-4">
            <h3 className="font-semibold text-gray-800">Info Proyek</h3>
            <p className="mt-1 text-xs text-gray-500">Data teknis dibaca otomatis dari Projek Sipil/Interior dan tidak diinput ulang di sini.</p>
          </div>
          <dl className="space-y-3 text-sm">
              {[
                { label: "Nama Proyek", value: project.nama_proyek },
                { label: "Klien", value: project.klien },
                { label: "Alamat", value: project.alamat },
                { label: "Status", value: project.status_proyek },
                { label: "Progress", value: `${project.progress_persen}%` },
                { label: "Mulai", value: fmtDate(project.tanggal_mulai) },
                { label: "Target Internal", value: fmtDate(project.live_project?.tanggal_selesai ?? project.tanggal_selesai) },
                { label: "Timeline Client", value: "Target setiap pekerjaan otomatis H+10 hari kalender" },
              ].map(({ label, value }) => (
                <div key={label} className="grid grid-cols-5 gap-2">
                  <dt className="col-span-2 text-gray-500">{label}</dt>
                  <dd className="col-span-3 font-medium">{value ?? "-"}</dd>
                </div>
              ))}
          </dl>
          <div className="mt-5 border-t pt-4">
            <p className="mb-3 text-sm font-semibold text-gray-800">Koneksi Data</p>
            <dl className="space-y-3 text-sm">
              <div className="grid grid-cols-5 gap-2">
                <dt className="col-span-2 text-gray-500">Data Klien</dt>
                <dd className="col-span-3 font-medium text-green-700">Terhubung ke {project.lead?.nama ?? project.klien}</dd>
              </div>
              <div className="grid grid-cols-5 gap-2">
                <dt className="col-span-2 text-gray-500">Proyek Operasional</dt>
                <dd className={`col-span-3 font-medium ${operationalProjects.length > 0 ? "text-gray-800" : "text-amber-700"}`}>
                  {operationalProjects.length > 0
                    ? operationalProjects.map((item: any) => `${item.nama_proyek || `Proyek #${item.id}`} (${item.type === "interior" ? "Interior" : "Sipil"})`).join(", ")
                    : "Belum terhubung"}
                </dd>
              </div>
              <div className="grid grid-cols-5 gap-2">
                <dt className="col-span-2 text-gray-500">Administrasi Projek</dt>
                <dd className={`col-span-3 font-medium ${admProject ? "text-gray-800" : "text-amber-700"}`}>
                  {admProject ? `${admProject.nama_proyek || `Proyek #${admProject.id}`} (${admProject.status})` : "Belum terhubung"}
                </dd>
              </div>
              <div className="grid grid-cols-5 gap-2">
                <dt className="col-span-2 text-gray-500">Invoice dan Kwitansi</dt>
                <dd className="col-span-3 font-medium text-gray-800">
                  {invoiceSummary.total} invoice, {invoiceSummary.lunas} lunas
                </dd>
              </div>
            </dl>
          </div>
        </CardContent>
      </Card>

      {/* Akun Portal */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-800">Akun Portal Klien</h3>
            {!editAccount
              ? <Button size="sm" variant="outline" onClick={() => { setFormA({ password: "", is_active: project.account?.is_active ?? true }); setEditAccount(true); }}>
                  <Pencil className="w-3 h-3 mr-1" />Edit
                </Button>
              : <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditAccount(false)}><X className="w-3 h-3" /></Button>
                  <Button size="sm" disabled={savingA} onClick={() => saveAccount(formA)}><Save className="w-3 h-3 mr-1" />Simpan</Button>
                </div>
            }
          </div>
          {!editAccount ? (
            <dl className="space-y-3 text-sm">
              <div className="grid grid-cols-5 gap-2"><dt className="col-span-2 text-gray-500">Username</dt><dd className="col-span-3 font-mono font-medium">{project.account?.username ?? "-"}</dd></div>
              <div className="grid grid-cols-5 gap-2"><dt className="col-span-2 text-gray-500">Status Akun</dt>
                <dd className="col-span-3">
                  <Badge className={project.account?.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}>
                    {project.account?.is_active ? "Aktif" : "Nonaktif"}
                  </Badge>
                </dd>
              </div>
              <div className="grid grid-cols-5 gap-2"><dt className="col-span-2 text-gray-500">Last Login</dt><dd className="col-span-3">{fmtDate(project.account?.last_login_at)}</dd></div>
              <div className="mt-3 p-3 bg-gray-50 rounded-lg text-xs text-gray-500">
                <p className="font-medium text-gray-700 mb-1">URL Portal Klien</p>
                <a
                  href={project.portal_url ?? "https://client.rubru.id/"}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center break-all font-mono font-medium text-blue-700 underline underline-offset-2"
                >
                  {project.portal_url ?? "https://client.rubru.id/"}
                </a>
              </div>
            </dl>
          ) : (
            <div className="space-y-3">
              <div>
                <Label>Reset Password (kosongkan jika tidak diubah)</Label>
                <Input type="password" value={formA.password} onChange={(e) => setFormA((f) => ({ ...f, password: e.target.value }))} placeholder="Password baru..." />
              </div>
              <div>
                <Label>Status Akun</Label>
                <Select value={formA.is_active ? "aktif" : "nonaktif"} onValueChange={(v) => setFormA((f) => ({ ...f, is_active: v === "aktif" }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="aktif">Aktif</SelectItem>
                    <SelectItem value="nonaktif">Nonaktif</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: PEMBAYARAN (Invoice dari Finance + Termin Manual)
// ─────────────────────────────────────────────────────────────────────────────
function TabPembayaran({ pid }: { pid: number }) {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>({ termin_ke: "", nama_termin: "", tagihan: "", retensi: "", status: "Belum Dibayar", jatuh_tempo: "", tanggal_bayar: "", catatan: "" });
  const [confirmDel, setConfirmDel] = useState<any>(null);

  const { data: items = [], isLoading } = useQuery({ queryKey: ["client-payments", pid], queryFn: () => clientApi.listPayments(pid) });
  const { data: invoices = [], isLoading: loadingInv } = useQuery({ queryKey: ["client-invoices", pid], queryFn: () => clientApi.listInvoices(pid) });
  const { data: assignableInvoices = [], isLoading: loadingAssignable } = useQuery({
    queryKey: ["client-assignable-invoices", pid],
    queryFn: () => clientApi.listAssignableInvoices(pid),
  });

  const { mutate: assignInv, isPending: assigning } = useMutation({
    mutationFn: ({ invId }: { invId: number }) => clientApi.assignInvoice(pid, invId),
    onSuccess: () => { toast.success("Invoice berhasil di-assign ke portal"); qc.invalidateQueries({ queryKey: ["client-assignable-invoices", pid] }); qc.invalidateQueries({ queryKey: ["client-invoices", pid] }); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal assign"),
  });

  const { mutate: unassignInv, isPending: unassigning } = useMutation({
    mutationFn: ({ invId }: { invId: number }) => clientApi.unassignInvoice(pid, invId),
    onSuccess: () => { toast.success("Invoice dicabut dari portal"); qc.invalidateQueries({ queryKey: ["client-assignable-invoices", pid] }); qc.invalidateQueries({ queryKey: ["client-invoices", pid] }); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal unassign"),
  });

  function openCreate() { setEditing(null); setForm({ termin_ke: (items.length + 1).toString(), nama_termin: `Termin ${items.length + 1}`, tagihan: "", retensi: "0", status: "Belum Dibayar", jatuh_tempo: "", tanggal_bayar: "", catatan: "" }); setShowForm(true); }
  function openEdit(item: any) { setEditing(item); setForm({ termin_ke: item.termin_ke, nama_termin: item.nama_termin, tagihan: item.tagihan, retensi: item.retensi, status: item.status, jatuh_tempo: item.jatuh_tempo?.slice(0, 10) ?? "", tanggal_bayar: item.tanggal_bayar?.slice(0, 10) ?? "", catatan: item.catatan ?? "" }); setShowForm(true); }

  const { mutate: save, isPending } = useMutation({
    mutationFn: (data: any) => editing ? clientApi.updatePayment(pid, editing.id, data) : clientApi.createPayment(pid, data),
    onSuccess: () => { toast.success(editing ? "Termin diperbarui" : "Pembayaran manual dikonfirmasi ke portal klien"); qc.invalidateQueries({ queryKey: ["client-payments", pid] }); setShowForm(false); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menyimpan"),
  });

  const { mutate: del, isPending: deleting } = useMutation({
    mutationFn: (id: number) => clientApi.deletePayment(pid, id),
    onSuccess: () => { toast.success("Termin dihapus"); qc.invalidateQueries({ queryKey: ["client-payments", pid] }); setConfirmDel(null); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menghapus"),
  });

  const totalTagihan = items.reduce((s: number, i: any) => s + Number(i.tagihan), 0);
  const totalLunas = items.filter((i: any) => i.status === "Sudah Dibayar").reduce((s: number, i: any) => s + Number(i.tagihan), 0);

  const invStatusBg = (s: string) => s === "Lunas" ? "bg-green-100 text-green-700" : s === "Terbit" ? "bg-blue-100 text-blue-700" : "bg-yellow-100 text-yellow-700";

  return (
    <div className="space-y-6">
      {/* Invoice dari Finance */}
      <div>
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-orange-500" />
            Invoice &amp; Kwitansi (dari Finance)
          </h3>
          <Button size="sm" onClick={() => setShowAssignDialog(true)}>
            <Plus className="w-4 h-4 mr-1" />Tambah Invoice
          </Button>
        </div>
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>No. Invoice</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Tgl Terbit</TableHead>
                  <TableHead className="w-20"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingInv ? <TableRow><TableCell colSpan={5}><Skeleton className="h-16" /></TableCell></TableRow>
                  : invoices.length === 0
                    ? <TableRow><TableCell colSpan={5} className="text-center text-gray-400 py-6 text-sm">Belum ada invoice yang di-assign. Klik &quot;Tambah Invoice&quot; untuk menambahkan dari data Finance.</TableCell></TableRow>
                    : invoices.map((inv: any) => (
                      <TableRow key={inv.id}>
                        <TableCell className="font-mono text-sm">{inv.invoice_number}</TableCell>
                        <TableCell className="font-medium">{fmtRp(inv.grand_total)}</TableCell>
                        <TableCell><Badge className={invStatusBg(inv.status)}>{inv.status}</Badge></TableCell>
                        <TableCell>{fmtDate(inv.head_finance_at)}</TableCell>
                        <TableCell>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500" title="Cabut dari portal"
                            disabled={unassigning}
                            onClick={() => unassignInv({ invId: inv.id })}
                          >
                            <X className="w-3 h-3" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Dialog assign invoice dari Finance */}
      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Tambah Invoice dari Finance</DialogTitle></DialogHeader>
          <div className="text-xs text-gray-500 mb-3">
            Pilih invoice yang sudah ditandatangani (Terbit/Lunas) untuk ditampilkan di portal klien.
          </div>
          {loadingAssignable ? <Skeleton className="h-40" /> : assignableInvoices.length === 0 ? (
            <div className="text-center py-8 text-gray-400 text-sm">
              Belum ada invoice Terbit/Lunas untuk proyek ini.<br />
              <span className="text-xs">Invoice harus sudah ditandatangani oleh Head Finance.</span>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>No. Invoice</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignableInvoices.map((inv: any) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-medium">{inv.invoice_number ?? `INV-${inv.id}`}</TableCell>
                    <TableCell>{fmtRp(inv.grand_total)}</TableCell>
                    <TableCell><Badge className={invStatusBg(inv.status)}>{inv.status}</Badge></TableCell>
                    <TableCell>{fmtDate(inv.tanggal)}</TableCell>
                    <TableCell className="text-right">
                      {inv.is_assigned ? (
                        <Button size="sm" variant="outline" disabled={unassigning} onClick={() => unassignInv({ invId: inv.id })}
                          className="text-red-600 border-red-200 hover:bg-red-50"
                        >
                          <X className="w-3 h-3 mr-1" />Cabut
                        </Button>
                      ) : (
                        <Button size="sm" disabled={assigning} onClick={() => assignInv({ invId: inv.id })}>
                          <Plus className="w-3 h-3 mr-1" />Assign
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DialogContent>
      </Dialog>

      {/* Pembayaran manual ke portal klien */}
      <div>
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-sm font-semibold text-gray-700">Pembayaran Manual (Client Portal)</h3>
          <div className="flex gap-4 text-xs text-gray-500">
            <span>Total: <strong className="text-gray-800">{fmtRp(totalTagihan)}</strong></span>
            <span>Terbayar: <strong className="text-green-600">{fmtRp(totalLunas)}</strong></span>
            <span>Sisa: <strong className="text-red-600">{fmtRp(totalTagihan - totalLunas)}</strong></span>
          </div>
          <Button size="sm" onClick={openCreate}><Plus className="w-4 h-4 mr-1" />Tambah Manual</Button>
        </div>
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">No</TableHead>
                  <TableHead>Nama Termin</TableHead>
                  <TableHead>Tagihan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Jatuh Tempo</TableHead>
                  <TableHead>Tgl Bayar</TableHead>
                  <TableHead className="w-20"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? <TableRow><TableCell colSpan={7}><Skeleton className="h-16" /></TableCell></TableRow>
                  : items.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center text-gray-400 py-6">Belum ada data termin</TableCell></TableRow>
                  : items.map((item: any) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-center font-medium">{item.termin_ke}</TableCell>
                      <TableCell>{item.nama_termin}</TableCell>
                      <TableCell className="font-medium">{fmtRp(item.tagihan)}</TableCell>
                      <TableCell>
                        <Badge className={item.status === "Sudah Dibayar" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}>
                          {item.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{fmtDate(item.jatuh_tempo)}</TableCell>
                      <TableCell>{fmtDate(item.tanggal_bayar)}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(item)}><Pencil className="w-3 h-3" /></Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500" onClick={() => setConfirmDel(item)}><Trash2 className="w-3 h-3" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit Pembayaran Manual" : "Tambah Pembayaran Manual"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>No. Termin</Label><Input type="number" value={form.termin_ke} onChange={(e) => setForm((f: any) => ({ ...f, termin_ke: e.target.value }))} /></div>
              <div><Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm((f: any) => ({ ...f, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{STATUS_BAYAR.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div><Label>Nama Termin</Label><Input value={form.nama_termin} onChange={(e) => setForm((f: any) => ({ ...f, nama_termin: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Tagihan (Rp)</Label><Input type="number" value={form.tagihan} onChange={(e) => setForm((f: any) => ({ ...f, tagihan: e.target.value }))} /></div>
              <div><Label>Retensi (Rp)</Label><Input type="number" value={form.retensi} onChange={(e) => setForm((f: any) => ({ ...f, retensi: e.target.value }))} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Jatuh Tempo</Label><Input type="date" value={form.jatuh_tempo} onChange={(e) => setForm((f: any) => ({ ...f, jatuh_tempo: e.target.value }))} /></div>
              <div><Label>Tgl Bayar</Label><Input type="date" value={form.tanggal_bayar} onChange={(e) => setForm((f: any) => ({ ...f, tanggal_bayar: e.target.value }))} /></div>
            </div>
            <div><Label>Catatan</Label><Textarea value={form.catatan} onChange={(e) => setForm((f: any) => ({ ...f, catatan: e.target.value }))} /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowForm(false)}>Batal</Button>
            <Button disabled={isPending} onClick={() => save(form)}>{isPending ? "Mengonfirmasi..." : "Konfirmasi"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmDel}
        onClose={() => setConfirmDel(null)}
        onConfirm={() => del(confirmDel?.id)}
        title="Hapus Termin"
        description={`Hapus termin "${confirmDel?.nama_termin}"? Tindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: GALERI — folder view
// ─────────────────────────────────────────────────────────────────────────────
function TabGaleri({ pid }: { pid: number }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const addToFolderFileRef = useRef<HTMLInputElement>(null);
  const [judul, setJudul] = useState("");
  const [tanggal, setTanggal] = useState(new Date().toISOString().slice(0, 10));
  const [addTanggal, setAddTanggal] = useState(new Date().toISOString().slice(0, 10));
  const [previews, setPreviews] = useState<string[]>([]);
  const [addPreviews, setAddPreviews] = useState<string[]>([]);
  const [openFolder, setOpenFolder] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<any>(null);
  const [confirmDel, setConfirmDel] = useState<any>(null);
  const [confirmDelFolder, setConfirmDelFolder] = useState<string | null>(null);

  const { data: items = [], isLoading } = useQuery({ queryKey: ["client-galeri", pid], queryFn: () => clientApi.listGaleri(pid) });

  const { mutate: upload, isPending } = useMutation({
    mutationFn: (fd: FormData) => clientApi.uploadGaleri(pid, fd),
    onSuccess: (res: any) => {
      toast.success(res.message ?? "Foto berhasil diupload");
      qc.invalidateQueries({ queryKey: ["client-galeri", pid] });
      setJudul(""); setPreviews([]);
      setAddPreviews([]);
      if (fileRef.current) fileRef.current.value = "";
      if (addToFolderFileRef.current) addToFolderFileRef.current.value = "";
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal upload"),
  });

  const { mutate: del, isPending: deleting } = useMutation({
    mutationFn: (id: number) => clientApi.deleteGaleri(pid, id),
    onSuccess: () => { toast.success("Foto dihapus"); qc.invalidateQueries({ queryKey: ["client-galeri", pid] }); setConfirmDel(null); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menghapus"),
  });

  const { mutate: delFolder, isPending: deletingFolder } = useMutation({
    mutationFn: async (folderName: string) => {
      const folderItems = (items as any[]).filter((g) => (g.judul ?? "Tanpa Judul") === folderName);
      await Promise.all(folderItems.map((g: any) => clientApi.deleteGaleri(pid, g.id)));
    },
    onSuccess: () => {
      toast.success("Folder dihapus");
      qc.invalidateQueries({ queryKey: ["client-galeri", pid] });
      setConfirmDelFolder(null);
      if (openFolder === confirmDelFolder) setOpenFolder(null);
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menghapus folder"),
  });

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    setPreviews(files.map((f) => URL.createObjectURL(f)));
  }

  function handleAddToFolderFile(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    setAddPreviews(files.map((f) => URL.createObjectURL(f)));
  }

  function handleUpload() {
    const files = Array.from(fileRef.current?.files ?? []);
    if (files.length === 0) { toast.error("Pilih file terlebih dahulu"); return; }
    if (!judul.trim()) { toast.error("Judul folder wajib diisi"); return; }
    const fd = new FormData();
    files.forEach((f) => fd.append("foto", f));
    fd.append("judul", judul.trim());
    fd.append("tanggal_foto", tanggal);
    upload(fd);
  }

  function handleAddToFolder() {
    const files = Array.from(addToFolderFileRef.current?.files ?? []);
    if (files.length === 0) { toast.error("Pilih file terlebih dahulu"); return; }
    if (!openFolder) return;
    const fd = new FormData();
    files.forEach((f) => fd.append("foto", f));
    fd.append("judul", openFolder);
    fd.append("tanggal_foto", addTanggal);
    upload(fd);
  }

  // Group by judul
  const folders: Record<string, any[]> = {};
  for (const item of (items as any[])) {
    const key = item.judul ?? "Tanpa Judul";
    if (!folders[key]) folders[key] = [];
    folders[key].push(item);
  }
  const folderNames = Object.keys(folders);

  // If inside a folder
  const folderItems = openFolder ? (folders[openFolder] ?? []) : [];

  return (
    <div className="space-y-5">
      {/* Upload Form — only on folder list view */}
      {!openFolder && (
        <Card>
          <CardContent className="pt-4">
            <h3 className="font-medium text-gray-700 mb-3">Upload Foto ke Folder Baru</h3>
            <div className="grid grid-cols-3 gap-3 items-end">
              <div>
                <Label>Judul Folder *</Label>
                <Input value={judul} onChange={(e) => setJudul(e.target.value)} placeholder="Minggu 1 — Pondasi..." />
              </div>
              <div>
                <Label>Tanggal Foto</Label>
                <Input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => fileRef.current?.click()}>
                  <Upload className="w-4 h-4 mr-1" /> Pilih File
                </Button>
                <Button disabled={isPending} onClick={handleUpload}>{isPending ? "..." : "Upload"}</Button>
              </div>
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFile} />
            {previews.length > 0 && (
              <div className="flex gap-2 mt-3 flex-wrap">
                {previews.map((p, i) => (
                  <img key={i} src={p} alt={`preview ${i + 1}`} className="h-20 w-auto rounded-lg border object-cover" />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {isLoading ? <Skeleton className="h-40" /> : (
        <>
          {/* Inside folder view */}
          {openFolder ? (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Button variant="ghost" size="sm" onClick={() => { setOpenFolder(null); setAddPreviews([]); if (addToFolderFileRef.current) addToFolderFileRef.current.value = ""; }}>
                  <ChevronLeft className="w-4 h-4 mr-1" />Kembali
                </Button>
                <FolderOpen className="w-4 h-4 text-orange-500" />
                <span className="font-semibold text-gray-800">{openFolder}</span>
                <span className="text-xs text-gray-400">({folderItems.length} foto)</span>
                <Button
                  size="sm" variant="ghost" className="ml-auto text-red-500"
                  onClick={() => setConfirmDelFolder(openFolder)}
                >
                  <Trash2 className="w-3 h-3 mr-1" />Hapus Folder
                </Button>
              </div>

              {/* Add photos to this folder */}
              <Card className="mb-4">
                <CardContent className="pt-4">
                  <h3 className="font-medium text-gray-700 mb-3">Tambah Foto ke Folder Ini</h3>
                  <div className="grid grid-cols-3 gap-3 items-end">
                    <div>
                      <Label>Tanggal Foto</Label>
                      <Input type="date" value={addTanggal} onChange={(e) => setAddTanggal(e.target.value)} />
                    </div>
                    <div className="flex gap-2 col-span-2">
                      <Button variant="outline" className="flex-1" onClick={() => addToFolderFileRef.current?.click()}>
                        <Upload className="w-4 h-4 mr-1" /> Pilih Foto
                      </Button>
                      <Button disabled={isPending} onClick={handleAddToFolder}>{isPending ? "..." : "Upload"}</Button>
                    </div>
                  </div>
                  <input ref={addToFolderFileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleAddToFolderFile} />
                  {addPreviews.length > 0 && (
                    <div className="flex gap-2 mt-3 flex-wrap">
                      {addPreviews.map((p, i) => (
                        <img key={i} src={p} alt={`preview ${i + 1}`} className="h-20 w-auto rounded-lg border object-cover" />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {folderItems.map((item: any) => (
                  <div key={item.id} className="group relative rounded-xl overflow-hidden border bg-gray-50 aspect-video cursor-pointer" onClick={() => setLightbox(item)}>
                    {item.file_url
                      ? <img src={fileUrl(item.file_url) ?? ""} alt={item.judul ?? ""} className="w-full h-full object-cover" />
                      : <div className="flex items-center justify-center h-full"><ImageIcon className="w-8 h-8 text-gray-300" /></div>
                    }
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-2">
                      <Button size="icon" variant="destructive" className="h-7 w-7 self-end" onClick={(e) => { e.stopPropagation(); setConfirmDel(item); }}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                      <p className="text-white/70 text-xs">{fmtDate(item.tanggal_foto)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Folder grid */
            folderNames.length === 0 ? (
              <p className="text-center text-gray-400 py-8">Belum ada foto. Upload foto ke folder baru di atas.</p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {folderNames.map((name) => {
                  const folderPhotos = folders[name];
                  const cover = folderPhotos.find((g) => g.file_url);
                  return (
                    <div
                      key={name}
                      className="group relative rounded-xl overflow-hidden border bg-gray-50 cursor-pointer hover:shadow-md transition"
                      onClick={() => setOpenFolder(name)}
                    >
                      {/* Cover image */}
                      <div className="aspect-video bg-gray-100 relative overflow-hidden">
                        {cover
                          ? <img src={fileUrl(cover.file_url) ?? ""} alt={name} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition" />
                          : <div className="flex items-center justify-center h-full"><ImageIcon className="w-10 h-10 text-gray-300" /></div>
                        }
                        <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition" />
                        <div className="absolute top-2 right-2">
                          <span className="bg-black/50 text-white text-xs px-2 py-0.5 rounded-full">{folderPhotos.length} foto</span>
                        </div>
                      </div>
                      <div className="p-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Folder className="w-4 h-4 text-orange-500 shrink-0" />
                          <span className="text-sm font-medium text-gray-700 truncate">{name}</span>
                        </div>
                        <Button
                          size="icon" variant="ghost" className="h-6 w-6 text-red-400 shrink-0 opacity-0 group-hover:opacity-100 transition"
                          onClick={(e) => { e.stopPropagation(); setConfirmDelFolder(name); }}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}
        </>
      )}

      {/* Lightbox */}
      <Dialog open={!!lightbox} onOpenChange={(v) => { if (!v) setLightbox(null); }}>
        <DialogContent className="max-w-3xl p-2 bg-black/90">
          {lightbox?.file_url && (
            <img src={fileUrl(lightbox.file_url) ?? ""} alt={lightbox.judul ?? ""} className="w-full h-auto max-h-[80vh] object-contain rounded-lg" />
          )}
          <p className="text-white/70 text-xs text-center mt-1">{fmtDate(lightbox?.tanggal_foto)}</p>
        </DialogContent>
      </Dialog>

      {/* Confirm hapus foto */}
      <ConfirmDialog
        open={!!confirmDel}
        onClose={() => setConfirmDel(null)}
        onConfirm={() => del(confirmDel?.id)}
        title="Hapus Foto"
        description="Hapus foto ini? Tindakan ini tidak dapat dibatalkan."
        loading={deleting}
      />

      {/* Confirm hapus folder */}
      <ConfirmDialog
        open={!!confirmDelFolder}
        onClose={() => setConfirmDelFolder(null)}
        onConfirm={() => delFolder(confirmDelFolder!)}
        title="Hapus Folder"
        description={`Hapus folder "${confirmDelFolder}" beserta semua foto di dalamnya? Tindakan ini tidak dapat dibatalkan.`}
        loading={deletingFolder}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: DOKUMEN — folder view
// ─────────────────────────────────────────────────────────────────────────────
function TabDokumen({ pid }: { pid: number }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const addToFolderFileRef = useRef<HTMLInputElement>(null);
  const [folderName, setFolderName] = useState("");
  const [kategori, setKategori] = useState("Umum");
  const [addKategori, setAddKategori] = useState("Umum");
  const [tanggal, setTanggal] = useState(new Date().toISOString().slice(0, 10));
  const [addTanggal, setAddTanggal] = useState(new Date().toISOString().slice(0, 10));
  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const [addSelectedNames, setAddSelectedNames] = useState<string[]>([]);
  const [openFolder, setOpenFolder] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<any>(null);
  const [confirmDelFolder, setConfirmDelFolder] = useState<string | null>(null);

  const { data: items = [], isLoading } = useQuery({ queryKey: ["client-dokumen", pid], queryFn: () => clientApi.listDokumen(pid) });

  const { mutate: upload, isPending } = useMutation({
    mutationFn: (fd: FormData) => clientApi.uploadDokumen(pid, fd),
    onSuccess: (res: any) => {
      toast.success(res.message ?? "Dokumen berhasil diupload");
      qc.invalidateQueries({ queryKey: ["client-dokumen", pid] });
      setSelectedNames([]); setAddSelectedNames([]);
      if (fileRef.current) fileRef.current.value = "";
      if (addToFolderFileRef.current) addToFolderFileRef.current.value = "";
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal upload"),
  });

  const { mutate: del, isPending: deleting } = useMutation({
    mutationFn: (id: number) => clientApi.deleteDokumen(pid, id),
    onSuccess: () => { toast.success("Dokumen dihapus"); qc.invalidateQueries({ queryKey: ["client-dokumen", pid] }); setConfirmDel(null); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menghapus"),
  });

  const { mutate: delFolder, isPending: deletingFolder } = useMutation({
    mutationFn: async (fName: string) => {
      const folderItems = (items as any[]).filter((d) => (d.folder_name ?? "Tanpa Folder") === fName);
      await Promise.all(folderItems.map((d: any) => clientApi.deleteDokumen(pid, d.id)));
    },
    onSuccess: () => {
      toast.success("Folder dihapus");
      qc.invalidateQueries({ queryKey: ["client-dokumen", pid] });
      setConfirmDelFolder(null);
      if (openFolder === confirmDelFolder) setOpenFolder(null);
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menghapus folder"),
  });

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    setSelectedNames(Array.from(e.target.files ?? []).map((f) => f.name));
  }

  function handleAddToFolderFile(e: React.ChangeEvent<HTMLInputElement>) {
    setAddSelectedNames(Array.from(e.target.files ?? []).map((f) => f.name));
  }

  function handleUpload() {
    const files = Array.from(fileRef.current?.files ?? []);
    if (files.length === 0) { toast.error("Pilih file terlebih dahulu"); return; }
    if (!folderName.trim()) { toast.error("Judul folder wajib diisi"); return; }
    const fd = new FormData();
    files.forEach((f) => fd.append("file", f));
    fd.append("folder_name", folderName.trim());
    fd.append("kategori", kategori);
    fd.append("tanggal_upload", tanggal);
    upload(fd);
  }

  function handleAddToFolder() {
    const files = Array.from(addToFolderFileRef.current?.files ?? []);
    if (files.length === 0) { toast.error("Pilih file terlebih dahulu"); return; }
    if (!openFolder) return;
    const fd = new FormData();
    files.forEach((f) => fd.append("file", f));
    fd.append("folder_name", openFolder);
    fd.append("kategori", addKategori);
    fd.append("tanggal_upload", addTanggal);
    upload(fd);
  }

  const KATEGORI = ["Umum", "Kontrak", "RAB", "Gambar Kerja", "Izin", "Lainnya"];

  // Group by folder_name
  const folders: Record<string, any[]> = {};
  for (const item of (items as any[])) {
    const key = item.folder_name ?? "Tanpa Folder";
    if (!folders[key]) folders[key] = [];
    folders[key].push(item);
  }
  const folderNames = Object.keys(folders);
  const folderItems = openFolder ? (folders[openFolder] ?? []) : [];

  return (
    <div className="space-y-5">
      {/* Upload Form — only on folder list view */}
      {!openFolder && (
        <Card>
          <CardContent className="pt-4">
            <h3 className="font-medium text-gray-700 mb-3">Upload Dokumen ke Folder Baru</h3>
            <div className="grid grid-cols-4 gap-3 items-end">
              <div>
                <Label>Judul Folder *</Label>
                <Input value={folderName} onChange={(e) => setFolderName(e.target.value)} placeholder="Dokumen Kontrak..." />
              </div>
              <div><Label>Kategori</Label>
                <Select value={kategori} onValueChange={setKategori}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{KATEGORI.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Tanggal Upload</Label><Input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} /></div>
              <div className="flex gap-2 items-end">
                <Button variant="outline" className="flex-1" onClick={() => fileRef.current?.click()}><Upload className="w-4 h-4 mr-1" />Pilih File</Button>
                <Button disabled={isPending} onClick={handleUpload}>{isPending ? "..." : "Upload"}</Button>
              </div>
            </div>
            <input ref={fileRef} type="file" multiple className="hidden" onChange={handleFile} />
            {selectedNames.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {selectedNames.map((n, i) => <span key={i} className="text-xs bg-gray-100 px-2 py-0.5 rounded">{n}</span>)}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {isLoading ? <Skeleton className="h-40" /> : (
        <>
          {/* Inside folder view */}
          {openFolder ? (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Button variant="ghost" size="sm" onClick={() => { setOpenFolder(null); setAddSelectedNames([]); if (addToFolderFileRef.current) addToFolderFileRef.current.value = ""; }}>
                  <ChevronLeft className="w-4 h-4 mr-1" />Kembali
                </Button>
                <FolderOpen className="w-4 h-4 text-orange-500" />
                <span className="font-semibold text-gray-800">{openFolder}</span>
                <span className="text-xs text-gray-400">({folderItems.length} dokumen)</span>
                <Button
                  size="sm" variant="ghost" className="ml-auto text-red-500"
                  onClick={() => setConfirmDelFolder(openFolder)}
                >
                  <Trash2 className="w-3 h-3 mr-1" />Hapus Folder
                </Button>
              </div>

              {/* Add files to this folder */}
              <Card className="mb-4">
                <CardContent className="pt-4">
                  <h3 className="font-medium text-gray-700 mb-3">Tambah File ke Folder Ini</h3>
                  <div className="grid grid-cols-4 gap-3 items-end">
                    <div><Label>Kategori</Label>
                      <Select value={addKategori} onValueChange={setAddKategori}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{KATEGORI.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div><Label>Tanggal Upload</Label><Input type="date" value={addTanggal} onChange={(e) => setAddTanggal(e.target.value)} /></div>
                    <div className="flex gap-2 items-end col-span-2">
                      <Button variant="outline" className="flex-1" onClick={() => addToFolderFileRef.current?.click()}><Upload className="w-4 h-4 mr-1" />Pilih File</Button>
                      <Button disabled={isPending} onClick={handleAddToFolder}>{isPending ? "..." : "Upload"}</Button>
                    </div>
                  </div>
                  <input ref={addToFolderFileRef} type="file" multiple className="hidden" onChange={handleAddToFolderFile} />
                  {addSelectedNames.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {addSelectedNames.map((n, i) => <span key={i} className="text-xs bg-gray-100 px-2 py-0.5 rounded">{n}</span>)}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead>Nama File</TableHead>
                      <TableHead>Kategori</TableHead>
                      <TableHead>Tgl Upload</TableHead>
                      <TableHead className="w-24"></TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {folderItems.map((item: any) => (
                        <TableRow key={item.id}>
                          <TableCell className="flex items-center gap-2"><FileText className="w-4 h-4 text-gray-400" />{item.nama_file}</TableCell>
                          <TableCell><Badge variant="outline">{item.kategori}</Badge></TableCell>
                          <TableCell>{fmtDate(item.tanggal_upload)}</TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              {item.file_url && <a href={fileUrl(item.file_url) ?? "#"} target="_blank" rel="noopener noreferrer"><Button size="icon" variant="ghost" className="h-7 w-7"><Eye className="w-3 h-3" /></Button></a>}
                              <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500" onClick={() => setConfirmDel(item)}><Trash2 className="w-3 h-3" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          ) : (
            /* Folder grid */
            folderNames.length === 0 ? (
              <p className="text-center text-gray-400 py-8">Belum ada dokumen. Upload ke folder baru di atas.</p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {folderNames.map((name) => {
                  const fItems = folders[name];
                  return (
                    <div
                      key={name}
                      className="group relative rounded-xl border bg-white p-4 cursor-pointer hover:shadow-md transition flex flex-col gap-3"
                      onClick={() => setOpenFolder(name)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="p-3 bg-orange-50 rounded-xl">
                          <Folder className="w-8 h-8 text-orange-400" />
                        </div>
                        <Button
                          size="icon" variant="ghost" className="h-6 w-6 text-red-400 opacity-0 group-hover:opacity-100 transition"
                          onClick={(e) => { e.stopPropagation(); setConfirmDelFolder(name); }}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                      <div>
                        <p className="font-medium text-gray-700 text-sm truncate">{name}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{fItems.length} dokumen</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}
        </>
      )}

      {/* Confirm hapus dokumen */}
      <ConfirmDialog
        open={!!confirmDel}
        onClose={() => setConfirmDel(null)}
        onConfirm={() => del(confirmDel?.id)}
        title="Hapus Dokumen"
        description={`Hapus dokumen "${confirmDel?.nama_file}"? Tindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
      />

      {/* Confirm hapus folder */}
      <ConfirmDialog
        open={!!confirmDelFolder}
        onClose={() => setConfirmDelFolder(null)}
        onConfirm={() => delFolder(confirmDelFolder!)}
        title="Hapus Folder"
        description={`Hapus folder "${confirmDelFolder}" beserta semua dokumen di dalamnya? Tindakan ini tidak dapat dibatalkan.`}
        loading={deletingFolder}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: AKTIVITAS (dengan tanggal mulai, selesai, foto progress)
// ─────────────────────────────────────────────────────────────────────────────
function TabAktivitas({ pid }: { pid: number }) {
  const qc = useQueryClient();
  const [editItem, setEditItem] = useState<any>(null);
  const [form, setForm] = useState<any>({ status: "", tanggal_mulai: "", tanggal_selesai: "" });

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["client-aktivitas-projek", pid],
    queryFn: () => clientApi.listAktivitasProjek(pid),
  });

  function openEdit(item: any) {
    setEditItem(item);
    setForm({
      status: item.status,
      tanggal_mulai: item.tanggal_mulai ? item.tanggal_mulai.slice(0, 10) : "",
      tanggal_selesai: item.tanggal_selesai_internal
        ? item.tanggal_selesai_internal.slice(0, 10)
        : "",
    });
  }

  const { mutate: save, isPending } = useMutation({
    mutationFn: () => clientApi.updateAktivitasProjek(pid, editItem.type, editItem.task_id, {
      status: form.status,
      tanggal_mulai: form.tanggal_mulai || null,
      tanggal_selesai: form.tanggal_selesai || null,
    }),
    onSuccess: () => {
      toast.success("Item berhasil diupdate");
      qc.invalidateQueries({ queryKey: ["client-aktivitas-projek", pid] });
      setEditItem(null);
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menyimpan"),
  });

  const statusColor = (s: string) =>
    s === "Selesai" ? "bg-green-100 text-green-700"
    : s === "Dalam Proses" ? "bg-blue-100 text-blue-700"
    : "bg-gray-100 text-gray-600";

  // Group by termin
  const groups = (items as any[]).reduce((acc: any, item: any) => {
    const key = item.termin_nama ?? "(Tanpa Termin)";
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {} as Record<string, any[]>);

  const totalItems = items.length;
  const selesai = (items as any[]).filter((i: any) => i.status === "Selesai").length;
  const progressPersen = totalItems > 0 ? Math.round((selesai / totalItems) * 100) : 0;

  return (
    <div className="space-y-4">
      {totalItems > 0 && (
        <div className="bg-gray-50 rounded-xl p-4 flex items-center gap-6">
          <div className="text-sm"><span className="text-gray-500">Total Item: </span><strong>{totalItems}</strong></div>
          <div className="text-sm"><span className="text-gray-500">Selesai: </span><strong className="text-green-600">{selesai}</strong></div>
          <div className="flex items-center gap-2 flex-1">
            <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div className="h-full bg-green-500 rounded-full" style={{ width: `${progressPersen}%` }} />
            </div>
            <span className="text-sm font-semibold text-green-600">{progressPersen}%</span>
          </div>
        </div>
      )}

      <p className="text-xs text-gray-400">Data langsung dari menu Projek Sipil/Interior. Edit di sini akan terupdate di halaman projek terkait.</p>

      {isLoading ? <Skeleton className="h-40" /> : (
        <div className="space-y-5">
          {Object.keys(groups).length === 0 && (
            <p className="text-center text-gray-400 py-8">Belum ada data item pekerjaan dari projek terkait</p>
          )}
          {Object.entries(groups).map(([termin, tasks]: [string, any]) => (
            <div key={termin}>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 rounded-full bg-orange-400 shrink-0" />
                <h4 className="text-sm font-semibold text-gray-600">{termin}</h4>
                <div className="flex-1 h-px bg-gray-100" />
                <span className="text-xs text-gray-400">{(tasks as any[]).length} item</span>
              </div>
              <div className="space-y-2">
                {(tasks as any[]).map((item: any) => (
                  <Card key={item.id}>
                    <CardContent className="py-3 px-4">
                        <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(item.status)}`}>{item.status}</span>
                            <span className="text-xs text-gray-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {fmtDate(item.tanggal_mulai)}
                              {(item.tanggal_selesai_internal ?? item.tanggal_selesai) && (
                                <> → {fmtDate(item.tanggal_selesai_internal ?? item.tanggal_selesai)}</>
                              )}
                            </span>
                            <span className="text-xs text-gray-300 capitalize">[{item.type}]</span>
                          </div>
                          {item.tanggal_selesai && (
                            <p className="mb-1 text-xs text-orange-600">
                              Target klien H+{item.timeline_buffer_days ?? 10}: {fmtDate(item.tanggal_selesai)}
                            </p>
                          )}
                           <p className="font-medium text-gray-800 truncate">{item.judul ?? "-"}</p>
                           {item.is_laporan_pic && (
                             <div className="mt-2 space-y-1">
                               <p className="text-xs text-gray-500">PIC: {item.pic_nama ?? "PIC"}</p>
                               <p className="text-sm whitespace-pre-wrap text-gray-700">{item.deskripsi}</p>
                               {item.kendala && <p className="text-xs text-amber-700">Kendala: {item.kendala}</p>}
                               {item.images?.length > 0 && <div className="flex flex-wrap gap-2 pt-1">{item.images.map((p: string, i: number) => <a key={i} href={fileUrl(p) ?? undefined} target="_blank" rel="noreferrer"><img src={fileUrl(p) ?? ""} alt={`Foto laporan ${i + 1}`} className="h-16 w-16 rounded border bg-slate-50 object-contain" /></a>)}</div>}
                             </div>
                           )}
                        </div>
                         {!item.is_laporan_pic && <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={() => openEdit(item)}>
                           <Pencil className="w-3 h-3" />
                         </Button>}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!editItem} onOpenChange={(open) => { if (!open) setEditItem(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Edit Item Pekerjaan</DialogTitle></DialogHeader>
          {editItem && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-gray-700 truncate">{editItem.judul}</p>
              <p className="text-xs text-gray-400">{editItem.termin_nama} • {editItem.type}</p>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Tanggal Mulai</Label><Input type="date" value={form.tanggal_mulai} onChange={(e) => setForm((f: any) => ({ ...f, tanggal_mulai: e.target.value }))} /></div>
                <div><Label>Tanggal Selesai</Label><Input type="date" value={form.tanggal_selesai} onChange={(e) => setForm((f: any) => ({ ...f, tanggal_selesai: e.target.value }))} /></div>
              </div>
              <div><Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm((f: any) => ({ ...f, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["Belum Mulai", "Dalam Proses", "Selesai"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditItem(null)}>Batal</Button>
            <Button disabled={isPending} onClick={() => save()}>{isPending ? "Menyimpan..." : "Simpan"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: KONTAK
// ─────────────────────────────────────────────────────────────────────────────
function TabKontak({ pid }: { pid: number }) {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>({ role: "PIC Proyek", nama: "", telepon: "", whatsapp: "", email: "", urutan: 0 });
  const [confirmDel, setConfirmDel] = useState<any>(null);

  const { data: items = [], isLoading } = useQuery({ queryKey: ["client-kontak", pid], queryFn: () => clientApi.listKontak(pid) });

  function openCreate() { setEditing(null); setForm({ role: "PIC Proyek", nama: "", telepon: "", whatsapp: "", email: "", urutan: items.length }); setShowForm(true); }
  function openEdit(item: any) { setEditing(item); setForm({ role: item.role, nama: item.nama, telepon: item.telepon ?? "", whatsapp: item.whatsapp ?? "", email: item.email ?? "", urutan: item.urutan }); setShowForm(true); }

  const { mutate: save, isPending } = useMutation({
    mutationFn: (data: any) => editing ? clientApi.updateKontak(pid, editing.id, data) : clientApi.createKontak(pid, data),
    onSuccess: () => { toast.success("Kontak disimpan"); qc.invalidateQueries({ queryKey: ["client-kontak", pid] }); setShowForm(false); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal"),
  });

  const { mutate: del, isPending: deleting } = useMutation({
    mutationFn: (id: number) => clientApi.deleteKontak(pid, id),
    onSuccess: () => { toast.success("Kontak dihapus"); qc.invalidateQueries({ queryKey: ["client-kontak", pid] }); setConfirmDel(null); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal"),
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button size="sm" onClick={openCreate}><Plus className="w-4 h-4 mr-1" />Tambah Kontak</Button></div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? <Skeleton className="h-32" /> : items.length === 0 ? <p className="col-span-3 text-center text-gray-400 py-8">Belum ada kontak</p>
          : items.map((item: any) => (
            <Card key={item.id}>
              <CardContent className="pt-4 pb-3">
                <div className="flex justify-between items-start mb-2">
                  <Badge variant="outline" className="text-xs">{item.role}</Badge>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => openEdit(item)}><Pencil className="w-3 h-3" /></Button>
                    <Button size="icon" variant="ghost" className="h-6 w-6 text-red-500" onClick={() => setConfirmDel(item)}><Trash2 className="w-3 h-3" /></Button>
                  </div>
                </div>
                <p className="font-semibold text-gray-800">{item.nama}</p>
                {item.telepon && <p className="text-sm text-gray-500 flex items-center gap-1 mt-1"><Phone className="w-3 h-3" />{item.telepon}</p>}
                {item.whatsapp && <p className="text-sm text-gray-500 flex items-center gap-1"><Phone className="w-3 h-3 text-green-500" />{item.whatsapp}</p>}
                {item.email && <p className="text-sm text-gray-500 text-xs mt-1">{item.email}</p>}
              </CardContent>
            </Card>
          ))}
      </div>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit Kontak" : "Tambah Kontak"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Role</Label>
              <Select value={form.role} onValueChange={(v) => setForm((f: any) => ({ ...f, role: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["PIC Proyek", "Sales", "Admin", "Finance", "Lainnya"].map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Nama</Label><Input value={form.nama} onChange={(e) => setForm((f: any) => ({ ...f, nama: e.target.value }))} placeholder="Nama lengkap..." /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Telepon</Label><Input value={form.telepon} onChange={(e) => setForm((f: any) => ({ ...f, telepon: e.target.value }))} placeholder="021-xxxx" /></div>
              <div><Label>WhatsApp</Label><Input value={form.whatsapp} onChange={(e) => setForm((f: any) => ({ ...f, whatsapp: e.target.value }))} placeholder="08xx" /></div>
            </div>
            <div><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm((f: any) => ({ ...f, email: e.target.value }))} /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowForm(false)}>Batal</Button>
            <Button disabled={isPending || !form.nama} onClick={() => save(form)}>{isPending ? "Menyimpan..." : "Simpan"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmDel}
        onClose={() => setConfirmDel(null)}
        onConfirm={() => del(confirmDel?.id)}
        title="Hapus Kontak"
        description={`Hapus kontak "${confirmDel?.nama}"? Tindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: KEHADIRAN TUKANG
// ─────────────────────────────────────────────────────────────────────────────
function TabKehadiran({ pid }: { pid: number }) {
  const [tglMulai, setTglMulai] = useState("");
  const [tglSelesai, setTglSelesai] = useState("");

  const { data: items = [], isLoading, refetch } = useQuery({
    queryKey: ["client-kehadiran", pid, tglMulai, tglSelesai],
    queryFn: () => clientApi.listKehadiran(pid, tglMulai && tglSelesai ? { tanggal_mulai: tglMulai, tanggal_selesai: tglSelesai } : undefined),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3">
        <div><Label>Dari Tanggal</Label><Input type="date" value={tglMulai} onChange={(e) => setTglMulai(e.target.value)} /></div>
        <div><Label>Sampai Tanggal</Label><Input type="date" value={tglSelesai} onChange={(e) => setTglSelesai(e.target.value)} /></div>
        <Button variant="outline" onClick={() => refetch()}>Filter</Button>
      </div>

      {isLoading ? <Skeleton className="h-40" />
        : !items.length ? (
          <div className="text-center py-8 text-gray-400 text-sm">
            Belum ada data kehadiran (pastikan project sudah dihubungkan ke Adm Projek)
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((absen: any) => (
              <Card key={absen.id}>
                <CardContent className="py-3 px-4">
                  <p className="font-medium text-gray-700 mb-2 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-gray-400" />
                    {fmtDate(absen.tanggal)}
                    {absen.keterangan && <span className="text-sm text-gray-400">— {absen.keterangan}</span>}
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    {absen.items?.map((item: any) => (
                      <div key={item.id} className={`flex items-center gap-2 p-2 rounded-lg text-sm ${item.hadir ? "bg-green-50" : "bg-gray-50"}`}>
                        <div className={`w-2 h-2 rounded-full ${item.hadir ? "bg-green-500" : "bg-gray-300"}`} />
                        <span className="font-medium truncate">{item.tukang_name ?? "Tukang"}</span>
                        <span className={`ml-auto text-xs ${item.hadir ? "text-green-600" : "text-gray-400"}`}>{item.hadir ? "Hadir" : "Tidak"}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: CCTV ONLINE SETUP
// ─────────────────────────────────────────────────────────────────────────────
const STREAM_TYPES = [
  { value: "youtube", label: "YouTube Live" },
  { value: "rtsp", label: "Kamera CCTV (RTSP via STB)" },
];

function TabCctv({ pid }: { pid: number }) {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({ nama: "", stream_url: "", stream_type: "youtube", is_active: true, urutan: 0 });
  const [confirmDel, setConfirmDel] = useState<any>(null);
  const [stbHost, setStbHost] = useState("");

  const { data: streams = [], isLoading } = useQuery({
    queryKey: ["client-cctv", pid],
    queryFn: () => clientApi.listCctv(pid),
  });

  // Alamat Tailscale STB (edge server) proyek ini — wajib diisi sebelum kamera RTSP
  // bisa diregistrasikan, karena MediaMTX berjalan di STB, bukan di server backend.
  const { data: project } = useQuery({
    queryKey: ["client-project", pid],
    queryFn: () => clientApi.getProject(pid),
  });
  useEffect(() => { setStbHost(project?.cctv_stb_host ?? ""); }, [project?.cctv_stb_host]);

  const { mutate: saveStbHost, isPending: savingStbHost } = useMutation({
    mutationFn: (host: string) => clientApi.updateProject(pid, { cctv_stb_host: host }),
    onSuccess: () => { toast.success("Alamat STB disimpan"); qc.invalidateQueries({ queryKey: ["client-project", pid] }); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menyimpan alamat STB"),
  });

  const { mutate: save, isPending } = useMutation({
    mutationFn: (data: any) => editId ? clientApi.updateCctv(pid, editId, data) : clientApi.createCctv(pid, data),
    onSuccess: () => {
      toast.success(editId ? "Stream diupdate" : "Stream ditambahkan");
      qc.invalidateQueries({ queryKey: ["client-cctv", pid] });
      setShowForm(false); setEditId(null);
      setForm({ nama: "", stream_url: "", stream_type: "youtube", is_active: true, urutan: 0 });
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menyimpan"),
  });

  const { mutate: del, isPending: deleting } = useMutation({
    mutationFn: (sid: number) => clientApi.deleteCctv(pid, sid),
    onSuccess: () => { toast.success("Stream dihapus"); qc.invalidateQueries({ queryKey: ["client-cctv", pid] }); setConfirmDel(null); },
  });

  function startEdit(s: any) {
    setEditId(s.id);
    setForm({ nama: s.nama, stream_url: s.stream_url, stream_type: s.stream_type, is_active: s.is_active, urutan: s.urutan });
    setShowForm(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <p className="text-sm text-gray-600 font-medium">Kamera CCTV Online</p>
          <p className="text-xs text-gray-400">Klien dapat melihat live stream di menu Monitoring.</p>
        </div>

        {/* Alamat STB dan tombol Tambah Kamera berdampingan — isi & simpan STB dulu (kiri)
            baru tombol di kanan aktif, supaya urutan pengisiannya terlihat jelas. */}
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <Label className="text-xs text-gray-500">Alamat STB (Tailscale)</Label>
            <div className="flex gap-2">
              <Input
                placeholder="100.64.1.5 atau stb-proyek01.tailxxxx.ts.net"
                value={stbHost}
                onChange={(e) => setStbHost(e.target.value)}
                className="text-sm w-56"
              />
              <Button size="sm" variant="outline" disabled={savingStbHost} onClick={() => saveStbHost(stbHost)}>
                Simpan
              </Button>
            </div>
          </div>
          <Button
            size="sm"
            disabled={!project?.cctv_stb_host}
            title={!project?.cctv_stb_host ? "Isi dan simpan Alamat STB di sebelah kiri dulu sebelum menambah kamera" : undefined}
            onClick={() => { setEditId(null); setForm({ nama: "", stream_url: "", stream_type: "youtube", is_active: true, urutan: 0 }); setShowForm(true); }}
          >
            <Plus className="w-3 h-3 mr-1" />Tambah Kamera
          </Button>
        </div>
      </div>
      <p className="text-xs text-gray-400 -mt-2">
        Alamat STB = hostname/IP Tailscale STB (Armbian) di lokasi proyek. Server menarik video lewat
        tailnet privat — alamat ini dan kredensial kamera tidak pernah dikirim ke browser klien.
      </p>
      {!project?.cctv_stb_host && (
        <p className="text-xs text-amber-600 -mt-2">
          Isi dan simpan dulu <strong>Alamat STB</strong> di atas sebelum bisa menambah kamera RTSP.
        </p>
      )}

      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-700 space-y-1">
        <p className="font-semibold">Panduan per tipe kamera:</p>
        <ul className="list-disc pl-4 space-y-0.5">
          <li><strong>YouTube Live:</strong> Masukkan URL video YouTube Live (contoh: https://youtu.be/xxxxx)</li>
          <li><strong>Kamera CCTV (RTSP via STB):</strong> Masukkan URL RTSP kamera. MediaMTX berjalan di STB edge server di lokasi proyek (bukan di server ini) dan video ditarik lewat tailnet Tailscale — isi dulu Alamat STB di atas sebelum menambah kamera jenis ini.</li>
        </ul>
      </div>

      {/* Live Preview */}
      {!isLoading && streams.filter((s: any) => s.is_active).length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-gray-700">Live Preview</p>
          <div className={`grid grid-cols-1 gap-4 ${streams.filter((s: any) => s.is_active).length > 1 ? "lg:grid-cols-2" : ""}`}>
            {streams.filter((s: any) => s.is_active).map((s: any) => {
              const embedUrl = (() => {
                if (s.stream_type === "youtube") {
                  const ytMatch = s.stream_url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/);
                  return ytMatch ? `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&mute=1` : null;
                }
                if (s.stream_type === "iframe") return s.stream_url;
                return null; // rtsp handled separately via CameraPlayer (hls.js)
              })();
              return (
                <div key={s.id} className="border rounded-xl overflow-hidden bg-black">
                  <div className="bg-gray-900 px-3 py-1.5 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    <span className="text-xs text-gray-200 font-medium">{s.nama}</span>
                    <Badge variant="outline" className="text-[10px] ml-auto border-gray-600 text-gray-300">{STREAM_TYPES.find(t => t.value === s.stream_type)?.label ?? s.stream_type}</Badge>
                  </div>
                  {embedUrl ? (
                    <iframe
                      src={embedUrl}
                      className="w-full aspect-video"
                      allowFullScreen
                      allow="autoplay; encrypted-media"
                      referrerPolicy="strict-origin-when-cross-origin"
                    />
                  ) : s.stream_type === "rtsp" ? (
                    <>
                      <CameraPlayer
                        className="aspect-video"
                        src={`/api/v1/client/projects/${pid}/cctv/${s.id}/hls/index.m3u8`}
                      />
                      <CameraControls pid={pid} sid={s.id} />
                    </>
                  ) : (
                    <div className="aspect-video flex flex-col items-center justify-center text-gray-400 text-xs gap-2 px-4 text-center">
                      <p className="text-gray-300 font-medium">Stream tidak dikenal</p>
                      <code className="bg-gray-800 px-2 py-1 rounded text-[10px] text-green-400 break-all">{s.stream_url}</code>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex justify-between items-center">
        <p className="text-sm font-semibold text-gray-700">Konfigurasi Kamera</p>
      </div>

      {isLoading ? <Skeleton className="h-40" /> : streams.length === 0 ? (
        <div className="text-center py-10 text-gray-400 text-sm">Belum ada kamera. Klik &quot;Tambah Kamera&quot; untuk memulai.</div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama Kamera</TableHead>
              <TableHead>Tipe</TableHead>
              <TableHead>URL</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Urutan</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {streams.map((s: any) => (
              <TableRow key={s.id}>
                <TableCell className="font-medium">{s.nama}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="text-xs">{STREAM_TYPES.find(t => t.value === s.stream_type)?.label ?? s.stream_type}</Badge>
                </TableCell>
                <TableCell className="max-w-[200px]">
                  <span className="text-xs text-gray-500 truncate block">{s.stream_url}</span>
                </TableCell>
                <TableCell>
                  <Badge className={s.is_active ? "bg-green-100 text-green-700 border-0" : "bg-gray-100 text-gray-500 border-0"}>
                    {s.is_active ? "Aktif" : "Nonaktif"}
                  </Badge>
                </TableCell>
                <TableCell>{s.urutan}</TableCell>
                <TableCell className="text-right">
                  <div className="flex gap-1 justify-end">
                    <Button size="icon" variant="ghost" onClick={() => startEdit(s)}><Pencil className="w-3 h-3" /></Button>
                    <Button size="icon" variant="ghost" className="text-red-500" onClick={() => setConfirmDel(s)}><Trash2 className="w-3 h-3" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editId ? "Edit Kamera" : "Tambah Kamera CCTV"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Nama Kamera</Label><Input placeholder="contoh: Kamera Depan" value={form.nama} onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))} /></div>
            <div>
              <Label>Tipe Stream</Label>
              <Select value={form.stream_type} onValueChange={(v) => setForm((f) => ({ ...f, stream_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STREAM_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>URL Stream</Label>
              <Textarea
                placeholder={
                  form.stream_type === "youtube" ? "https://youtu.be/xxxxx" :
                  form.stream_type === "rtsp" ? "rtsp://admin:password@192.168.1.100:554/stream1" :
                  "https://..."
                }
                value={form.stream_url}
                onChange={(e) => setForm((f) => ({ ...f, stream_url: e.target.value }))}
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Urutan</Label><Input type="number" value={form.urutan} onChange={(e) => setForm((f) => ({ ...f, urutan: Number(e.target.value) }))} /></div>
              <div className="flex items-center gap-2 pt-6">
                <input type="checkbox" id="is_active" checked={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} className="w-4 h-4" />
                <Label htmlFor="is_active">Aktif</Label>
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowForm(false)}>Batal</Button>
            <Button disabled={isPending || !form.nama || !form.stream_url} onClick={() => save(form)}>
              {isPending ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmDel}
        onClose={() => setConfirmDel(null)}
        onConfirm={() => del(confirmDel?.id)}
        title="Hapus Kamera"
        description={`Hapus kamera "${confirmDel?.nama}"? Tindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB: PEMAKAIAN DATA STB (estimasi dari counter STB, bukan angka resmi provider)
// ─────────────────────────────────────────────────────────────────────────────
function fmtBytes(bytes: number): string {
  if (bytes <= 0) return "0 MB";
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

function fmtRelative(iso: string | null): string {
  if (!iso) return "belum pernah lapor";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "baru saja";
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  return `${Math.round(hours / 24)} hari lalu`;
}

function TabStbUsage({ pid }: { pid: number }) {
  const { data = [], isLoading } = useQuery({
    queryKey: ["client-stb-usage"],
    queryFn: clientApi.getStbUsage,
    refetchInterval: 60_000,
  });
  const row = data.find((r: any) => r.project_id === pid);

  if (isLoading) return <Skeleton className="h-24 w-full" />;

  if (!row) {
    return (
      <p className="text-sm text-gray-400">
        Belum ada data pemakaian — isi Alamat STB di tab CCTV Online dan pastikan STB sudah lapor.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-gray-400">
        Estimasi dari counter interface STB (bukan angka resmi dari provider SIM).
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-gray-500 mb-1">Status STB</p>
            {row.online ? (
              <Badge className="bg-green-100 text-green-700 gap-1"><Wifi className="w-3 h-3" />Online</Badge>
            ) : (
              <Badge variant="outline" className="gap-1 text-gray-500"><WifiOff className="w-3 h-3" />Offline</Badge>
            )}
            <p className="text-[10px] text-gray-400 mt-1">Lapor terakhir: {fmtRelative(row.last_report_at)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-gray-500 mb-1">Pemakaian Hari Ini</p>
            <p className="text-lg font-semibold">{fmtBytes(row.today_bytes)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-gray-500 mb-1">Pemakaian Bulan Ini</p>
            <p className="text-lg font-semibold">{fmtBytes(row.bulan_ini_bytes)}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────────────────────────────────────
export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const pid = Number(id);
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin());
  const [confirmDelProject, setConfirmDelProject] = useState(false);
  const qc = useQueryClient();

  const { data: project, isLoading, isError, refetch } = useQuery({
    queryKey: ["client-project", pid],
    queryFn: () => clientApi.getProject(pid),
  });

  const { mutate: delProject, isPending: deletingProject } = useMutation({
    mutationFn: () => clientApi.deleteProject(pid),
    onSuccess: () => { toast.success("Data klien berhasil dihapus"); router.push("/client"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail ?? "Gagal menghapus"),
  });

  if (isLoading) return (
    <div className="p-6 space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-64" />
    </div>
  );

  if (isError) return (
    <div className="p-6 text-center text-red-700">
      <p>Data klien dan koneksi proyek gagal dimuat.</p>
      <Button variant="outline" className="mt-4 min-h-11" onClick={() => refetch()}>Coba lagi</Button>
    </div>
  );

  if (!project) return (
    <div className="p-6 text-center text-gray-400">
      <p>Project tidak ditemukan.</p>
      <Button variant="outline" className="mt-4" onClick={() => router.push("/client")}>Kembali</Button>
    </div>
  );

  const statusBg = project.status_proyek === "Selesai" ? "bg-green-100 text-green-700" : project.status_proyek === "Ditunda" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700";

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/client")}><ArrowLeft className="w-5 h-5" /></Button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-gray-900">{project.nama_proyek}</h1>
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusBg}`}>{project.status_proyek}</span>
            </div>
            <p className="text-sm text-gray-500 mt-0.5">{project.klien} {project.alamat ? `• ${project.alamat}` : ""}</p>
          </div>
        </div>
        {/* Progress bar + delete */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-sm text-gray-500">Progress</span>
          <div className="w-32 h-2 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-teal-500 rounded-full transition-all" style={{ width: `${project.progress_persen}%` }} />
          </div>
          <span className="text-sm font-semibold text-teal-600">{project.progress_persen}%</span>
          {isSuperAdmin && (
            <Button size="sm" variant="destructive" onClick={() => setConfirmDelProject(true)}>
              <Trash2 className="w-3 h-3 mr-1" />Hapus Klien
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="info">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="info"><User className="w-3 h-3 mr-1" />Info</TabsTrigger>
          <TabsTrigger value="kontak"><Phone className="w-3 h-3 mr-1" />Kontak</TabsTrigger>
          <TabsTrigger value="cctv"><Video className="w-3 h-3 mr-1" />CCTV Online</TabsTrigger>
          <TabsTrigger value="stb-usage"><Wifi className="w-3 h-3 mr-1" />Pemakaian Data</TabsTrigger>
        </TabsList>

        <div className="mt-5">
          <TabsContent value="info"><TabInfo pid={pid} project={project} /></TabsContent>
          <TabsContent value="kontak"><TabKontak pid={pid} /></TabsContent>
          <TabsContent value="cctv"><TabCctv pid={pid} /></TabsContent>
          <TabsContent value="stb-usage"><TabStbUsage pid={pid} /></TabsContent>
        </div>
      </Tabs>

      <ConfirmDialog
        open={confirmDelProject}
        onClose={() => setConfirmDelProject(false)}
        onConfirm={() => delProject()}
        title="Hapus Data Klien"
        description={`Hapus seluruh data klien "${project.klien}" termasuk akun portal, galeri, dokumen, dan semua data terkait? Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Hapus Permanen"
        loading={deletingProject}
      />
    </div>
  );
}
