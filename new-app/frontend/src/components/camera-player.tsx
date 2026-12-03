"use client";

import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { Play, Maximize } from "lucide-react";

/**
 * Pemutar HLS untuk stream CCTV RTSP (proxy lewat backend ke MediaMTX di STB —
 * lihat lib/mediamtx.ts). Pakai hls.js (bukan <video src>) supaya bisa kirim
 * header Authorization (JWT) di tiap request playlist/segmen, karena backend
 * mewajibkan auth dan <video src> native tidak bisa membawa header custom.
 *
 * TIDAK auto-play: MediaMTX menarik RTSP dari kamera secara `sourceOnDemand`
 * (cuma aktif kalau ada yang nonton) lewat koneksi internet STB di lokasi
 * (sering data seluler terbatas) — jadi stream baru mulai narik data begitu
 * tombol Play benar-benar diklik, bukan otomatis saat halaman/tab dibuka.
 */
export function CameraPlayer({ src, className }: { src: string; className?: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  function goFullscreen() {
    const video = videoRef.current as any;
    const container = containerRef.current as any;
    if (container?.requestFullscreen) container.requestFullscreen();
    else if (video?.webkitEnterFullscreen) video.webkitEnterFullscreen(); // iOS Safari — cuma video-nya, bukan container
    else if (video?.requestFullscreen) video.requestFullscreen();
  }

  useEffect(() => {
    if (!playing) return;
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
  }, [src, playing]);

  if (!playing) {
    return (
      <div className={`${className} flex items-center justify-center bg-gray-900 cursor-pointer`} onClick={() => setPlaying(true)}>
        <div className="flex flex-col items-center gap-2 text-gray-300">
          <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20">
            <Play className="w-5 h-5 ml-0.5" fill="currentColor" />
          </div>
          <span className="text-xs">Klik untuk mulai streaming</span>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`${className} relative bg-black`}>
      <video ref={videoRef} className="w-full h-full" controls autoPlay muted playsInline />
      <button
        onClick={goFullscreen}
        title="Perbesar (fullscreen)"
        className="absolute top-2 right-2 w-8 h-8 rounded-md bg-black/60 hover:bg-black/80 flex items-center justify-center text-white"
      >
        <Maximize className="w-4 h-4" />
      </button>
      {error && (
        <div className="text-xs text-red-400 px-3 py-2 bg-gray-900">{error}</div>
      )}
    </div>
  );
}
