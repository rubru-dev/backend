import { apiClient } from "./client";

export const websiteApi = {
  // ── Config ────────────────────────────────────────────────────────────────
  getConfig: () => apiClient.get("/website/config").then((r) => r.data.data),
  saveConfig: (data: any) => apiClient.put("/website/config", data).then((r) => r.data.data),

  // ── Kalkulator ────────────────────────────────────────────────────────────
  getKalkulator: () => apiClient.get("/website/kalkulator").then((r) => r.data.data),
  saveKalkulator: (data: any) => apiClient.put("/website/kalkulator", data).then((r) => r.data.data),
  addPaket: (data: { key: string; label: string; harga: number; satuan?: string }) =>
    apiClient.post("/website/kalkulator/paket", data).then((r) => r.data.data),
  updatePaket: (key: string, data: { label?: string; harga?: number; satuan?: string }) =>
    apiClient.put(`/website/kalkulator/paket/${key}`, data).then((r) => r.data.data),
  deletePaket: (key: string) => apiClient.delete(`/website/kalkulator/paket/${key}`).then((r) => r.data),
  addSurcharge: (data: { key: string; label: string; harga: number; satuan?: string; kategori?: string }) =>
    apiClient.post("/website/kalkulator/surcharge", data).then((r) => r.data.data),
  updateSurcharge: (key: string, data: { label?: string; harga?: number; satuan?: string; kategori?: string }) =>
    apiClient.put(`/website/kalkulator/surcharge/${key}`, data).then((r) => r.data.data),
  deleteSurcharge: (key: string) => apiClient.delete(`/website/kalkulator/surcharge/${key}`).then((r) => r.data),
  updateSpesifikasi: (paket: string, items: string[]) =>
    apiClient.put(`/website/kalkulator/spesifikasi/${paket}`, { items }).then((r) => r.data.data),

  // ── Banner ────────────────────────────────────────────────────────────────
  listBanners: () => apiClient.get("/website/banner").then((r) => r.data.data),
  createBanner: (form: FormData) =>
    apiClient.post("/website/banner", form, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data.data),
  updateBanner: (id: number | bigint, form: FormData) =>
    apiClient.patch(`/website/banner/${id}`, form, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data.data),
  deleteBanner: (id: number | bigint) => apiClient.delete(`/website/banner/${id}`).then((r) => r.data),

  // ── Portfolio ─────────────────────────────────────────────────────────────
  listPortfolio: (params?: any) => apiClient.get("/website/portfolio", { params }).then((r) => r.data),
  getPortfolio: (id: number | bigint) => apiClient.get(`/website/portfolio/${id}`).then((r) => r.data.data),
  createPortfolio: (data: any) => apiClient.post("/website/portfolio", data).then((r) => r.data.data),
  updatePortfolio: (id: number | bigint, data: any) => apiClient.patch(`/website/portfolio/${id}`, data).then((r) => r.data.data),
  deletePortfolio: (id: number | bigint) => apiClient.delete(`/website/portfolio/${id}`).then((r) => r.data),
  uploadPortfolioImages: (id: number | bigint, form: FormData) =>
    apiClient.post(`/website/portfolio/${id}/images`, form, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data),
  setPortfolioCover: (id: number | bigint, imgId: number | bigint) =>
    apiClient.patch(`/website/portfolio/${id}/images/${imgId}/cover`, {}).then((r) => r.data),
  deletePortfolioImage: (id: number | bigint, imgId: number | bigint) =>
    apiClient.delete(`/website/portfolio/${id}/images/${imgId}`).then((r) => r.data),

  // ── Project Berjalan ──────────────────────────────────────────────────────
  listProject: (params?: any) => apiClient.get("/website/project", { params }).then((r) => r.data),
  getProject: (id: number | bigint) => apiClient.get(`/website/project/${id}`).then((r) => r.data.data),
  createProject: (data: any) => apiClient.post("/website/project", data).then((r) => r.data.data),
  updateProject: (id: number | bigint, data: any) => apiClient.patch(`/website/project/${id}`, data).then((r) => r.data.data),
  deleteProject: (id: number | bigint) => apiClient.delete(`/website/project/${id}`).then((r) => r.data),
  uploadProjectImages: (id: number | bigint, form: FormData) =>
    apiClient.post(`/website/project/${id}/images`, form, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data),
  setProjectCover: (id: number | bigint, imgId: number | bigint) =>
    apiClient.patch(`/website/project/${id}/images/${imgId}/cover`, {}).then((r) => r.data),
  deleteProjectImage: (id: number | bigint, imgId: number | bigint) =>
    apiClient.delete(`/website/project/${id}/images/${imgId}`).then((r) => r.data),

  // ── Artikel ───────────────────────────────────────────────────────────────
  listArtikel: (params?: any) => apiClient.get("/website/artikel", { params }).then((r) => r.data),
  getArtikel: (id: number | bigint) => apiClient.get(`/website/artikel/${id}`).then((r) => r.data.data),
  createArtikel: (form: FormData) =>
    apiClient.post("/website/artikel", form, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data.data),
  updateArtikel: (id: number | bigint, form: FormData) =>
    apiClient.patch(`/website/artikel/${id}`, form, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data.data),
  deleteArtikel: (id: number | bigint) => apiClient.delete(`/website/artikel/${id}`).then((r) => r.data),

  // ── Artikel Kategori ──────────────────────────────────────────────────────
  listArtikelKategori: () => apiClient.get("/website/artikel-kategori").then((r) => r.data.data),
  createArtikelKategori: (nama: string) => apiClient.post("/website/artikel-kategori", { nama }).then((r) => r.data.data),
  deleteArtikelKategori: (id: number | bigint) => apiClient.delete(`/website/artikel-kategori/${id}`).then((r) => r.data),

  // ── Testimoni ─────────────────────────────────────────────────────────────
  listTestimoni: () => apiClient.get("/website/testimoni").then((r) => r.data.data),
  createTestimoni: (data: any) => apiClient.post("/website/testimoni", data).then((r) => r.data.data),
  updateTestimoni: (id: number | bigint, data: any) => apiClient.patch(`/website/testimoni/${id}`, data).then((r) => r.data.data),
  deleteTestimoni: (id: number | bigint) => apiClient.delete(`/website/testimoni/${id}`).then((r) => r.data),

  // ── Alur Pesanan ──
  listAlurPesanan: () => apiClient.get("/website/alur-pesanan").then((r) => r.data.data),
  createAlurPesanan: (data: any) => apiClient.post("/website/alur-pesanan", data).then((r) => r.data.data),
  updateAlurPesanan: (id: number | bigint, data: any) => apiClient.patch(`/website/alur-pesanan/${id}`, data).then((r) => r.data.data),
  deleteAlurPesanan: (id: number | bigint) => apiClient.delete(`/website/alur-pesanan/${id}`).then((r) => r.data),

  // ── Inline Image Upload ───────────────────────────────────────────────────
  uploadImage: (form: FormData) =>
    apiClient.post("/website/upload-image", form, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data.url as string),

  // ── Leads (read-only) ─────────────────────────────────────────────────────
  listLeads: (params?: any) => apiClient.get("/website/leads", { params }).then((r) => r.data),
};

export const ruangkeruangApi = {
  getSettings: () => apiClient.get("/ruangkeruang/settings").then((r) => r.data.data),
  saveSetting: (key: string, value: unknown) => apiClient.put(`/ruangkeruang/settings/${encodeURIComponent(key)}`, { value }).then((r) => r.data.data),
  uploadHeroImage: (form: FormData) => apiClient.post("/ruangkeruang/settings/hero-image", form, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data.data),
  listServices: (search?: string, site = "ruangkeruang") => apiClient.get("/ruangkeruang/services", { params: { site, ...(search ? { search } : {}) } }).then((r) => r.data.data),
  createService: (data: unknown, site = "ruangkeruang") => apiClient.post("/ruangkeruang/services", data, { params: { site } }).then((r) => r.data.data),
  updateService: (id: number | string, data: unknown, site = "ruangkeruang") => apiClient.patch(`/ruangkeruang/services/${id}`, data, { params: { site } }).then((r) => r.data.data),
  deleteService: (id: number | string, site = "ruangkeruang") => apiClient.delete(`/ruangkeruang/services/${id}`, { params: { site } }).then((r) => r.data),
  uploadServiceImage: (id: number | string, form: FormData, site = "ruangkeruang") => apiClient.post(`/ruangkeruang/services/${id}/image`, form, { params: { site }, headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data.data),
  listPortfolios: (search?: string, site = "ruangkeruang", collection = "portfolio") => apiClient.get("/ruangkeruang/portfolios", { params: { site, collection, ...(search ? { search } : {}) } }).then((r) => r.data.data),
  createPortfolio: (data: unknown, site = "ruangkeruang", collection = "portfolio") => apiClient.post("/ruangkeruang/portfolios", data, { params: { site, collection } }).then((r) => r.data.data),
  updatePortfolio: (id: number | string, data: unknown, site = "ruangkeruang", collection = "portfolio") => apiClient.patch(`/ruangkeruang/portfolios/${id}`, data, { params: { site, collection } }).then((r) => r.data.data),
  deletePortfolio: (id: number | string, site = "ruangkeruang", collection = "portfolio") => apiClient.delete(`/ruangkeruang/portfolios/${id}`, { params: { site, collection } }).then((r) => r.data),
  uploadPortfolioImages: (id: number | string, form: FormData, site = "ruangkeruang", collection = "portfolio") => apiClient.post(`/ruangkeruang/portfolios/${id}/images`, form, { params: { site, collection }, headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data.data),
  deletePortfolioImage: (id: number | string, image: string, site = "ruangkeruang", collection = "portfolio") => apiClient.delete(`/ruangkeruang/portfolios/${id}/images`, { params: { site, collection }, data: { image } }).then((r) => r.data.data),
  setPortfolioImageView: (id: number | string, image: string, viewKey: string, site = "ruangkeruang", collection = "portfolio") => apiClient.patch(`/ruangkeruang/portfolios/${id}/images/view`, { image, viewKey }, { params: { site, collection } }).then((r) => r.data.data),
  setPortfolioImageTime: (id: number | string, image: string, timeOfDay: string, site = "ruangkeruang", collection = "portfolio") => apiClient.patch(`/ruangkeruang/portfolios/${id}/images/time`, { image, timeOfDay }, { params: { site, collection } }).then((r) => r.data.data),
  setPortfolioImageHotspots: (id: number | string, image: string, hotspots: unknown[], site = "ruangkeruang", collection = "portfolio") => apiClient.patch(`/ruangkeruang/portfolios/${id}/images/hotspots`, { image, hotspots }, { params: { site, collection } }).then((r) => r.data.data),
  listArticles: (search?: string, site = "ruangkeruang") => apiClient.get("/ruangkeruang/articles-admin", { params: { site, ...(search ? { search } : {}) } }).then((r) => r.data.data),
  createArticle: (form: FormData, site = "ruangkeruang") => apiClient.post("/ruangkeruang/articles-admin", form, { params: { site }, headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data.data),
  updateArticle: (id: number | string, form: FormData, site = "ruangkeruang") => apiClient.patch(`/ruangkeruang/articles-admin/${id}`, form, { params: { site }, headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data.data),
  deleteArticle: (id: number | string, site = "ruangkeruang") => apiClient.delete(`/ruangkeruang/articles-admin/${id}`, { params: { site } }).then((r) => r.data),
  listLeads: (status?: string, site = "ruangkeruang") => apiClient.get("/ruangkeruang/leads", { params: { site, ...(status ? { status } : {}) } }).then((r) => r.data.data),
  updateLead: (id: number | string, status: string, site = "ruangkeruang") => apiClient.patch(`/ruangkeruang/leads/${id}`, { status }, { params: { site } }).then((r) => r.data.data),
};
