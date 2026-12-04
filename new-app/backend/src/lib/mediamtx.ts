import { config } from "../config";

/**
 * Integrasi dengan MediaMTX yang berjalan di STB edge server (Armbian + Tailscale),
 * BUKAN di server backend. Setiap proyek punya STB sendiri di lokasi konstruksi;
 * backend menjangkau MediaMTX-nya lewat alamat Tailscale privat (`ClientPortalProject.cctv_stb_host`),
 * tidak pernah lewat internet publik.
 *
 * Browser klien TIDAK PERNAH memanggil fungsi di sini secara langsung — ia memanggil
 * endpoint proxy di clientPortal.ts, yang baru memanggil fungsi-fungsi ini di sisi server.
 * Dengan begitu alamat STB, kredensial auth internal MediaMTX, dan URL RTSP kamera
 * (yang bisa memuat username/password kamera) tidak pernah terkirim ke browser.
 *
 * Mode lokal (tanpa STB, `stbHost` kosong) tetap didukung untuk uji coba cepat di
 * laptop developer — lihat `config.mediamtxApiUrl` / `config.mediamtxHlsBaseUrl`.
 */

function apiBase(stbHost?: string | null): string {
  return stbHost ? `http://${stbHost}:9997` : config.mediamtxApiUrl;
}

function hlsBase(stbHost?: string | null): string {
  return stbHost ? `http://${stbHost}:8888` : config.mediamtxHlsBaseUrl;
}

/**
 * Auth internal MediaMTX lewat Basic Auth header — TERVERIFIKASI (2026-12-02) di STB
 * nyata bahwa auth lewat query string (?user=&pass=) ditolak 401 oleh MediaMTX v1.22,
 * sedangkan header `Authorization: Basic ...` konsisten berhasil (baik untuk endpoint
 * API :9997 maupun HLS :8888). Dipakai untuk semua request ke MediaMTX, bukan query param.
 */
function internalAuthHeaders(): Record<string, string> {
  if (!config.mediamtxInternalUser) return {};
  const token = Buffer.from(`${config.mediamtxInternalUser}:${config.mediamtxInternalPass}`).toString("base64");
  return { Authorization: `Basic ${token}` };
}

/**
 * rtspAnyPort: true — beberapa kamera IP murah (termasuk kamera uji proyek ini, V380
 * dual-lens dengan RTSP hasil aktivasi ceshi.ini) tidak mengirim server port yang valid
 * di respons SETUP RTSP-nya. Tanpa ini, MediaMTX gagal dengan "server ports have not
 * been provided" dan source selalu timeout. Tradeoff keamanan (MediaMTX sendiri
 * menandai ini "security issue") diterima di sini karena STB hanya menjangkau kamera
 * pada LAN lokal yang sudah diisolasi, bukan sumber RTSP sembarang dari internet.
 */
const RTSP_ANY_PORT = true;

/** Register a new RTSP path in MediaMTX (on-demand) pada STB tertentu. */
export async function registerPath(stbHost: string | null | undefined, streamPath: string, rtspUrl: string): Promise<void> {
  const res = await fetch(`${apiBase(stbHost)}/v3/config/paths/add/${streamPath}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...internalAuthHeaders() },
    body: JSON.stringify({ source: rtspUrl, sourceOnDemand: true, rtspAnyPort: RTSP_ANY_PORT }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`MediaMTX registerPath failed: ${res.status} ${body}`);
  }
}

/** Replace (update) path RTSP yang sudah terdaftar — dipakai saat URL kamera berubah. */
export async function replacePath(stbHost: string | null | undefined, streamPath: string, rtspUrl: string): Promise<void> {
  const res = await fetch(`${apiBase(stbHost)}/v3/config/paths/replace/${streamPath}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...internalAuthHeaders() },
    body: JSON.stringify({ source: rtspUrl, sourceOnDemand: true, rtspAnyPort: RTSP_ANY_PORT }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`MediaMTX replacePath failed: ${res.status} ${body}`);
  }
}

/** Remove an RTSP path from MediaMTX. Endpoint v3 yang benar adalah /delete/, bukan /remove/. */
export async function removePath(stbHost: string | null | undefined, streamPath: string): Promise<void> {
  const res = await fetch(`${apiBase(stbHost)}/v3/config/paths/delete/${streamPath}`, {
    method: "DELETE",
    headers: { ...internalAuthHeaders() },
  });
  if (!res.ok && res.status !== 404) {
    const body = await res.text().catch(() => "");
    throw new Error(`MediaMTX removePath failed: ${res.status} ${body}`);
  }
}

/**
 * URL HLS yang dikembalikan ke BROWSER KLIEN. Ini adalah path proxy backend
 * (relatif, lewat rewrite Next.js), bukan alamat STB — alamat STB tidak pernah
 * dibagikan ke browser. Lihat GET /cctv/:streamId/* di clientPortal.ts.
 */
export function clientProxyHlsUrl(streamId: bigint | number): string {
  return `/api/v1/client-portal/cctv/${streamId}/index.m3u8`;
}

/**
 * URL HLS untuk preview ADMIN internal (dashboard), lewat proxy admin yang terpisah
 * dari proxy klien supaya kontrol otorisasinya tidak tercampur.
 */
export function adminProxyHlsUrl(projectId: bigint | number, streamId: bigint | number): string {
  return `/api/v1/client/projects/${projectId}/cctv/${streamId}/hls/index.m3u8`;
}

/**
 * Ambil satu file (playlist .m3u8 atau segmen .ts/.m4s) dari MediaMTX di STB,
 * dengan auth internal, untuk diteruskan proxy ke client. Dipakai oleh route
 * proxy — TIDAK dipanggil dari browser.
 */
export async function fetchHlsFile(
  stbHost: string | null | undefined,
  streamPath: string,
  subPath: string,
  queryString?: string
): Promise<{ status: number; contentType: string | null; body: Buffer } | null> {
  // queryString wajib diteruskan apa adanya (mis. `?session=...`) — MediaMTX memakainya
  // untuk melacak sesi HLS pada request sub-playlist/segmen setelah playlist utama
  // dimuat; tanpa ini request berikutnya ditolak 401 walau kredensial tetap benar.
  const url = `${hlsBase(stbHost)}/${streamPath}/${subPath}${queryString ? `?${queryString}` : ""}`;
  const res = await fetch(url, { headers: internalAuthHeaders() });
  if (!res.ok) return { status: res.status, contentType: null, body: Buffer.alloc(0) };
  const body = Buffer.from(await res.arrayBuffer());
  return { status: res.status, contentType: res.headers.get("content-type"), body };
}

/** Daftar nama path yang sedang terdaftar di MediaMTX STB tertentu. */
async function listPathNames(stbHost: string | null | undefined): Promise<Set<string>> {
  const res = await fetch(`${apiBase(stbHost)}/v3/paths/list`, { headers: internalAuthHeaders() });
  if (!res.ok) throw new Error(`MediaMTX paths/list failed: ${res.status}`);
  const body = (await res.json()) as { items?: Array<{ name: string }> };
  return new Set((body.items ?? []).map((p) => p.name));
}

/**
 * Register semua kamera RTSP aktif ke MediaMTX. Dipanggil saat backend start DAN berkala
 * (lihat index.ts) karena path yang didaftarkan via API MediaMTX tidak persisten — hilang
 * tiap MediaMTX/STB restart. Cek dulu path yang sudah terdaftar per STB supaya tidak kirim
 * registerPath berulang untuk kamera yang sudah jalan normal (hindari log "path already exists").
 */
export async function syncCamerasToMediaMTX(
  cameras: Array<{ stream_path: string | null; stream_url: string; stream_type: string; stb_host: string | null }>
): Promise<void> {
  const rtspCams = cameras.filter((c) => c.stream_type === "rtsp" && c.stream_path);
  if (rtspCams.length === 0) return;

  const byStb = new Map<string, typeof rtspCams>();
  for (const cam of rtspCams) {
    const key = cam.stb_host ?? "";
    if (!byStb.has(key)) byStb.set(key, []);
    byStb.get(key)!.push(cam);
  }

  for (const [stbHost, cams] of byStb) {
    const host = stbHost || null;
    let existing: Set<string>;
    try {
      existing = await listPathNames(host);
    } catch (err) {
      console.warn(`[MediaMTX] STB ${host ?? "(lokal)"} tidak bisa dihubungi, skip sync:`, (err as Error).message);
      continue;
    }
    for (const cam of cams) {
      if (existing.has(cam.stream_path!)) continue; // sudah terdaftar, tidak perlu daftar ulang
      try {
        await registerPath(host, cam.stream_path!, cam.stream_url);
      } catch (err) {
        console.warn(`[MediaMTX] Could not sync camera ${cam.stream_path}:`, (err as Error).message);
      }
    }
  }
}
