ALTER TABLE "ruangkeruang_portfolios"
  ADD COLUMN "architecture" JSONB,
  ADD COLUMN "site" VARCHAR(30) NOT NULL DEFAULT 'ruangkeruang';

ALTER TABLE "ruangkeruang_services"
  ADD COLUMN "site" VARCHAR(30) NOT NULL DEFAULT 'ruangkeruang';

ALTER TABLE "ruangkeruang_articles"
  ADD COLUMN "site" VARCHAR(30) NOT NULL DEFAULT 'ruangkeruang';

ALTER TABLE "ruangkeruang_leads"
  ADD COLUMN "email" VARCHAR(254),
  ADD COLUMN "message" TEXT,
  ADD COLUMN "source" VARCHAR(30) NOT NULL DEFAULT 'ruangkeruang';

CREATE INDEX "ruangkeruang_services_site_is_published_sort_order_idx"
  ON "ruangkeruang_services"("site", "is_published", "sort_order");
CREATE INDEX "ruangkeruang_portfolios_site_is_published_sort_order_idx"
  ON "ruangkeruang_portfolios"("site", "is_published", "sort_order");
CREATE INDEX "ruangkeruang_articles_site_is_published_published_at_idx"
  ON "ruangkeruang_articles"("site", "is_published", "published_at");
CREATE INDEX "ruangkeruang_leads_source_status_created_at_idx"
  ON "ruangkeruang_leads"("source", "status", "created_at");
