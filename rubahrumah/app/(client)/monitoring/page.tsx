"use client";
import { useState, useEffect } from "react";
import { portalApi } from "@/lib/apiClient";
import CameraPlayer from "@/components/ui/CameraPlayer";

interface CctvStream {
  id: number;
  nama: string;
  stream_url: string;
  stream_type: string; // youtube | rtsp | iframe
  hls_url: string | null;
}

function getYouTubeEmbedUrl(url: string) {
  const patterns = [
    /youtu\.be\/([^?&\s]+)/,
    /youtube\.com\/watch\?v=([^&\s]+)/,
    /youtube\.com\/live\/([^?&\s]+)/,
    /youtube\.com\/embed\/([^?&\s]+)/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return `https://www.youtube.com/embed/${m[1]}?autoplay=1&mute=1`;
  }
  return null;
}

function StreamPlayer({ stream }: { stream: CctvStream }) {
  // RTSP with MediaMTX HLS → use CameraPlayer
  if (stream.stream_type === "rtsp" && stream.hls_url) {
    return <CameraPlayer hlsUrl={stream.hls_url} cameraName={stream.nama} />;
  }

  if (stream.stream_type === "youtube") {
    const embedUrl = getYouTubeEmbedUrl(stream.stream_url);
    if (embedUrl) {
      return (
        <div className="w-full aspect-video bg-black rounded-xl overflow-hidden">
          <iframe
            src={embedUrl}
            className="w-full h-full"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            title={stream.nama}
          />
        </div>
      );
    }
  }

  if (stream.stream_type === "iframe") {
    return (
      <div className="w-full aspect-video bg-black rounded-xl overflow-hidden">
        <iframe
          src={stream.stream_url}
          className="w-full h-full"
          allowFullScreen
          title={stream.nama}
        />
      </div>
    );
  }

  // RTSP tapi hls_url belum ada (STB belum dikonfigurasi/online) — JANGAN tampilkan
  // stream_url mentah: field itu sengaja dikosongkan backend untuk kamera rtsp demi
  // keamanan (bisa memuat password kamera), jadi di sini pun tidak ada apa-apa untuk
  // ditampilkan selain pesan ramah.
  if (stream.stream_type === "rtsp") {
    return (
      <div className="w-full aspect-video bg-slate-800 rounded-xl flex flex-col items-center justify-center gap-3 p-6 text-center">
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none" className="text-slate-500">
          <rect x="5" y="9" width="30" height="20" rx="4" stroke="currentColor" strokeWidth="2"/>
          <circle cx="20" cy="19" r="5" stroke="currentColor" strokeWidth="2"/>
        </svg>
        <p className="text-slate-300 font-medium">Kamera belum tersedia</p>
        <p className="text-slate-500 text-xs max-w-[220px]">
          Sedang disiapkan oleh tim kami. Coba muat ulang halaman ini beberapa saat lagi.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full aspect-video bg-slate-800 rounded-xl flex items-center justify-center">
      <p className="text-slate-400 text-sm">Stream tidak dapat ditampilkan</p>
    </div>
  );
}

export default function MonitoringPage() {
  const [streams, setStreams] = useState<CctvStream[]>([]);
  const [project, setProject] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  // Dibedakan dari "belum ada kamera" — ini artinya request-nya sendiri gagal
  // (mis. server tidak terjangkau), bukan memang belum ada kamera terpasang.
  const [loadError, setLoadError] = useState(false);

  function load() {
    setLoading(true);
    setLoadError(false);
    Promise.all([portalApi.me(), portalApi.monitoring()])
      .then(([p, s]) => { setProject(p); setStreams(s); })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-8 h-8 border-4 border-orange-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-12 text-center">
        <p className="text-slate-500 font-medium mb-1">Gagal memuat halaman monitoring</p>
        <p className="text-slate-400 text-sm mb-4">Periksa koneksi internet Anda, lalu coba lagi.</p>
        <button
          onClick={load}
          className="text-sm font-medium text-orange-600 bg-orange-50 hover:bg-orange-100 px-4 py-2 rounded-lg transition-colors"
        >
          Muat Ulang
        </button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-xl sm:text-2xl font-bold text-[#0F4C75] mb-1">
        {(project?.nama_proyek as string) ?? "Proyek"}
      </h1>
      <p className="text-sm text-slate-400 flex items-center gap-1 mb-5">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <circle cx="7" cy="6" r="3" stroke="#94a3b8" strokeWidth="1.2"/>
        </svg>
        {(project?.alamat as string) ?? "-"}
      </p>

      <h2 className="text-base font-semibold text-slate-700 mb-4">Monitoring Live</h2>

      {streams.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-12 text-center">
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" className="mx-auto mb-4 text-slate-300">
            <rect x="6" y="10" width="36" height="24" rx="4" stroke="currentColor" strokeWidth="2"/>
            <circle cx="24" cy="22" r="5" stroke="currentColor" strokeWidth="2"/>
            <path d="M18 38h12M24 34v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
          <p className="text-slate-500 font-medium mb-1">Kamera belum dipasang</p>
          <p className="text-slate-400 text-sm">Tim kami akan segera memasang kamera CCTV di lokasi proyek Anda</p>
        </div>
      ) : (
        <div className={`grid gap-5 ${streams.length === 1 ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"}`}>
          {streams.map((stream) => (
            <div key={stream.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <StreamPlayer stream={stream} />
              <div className="px-4 py-3 flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full shrink-0 ${stream.stream_type !== "rtsp" || stream.hls_url ? "bg-red-500 animate-pulse" : "bg-slate-300"}`} />
                <span className="text-sm font-semibold text-slate-700">{stream.nama}</span>
                <span className={`ml-auto text-xs uppercase px-2 py-0.5 rounded font-medium ${stream.stream_type !== "rtsp" || stream.hls_url ? "text-red-600 bg-red-50" : "text-slate-400 bg-slate-100"}`}>
                  {stream.stream_type !== "rtsp" || stream.hls_url ? "Live" : "Segera"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 flex items-start gap-3 bg-blue-50 border border-blue-100 text-blue-700 text-sm px-4 py-3 rounded-xl">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className="shrink-0 mt-0.5">
          <circle cx="9" cy="9" r="7.5" stroke="currentColor" strokeWidth="1.5"/>
          <path d="M9 8v4M9 6.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
        <span>
          Tampilan kamera live tergantung koneksi internet di lokasi proyek.
          Klik tombol play pada kamera untuk mulai streaming.
        </span>
      </div>
    </div>
  );
}
