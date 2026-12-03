import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(__dirname, "../.env") });

export const config = {
  appName: process.env.APP_NAME ?? "StockOpname API",
  debug: process.env.DEBUG === "true",
  secretKey: process.env.SECRET_KEY ?? "dev-secret-key-change-in-production",
  databaseUrl: process.env.DATABASE_URL ?? "",
  jwtAlgorithm: process.env.JWT_ALGORITHM ?? "HS256",
  accessTokenExpireMinutes: parseInt(process.env.ACCESS_TOKEN_EXPIRE_MINUTES ?? "480"),
  refreshTokenExpireDays: parseInt(process.env.REFRESH_TOKEN_EXPIRE_DAYS ?? "30"),
  corsOrigins: process.env.CORS_ORIGINS?.split(",").map((s) => s.trim()) ?? ["http://localhost:3000"],
  corsAllowAll: process.env.CORS_ALLOW_ALL === "true",
  storagePath: process.env.STORAGE_PATH ?? path.resolve(__dirname, "../storage"),
  privateStoragePath: process.env.PRIVATE_STORAGE_PATH ?? path.resolve(__dirname, "../private-storage"),
  // SMTP — password SENGAJA hanya dari env, tidak pernah disimpan di database.
  smtpHost: process.env.SMTP_HOST ?? "",
  smtpPort: parseInt(process.env.SMTP_PORT ?? "465"),
  smtpUser: process.env.SMTP_USER ?? "",
  smtpPassword: process.env.SMTP_PASSWORD ?? "",
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN ?? "",
  telegramApiUrl: process.env.TELEGRAM_API_URL ?? "https://api.telegram.org",
  metaAdsAccessToken: process.env.META_ADS_ACCESS_TOKEN ?? "",
  metaAdsAdAccountId: process.env.META_ADS_AD_ACCOUNT_ID ?? "",
  metaAdsApiVersion: process.env.META_ADS_API_VERSION ?? "v21.0",
  appUrl: process.env.APP_URL ?? "http://localhost:8000",
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:3000",
  sumopodApiKey: process.env.SUMOPOD_API_KEY ?? "",
  sumopodBaseUrl: process.env.SUMOPOD_BASE_URL ?? "https://ai.sumopod.com/v1",
  sumopodModel: process.env.SUMOPOD_MODEL ?? "",
  clientUrl: process.env.CLIENT_URL ?? "http://localhost:3001",
  port: parseInt(process.env.PORT ?? "8000"),
  mediamtxApiUrl: process.env.MEDIAMTX_API_URL ?? "http://localhost:9997",
  mediamtxHlsBaseUrl: process.env.MEDIAMTX_HLS_BASE_URL ?? "http://localhost:8888",
  // Kredensial authInternalUsers MediaMTX (lihat mediamtx.yml di tiap STB) — dipakai
  // backend untuk menarik HLS dari STB lewat tailnet. HARUS sama persis di semua STB
  // dan TIDAK PERNAH dikirim ke browser klien (hanya dipakai server-to-server).
  mediamtxInternalUser: process.env.MEDIAMTX_INTERNAL_USER ?? "",
  mediamtxInternalPass: process.env.MEDIAMTX_INTERNAL_PASS ?? "",
  // Shared secret untuk endpoint publik POST /client/stb-usage-report — dipakai cron
  // di tiap STB melapor pemakaian data (bukan sesi login), jadi beda mekanisme auth
  // dari endpoint client.ts lain yang pakai requirePermission.
  stbReportSecret: process.env.STB_REPORT_SECRET ?? "",
};

// Jangan biarkan JWT ditandatangani dengan secret default yang diketahui publik.
// CORS_ALLOW_ALL=true dipakai sebagai penanda mode dev (lihat index.ts).
if (config.secretKey === "dev-secret-key-change-in-production") {
  if (process.env.CORS_ALLOW_ALL === "true") {
    console.warn("[config] SECRET_KEY belum di-set — memakai default DEV. JANGAN dipakai di production.");
  } else {
    throw new Error("[config] SECRET_KEY wajib di-set di production. Set environment variable SECRET_KEY.");
  }
}
