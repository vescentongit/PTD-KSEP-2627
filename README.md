# Kajasep PTD KSEP ITB 2026

Gunakan Node.js 24 dan npm. Jalankan `npm ci`, `npm run dev`, lalu buka http://localhost:3000.

## Demo lokal
Tanpa DATABASE_URL dan GOOGLE_CLIENT_ID, server development menampilkan dua akun Ca-KSEP, Vanguard Nara, dan admin. Gunakan data fiktif. Keempat akun berbagi data lokal di folder .kajasep-demo. Untuk memulai ulang demo, hentikan server dan ubah nama folder tersebut. Demo tidak tersedia pada build produksi.

## Akun asli
1. Salin .env.example ke .env.local. Gunakan database PostgreSQL khusus aplikasi (misalnya Neon) untuk DATABASE_URL. Gunakan koneksi TLS di lingkungan produksi.
2. Tetapkan BETTER_AUTH_URL ke origin aplikasi. Buat BETTER_AUTH_SECRET dengan `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Simpan nilai hanya di lingkungan server.
3. Isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET untuk OAuth web. Daftarkan redirect URI dengan path `/api/auth/callback/google` pada origin tersebut.
4. Isi ADMIN_EMAIL dengan satu alamat. Pisahkan alamat VANGUARD_EMAILS dengan koma. Siapkan daftar sebelum peserta pertama masuk. Akun Google terverifikasi lain mendapat peran Ca-KSEP. Nomor Ca-KSEP harus unik, belum dicocokkan dengan daftar panitia. Perubahan peran setelah profil dibuat memerlukan migrasi data.
5. Jalankan `npm run db:init` sekali pada database tujuan sebelum menjalankan server. Perintah ini menerapkan migrasi Better Auth dan membuat tabel kajasep dan kajasep_image. Gunakan `npm run build` lalu `npm start` untuk produksi. Sediakan variabel yang sama pada host.
6. Admin membuka pendaftaran dari dasbor. Profil Vanguard masuk katalog setelah menyimpan moodboard. Uji login dari ketiga peran sebelum membuka akses ke peserta.

## Aturan
Perubahan antrean dilindungi transaksi PostgreSQL dengan kunci baris. Kapasitas aktif mengikuti sisa slot ditambah satu bila hak menolak masih tersedia. Setelah slot terakhir terisi, antrean lain ditutup dengan status Slot terisi. Penutupan tanpa kontak sesudah 72 jam perlu dikonfirmasi Vanguard dan tidak mengurangi hak menolak. Tanggal PDKT mengikuti waktu Vanguard menandai selesai. Batas keputusan ditampilkan hingga H+3 atau akhir 19 Januari 2027 WIB, tanpa keputusan otomatis. Komunikasi, penandaan spreadsheet penolakan, dan lamaran tetap di luar web.

Gambar dikonversi ke WebP dan disimpan terpisah di PostgreSQL. Maksimum 3 MB per file, sesuaikan juga dengan batas ukuran unggahan host. Belum ada penghapusan otomatis gambar lama.

## Pengujian
`npm test` memeriksa aturan domain. `npm run lint` dan `npm run build` memeriksa kode dan build.

Sampul dan halaman buku berasal dari Frame-Book (2004:78) milik panitia. Ilustrasi pelayaran dan moodboard demo dibuat untuk proyek ini. Font Cinzel dan Poppins disajikan secara lokal melalui Fontsource.