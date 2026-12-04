# Konten referensi Titik Skala

Seeder khusus: `src/scripts/seedTitikSkala.ts`. Data: `src/lib/titikSkalaReferenceSeed.ts`.

Sumber pengguna:

- `Titik Skala Design/01_home_desktop.html`: headline, pengantar, dua ringkasan Journal, tahapan perancangan, dan gambar clay tertanam.
- `Titik Skala Design/02_design_portfolio_desktop.html`: empat nama proyek, kategori, lokasi, status, dan tahun.
- `Titik Skala Design/03_design_detail_desktop.html`: narasi The Courtyard House, luas lahan/bangunan, dan metadata proyek.
- `Titik Skala Design/07_design_services_desktop.html`: empat layanan, deskripsi, dan hasil pekerjaan.

`reference-clay.png` disalin dari gambar PNG yang tertanam pada mockup, melalui aset `Titik Skala/public/images/reference-home.png`. SHA-256: `a3d3bffda5a225c7a8d5fee5761eb160d74d1a85a811dc87fda8fe1ee21d6a4d`. File asli tidak diubah. Aset dibundel pada repo backend agar seeder VPS tidak bergantung pada lokasi checkout website.

## Menjalankan

Jalankan dari `new-app/backend`, memakai database dan folder storage dari konfigurasi backend:

```bash
npm run build
npm run seed:titik-skala -- --dry-run
npm run seed:titik-skala
```

Hasil pada CMS yang masih kosong:

- Empat Portofolio: The Courtyard House, The Linear Residence, Rumah Sela, Sunken Pavilion Ubud.
- Satu Customer Journey ilustratif: proses desain The Courtyard House, memakai empat tahapan dari Home. Pengguna menyetujui contoh studi ilustratif ini; tidak berisi identitas atau riwayat pelanggan nyata.
- Empat layanan dari halaman referensi.
- Dua artikel Journal berisi judul dan ringkasan yang tersedia pada mockup, dengan penanda catatan awal.
- Nama studio, headline, dan pengantar dari referensi pada profil `titik_skala`, hanya jika nilainya belum diisi.

Semua record baru memakai `site=titik_skala`; seluruh proyek dan Journey ditandai `illustrative=true`. Tiga proyek pertama tampil sebagai pilihan Home; Journey tetap menjadi koleksi tersendiri.

Seeder mempertahankan record dan status publikasi yang sudah ada, termasuk edit admin. Slug milik site lain menggunakan alternatif berawalan `titik-skala-`. Menjalankan ulang tidak menambah duplikat. Nama perusahaan, alamat, telepon, WhatsApp, dan email yang sudah diisi tetap dipertahankan; kontak contoh pada mockup tidak diimpor.

Semua penulisan record berlangsung dalam satu transaksi. Pemeriksaan schema dijalankan sebelum penyalinan aset atau penulisan data. Seeder tidak menjalankan migrasi. Pada `--dry-run`, tidak ada penulisan record atau file storage. Gambar disimpan dengan nama berbasis hash di `website/titik-skala/reference/` sehingga file pengguna tidak ditimpa.

Hanya satu gambar clay tersedia secara lokal. URL render, interior, dan denah lain pada mockup meminta autentikasi Google; seeder tidak menyimpan URL rusak atau menggantinya dengan foto proyek lain. Lengkapi gambar melalui CMS.

## Verifikasi

- PASS: `npm run build`.
- PASS: delapan tes seeder, termasuk jumlah konten, idempotensi, dry-run, pelestarian edit dan profil, bentrok slug, pemisahan koleksi, dan pengabaian kontak contoh.
- PASS: enam tes regresi koleksi Portofolio/Customer Journey.
- PASS: hash file clay yang dibundel identik dengan sumber.
- PASS: uji CLI lokal menolak schema CMS yang belum siap sebelum penulisan data/file. Database lokal `stockopname` masih belum memiliki kolom site/architecture, sehingga seed tidak diterapkan ke database itu.

Tes seeder memakai record di memori. Seeder produksi belum dijalankan dari workspace ini; jalankan command khusus di VPS setelah build backend.
