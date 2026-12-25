# Kajasep PTD KSEP ITB 2026

Gunakan Node.js 24 dan npm. Jalankan `npm ci`, `npm run dev`, lalu buka http://localhost:3000.

## Demo lokal
Tanpa DATABASE_URL dan GOOGLE_CLIENT_ID, server development menampilkan dua akun Ca-KSEP, Vanguard Nara, dan admin. Gunakan data fiktif. Keempat akun berbagi data lokal di folder .kajasep-demo. Untuk memulai ulang demo, hentikan server dan ubah nama folder tersebut. Demo tidak tersedia pada build produksi.

## Akun asli
1. Salin .env.example ke .env.local. Gunakan database PostgreSQL khusus aplikasi (misalnya Neon) untuk DATABASE_URL. Gunakan koneksi TLS di lingkungan produksi.
2. Tetapkan BETTER_AUTH_URL ke origin aplikasi. Buat BETTER_AUTH_SECRET dengan `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Simpan nilai hanya di lingkungan server.
3. Isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET untuk OAuth web. Daftarkan redirect URI dengan path `/api/auth/callback/google` pada origin tersebut.
4. Isi ADMIN_EMAIL dengan satu alamat Google terverifikasi milik admin. Email login yang cocok dengan kolom Email Address di Sheets Vanguard langsung dikenali sebagai Vanguard. Daftar email disimpan sementara hingga 10 detik. Batasi akses pengisian Form untuk Vanguard dan kumpulkan email terverifikasi. VANGUARD_EMAILS tetap bisa diisi dengan alamat tambahan yang dipisahkan koma. Ascendant hanya mendapat akses setelah admin mengimpor profilnya.
5. Jalankan `npm run db:init` sekali pada database tujuan sebelum menjalankan server. Perintah ini menerapkan migrasi Better Auth dan membuat tabel kajasep dan kajasep_image. Gunakan `npm run build` lalu `npm start` untuk produksi. Sediakan variabel yang sama pada host.
6. Admin membuka pendaftaran dari dasbor. Profil Vanguard masuk katalog setelah menyimpan moodboard. Uji login dari ketiga peran sebelum membuka akses ke peserta.

## Impor Vanguard dari Google Forms

1. Aktifkan Google Sheets API dan Google Drive API di Google Cloud. Buat service account khusus pembaca Form. Isi GOOGLE_SERVICE_ACCOUNT_EMAIL dan GOOGLE_PRIVATE_KEY di .env.local dan di pengaturan rahasia host dari client_email dan private_key JSON. Gunakan tanda kutip ganda untuk key dengan pemisah baris `\n`. Jangan masukkan file JSON ke Git. Kredensial ini terpisah dari OAuth untuk login.
2. Berikan akses Viewer kepada alamat service account hanya pada spreadsheet respons dan folder unggahan foto dan moodboard. Biarkan akses umum tetap terbatas. Target tab ditentukan oleh ID spreadsheet dan gid di [modul sinkronisasi](lib/sync-sheet.ts).
3. Mulai ulang server. Masuk sebagai admin lalu buka Dashboard dan pilih **Preview from Google Sheets**. Periksa email setiap Vanguard sebelum menandainya dan menekan **Import selected**. Sebelum impor, Vanguard dapat melihat katalog tetapi profilnya belum diterbitkan. Setelah impor, tekan **Refresh** untuk mengedit profil. Untuk akun yang telanjur menyimpan profil Ascendant, pilih **Change Ascendant to Vanguard**. Konversi mempertahankan ID dan riwayat, serta diblokir jika ada PDKT aktif atau sudah diterima.
4. Respons harus menyertakan persetujuan Setuju, slot 1 atau 2, satu foto dan satu moodboard Google Drive (JPG, PNG, WebP, HEIC atau HEIF maksimal 10 MB dan 32 MP per gambar). Gambar disalin ke PostgreSQL. Nama kolom dikenali dari judulnya di [pemetaan kolom](lib/sheet.ts). Perbaiki respons bermasalah dan lakukan pratinjau ulang.
5. Untuk memperbarui profil, edit respons di Sheets atau isi ulang Form dengan email yang sama. Sistem memilih timestamp terbaru per email. Jika waktunya sama atau tidak ada timestamp, baris paling bawah dipilih. Jika respons terbaru bermasalah, perbaiki baris itu dan buka pratinjau lagi.
6. Setiap email muncul sekali. **Select new** memilih profil baru, **Select updated** memilih respons yang berubah, dan **Select new & updated** menggabungkan keduanya. **Select all** juga memilih profil yang tidak berubah. Baris bermasalah selalu dilewati. Gunakan **Clear selection** untuk membatalkan pilihan. Periksa pilihan sebelum menyinkronkan karena data Form akan menimpa editan website.
7. Setelah sinkronisasi berhasil, aplikasi menyimpan penanda versi respons, termasuk timestamp dan tautan gambar. Untuk impor lama tanpa penanda versi, aplikasi membandingkan data teks dengan profil saat ini. Perubahan yang hanya mengganti gambar pada impor lama perlu dipilih manual.
8. Akun, peran, antrean, dan keputusan PDKT tetap sama. Sistem menolak pengurangan slot yang sudah terpakai dan melewati profil yang berubah sejak pratinjau. Vanguard tetap dapat mengedit melalui **Edit profile**. Website tidak menulis ke Sheets.

## Persetujuan Ascendant

1. Gunakan service account yang sama untuk [Sheets Ascendant](https://docs.google.com/spreadsheets/d/13i9FbyFqSCSwaP5nD1a7frpcdulJKNAxSTdemR6zJwc/edit#gid=523912367) dan folder foto. Berikan akses Viewer dan pastikan kedua kredensial service account tersedia di Vercel.
2. Di dashboard admin pilih **Preview Ascendant responses**. Periksa nama, email, dan nomor Ca-KSEP terhadap daftar peserta resmi. Centang peserta yang disetujui lalu klik **Import selected**. Pengisian Form dan pratinjau saja tidak memberi akses. Email admin dan Vanguard dilewati. Nomor ganda diblokir.
3. Peserta masuk menggunakan akun Google yang sama tanpa setup profil ulang. Vanguard yang dipilih dapat membuka foto, nama, nama panggilan, fakultas, dan jurusan pelamar melalui **View profile** selama lamaran aktif atau diterima. Setelah lamaran ditutup, hanya nama yang tersisa di riwayat. Nomor Ca-KSEP tidak ditampilkan di profil pelamar dan tidak dapat diganti oleh peserta dari website.
4. Koreksi data dengan memilih **Update** untuk email yang sama. Persetujuan tersimpan di Neon. Menghapus respons dari Sheets tidak mencabut akses yang telah diberikan.

## Aturan
Perubahan antrean dilindungi transaksi PostgreSQL dengan kunci baris. Kapasitas aktif mengikuti sisa slot ditambah satu bila hak menolak masih tersedia. Setelah slot terakhir terisi, antrean lain ditutup dengan status Slot terisi. Penutupan tanpa kontak sesudah 72 jam perlu dikonfirmasi Vanguard dan tidak mengurangi hak menolak. Tanggal PDKT mengikuti waktu Vanguard menandai selesai. Batas keputusan ditampilkan hingga H+3 atau akhir 19 Januari 2027 WIB, tanpa keputusan otomatis. Komunikasi, penandaan spreadsheet penolakan, dan lamaran tetap di luar web.

Gambar dikonversi ke WebP dan disimpan terpisah di PostgreSQL. Batas tiap file 10 MB dan 32 MP. Browser mengompresi gambar jika ukuran gabungannya melebihi 4 MB agar unggahan muat dalam satu permintaan ke Vercel. Belum ada penghapusan otomatis gambar lama.

## Pengujian
`npm test` memeriksa aturan domain. `npm run lint` dan `npm run build` memeriksa kode dan build.

Sampul dan halaman buku berasal dari Frame-Book (2004:78) milik panitia. Ilustrasi pelayaran dan moodboard demo dibuat untuk proyek ini. Font Cinzel dan Poppins disajikan secara lokal melalui Fontsource.
