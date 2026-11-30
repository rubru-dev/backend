"use client";
import { getLogoBase64 } from "@/lib/get-logo";

import { useMemo, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { pdf } from "@react-pdf/renderer";
import { saveAs } from "file-saver";
import { RappSipilView } from "@/components/rapp-sipil";
import { LaporanPicProjekTab } from "@/components/laporan-pic-projek-tab";
import { ProjectStockOpnameTab } from "@/components/project-stock-opname-tab";
import { ChecklistTerminTab } from "@/components/checklist-termin-tab";
import { GanttTaskGallery } from "@/components/gantt-task-gallery";
import { differenceInDays, format, eachMonthOfInterval, startOfMonth, addDays } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { interiorProjekApi } from "@/lib/api/content";
import { laporanPicApi } from "@/lib/api/laporanPic";
import { collectProjectPdfPhotos } from "@/lib/project-pdf-photos";
import { storageUrl } from "@/lib/storage-url";
import { useAuthStore } from "@/store/authStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Plus, Pencil, Trash2, Home, ChevronLeft, ChevronDown, ChevronRight,
  BarChart2, List, CalendarRange, Layers, FileDown, Loader2, ClipboardList,
  Camera, Upload, X, ImageIcon, CheckSquare, ClipboardCheck, PackageSearch,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

// ── Types ───────────────────────────────────────────────────────────────────────
type Task = {
  id: string;
  nama_pekerjaan: string | null;
  tanggal_mulai: string | null;
  tanggal_selesai: string | null;
  status: string | null;
  checklist_jenis?: "RAB_AWAL" | "TAMBAHAN" | string;
  pic: { id: string; nama: string } | null;
};

type Termin = {
  id: string;
  urutan: number;
  nama: string | null;
  tanggal_mulai: string | null;
  tanggal_selesai: string | null;
  progress: number;
  jumlah_task: number;
  tasks_selesai: number;
  tasks: Task[];
};

type ProjekDetail = {
  id: string;
  nama_proyek: string | null;
  lead: { id: string; nama: string } | null;
  lokasi: string | null;
  nilai_rab: number;
  tanggal_mulai: string | null;
  tanggal_selesai: string | null;
  progress: number;
  jumlah_termin: number;
  jumlah_task: number;
  tasks_selesai: number;
  dibuat_oleh: { id: string; nama: string } | null;
  termins: Termin[];
};

// ── Constants ───────────────────────────────────────────────────────────────────
const STATUS_OPTIONS = ["Belum Mulai", "Proses", "Selesai"];
const STATUS_STYLE: Record<string, string> = {
  "Belum Mulai": "bg-gray-100 text-gray-700 border-gray-200",
  Proses: "bg-blue-100 text-blue-700 border-blue-200",
  Selesai: "bg-green-100 text-green-700 border-green-200",
};
const GANTT_BAR_COLOR: Record<string, string> = {
  "Belum Mulai": "bg-gray-400",
  Proses: "bg-orange-500",
  Selesai: "bg-green-500",
};

const EMPTY_TERMIN = { nama: "", tanggal_mulai: "", tanggal_selesai: "" };
const EMPTY_TASK = { nama_pekerjaan: "", tanggal_mulai: "", tanggal_selesai: "", status: "Belum Mulai", pic: "", checklist_jenis: "RAB_AWAL" };

// ── Checklist Tab Component ─────────────────────────────────────────────────────
type ChecklistItem = {
  id: string;
  nama_pekerjaan: string;
  area_pekerjaan: string | null;
  gambar_path: string | null;
  gambar_paths: string[];
  gambar_selesai_path: string | null;
  gambar_selesai_paths: string[];
  is_checked: boolean;
  urutan: number;
};
type ChecklistApi = {
  getChecklist: (id: string) => Promise<any>;
  addChecklistItem: (id: string, d: any) => Promise<any>;
  updateChecklistItem: (cid: string, d: any) => Promise<any>;
  deleteChecklistItem: (cid: string) => Promise<any>;
};

async function fetchImgB64(url: string): Promise<string | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const blob = await r.blob();
    return new Promise((resolve) => { const rd = new FileReader(); rd.onload = () => resolve(rd.result as string); rd.onerror = () => resolve(null); rd.readAsDataURL(blob); });
  } catch { return null; }
}

function MultiImagePreview({ paths, baseUrl, label }: { paths: string[]; baseUrl: string; label?: string }) {
  if (paths.length === 0) return (
    <div className="flex items-center justify-center h-20 w-full bg-muted rounded border">
      <ImageIcon className="h-5 w-5 text-muted-foreground/30" />
    </div>
  );
  return (
    <div className="flex flex-wrap gap-1">
      {paths.map((p, i) => {
        const url = storageUrl(`${baseUrl}${p}`);
        return (
        <a key={i} href={url} target="_blank" rel="noreferrer">
          <img src={url} alt={`${label ?? "gambar"} ${i + 1}`} className="h-20 w-20 object-cover rounded border hover:opacity-90 transition-opacity" />
        </a>
        );
      })}
    </div>
  );
}

function ChecklistTab({ projekId, api, projekDetail }: { projekId: string; api: ChecklistApi; projekDetail?: { nama_proyek?: string | null; lead?: { nama: string } | null; lokasi?: string | null; tipe?: string } }) {
  const qc = useQueryClient();
  const qk = ["checklist", projekId];
  const { data: items = [], isLoading } = useQuery<ChecklistItem[]>({ queryKey: qk, queryFn: () => api.getChecklist(projekId) });

  const [addForm, setAddForm] = useState({ nama_pekerjaan: "", area_pekerjaan: "", gambars: [] as File[] });
  const [activeBatchName, setActiveBatchName] = useState<string | null>(null);
  const [newBatchName, setNewBatchName] = useState("");
  const [addPreviews, setAddPreviews] = useState<string[]>([]);
  const addRef = useRef<HTMLInputElement>(null);

  // Dialog for marking done
  const [doneDialog, setDoneDialog] = useState<ChecklistItem | null>(null);
  const [doneFiles, setDoneFiles] = useState<File[]>([]);
  const [donePreviews, setDonePreviews] = useState<string[]>([]);
  const doneRef = useRef<HTMLInputElement>(null);

  // PDF
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const baseUrl = "";

  const addMut = useMutation({
    mutationFn: (d: { nama_pekerjaan: string; area_pekerjaan?: string; gambars?: File[] }) => api.addChecklistItem(projekId, d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk });
      setAddForm({ nama_pekerjaan: "", area_pekerjaan: activeBatchName ?? "", gambars: [] });
      setAddPreviews([]);
      toast.success("Item ditambahkan");
    },
  });
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.updateChecklistItem(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: qk }); setDoneDialog(null); setDoneFiles([]); setDonePreviews([]); },
  });
  const delMut = useMutation({ mutationFn: (id: string) => api.deleteChecklistItem(id), onSuccess: () => { qc.invalidateQueries({ queryKey: qk }); toast.success("Item dihapus"); } });
  const [confirmDeleteChecklistId, setConfirmDeleteChecklistId] = useState<string | null>(null);

  function handleCheckToggle(item: ChecklistItem) {
    if (!item.is_checked) {
      setDoneDialog(item);
      setDoneFiles([]);
      setDonePreviews([]);
    } else {
      updateMut.mutate({ id: item.id, data: { is_checked: false } });
    }
  }

  function handleConfirmDone() {
    if (!doneDialog) return;
    updateMut.mutate({ id: doneDialog.id, data: { is_checked: true, ...(doneFiles.length > 0 ? { gambar_selesais: doneFiles } : {}) } });
    toast.success("Pekerjaan ditandai selesai");
  }

  function handleAddFiles(files: FileList | null) {
    if (!files) return;
    const arr = Array.from(files);
    setAddForm({ ...addForm, gambars: [...addForm.gambars, ...arr] });
    setAddPreviews((prev) => [...prev, ...arr.map((f) => URL.createObjectURL(f))]);
  }

  function removeAddFile(idx: number) {
    setAddForm({ ...addForm, gambars: addForm.gambars.filter((_, i) => i !== idx) });
    setAddPreviews((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleDoneFiles(files: FileList | null) {
    if (!files) return;
    const arr = Array.from(files);
    setDoneFiles((prev) => [...prev, ...arr]);
    setDonePreviews((prev) => [...prev, ...arr.map((f) => URL.createObjectURL(f))]);
  }

  function removeDoneFile(idx: number) {
    setDoneFiles((prev) => prev.filter((_, i) => i !== idx));
    setDonePreviews((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleDownloadChecklist(sourceItems = items, stageLabel?: string) {
    setDownloadingPdf(true);
    try {
      const { ChecklistPDF } = await import("@/components/checklist-pdf");
      const logoUrl = await getLogoBase64();

      const pdfItems = await Promise.all(sourceItems.map(async (item, idx) => {
        const gambarPaths = item.gambar_paths?.length > 0 ? item.gambar_paths : (item.gambar_path ? [item.gambar_path] : []);
        const gambarSelesaiPaths = item.gambar_selesai_paths?.length > 0 ? item.gambar_selesai_paths : (item.gambar_selesai_path ? [item.gambar_selesai_path] : []);
        return {
          no: idx + 1,
          nama_pekerjaan: item.nama_pekerjaan,
          area_pekerjaan: item.area_pekerjaan ?? undefined,
          gambar_b64s: await Promise.all(gambarPaths.map((p) => fetchImgB64(storageUrl(`${baseUrl}${p}`)))),
          gambar_selesai_b64s: await Promise.all(gambarSelesaiPaths.map((p) => fetchImgB64(storageUrl(`${baseUrl}${p}`)))),
          is_checked: item.is_checked,
        };
      }));

      const blob = await pdf(
        <ChecklistPDF data={{
          namaProyek: projekDetail?.nama_proyek ?? "Proyek",
          tipeProyek: projekDetail?.tipe ?? "PROYEK",
          klien: projekDetail?.lead?.nama,
          lokasi: projekDetail?.lokasi ?? undefined,
          items: pdfItems,
          logoUrl,
        }} />
      ).toBlob();
      saveAs(blob, `Checklist-${stageLabel ? `${stageLabel}-` : ""}${projekDetail?.nama_proyek ?? "Proyek"}.pdf`);
    } catch (e) {
      toast.error("Gagal generate PDF");
      console.error(e);
    } finally {
      setDownloadingPdf(false);
    }
  }

  const selesai = items.filter((i) => i.is_checked).length;
  const pct = items.length > 0 ? Math.round((selesai / items.length) * 100) : 0;
  const batchGroups = useMemo(() => {
    const map = new Map<string, ChecklistItem[]>();
    for (const item of items) {
      const key = item.area_pekerjaan?.trim() || "Tanpa Batch";
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return Array.from(map.entries()).map(([name, batchItems]) => ({ name, items: batchItems }));
  }, [items]);
  const activeBatchItems = activeBatchName
    ? items.filter((item) => (item.area_pekerjaan?.trim() || "Tanpa Batch") === activeBatchName)
    : [];
  const activeBatchDone = activeBatchItems.filter((i) => i.is_checked).length;

  function createBatch() {
    const name = newBatchName.trim();
    if (!name) return;
    setActiveBatchName(name);
    setAddForm((f) => ({ ...f, area_pekerjaan: name }));
    setNewBatchName("");
  }

  function openBatch(name: string) {
    setActiveBatchName(name);
    setAddForm((f) => ({ ...f, area_pekerjaan: name }));
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          {activeBatchName && (
            <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => setActiveBatchName(null)}>
              <ChevronLeft className="h-4 w-4 mr-1" />Semua Batch
            </Button>
          )}
          <p className="text-sm font-semibold text-muted-foreground">
            {activeBatchName ? `${activeBatchDone}/${activeBatchItems.length} selesai di ${activeBatchName}` : `${selesai}/${items.length} selesai`}
          </p>
          {items.length > 0 && (
            <div className="flex items-center gap-2">
              <div className="w-24 h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
              </div>
              <span className="text-xs text-green-600 font-semibold">{pct}%</span>
            </div>
          )}
        </div>
        <Button variant="outline" size="sm" disabled={downloadingPdf || (activeBatchName ? activeBatchItems.length === 0 : items.length === 0)} onClick={() => handleDownloadChecklist(activeBatchName ? activeBatchItems : items, activeBatchName ?? undefined)}>
          {downloadingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <FileDown className="h-3.5 w-3.5 mr-1" />}
          Download PDF
        </Button>
      </div>

      {!activeBatchName && (
        <>
          <div className="border rounded-lg p-4 space-y-3 bg-slate-50">
            <p className="text-sm font-semibold">Buat Batch Checklist</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input placeholder="e.g. Batch 1 - Produksi" value={newBatchName} onChange={(e) => setNewBatchName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") createBatch(); }} />
              <Button size="sm" className="sm:w-auto" disabled={!newBatchName.trim()} onClick={createBatch}>
                <Plus className="h-3.5 w-3.5 mr-1" />Buat Batch
              </Button>
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : batchGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <CheckSquare className="h-10 w-10 mb-3 opacity-20" />
              <p className="text-sm">Belum ada batch checklist.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {batchGroups.map((batch, idx) => {
                const done = batch.items.filter((i) => i.is_checked).length;
                return (
                  <button key={batch.name} type="button" onClick={() => openBatch(batch.name)} className="text-left rounded-lg border bg-white p-4 hover:border-orange-300 hover:bg-orange-50/40 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-orange-600">Batch {idx + 1}</p>
                        <p className="font-semibold text-sm mt-1">{batch.name}</p>
                        <p className="text-xs text-muted-foreground mt-1">{done}/{batch.items.length} checklist selesai</p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground mt-1" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Add form */}
      {activeBatchName && (
      <div className="border rounded-lg p-4 space-y-3 bg-slate-50">
        <p className="text-sm font-semibold">Tambah Checklist - {activeBatchName}</p>
        <div className="grid grid-cols-1 gap-3">
          <div>
            <Label className="text-xs">Nama Pekerjaan *</Label>
            <Input placeholder="e.g. Cat Tembok Kurang Rapih" value={addForm.nama_pekerjaan} onChange={(e) => setAddForm({ ...addForm, nama_pekerjaan: e.target.value })} />
          </div>
        </div>
        <div>
          <Label className="text-xs">Foto Pekerjaan (bisa lebih dari 1)</Label>
          <div className="mt-1">
            <Button variant="outline" size="sm" type="button" onClick={() => addRef.current?.click()}>
              <Upload className="h-3.5 w-3.5 mr-1" />Pilih Foto
            </Button>
            <input ref={addRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleAddFiles(e.target.files)} />
          </div>
          {addPreviews.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {addPreviews.map((url, i) => (
                <div key={i} className="relative">
                  <img src={url} alt={`preview ${i + 1}`} className="h-20 w-20 object-cover rounded border" />
                  <button onClick={() => removeAddFile(i)} className="absolute -top-1.5 -right-1.5 bg-destructive text-white rounded-full h-4 w-4 flex items-center justify-center text-xs leading-none">×</button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex justify-end">
          <Button size="sm" disabled={!addForm.nama_pekerjaan.trim() || addMut.isPending} onClick={() => addMut.mutate({ nama_pekerjaan: addForm.nama_pekerjaan, area_pekerjaan: activeBatchName, gambars: addForm.gambars.length > 0 ? addForm.gambars : undefined })}>
            {addMut.isPending ? <><Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />Menyimpan...</> : <><Plus className="h-3.5 w-3.5 mr-1" />Tambah</>}
          </Button>
        </div>
      </div>
      )}

      {/* List */}
      {activeBatchName && (isLoading ? (
        <div className="flex items-center justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : activeBatchItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <CheckSquare className="h-10 w-10 mb-3 opacity-20" />
          <p className="text-sm">Belum ada item checklist di batch ini.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeBatchItems.map((item, idx) => {
            const gambarPaths = item.gambar_paths?.length > 0 ? item.gambar_paths : (item.gambar_path ? [item.gambar_path] : []);
            const gambarSelesaiPaths = item.gambar_selesai_paths?.length > 0 ? item.gambar_selesai_paths : (item.gambar_selesai_path ? [item.gambar_selesai_path] : []);
            return (
              <div key={item.id} className={`border rounded-lg p-3 sm:p-4 transition-colors ${item.is_checked ? "bg-green-50 border-green-200" : "bg-white"}`}>
                {/* Top row: nomor + nama + status + hapus */}
                <div className="flex items-start gap-3">
                  <span className="shrink-0 mt-0.5 text-xs font-bold text-muted-foreground bg-muted rounded-full h-6 w-6 flex items-center justify-center">{idx + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm leading-tight">{item.nama_pekerjaan}</p>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    <div className="flex flex-col items-center gap-0.5">
                      <Checkbox checked={item.is_checked} onCheckedChange={() => handleCheckToggle(item)} />
                      <span className={`text-[10px] font-semibold ${item.is_checked ? "text-green-600" : "text-muted-foreground"}`}>
                        {item.is_checked ? "Selesai" : "Belum"}
                      </span>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive shrink-0" onClick={() => setConfirmDeleteChecklistId(item.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                {/* Images row */}
                {(gambarPaths.length > 0 || gambarSelesaiPaths.length > 0) && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground font-medium mb-1">Foto Pekerjaan</p>
                      <MultiImagePreview paths={gambarPaths} baseUrl={baseUrl} label="gambar" />
                    </div>
                    {gambarSelesaiPaths.length > 0 && (
                      <div>
                        <p className="text-xs text-green-700 font-medium mb-1">Foto Selesai</p>
                        <MultiImagePreview paths={gambarSelesaiPaths} baseUrl={baseUrl} label="selesai" />
                      </div>
                    )}
                  </div>
                )}
                {/* No images placeholder for foto pekerjaan */}
                {gambarPaths.length === 0 && (
                  <div className="mt-2">
                    <p className="text-xs text-muted-foreground font-medium mb-1">Foto Pekerjaan</p>
                    <div className="flex items-center justify-center h-16 bg-muted/50 rounded border border-dashed">
                      <ImageIcon className="h-5 w-5 text-muted-foreground/30" />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}

      {/* Dialog: Tandai Selesai */}
      <Dialog open={!!doneDialog} onOpenChange={(v) => { if (!v) { setDoneDialog(null); setDoneFiles([]); setDonePreviews([]); } }}>
        <DialogContent className="max-w-sm w-[95vw]">
          <DialogHeader><DialogTitle>Tandai Pekerjaan Selesai</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-1">
            <p className="text-sm text-muted-foreground">Tandai <b>"{doneDialog?.nama_pekerjaan}"</b> sebagai sudah dikerjakan?</p>
            <div>
              <Label className="text-xs">Foto Selesai (opsional, bisa lebih dari 1)</Label>
              <p className="text-xs text-muted-foreground mb-2">Upload foto hasil pekerjaan yang sudah selesai</p>
              <Button variant="outline" size="sm" type="button" onClick={() => doneRef.current?.click()}>
                <Upload className="h-3.5 w-3.5 mr-1" />Pilih Foto
              </Button>
              <input ref={doneRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleDoneFiles(e.target.files)} />
            </div>
            {donePreviews.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {donePreviews.map((url, i) => (
                  <div key={i} className="relative">
                    <img src={url} alt={`preview selesai ${i + 1}`} className="h-20 w-20 object-cover rounded border" />
                    <button onClick={() => removeDoneFile(i)} className="absolute -top-1.5 -right-1.5 bg-destructive text-white rounded-full h-4 w-4 flex items-center justify-center text-xs leading-none">×</button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => { setDoneDialog(null); setDoneFiles([]); setDonePreviews([]); }}>Batal</Button>
              <Button disabled={updateMut.isPending} onClick={handleConfirmDone} className="bg-green-600 hover:bg-green-700">
                {updateMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <CheckSquare className="h-3.5 w-3.5 mr-1" />}
                Tandai Selesai
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm delete checklist item */}
      <AlertDialog open={!!confirmDeleteChecklistId} onOpenChange={(v) => { if (!v) setConfirmDeleteChecklistId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Item Checklist?</AlertDialogTitle>
            <AlertDialogDescription>Item ini akan dihapus permanen beserta foto-fotonya.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              onClick={() => { if (confirmDeleteChecklistId) delMut.mutate(confirmDeleteChecklistId); setConfirmDeleteChecklistId(null); }}
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ── Gantt Chart ─────────────────────────────────────────────────────────────────
function GanttChart({ termins, filterTerminId, onEditTask, onFotoTask }: {
  termins: Termin[];
  filterTerminId: string;
  onEditTask: (task: Task, termin: Termin) => void;
  onFotoTask?: (task: Task, termin: Termin) => void;
}) {
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const filtered = filterTerminId === "all" ? termins : termins.filter((t) => t.id === filterTerminId);
  const allTasks = filtered.flatMap((t) => t.tasks.map((tk) => ({ ...tk, _terminId: t.id, _terminNama: t.nama })));
  const withDates = allTasks.filter((tk) => tk.tanggal_mulai || tk.tanggal_selesai);

  if (withDates.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-muted-foreground">
        Belum ada tanggal. Isi Tanggal Mulai &amp; Tanggal Selesai pada pekerjaan untuk melihat Gantt chart.
      </div>
    );
  }

  const allTs: number[] = [];
  for (const tk of withDates) {
    if (tk.tanggal_mulai) allTs.push(new Date(tk.tanggal_mulai).getTime());
    if (tk.tanggal_selesai) allTs.push(new Date(tk.tanggal_selesai).getTime());
  }
  for (const t of filtered) {
    if (t.tanggal_mulai) allTs.push(new Date(t.tanggal_mulai).getTime());
    if (t.tanggal_selesai) allTs.push(new Date(t.tanggal_selesai).getTime());
  }

  const minDate = new Date(Math.min(...allTs));
  const maxDate = new Date(Math.max(...allTs));
  const totalDays = Math.max(differenceInDays(maxDate, minDate) + 1, 1);

  const months = eachMonthOfInterval({ start: minDate, end: maxDate });
  const monthMarkers = months.map((m) => ({
    label: format(startOfMonth(m), "MMM yyyy", { locale: idLocale }),
    left: (Math.max(differenceInDays(startOfMonth(m), minDate), 0) / totalDays) * 100,
  }));

  const dayMarkers: { label: string; left: number }[] = [];
  const SHOW_DAYS = [1, 5, 10, 15, 20, 25];
  let cur = new Date(minDate);
  cur.setDate(1);
  while (cur <= maxDate) {
    if (SHOW_DAYS.includes(cur.getDate()) && cur >= minDate) {
      dayMarkers.push({ label: String(cur.getDate()), left: (differenceInDays(cur, minDate) / totalDays) * 100 });
    }
    cur = addDays(cur, 1);
  }

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[750px]">
        <div className="flex border-b border-border/60">
          <div className="w-64 flex-shrink-0 px-2 py-1 text-xs font-semibold text-muted-foreground">Pekerjaan</div>
          <div className="flex-1 relative h-6">
            {monthMarkers.map((m, i) => (
              <span key={i} className="absolute top-1 text-[11px] font-semibold text-foreground/80 select-none whitespace-nowrap" style={{ left: `${m.left}%` }}>{m.label}</span>
            ))}
          </div>
        </div>
        <div className="flex border-b border-border/60 mb-1">
          <div className="w-64 flex-shrink-0" />
          <div className="flex-1 relative h-5">
            {dayMarkers.map((d, i) => (
              <span key={i} className="absolute top-0.5 text-[10px] text-muted-foreground/60 select-none" style={{ left: `${d.left}%`, transform: "translateX(-50%)" }}>{d.label}</span>
            ))}
            {dayMarkers.map((d, i) => (
              <div key={`vl-${i}`} className="absolute top-0 bottom-0 border-l border-border/30" style={{ left: `${d.left}%` }} />
            ))}
          </div>
        </div>

        {filtered.map((termin) => (
          <div key={termin.id}>
            <div className="flex items-center bg-orange-50 border-b border-orange-100">
              <div className="w-64 flex-shrink-0 px-2 py-1.5">
                <div className="text-xs font-semibold text-orange-700 flex items-center gap-1">
                  <Layers className="h-3 w-3" />
                  {termin.nama ?? `Termin ${termin.urutan}`}
                  {(termin.tanggal_mulai || termin.tanggal_selesai) && (
                    <span className="font-normal text-orange-600 ml-1">
                      ({termin.tanggal_mulai ? new Date(termin.tanggal_mulai).toLocaleDateString("id-ID", { day: "numeric", month: "short" }) : "?"} – {termin.tanggal_selesai ? new Date(termin.tanggal_selesai).toLocaleDateString("id-ID", { day: "numeric", month: "short" }) : "?"})
                    </span>
                  )}
                </div>
              </div>
              <div className="flex-1 relative h-7">
                {termin.tanggal_mulai && termin.tanggal_selesai && (() => {
                  const s = new Date(termin.tanggal_mulai);
                  const e = new Date(termin.tanggal_selesai);
                  const leftPct = (differenceInDays(s, minDate) / totalDays) * 100;
                  const widthPct = Math.max(((differenceInDays(e, s) + 1) / totalDays) * 100, 1);
                  return <div className="absolute top-1.5 h-3 rounded-sm bg-orange-200 opacity-70" style={{ left: `${leftPct}%`, width: `${widthPct}%` }} />;
                })()}
              </div>
            </div>

            {termin.tasks.map((task) => {
              const start = task.tanggal_mulai ? new Date(task.tanggal_mulai) : null;
              const end = task.tanggal_selesai ? new Date(task.tanggal_selesai) : null;
              let leftPct = 0, widthPct = 2;
              if (start && end) {
                leftPct = (differenceInDays(start, minDate) / totalDays) * 100;
                widthPct = Math.max(((differenceInDays(end, start) + 1) / totalDays) * 100, 2);
              } else if (start) leftPct = (differenceInDays(start, minDate) / totalDays) * 100;
              else if (end) leftPct = (differenceInDays(end, minDate) / totalDays) * 100;

              const barColor = GANTT_BAR_COLOR[task.status ?? ""] ?? "bg-gray-300";
              const dateLabel = start || end
                ? `${start ? format(start, "dd/MM", { locale: idLocale }) : "?"} – ${end ? format(end, "dd/MM", { locale: idLocale }) : "?"}`
                : null;
              const isExpanded = expandedTaskId === task.id;

              return (
                <div key={task.id} className="border-b last:border-0">
                  <div className="flex items-center py-1 hover:bg-muted/20">
                  <div className="w-64 flex-shrink-0 px-2 pl-5 flex items-center gap-1">
                    <button type="button" className="flex min-w-0 flex-1 items-center gap-1.5 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-expanded={isExpanded} onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}>
                      {isExpanded ? <ChevronDown className="h-3.5 w-3.5 flex-none" /> : <ChevronRight className="h-3.5 w-3.5 flex-none" />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{task.nama_pekerjaan ?? "—"}</span>
                        {dateLabel && <span className="block text-[10px] text-muted-foreground leading-tight">{dateLabel}</span>}
                      </span>
                    </button>
                    {onFotoTask && (
                      <button type="button" className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded text-blue-400 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" title="Upload Foto" aria-label={`Upload foto ${task.nama_pekerjaan ?? "pekerjaan"}`} onClick={() => onFotoTask(task, termin)}>
                        <Camera className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex-1 relative h-9">
                    {dayMarkers.map((d, i) => (
                      <div key={i} className="absolute inset-y-0 border-l border-border/20" style={{ left: `${d.left}%` }} />
                    ))}
                    {(start || end) ? (
                      <button
                        className={`absolute top-1.5 h-6 rounded flex items-center px-2 overflow-hidden ${barColor} opacity-85 hover:opacity-100 cursor-pointer transition-opacity shadow-sm`}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        onClick={() => onEditTask(task, termin)}
                      >
                        <span className="text-white text-[10px] truncate leading-none font-medium">{task.pic?.nama ?? task.nama_pekerjaan ?? ""}</span>
                      </button>
                    ) : (
                      <div className="absolute top-4 left-0 right-0 border-t border-dashed border-muted-foreground/30" />
                    )}
                  </div>
                  </div>
                  {isExpanded && <div className="bg-muted/20 px-5 py-4"><GanttTaskGallery projectType="interior" taskId={task.id} /></div>}
                </div>
              );
            })}
            {termin.tasks.length === 0 && (
              <div className="flex items-center py-2 border-b">
                <div className="w-64 flex-shrink-0 px-2 pl-5">
                  <span className="text-xs text-muted-foreground italic">Belum ada pekerjaan</span>
                </div>
                <div className="flex-1" />
              </div>
            )}
          </div>
        ))}

        <div className="flex gap-4 mt-3 pt-3 border-t flex-wrap">
          {STATUS_OPTIONS.map((s) => (
            <div key={s} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <div className={`w-3 h-3 rounded-sm ${GANTT_BAR_COLOR[s]}`} />
              {s}
            </div>
          ))}
          <span className="text-xs text-muted-foreground ml-auto italic">Klik pekerjaan untuk melihat foto · klik bar untuk edit · <Camera className="h-3 w-3 inline text-blue-400" /> untuk upload</span>
        </div>
      </div>
    </div>
  );
}

// ── Main Detail Page ─────────────────────────────────────────────────────────────
export default function ProyekInteriorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { isSuperAdmin, hasPermission } = useAuthStore();
  const sa = isSuperAdmin();
  const canTabTermin     = sa || hasPermission("projek_interior", "termin");
  const canTabGantt      = sa || hasPermission("projek_interior", "gantt");
  const canTabRapp       = sa || hasPermission("projek_interior", "rapp");
  const canTabDokumentasi= false;
  const canTabChecklist  = true;
  const canTabStockOpname= sa || hasPermission("projek_interior", "stock_opname");
  const canTabLaporanPic = sa || hasPermission("projek_interior", "laporan_pic");
  const defaultTab       = canTabTermin ? "termin" : canTabGantt ? "gantt" : canTabRapp ? "rapp" : canTabStockOpname ? "stock-opname" : canTabLaporanPic ? "laporan-pic" : "termin";

  const [expandedTermins, setExpandedTermins] = useState<Record<string, boolean>>({});
  const [ganttFilter, setGanttFilter] = useState("all");
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Termin dialog
  const [terminDialog, setTerminDialog] = useState(false);
  const [editTermin, setEditTermin] = useState<Termin | null>(null);
  const [terminForm, setTerminForm] = useState(EMPTY_TERMIN);
  const [confirmDeleteTermin, setConfirmDeleteTermin] = useState<string | null>(null);

  // Task dialog
  const [taskDialog, setTaskDialog] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [taskForm, setTaskForm] = useState(EMPTY_TASK);
  const [taskTermin, setTaskTermin] = useState<Termin | null>(null);
  const [confirmDeleteTask, setConfirmDeleteTask] = useState<string | null>(null);

  // Foto dialog
  const [fotoTask, setFotoTask] = useState<Task | null>(null);
  const [fotoFiles, setFotoFiles] = useState<File[]>([]);
  const fotoInputRef = useRef<HTMLInputElement>(null);

  const { data: detail, isLoading } = useQuery<ProjekDetail>({
    queryKey: ["interior-projek-detail", id],
    queryFn: () => interiorProjekApi.getProjek(id),
    enabled: !!id,
    retry: false,
  });

  const { data: employees = [] } = useQuery<{ id: string; nama: string }[]>({
    queryKey: ["interior-employees"],
    queryFn: () => interiorProjekApi.listEmployees(),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const addTermin = useMutation({
    mutationFn: (data: any) => interiorProjekApi.addTermin(id, data),
    onSuccess: () => { toast.success("Termin ditambahkan"); qc.invalidateQueries({ queryKey: ["interior-projek-detail", id] }); qc.invalidateQueries({ queryKey: ["interior-projeks"] }); setTerminDialog(false); setTerminForm(EMPTY_TERMIN); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Gagal"),
  });

  const updateTermin = useMutation({
    mutationFn: ({ tid, data }: { tid: string; data: any }) => interiorProjekApi.updateTermin(tid, data),
    onSuccess: () => { toast.success("Termin diupdate"); qc.invalidateQueries({ queryKey: ["interior-projek-detail", id] }); setTerminDialog(false); setEditTermin(null); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Gagal"),
  });

  const deleteTermin = useMutation({
    mutationFn: (tid: string) => interiorProjekApi.deleteTermin(tid),
    onSuccess: () => { toast.success("Termin dihapus"); qc.invalidateQueries({ queryKey: ["interior-projek-detail", id] }); qc.invalidateQueries({ queryKey: ["interior-projeks"] }); setConfirmDeleteTermin(null); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Gagal"),
  });

  const addTask = useMutation({
    mutationFn: ({ terminId, data }: { terminId: string; data: any }) => interiorProjekApi.addTask(terminId, data),
    onSuccess: () => { toast.success("Pekerjaan ditambahkan"); qc.invalidateQueries({ queryKey: ["interior-projek-detail", id] }); qc.invalidateQueries({ queryKey: ["interior-projeks"] }); setTaskDialog(false); setTaskForm(EMPTY_TASK); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Gagal"),
  });

  const updateTask = useMutation({
    mutationFn: ({ tid, data }: { tid: string; data: any }) => interiorProjekApi.updateTask(tid, data),
    onSuccess: () => { toast.success("Pekerjaan diupdate"); qc.invalidateQueries({ queryKey: ["interior-projek-detail", id] }); qc.invalidateQueries({ queryKey: ["interior-projeks"] }); setTaskDialog(false); setEditTask(null); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Gagal"),
  });

  const deleteTask = useMutation({
    mutationFn: (tid: string) => interiorProjekApi.deleteTask(tid),
    onSuccess: () => { toast.success("Pekerjaan dihapus"); qc.invalidateQueries({ queryKey: ["interior-projek-detail", id] }); qc.invalidateQueries({ queryKey: ["interior-projeks"] }); setConfirmDeleteTask(null); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Gagal"),
  });

  // Foto
  const { data: taskFotos = [], isLoading: loadingFotos } = useQuery<any[]>({
    queryKey: ["interior-task-fotos", fotoTask?.id],
    queryFn: () => interiorProjekApi.getTaskFotos(fotoTask!.id),
    enabled: !!fotoTask,
  });
  const uploadFotoMut = useMutation({
    mutationFn: ({ taskId, files }: { taskId: string; files: File[] }) => interiorProjekApi.uploadTaskFotos(taskId, files),
    onSuccess: () => { toast.success("Foto diupload"); qc.invalidateQueries({ queryKey: ["interior-task-fotos", fotoTask?.id] }); qc.invalidateQueries({ queryKey: ["gantt-task-gallery", "interior", fotoTask?.id] }); setFotoFiles([]); if (fotoInputRef.current) fotoInputRef.current.value = ""; },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Gagal upload"),
  });
  const deleteFotoMut = useMutation({
    mutationFn: (fotoId: string) => interiorProjekApi.deleteTaskFoto(fotoId),
    onSuccess: () => { toast.success("Foto dihapus"); qc.invalidateQueries({ queryKey: ["interior-task-fotos", fotoTask?.id] }); qc.invalidateQueries({ queryKey: ["gantt-task-gallery", "interior", fotoTask?.id] }); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Gagal"),
  });

  // Dokumentasi PIC
  const { data: dokumentasiData, isLoading: loadingDokumentasi } = useQuery({
    queryKey: ["interior-dokumentasi-pic", id],
    queryFn: () => interiorProjekApi.getDokumentasiPic(id),
    enabled: !!id,
    retry: false,
  });

  function openCreateTermin() { setEditTermin(null); setTerminForm(EMPTY_TERMIN); setTerminDialog(true); }
  function openEditTermin(t: Termin) { setEditTermin(t); setTerminForm({ nama: t.nama ?? "", tanggal_mulai: t.tanggal_mulai ?? "", tanggal_selesai: t.tanggal_selesai ?? "" }); setTerminDialog(true); }
  function handleTerminSubmit() {
    const payload = { nama: terminForm.nama || null, tanggal_mulai: terminForm.tanggal_mulai || null, tanggal_selesai: terminForm.tanggal_selesai || null };
    if (editTermin) updateTermin.mutate({ tid: editTermin.id, data: payload });
    else addTermin.mutate(payload);
  }

  function openCreateTask(termin: Termin) { setEditTask(null); setTaskTermin(termin); setTaskForm(EMPTY_TASK); setTaskDialog(true); }
  function openEditTask(task: Task, termin: Termin) { setEditTask(task); setTaskTermin(termin); setTaskForm({ nama_pekerjaan: task.nama_pekerjaan ?? "", tanggal_mulai: task.tanggal_mulai ?? "", tanggal_selesai: task.tanggal_selesai ?? "", status: task.status ?? "Belum Mulai", pic: task.pic?.id ?? "", checklist_jenis: task.checklist_jenis ?? "RAB_AWAL" }); setTaskDialog(true); }
  function handleTaskSubmit() {
    const payload = { nama_pekerjaan: taskForm.nama_pekerjaan || null, tanggal_mulai: taskForm.tanggal_mulai || null, tanggal_selesai: taskForm.tanggal_selesai || null, status: taskForm.status, pic: taskForm.pic || null, checklist_jenis: taskForm.checklist_jenis };
    if (editTask) updateTask.mutate({ tid: editTask.id, data: payload });
    else if (taskTermin) addTask.mutate({ terminId: taskTermin.id, data: payload });
  }

  function toggleTermin(tid: string) { setExpandedTermins((prev) => ({ ...prev, [tid]: !(prev[tid] !== false) })); }

  async function handleDownloadPDF() {
    if (!detail) return;
    setDownloadingPdf(true);
    try {
      const logoUrl = await getLogoBase64();
      const taskIds = detail.termins.flatMap((termin) => termin.tasks.map((task) => task.id));
      const reports = await laporanPicApi.listByProject("interior", detail.id);
      const { taskPhotos, unassignedReports } = await collectProjectPdfPhotos({
        taskIds,
        getTaskPhotos: (taskId) => interiorProjekApi.getTaskFotos(taskId),
        reports,
      });
      const pdfTermins = (detail.termins ?? []).map((t) => ({
        nama: t.nama ?? `Termin ${t.urutan}`,
        tanggal_mulai: t.tanggal_mulai ?? null,
        tanggal_selesai: t.tanggal_selesai ?? null,
        tasks: (t.tasks ?? []).map((tk) => ({ nama_pekerjaan: tk.nama_pekerjaan ?? "—", tanggal_mulai: tk.tanggal_mulai ?? null, tanggal_selesai: tk.tanggal_selesai ?? null, pic: tk.pic?.nama ?? "—", status: tk.status ?? "Belum Mulai", fotos: taskPhotos[tk.id] || [] })),
      }));
      if (unassignedReports.length > 0) {
        pdfTermins.push({
          nama: "Dokumentasi Lainnya",
          tanggal_mulai: null,
          tanggal_selesai: null,
          tasks: unassignedReports.map((r) => ({
            nama_pekerjaan: r.kegiatan ? (r.kegiatan.length > 140 ? `${r.kegiatan.slice(0, 140)}…` : r.kegiatan) : "Dokumentasi",
            tanggal_mulai: r.tanggal,
            tanggal_selesai: null,
            pic: r.pic,
            status: "Dokumentasi",
            fotos: r.images,
          })),
        });
      }
      const pdfData = {
        type: "interior" as const,
        judul: detail.nama_proyek ?? "Proyek Interior",
        docLabel: "PROYEK INTERIOR",
        klien: detail.lead?.nama,
        lokasi: detail.lokasi ?? undefined,
        nilai_rab: detail.nilai_rab > 0 ? detail.nilai_rab : undefined,
        periode: (detail.tanggal_mulai || detail.tanggal_selesai)
          ? [detail.tanggal_mulai ? new Date(detail.tanggal_mulai).toLocaleDateString("id-ID") : "?", detail.tanggal_selesai ? new Date(detail.tanggal_selesai).toLocaleDateString("id-ID") : "?"].join(" – ")
          : undefined,
        progress: detail.progress,
        dibuat_oleh: detail.dibuat_oleh?.nama,
        termins: pdfTermins,
        logoUrl,
      };
      const { ProyekPDF } = await import("@/components/projek-pdf");
      const blob = await pdf(<ProyekPDF data={pdfData} />).toBlob();
      saveAs(blob, `proyek-interior-${(detail.nama_proyek ?? "proyek").replace(/\s+/g, "-").toLowerCase()}.pdf`);
    } catch { toast.error("Gagal generate PDF"); }
    finally { setDownloadingPdf(false); }
  }

  const termins = detail?.termins ?? [];
  const projekDateMin = detail?.tanggal_mulai ?? undefined;
  const projekDateMax = detail?.tanggal_selesai ?? undefined;

  if (isLoading) return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );

  if (!detail) return (
    <div className="text-center py-20 text-muted-foreground">
      <p>Proyek tidak ditemukan.</p>
      <Button variant="link" onClick={() => router.push("/projek/interior")}>Kembali ke daftar</Button>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="icon" className="h-8 w-8 mt-0.5 flex-shrink-0" onClick={() => router.push("/projek/interior")}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Home className="h-5 w-5 text-orange-500 flex-shrink-0" />
            <h1 className="text-xl font-bold">{detail.nama_proyek ?? "Proyek Interior"}</h1>
            {detail.lead && <span className="text-sm text-muted-foreground">— {detail.lead.nama}</span>}
            <Badge className={`ml-auto ${detail.progress === 100 ? "bg-green-100 text-green-700" : detail.progress > 0 ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-600"}`}>{detail.progress}%</Badge>
          </div>
          <div className="flex items-center gap-4 mt-1 flex-wrap text-sm text-muted-foreground">
            {detail.lokasi && <span>📍 {detail.lokasi}</span>}
            {detail.nilai_rab > 0 && <span className="text-orange-600 font-medium">Rp {detail.nilai_rab.toLocaleString("id-ID")}</span>}
            {(detail.tanggal_mulai || detail.tanggal_selesai) && (
              <Badge variant="outline" className="text-xs flex items-center gap-1">
                <CalendarRange className="h-3 w-3" />
                {detail.tanggal_mulai ? new Date(detail.tanggal_mulai).toLocaleDateString("id-ID") : "?"}{" – "}
                {detail.tanggal_selesai ? new Date(detail.tanggal_selesai).toLocaleDateString("id-ID") : "?"}
              </Badge>
            )}
          </div>
          <Progress value={detail.progress} className="h-1.5 mt-2 max-w-sm" />
          <p className="text-xs text-muted-foreground mt-0.5">{detail.tasks_selesai}/{detail.jumlah_task} pekerjaan selesai</p>
        </div>
        <Button variant="outline" size="sm" disabled={downloadingPdf} onClick={handleDownloadPDF} className="flex-shrink-0">
          {downloadingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <FileDown className="h-3.5 w-3.5 mr-1" />}
          PDF
        </Button>
      </div>

      {/* Tabs */}
      <Tabs defaultValue={defaultTab}>
        <TabsList>
          {canTabTermin     && <TabsTrigger value="termin"><List className="h-3.5 w-3.5 mr-1.5" />Daftar Termin</TabsTrigger>}
          {canTabGantt      && <TabsTrigger value="gantt"><BarChart2 className="h-3.5 w-3.5 mr-1.5" />Gantt Chart</TabsTrigger>}
          {canTabRapp       && <TabsTrigger value="rapp"><ClipboardList className="h-3.5 w-3.5 mr-1.5" />RAPP</TabsTrigger>}
          {canTabDokumentasi && <TabsTrigger value="dokumentasi"><Camera className="h-3.5 w-3.5 mr-1.5" />Dokumentasi</TabsTrigger>}
          {canTabChecklist   && <TabsTrigger value="checklist"><CheckSquare className="h-3.5 w-3.5 mr-1.5" />Form Checklist</TabsTrigger>}
          {canTabStockOpname && <TabsTrigger value="stock-opname"><PackageSearch className="h-3.5 w-3.5 mr-1.5" />Stock Opname</TabsTrigger>}
          {canTabLaporanPic  && <TabsTrigger value="laporan-pic"><ClipboardCheck className="h-3.5 w-3.5 mr-1.5" />Laporan PIC Project</TabsTrigger>}
        </TabsList>

        {/* Daftar Termin */}
        <TabsContent value="termin" className="mt-4 space-y-2">
          {(detail.tanggal_mulai || detail.tanggal_selesai) && (
            <div className="px-4 py-2 bg-orange-50 border border-orange-100 rounded-md text-xs text-orange-700 flex items-center gap-2">
              <CalendarRange className="h-3.5 w-3.5 flex-shrink-0" />
              Rentang proyek: <b>{detail.tanggal_mulai ? new Date(detail.tanggal_mulai).toLocaleDateString("id-ID") : "?"} – {detail.tanggal_selesai ? new Date(detail.tanggal_selesai).toLocaleDateString("id-ID") : "?"}</b>
            </div>
          )}

          <div className="divide-y border rounded-lg overflow-hidden">
            {termins.map((termin) => {
              const isExpanded = expandedTermins[termin.id] !== false;
              return (
                <div key={termin.id}>
                  <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 hover:bg-slate-100 transition-colors">
                    <button className="flex items-center gap-2 flex-1 min-w-0 text-left" onClick={() => toggleTermin(termin.id)}>
                      {isExpanded ? <ChevronDown className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />}
                      <Layers className="h-3.5 w-3.5 flex-shrink-0 text-orange-600" />
                      <span className="font-semibold text-sm">{termin.nama ?? `Termin ${termin.urutan}`}</span>
                      {(termin.tanggal_mulai || termin.tanggal_selesai) && (
                        <Badge variant="outline" className="text-xs flex items-center gap-1 flex-shrink-0">
                          <CalendarRange className="h-3 w-3" />
                          {termin.tanggal_mulai ? new Date(termin.tanggal_mulai).toLocaleDateString("id-ID", { day: "numeric", month: "short" }) : "?"} – {termin.tanggal_selesai ? new Date(termin.tanggal_selesai).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "?"}
                        </Badge>
                      )}
                      <Badge className={`text-xs ml-1 flex-shrink-0 ${termin.progress === 100 ? "bg-green-100 text-green-700" : termin.progress > 0 ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-600"}`}>{termin.progress}%</Badge>
                      <span className="text-xs text-muted-foreground flex-shrink-0">{termin.tasks_selesai}/{termin.jumlah_task} selesai</span>
                    </button>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Button size="sm" variant="outline" className="h-6 text-xs" onClick={() => openCreateTask(termin)}><Plus className="h-3 w-3 mr-1" /> Pekerjaan</Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => openEditTermin(termin)}><Pencil className="h-3 w-3" /></Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => setConfirmDeleteTermin(termin.id)}><Trash2 className="h-3 w-3" /></Button>
                    </div>
                  </div>

                  {isExpanded && (
                    <>
                      {(termin.tanggal_mulai || termin.tanggal_selesai) && (
                        <div className="px-4 py-1.5 bg-orange-50/50 border-b text-xs text-orange-600 flex items-center gap-1.5">
                          <CalendarRange className="h-3 w-3 flex-shrink-0" />
                          Rentang termin: <b>{termin.tanggal_mulai ? new Date(termin.tanggal_mulai).toLocaleDateString("id-ID") : "?"} – {termin.tanggal_selesai ? new Date(termin.tanggal_selesai).toLocaleDateString("id-ID") : "?"}</b>
                        </div>
                      )}
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-8 pl-6">#</TableHead>
                            <TableHead>Nama Pekerjaan</TableHead>
                            <TableHead>Tgl Mulai</TableHead>
                            <TableHead>Tgl Selesai</TableHead>
                            <TableHead>PIC</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="w-20" />
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {termin.tasks.map((task, idx) => (
                            <TableRow key={task.id}>
                              <TableCell className="pl-6 text-muted-foreground text-sm">{idx + 1}</TableCell>
                              <TableCell className="font-medium">{task.nama_pekerjaan ?? "—"}</TableCell>
                              <TableCell className="text-sm">{task.tanggal_mulai ? new Date(task.tanggal_mulai).toLocaleDateString("id-ID") : "—"}</TableCell>
                              <TableCell className="text-sm">{task.tanggal_selesai ? new Date(task.tanggal_selesai).toLocaleDateString("id-ID") : "—"}</TableCell>
                              <TableCell className="text-sm">{task.pic?.nama ?? <span className="text-muted-foreground">—</span>}</TableCell>
                              <TableCell>
                                <Badge variant="outline" className={STATUS_STYLE[task.status ?? ""] ?? STATUS_STYLE["Belum Mulai"]}>{task.status ?? "Belum Mulai"}</Badge>
                              </TableCell>
                              <TableCell>
                                <div className="flex gap-1">
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-600" title="Foto Pekerjaan" onClick={() => setFotoTask(task)}><Camera className="h-3 w-3" /></Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditTask(task, termin)}><Pencil className="h-3 w-3" /></Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setConfirmDeleteTask(task.id)}><Trash2 className="h-3 w-3" /></Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                          {termin.tasks.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={7} className="text-center py-6 text-muted-foreground text-sm">
                                Belum ada pekerjaan.{" "}
                                <button className="text-primary underline" onClick={() => openCreateTask(termin)}>Tambah pekerjaan</button>
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </>
                  )}
                </div>
              );
            })}

            {termins.length === 0 && (
              <div className="py-12 text-center text-muted-foreground">
                <Layers className="mx-auto h-8 w-8 opacity-20 mb-2" />
                <p className="text-sm">Belum ada termin.</p>
              </div>
            )}
          </div>

          <Button size="sm" variant="outline" onClick={openCreateTermin}><Plus className="h-3.5 w-3.5 mr-1.5" /> Tambah Termin</Button>
        </TabsContent>

        {/* Gantt Chart */}
        <TabsContent value="gantt" className="mt-4">
          {termins.length > 0 && (
            <div className="flex items-center gap-2 mb-3">
              <span className="text-sm text-muted-foreground">Filter Termin:</span>
              <Select value={ganttFilter} onValueChange={setGanttFilter}>
                <SelectTrigger className="h-8 text-sm w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Termin</SelectItem>
                  {termins.map((t) => <SelectItem key={t.id} value={t.id}>{t.nama ?? `Termin ${t.urutan}`}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="border rounded-lg p-4">
            <GanttChart termins={termins} filterTerminId={ganttFilter} onEditTask={(task, termin) => openEditTask(task, termin)} onFotoTask={(task) => setFotoTask(task)} />
          </div>
        </TabsContent>

        {/* RAPP */}
        <TabsContent value="rapp" className="mt-4">
          <RappSipilView
            termins={termins.map((t) => ({ id: t.id, urutan: t.urutan, nama: t.nama }))}
            projekNama={detail.nama_proyek ?? null}
            projekLokasi={detail.lokasi ?? null}
            api={interiorProjekApi}
          />
        </TabsContent>

        {/* Dokumentasi PIC */}
        <TabsContent value="dokumentasi" className="mt-4 space-y-6">
          {loadingDokumentasi ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : !dokumentasiData?.termins?.some((t: any) => t.tasks?.some((tk: any) => tk.fotos?.length > 0)) ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Camera className="h-10 w-10 mb-3 opacity-20" />
              <p className="text-sm">Belum ada dokumentasi yang diupload oleh PIC.</p>
            </div>
          ) : (
            dokumentasiData.termins.map((termin: any) => {
              const tasksWithFotos = termin.tasks.filter((tk: any) => tk.fotos?.length > 0);
              if (tasksWithFotos.length === 0) return null;
              return (
                <div key={termin.id}>
                  <div className="flex items-center gap-2 mb-3">
                    <Layers className="h-4 w-4 text-orange-600 flex-shrink-0" />
                    <h3 className="font-semibold text-sm">{termin.nama ?? `Termin ${termin.urutan}`}</h3>
                  </div>
                  <div className="space-y-4 pl-6">
                    {tasksWithFotos.map((task: any) => (
                      <div key={task.id} className="border rounded-lg p-3">
                        <p className="text-sm font-medium mb-3 text-slate-700">{task.nama_pekerjaan ?? "—"}</p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                          {task.fotos.map((foto: any) => {
                            const fotoUrl = storageUrl(foto.file_path);
                            return (
                              <div key={foto.id} className="space-y-1">
                                <a href={fotoUrl} target="_blank" rel="noreferrer" className="block">
                                  <img src={fotoUrl} alt="Dokumentasi" className="w-full h-28 object-cover rounded border hover:opacity-90 transition-opacity" />
                                </a>
                                {foto.keterangan && <p className="text-xs text-slate-600">{foto.keterangan}</p>}
                                {foto.kendala && (
                                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 px-2 py-1 rounded">⚠ {foto.kendala}</p>
                                )}
                                <p className="text-[10px] text-muted-foreground">{foto.uploader ?? "—"} · {new Date(foto.created_at).toLocaleDateString("id-ID")}</p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </TabsContent>

        {/* Form Checklist */}
        <TabsContent value="checklist" className="mt-4">
          <ChecklistTerminTab projectId={id} api={interiorProjekApi} projectInfo={{ nama_proyek: detail?.nama_proyek, lokasi: detail?.lokasi, lead: detail?.lead, tipe: "INTERIOR" }} />
        </TabsContent>

        {canTabStockOpname && (
          <TabsContent value="stock-opname" className="mt-4">
            <ProjectStockOpnameTab projectType="interior" projectId={id} />
          </TabsContent>
        )}

        {/* Laporan PIC Project (terhubung dari Laporan Harian PIC) */}
        {canTabLaporanPic && (
          <TabsContent value="laporan-pic" className="mt-4">
            <LaporanPicProjekTab projectType="interior" projectId={id} />
          </TabsContent>
        )}
      </Tabs>

      {/* Dialog Termin */}
      <Dialog open={terminDialog} onOpenChange={setTerminDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editTermin ? "Edit Termin" : "Tambah Termin"}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-1">
            {(projekDateMin || projekDateMax) && (
              <div className="text-xs text-orange-700 bg-orange-50 rounded px-3 py-2 flex items-center gap-2">
                <CalendarRange className="h-3.5 w-3.5 flex-shrink-0" />
                Tanggal dibatasi rentang proyek: <b>{projekDateMin ? new Date(projekDateMin).toLocaleDateString("id-ID") : "?"} – {projekDateMax ? new Date(projekDateMax).toLocaleDateString("id-ID") : "?"}</b>
              </div>
            )}
            <div>
              <Label>Nama Termin</Label>
              <Input placeholder="e.g. Termin 1 - Konsep Desain" value={terminForm.nama} onChange={(e) => setTerminForm({ ...terminForm, nama: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Tgl Mulai</Label>
                <Input type="date" value={terminForm.tanggal_mulai} min={projekDateMin} max={terminForm.tanggal_selesai || projekDateMax} onChange={(e) => setTerminForm({ ...terminForm, tanggal_mulai: e.target.value })} />
              </div>
              <div>
                <Label>Tgl Selesai</Label>
                <Input type="date" value={terminForm.tanggal_selesai} min={terminForm.tanggal_mulai || projekDateMin} max={projekDateMax} onChange={(e) => setTerminForm({ ...terminForm, tanggal_selesai: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setTerminDialog(false)}>Batal</Button>
              <Button onClick={handleTerminSubmit} disabled={addTermin.isPending || updateTermin.isPending}>
                {(addTermin.isPending || updateTermin.isPending) ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Task */}
      <Dialog open={taskDialog} onOpenChange={setTaskDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editTask ? "Edit Pekerjaan" : "Tambah Pekerjaan"}
              {taskTermin && <span className="font-normal text-muted-foreground text-sm ml-2">— {taskTermin.nama ?? `Termin ${taskTermin.urutan}`}</span>}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-1">
            {(taskTermin?.tanggal_mulai || taskTermin?.tanggal_selesai) && (
              <div className="text-xs text-orange-700 bg-orange-50 rounded px-3 py-2 flex items-center gap-2">
                <CalendarRange className="h-3.5 w-3.5 flex-shrink-0" />
                Tanggal dibatasi rentang termin: <b>{taskTermin.tanggal_mulai ? new Date(taskTermin.tanggal_mulai).toLocaleDateString("id-ID") : "?"} – {taskTermin.tanggal_selesai ? new Date(taskTermin.tanggal_selesai).toLocaleDateString("id-ID") : "?"}</b>
              </div>
            )}
            <div>
              <Label>Nama Pekerjaan *</Label>
              <Input placeholder="e.g. Pemasangan Wallpaper" value={taskForm.nama_pekerjaan} onChange={(e) => setTaskForm({ ...taskForm, nama_pekerjaan: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Tgl Mulai</Label>
                <Input type="date" value={taskForm.tanggal_mulai} min={taskTermin?.tanggal_mulai || undefined} max={taskTermin?.tanggal_selesai || undefined} onChange={(e) => setTaskForm({ ...taskForm, tanggal_mulai: e.target.value })} />
              </div>
              <div>
                <Label>Tgl Selesai</Label>
                <Input type="date" value={taskForm.tanggal_selesai} min={taskTermin?.tanggal_mulai || undefined} max={taskTermin?.tanggal_selesai || undefined} onChange={(e) => setTaskForm({ ...taskForm, tanggal_selesai: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>PIC</Label>
              <Select value={taskForm.pic || "__none__"} onValueChange={(v) => setTaskForm({ ...taskForm, pic: v === "__none__" ? "" : v })}>
                <SelectTrigger><SelectValue placeholder="Pilih PIC" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— Belum ditentukan —</SelectItem>
                  {employees.map((e) => <SelectItem key={e.id} value={String(e.id)}>{e.nama}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <div>
                <Label>Jenis Checklist</Label>
                <Select value={taskForm.checklist_jenis} onValueChange={(v) => setTaskForm({ ...taskForm, checklist_jenis: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="RAB_AWAL">RAB Awal</SelectItem><SelectItem value="TAMBAHAN">Pekerjaan Tambahan</SelectItem></SelectContent>
                </Select>
              </div>
              <Select value={taskForm.status} onValueChange={(v) => setTaskForm({ ...taskForm, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STATUS_OPTIONS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setTaskDialog(false)}>Batal</Button>
              <Button onClick={handleTaskSubmit} disabled={!taskForm.nama_pekerjaan || addTask.isPending || updateTask.isPending}>
                {(addTask.isPending || updateTask.isPending) ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete Termin */}
      <Dialog open={!!confirmDeleteTermin} onOpenChange={() => setConfirmDeleteTermin(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Hapus Termin?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Semua pekerjaan dalam termin ini juga akan dihapus.</p>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setConfirmDeleteTermin(null)}>Batal</Button>
            <Button variant="destructive" disabled={deleteTermin.isPending} onClick={() => confirmDeleteTermin && deleteTermin.mutate(confirmDeleteTermin)}>Hapus</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete Task */}
      <Dialog open={!!confirmDeleteTask} onOpenChange={() => setConfirmDeleteTask(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Hapus Pekerjaan?</DialogTitle></DialogHeader>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setConfirmDeleteTask(null)}>Batal</Button>
            <Button variant="destructive" disabled={deleteTask.isPending} onClick={() => confirmDeleteTask && deleteTask.mutate(confirmDeleteTask)}>Hapus</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Foto Task */}
      <Dialog open={!!fotoTask} onOpenChange={(open) => { if (!open) { setFotoTask(null); setFotoFiles([]); } }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Camera className="h-4 w-4 text-blue-600" />
              Foto Pekerjaan — {fotoTask?.nama_pekerjaan ?? ""}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Upload Foto (JPG/PNG, maks 10 foto, 20MB/file)</Label>
              <div
                className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-blue-400 transition-colors"
                onClick={() => fotoInputRef.current?.click()}
              >
                <Upload className="mx-auto h-6 w-6 text-muted-foreground mb-1" />
                <p className="text-xs text-muted-foreground">{fotoFiles.length > 0 ? `${fotoFiles.length} file dipilih` : "Klik untuk pilih foto"}</p>
                <input ref={fotoInputRef} type="file" className="hidden" accept="image/*" multiple onChange={(e) => setFotoFiles(Array.from(e.target.files ?? []))} />
              </div>
              {fotoFiles.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {fotoFiles.map((f, i) => (
                    <div key={i} className="relative group">
                      <img src={URL.createObjectURL(f)} className="h-16 w-16 object-cover rounded border" alt={f.name} />
                      <button className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 rounded-full text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => setFotoFiles((prev) => prev.filter((_, j) => j !== i))}><X className="h-2.5 w-2.5" /></button>
                    </div>
                  ))}
                </div>
              )}
              {fotoFiles.length > 0 && (
                <Button size="sm" className="mt-2" disabled={uploadFotoMut.isPending} onClick={() => fotoTask && uploadFotoMut.mutate({ taskId: fotoTask.id, files: fotoFiles })}>
                  {uploadFotoMut.isPending ? <><Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />Mengupload...</> : <><Upload className="h-3.5 w-3.5 mr-1.5" />Upload {fotoFiles.length} Foto</>}
                </Button>
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Foto Tersimpan ({taskFotos.length})</p>
              {loadingFotos ? (
                <div className="grid grid-cols-3 gap-2">{[1,2,3].map((i) => <div key={i} className="h-24 bg-muted rounded animate-pulse" />)}</div>
              ) : taskFotos.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <ImageIcon className="mx-auto h-8 w-8 opacity-20 mb-2" />
                  <p className="text-sm">Belum ada foto.</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 max-h-72 overflow-y-auto">
                  {taskFotos.map((foto: any) => {
                    const fotoUrl = storageUrl(foto.file_path);
                    return (
                    <div key={foto.id} className="relative group rounded border overflow-hidden">
                      <a href={fotoUrl} target="_blank" rel="noreferrer">
                        <img src={fotoUrl} className="w-full h-24 object-cover" alt={foto.original_name ?? "foto"} />
                      </a>
                      <div className="absolute inset-x-0 bottom-0 bg-black/50 px-2 py-0.5 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="text-white text-[10px] truncate">{foto.original_name ?? "foto"}</span>
                        <button onClick={() => deleteFotoMut.mutate(foto.id)} className="text-red-300 hover:text-red-100 ml-1 flex-shrink-0"><Trash2 className="h-3 w-3" /></button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="flex justify-end pt-1">
              <Button variant="outline" onClick={() => { setFotoTask(null); setFotoFiles([]); }}>Tutup</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
