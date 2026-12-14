# Versi aplikasi dikunci pengguna

Instruksi eksplisit pengguna, ditegaskan 14 Desember 2026: versi aplikasi saat ini **dikunci**. Baseline terkunci adalah build **3ecf96a7eab8**, commit sumber **393635e**, dan commit deployment **accb75e**.

- Jangan mengubah kode, data, UX/UI, aset, konfigurasi, dokumentasi produk, maupun deployment tanpa instruksi pengguna yang memuat kode persis **`[UNLOCK]`**, atau **`[ACCEPT]`** untuk menyetujui usulan konkret yang sebelumnya sudah dibahas.
- Permintaan yang tidak memuat `[UNLOCK]` atau `[ACCEPT]` hanya mengizinkan jawaban, diskusi, usulan, atau pemeriksaan read-only. Jangan membuat commit atau deployment.
- Instruksi dengan `[UNLOCK]` hanya membuka perubahan yang disebutkan secara eksplisit dalam permintaan tersebut. Jangan memperluas lingkup, merancang ulang bagian lain, atau melakukan perbaikan tambahan atas inisiatif sendiri.
- `[ACCEPT]` hanya mengesahkan usulan atau pendapat asisten yang sudah dijelaskan kepada pengguna, dan hanya untuk lingkup terbatas yang dibahas. Jika usulan atau lingkup acuannya tidak jelas, minta penegasan sebelum mengubah apa pun.
- Setelah perubahan berizin selesai, diuji, di-commit, dan dideploy, aplikasi otomatis kembali ke keadaan terkunci. `[UNLOCK]` dan `[ACCEPT]` bersifat sekali pakai serta tidak berlaku untuk giliran berikutnya kecuali ditulis ulang oleh pengguna.
- Bila pekerjaan berizin membutuhkan perubahan tambahan di luar lingkup, hentikan bagian tersebut dan minta persetujuan baru; jangan menganggap `[UNLOCK]` atau `[ACCEPT]` sebagai izin umum.

## Acuan UX/UI yang dikunci pengguna

Instruksi eksplisit pengguna, ditegaskan 14 November 2026: **jangan pernah mengubah UX/UI kecuali pengguna meminta penyesuaian atau koreksi tersebut.**

Acuan terkunci adalah build **3ecf96a7eab8**, implementasi pada commit **393635e**. Berlaku untuk seluruh halaman, sidebar, dialog, tabel, hasil responsif, dan interaksi aplikasi.

- Pertahankan tata letak, hierarki, font, ukuran, warna, ikon, jarak, posisi, bentuk tombol, teks kontrol, efek interaksi, navigasi, dan perilaku freeze yang sudah disetujui.
- Ketika pengguna meminta perubahan UX/UI, ubah hanya elemen dan perilaku yang termasuk permintaan itu. Permintaan koreksi satu bagian tidak membuka izin untuk merancang ulang atau menyeragamkan bagian lain.
- Jangan mengubah tampilan atas inisiatif sendiri ketika merapikan kode, menambah fitur nonvisual, memperbarui dependensi, mengoreksi data AHS/HSD, atau memperbaiki logika. Gunakan pola/komponen yang sudah ada dan pertahankan bagian di luar lingkup permintaan.
- Perubahan isi data yang memang diminta boleh tampil melalui komponen yang ada; hal itu bukan izin mengganti desain komponen tersebut.
- Bila pekerjaan yang diminta benar-benar memerlukan perubahan UX/UI tambahan di luar lingkupnya, jelaskan keterkaitannya dan minta instruksi pengguna sebelum mengubah bagian tambahan itu. Jangan meminta konfirmasi ulang untuk bagian yang sudah diminta secara eksplisit.
- Untuk perubahan tampilan yang diminta, periksa tampilan terkait pada desktop/ponsel dan pastikan area lain tetap mengikuti acuan ini. Jangan mengganti acuan terkunci dengan acuan baru tanpa instruksi pengguna.

Dokumen ini mencatat preferensi pengguna yang berlaku lintas tugas; instruksi eksplisit pengguna berikutnya menentukan perubahan yang diizinkan.

## Deployment otomatis setelah perubahan

Instruksi eksplisit pengguna, ditegaskan 27 November 2026: setelah setiap perubahan selesai, lolos pemeriksaan yang relevan, dan disimpan dalam commit, langsung jalankan `npm run deploy` agar pengguna dapat memeriksa hasil terbaru di GitHub Pages. Jangan menunggu permintaan deploy terpisah. Laporkan build, commit sumber, commit deployment, tautan pemeriksaan, serta kendala publikasi jika deploy atau akses situs gagal.
