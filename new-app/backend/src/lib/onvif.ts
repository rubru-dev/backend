/**
 * Klien ONVIF minimal (SOAP mentah, tanpa library) untuk kontrol PTZ dan IR cut filter
 * kamera CCTV proyek. Dipanggil LANGSUNG dari backend (VPS) ke IP LAN kamera lewat
 * subnet route Tailscale yang di-advertise STB (`tailscale up --advertise-routes=...`),
 * BUKAN lewat proxy STB — berbeda dari jalur video (lib/mediamtx.ts) yang tetap proxy
 * lewat MediaMTX di STB. Kamera uji proyek ini tidak pakai autentikasi ONVIF (hasil
 * aktivasi ceshi.ini), jadi tidak ada WS-Security di sini.
 *
 * Endpoint ONVIF kamera (standar): http://<cameraHost>:8899/onvif/<service>
 */

const ONVIF_PORT = 8899;

function soapEnvelope(nsAttrs: string, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" ${nsAttrs}><soap:Body>${body}</soap:Body></soap:Envelope>`;
}

async function onvifPost(cameraHost: string, service: string, nsAttrs: string, body: string): Promise<string> {
  const res = await fetch(`http://${cameraHost}:${ONVIF_PORT}/onvif/${service}`, {
    method: "POST",
    headers: { "Content-Type": "application/soap+xml; charset=utf-8" },
    body: soapEnvelope(nsAttrs, body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`ONVIF ${service} gagal: ${res.status} ${text.slice(0, 200)}`);
  return text;
}

/** Ambil IP/host kamera dari URL RTSP yang tersimpan (ONVIF selalu di port 8899, port RTSP di URL diabaikan). */
export function cameraHostFromRtspUrl(rtspUrl: string): string | null {
  try {
    const u = new URL(rtspUrl);
    return u.hostname || null;
  } catch {
    return null;
  }
}

/**
 * Token profile/video-source ONVIF beda-beda per kamera — jadi selalu di-discover
 * dulu lewat GetProfiles (bukan di-hardcode), supaya fitur ini tetap kerja kalau
 * suatu saat dipasang kamera lain dengan token berbeda.
 */
async function getFirstProfile(cameraHost: string): Promise<{ profileToken: string; videoSourceToken: string }> {
  const xml = await onvifPost(
    cameraHost,
    "media_service",
    'xmlns:trt="http://www.onvif.org/ver10/media/wsdl"',
    "<trt:GetProfiles/>"
  );
  const profileToken = xml.match(/<trt:Profiles[^>]*token="([^"]+)"/)?.[1];
  const videoSourceToken = xml.match(/<tt:SourceToken>([^<]+)<\/tt:SourceToken>/)?.[1];
  if (!profileToken || !videoSourceToken) throw new Error("ONVIF: profile/video-source token tidak ditemukan di GetProfiles");
  return { profileToken, videoSourceToken };
}

/** Gerakkan kamera (pan/tilt kontinu). pan/tilt: -1.0 (kiri/bawah) s/d 1.0 (kanan/atas). Wajib disusul ptzStop(). */
export async function ptzMove(cameraHost: string, pan: number, tilt: number): Promise<void> {
  const { profileToken } = await getFirstProfile(cameraHost);
  await onvifPost(
    cameraHost,
    "ptz_service",
    'xmlns:tptz="http://www.onvif.org/ver20/ptz/wsdl" xmlns:tt="http://www.onvif.org/ver10/schema"',
    `<tptz:ContinuousMove><tptz:ProfileToken>${profileToken}</tptz:ProfileToken><tptz:Velocity><tt:PanTilt x="${pan}" y="${tilt}"/></tptz:Velocity></tptz:ContinuousMove>`
  );
}

/** Hentikan gerakan PTZ. Catatan: kamera juga auto-stop sendiri (DefaultPTZTimeout, biasanya ~5 detik) kalau Stop tidak dikirim. */
export async function ptzStop(cameraHost: string): Promise<void> {
  const { profileToken } = await getFirstProfile(cameraHost);
  await onvifPost(
    cameraHost,
    "ptz_service",
    'xmlns:tptz="http://www.onvif.org/ver20/ptz/wsdl"',
    `<tptz:Stop><tptz:ProfileToken>${profileToken}</tptz:ProfileToken><tptz:PanTilt>true</tptz:PanTilt><tptz:Zoom>true</tptz:Zoom></tptz:Stop>`
  );
}

export type IrCutFilterMode = "ON" | "OFF" | "AUTO";

/** Baca mode IR cut filter saat ini: ON = mode siang/warna (IR mati), OFF = mode malam (IR nyala), AUTO = otomatis sesuai cahaya. */
export async function getIrCutFilter(cameraHost: string): Promise<IrCutFilterMode> {
  const { videoSourceToken } = await getFirstProfile(cameraHost);
  const xml = await onvifPost(
    cameraHost,
    "image_service",
    'xmlns:timg="http://www.onvif.org/ver20/imaging/wsdl"',
    `<timg:GetImagingSettings><timg:VideoSourceToken>${videoSourceToken}</timg:VideoSourceToken></timg:GetImagingSettings>`
  );
  const mode = xml.match(/<tt:IrCutFilter>([^<]+)<\/tt:IrCutFilter>/)?.[1];
  return (mode as IrCutFilterMode) ?? "AUTO";
}

/** Set mode IR cut filter. */
export async function setIrCutFilter(cameraHost: string, mode: IrCutFilterMode): Promise<void> {
  const { videoSourceToken } = await getFirstProfile(cameraHost);
  await onvifPost(
    cameraHost,
    "image_service",
    'xmlns:timg="http://www.onvif.org/ver20/imaging/wsdl" xmlns:tt="http://www.onvif.org/ver10/schema"',
    `<timg:SetImagingSettings><timg:VideoSourceToken>${videoSourceToken}</timg:VideoSourceToken><timg:ImagingSettings><tt:IrCutFilter>${mode}</tt:IrCutFilter></timg:ImagingSettings></timg:SetImagingSettings>`
  );
}
