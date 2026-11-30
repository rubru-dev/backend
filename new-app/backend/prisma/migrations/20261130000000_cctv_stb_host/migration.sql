-- Hostname/IP Tailscale STB edge server CCTV per proyek client portal.
-- Backend menjangkau MediaMTX di STB lewat tailnet privat memakai kolom ini;
-- kredensial RTSP kamera dan alamat STB tidak pernah dikirim ke browser klien.
ALTER TABLE "client_portal_projects" ADD COLUMN "cctv_stb_host" VARCHAR(255);
