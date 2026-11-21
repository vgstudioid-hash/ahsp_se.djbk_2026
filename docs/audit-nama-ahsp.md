# Nama lengkap pekerjaan AHSP

Pemeriksaan 21 November 2026 mencakup 5.637 entri katalog pada Lampiran IV,
V, dan VI. Sebanyak 1.306 nama dikoreksi (IV: 490, V: 258, VI: 558).
Nama bersumber dari judul analisis atau sel uraian utuh pada daftar isi PDF.
Kode, satuan hasil, komponen, koefisien, harga, dan status verifikasi analisis
tetap sama. Koreksi nama bukan verifikasi ulang kelengkapan komponen.

Penyebab pemotongan sebelumnya antara lain batas sepuluh baris, persyaratan
indentasi, pencocokan `No` di dalam `Nomor`, kolom daftar isi yang terpotong,
serta baris pangkat/diameter. Beberapa judul Bina Marga bertumpuk dengan teks
lembar perhitungan; judul diambil dari teks tebal berukuran judul pada PDF.
Subjudul teknis SDA (jarak, kondisi penyumbatan, kapasitas contoh) tetap disertakan.
Empat tabel yang memakai caption atau kode pembayaran ditelusuri secara khusus.

Jalankan:

```sh
python3 scripts/audit-ahs-titles.py          # laporan, tanpa mengubah katalog
python3 scripts/audit-ahs-titles.py --apply  # koreksi nama + riwayat
python3 scripts/report-ahs-titles.py         # PDF perbandingan
```

Memerlukan PyMuPDF dan ReportLab. Ekstraksi utama `scripts/extract-ahs.py`
menjalankan tahap koreksi nama setelah ekstraksi komponen. Cache sel daftar isi
di `/tmp/ahsp-title-toc-cache` menggunakan SHA-256 PDF sumber.

Hasil di `public/reports/audit-nama-pekerjaan-ahsp.*`: PDF mencantumkan seluruh
perubahan; CSV dan JSON mencakup semua entri. JSON menyimpan halaman, metode,
baris/cell sumber, dan sidik berkas PDF. Tiga ketidakseimbangan tanda kurung
yang memang tercetak di sumber tetap diberi catatan dalam audit.

`previousTitles` pada katalog memungkinkan pembaruan proyek tersimpan dan
cadangan yang diimpor. Migrasi mencocokkan dokumen, kode, halaman, satuan, dan
nama lama secara persis; varian ambigu tidak ditimpa. Nama khusus pengguna,
judul WBS, AHS empiris, serta nama bertanda `titleEdited` dipertahankan.
Komponen yang sudah disesuaikan tidak menghalangi pembaruan nama bawaan.
