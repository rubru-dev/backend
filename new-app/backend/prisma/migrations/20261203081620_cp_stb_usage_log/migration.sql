-- Snapshot pemakaian data WAN STB per proyek (lapor berkala lewat cron di STB).
CREATE TABLE "client_portal_stb_usage_logs" (
    "id" BIGSERIAL NOT NULL,
    "project_id" BIGINT NOT NULL,
    "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "iface" VARCHAR(50) NOT NULL,
    "rx_bytes" BIGINT NOT NULL,
    "tx_bytes" BIGINT NOT NULL,

    CONSTRAINT "client_portal_stb_usage_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "idx_cp_stb_usage_project_time" ON "client_portal_stb_usage_logs"("project_id", "recorded_at");

ALTER TABLE "client_portal_stb_usage_logs" ADD CONSTRAINT "client_portal_stb_usage_logs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "client_portal_projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
