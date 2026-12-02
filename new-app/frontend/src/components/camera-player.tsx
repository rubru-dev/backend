"use client";

import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";

/**
 * Pemutar HLS untuk stream CCTV RTSP (proxy lewat backend ke MediaMTX di STB —
 * lihat lib/mediamtx.ts). Pakai hls.js (bukan <video src>) supaya bisa kirim
 * header Authorization (JWT) di tiap request playlist/segmen, karena backend
 * mewajibkan auth dan <video src> native tidak bisa membawa header custom.
 */
export function CameraPlayer({ src, className }: { src: string; className?: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    setError(null);

    if (!Hls.isSupported()) {
      setError("Browser ini tidak mendukung pemutaran HLS (MediaSource Extensions tidak tersedia).");
      return;
    }

    const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
    const hls = new Hls({
      xhrSetup: (xhr) => {
        if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      },
    });

    hls.on(Hls.Events.ERROR, (_evt, data) => {
      if (data.fatal) {
        setError(
          data.details === "manifestIncompatibleCodecsError" || data.type === "mediaError"
            ? "Browser ini tidak bisa decode codec video stream ini (kemungkinan HEVC/H.265, tidak didukung MediaSource di browser ini — coba Safari)."
            : `Gagal memuat stream: ${data.details}`
        );
      }
    });

    hls.loadSource(src);
    hls.attachMedia(video);

    return () => hls.destroy();
  }, [src]);

  return (
    <div className={className}>
      <video ref={videoRef} className="w-full h-full" controls autoPlay muted playsInline />
      {error && (
        <div className="text-xs text-red-400 px-3 py-2 bg-gray-900">{error}</div>
      )}
    </div>
  );
}
