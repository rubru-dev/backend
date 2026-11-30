-- Pisahkan bukti gambar per kalender (planning/produksi/upload) — sebelumnya satu
-- kolom task_image dipakai bersama ketiga kalender sehingga saling menimpa.
ALTER TABLE "content_timelines" ADD COLUMN "planning_image" TEXT;
ALTER TABLE "content_timelines" ADD COLUMN "produksi_image" TEXT;
ALTER TABLE "content_timelines" ADD COLUMN "upload_image" TEXT;

-- Migrasi data lama: taruh di stage paling akhir yang sudah dicapai (tebakan terbaik
-- karena dulu tidak ada info stage mana yang mengupload gambar tersebut).
UPDATE "content_timelines" SET "upload_image" = "task_image" WHERE "task_image" IS NOT NULL AND "upload_status" IS NOT NULL;
UPDATE "content_timelines" SET "produksi_image" = "task_image" WHERE "task_image" IS NOT NULL AND "upload_image" IS NULL AND "produksi_status" IS NOT NULL;
UPDATE "content_timelines" SET "planning_image" = "task_image" WHERE "task_image" IS NOT NULL AND "upload_image" IS NULL AND "produksi_image" IS NULL;

ALTER TABLE "content_timelines" DROP COLUMN "task_image";

-- Kolom tambahan untuk menu Social Media Report Copy Writer (mengikuti kolom
-- Report Sosmed Template.xlsx) di tabel yang sama dipakai Dashboard Sosmed & BD Report.
ALTER TABLE "social_media_post_metrics" ADD COLUMN "tanggal_produksi" DATE;
ALTER TABLE "social_media_post_metrics" ADD COLUMN "status" VARCHAR(50);
ALTER TABLE "social_media_post_metrics" ADD COLUMN "pilar" VARCHAR(100);
ALTER TABLE "social_media_post_metrics" ADD COLUMN "format" VARCHAR(50);
