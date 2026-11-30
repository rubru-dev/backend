-- Scheduling post untuk Artikel, Portfolio, dan Projek Berjalan di website publik.
ALTER TABLE "rb_artikels" ADD COLUMN "scheduled_at" TIMESTAMPTZ(6);
ALTER TABLE "rb_portfolios" ADD COLUMN "scheduled_at" TIMESTAMPTZ(6);
ALTER TABLE "rb_projects" ADD COLUMN "scheduled_at" TIMESTAMPTZ(6);
