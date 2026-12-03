"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { clientApi } from "@/lib/api/clientManage";
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Sun, Moon, CircleDot } from "lucide-react";

const SPEED = 0.5;

/**
 * Kontrol PTZ (pan/tilt) + mode IR cut filter kamera CCTV lewat ONVIF.
 * ContinuousMove butuh perintah Stop eksplisit (tombol di-tekan = move, dilepas = stop),
 * kamera juga auto-stop sendiri (~5 detik) sebagai fallback kalau Stop gagal terkirim.
 */
export function CameraControls({ pid, sid }: { pid: number; sid: number }) {
  const [irMode, setIrMode] = useState<"ON" | "OFF" | "AUTO" | null>(null);
  const [busy, setBusy] = useState(false);

  async function move(pan: number, tilt: number) {
    try {
      await clientApi.ptzMove(pid, sid, pan, tilt);
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? "Gagal menggerakkan kamera");
    }
  }
  async function stop() {
    try {
      await clientApi.ptzStop(pid, sid);
    } catch {
      // diamkan — kamera auto-stop sendiri kalau ini gagal
    }
  }

  async function changeIr(mode: "ON" | "OFF" | "AUTO") {
    setBusy(true);
    try {
      await clientApi.setIr(pid, sid, mode);
      setIrMode(mode);
      toast.success(`Mode IR diubah ke ${mode}`);
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? "Gagal mengubah mode IR");
    } finally {
      setBusy(false);
    }
  }

  const dirBtn = (icon: React.ReactNode, pan: number, tilt: number) => (
    <Button
      size="icon"
      variant="outline"
      className="h-8 w-8"
      onMouseDown={() => move(pan, tilt)}
      onMouseUp={stop}
      onMouseLeave={stop}
      onTouchStart={() => move(pan, tilt)}
      onTouchEnd={stop}
    >
      {icon}
    </Button>
  );

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 px-3 py-2 bg-gray-950 border-t border-gray-800">
      <div className="grid grid-cols-3 gap-1 w-fit shrink-0">
        <div />
        {dirBtn(<ArrowUp className="w-3.5 h-3.5" />, 0, SPEED)}
        <div />
        {dirBtn(<ArrowLeft className="w-3.5 h-3.5" />, -SPEED, 0)}
        <Button size="icon" variant="outline" className="h-8 w-8" disabled>
          <CircleDot className="w-3.5 h-3.5 text-gray-500" />
        </Button>
        {dirBtn(<ArrowRight className="w-3.5 h-3.5" />, SPEED, 0)}
        <div />
        {dirBtn(<ArrowDown className="w-3.5 h-3.5" />, 0, -SPEED)}
        <div />
      </div>
      <div className="flex flex-wrap justify-center gap-1 shrink-0">
        <Button size="sm" variant={irMode === "ON" ? "default" : "outline"} disabled={busy} onClick={() => changeIr("ON")} title="Mode siang (IR mati)">
          <Sun className="w-3.5 h-3.5 mr-1 shrink-0" />Siang
        </Button>
        <Button size="sm" variant={irMode === "OFF" ? "default" : "outline"} disabled={busy} onClick={() => changeIr("OFF")} title="Mode malam (IR nyala)">
          <Moon className="w-3.5 h-3.5 mr-1 shrink-0" />Malam
        </Button>
        <Button size="sm" variant={irMode === "AUTO" ? "default" : "outline"} disabled={busy} onClick={() => changeIr("AUTO")} title="Otomatis sesuai cahaya">
          Auto
        </Button>
      </div>
    </div>
  );
}
