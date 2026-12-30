# Panduan Pengujian Cepat Dewan Juri (5 Menit)

Checklist terstruktur ini dirancang agar dewan juri **Tech League GDGoC IPB (Cabang Software Development)** dapat memverifikasi seluruh kriteria penilaian—termasuk **4 pilar Agen AI & Human-in-the-Loop**, kualitas kanvas, serta artefak ekonomi digital—dalam waktu sekitar **5 menit** di **[https://skema-techleague.web.app](https://skema-techleague.web.app)**.

---

## Menit 1 — Beranda Khusus Lomba & Identitas Tim (`/`)
1. Buka **[https://skema-techleague.web.app](https://skema-techleague.web.app)**.
2. Verifikasi seluruh antarmuka **100% Bahasa Indonesia** tanpa pengalih bahasa asing dan tanpa halaman harga/billing SaaS.
3. Pada bagian **Demo Interaktif Langsung**, coba aktifkan/nonaktifkan langkah di simulasi mini **Gerbang Persetujuan Rencana (HITL #1)**, klik **`Setujui & Jalankan Simulasi`**, dan amati kursor hidup `Skema` meluncur memasang pin pada foto daun serta tombol interupsi **`Hentikan`**.
4. Gulir ke bagian **Tim Pengembang** dan verifikasi kartu **Art Rotinsulu** beserta lencana dan logo resmi **Universitas Kristen Indonesia Tomohon**.

---

## Menit 2 — Masuk Mode Juri 1-Klik & 3 Papan Contoh (`/masuk` → `/app`)
1. Klik **`Coba Mode Juri (1-Klik) →`** pada beranda (atau buka `/masuk` lalu klik **`Masuk Mode Juri (1-Klik)`**).
2. Ruang kerja langsung terbuka tanpa registrasi rumit dengan **3 Papan Contoh Siap Uji** di bilah kiri:
   - **`01 · Anatomi Penampang Daun`** — foto daun asli dengan 4 pin penanda dan catatan skala.
   - **`02 · Integral Tentu & Rumus KaTeX`** — persamaan KaTeX tajam, lingkaran merah penekanan tepat di badan rumus (tidak memotong header `MATH · ...`), serta narasi suara Bahasa Indonesia.
   - **`03 · Arsitektur Pembayaran QRIS UMKM Idempoten`** — diagram sistem ekonomi digital lengkap dengan jejak transaksi SQL.
3. *(Opsional)* Untuk menguji panggilan generatif langsung ke backend Cloud Functions `getskema` dengan topik bebas apa pun, klik **`Masuk dengan Google`** di bilah kiri atau halaman `/masuk`.

---

## Menit 3 — Verifikasi 3 Gerbang HITL & Inspektor 8 Tool
1. Pada panel kanan ruang kerja, ketik instruksi (misalnya: *"Tambahkan contoh dampak kerusakan kutikula pada daun saat musim kemarau"*) lalu tekan **Kirim**.
2. **Cek Gerbang HITL #1 (Persetujuan Rencana):**
   - Pastikan agen **BERHENTI** sebelum menggambar dan menampilkan **Kartu Rencana Eksekusi Bertahap** berisi sub-tugas beserta daftar tool.
   - Coba centang/hapus centang salah satu langkah atau ubah opsi suara, lalu klik **`Setujui & Jalankan Agen`**.
3. **Cek Panel Inspektor Aktivitas Agen:**
   - Klik pill **`Aktivitas Agen · N tool`** di bagian atas panel kanan.
   - Verifikasi setiap pemanggilan tool (`rencanakan_pelajaran`, `gambar_kanvas`, `sintesis_suara_id`, dll.) tercatat lengkap dengan status (`Menunggu Persetujuan` → `Berjalan` → `Selesai`), penanda **`Disetujui Manusia`**, dan durasi **`ms`**.
4. **Cek Gerbang HITL #3 (Interupsi Tengah Proses):**
   - Saat agen sedang menggambar/berbicara, tekan tombol **`Hentikan`**, tombol **`Esc`**, atau pilih alat **`Tulis`** di dock bawah kanvas. Pastikan siklus berhenti seketika dan status log berubah menjadi **`Dibatalkan Manusia`**.

---

## Menit 4 — Artefak Nyata: Video MP4 `9:16`, PDF A4 & Gerbang HITL #2
1. **Ekspor Video MP4 (`16:9` & `9:16`):**
   - Klik **`Video MP4`** di bilah atas → pilih format **`9:16` (Vertikal Reels/Shorts/TikTok)** → klik buat video.
   - Verifikasi hasil video memiliki teks kotak utuh (tidak pernah kosong) dan zoom rapi per pin pada papan foto.
2. **Ekspor Lembar Kerja Cetak A4 (PDF Client-Side):**
   - Klik **`PDF A4`** di bilah atas → pilih **`Mode Kuis Isian Kosong`** → unduh PDF.
   - Verifikasi PDF memiliki kolom **Nama / Kelas / Tanggal**, label kuis tertutup pada Halaman 1, kode QR putar ulang, serta **Kunci Jawaban** pada Halaman 2.
3. **Cek Gerbang HITL #2 (Otorisasi Publikasi Eksternal):**
   - Klik **`Bagikan QR`** atau **`Smartboard`** di bilah atas.
   - Pastikan muncul **Modal Otorisasi Manusia** yang merinci data publik yang akan dibagikan sebelum eksekusi (`Konfirmasi & Publikasikan` / `Batal`).

---

## Menit 5 — Pengujian Mode Kelas (`/screen`, `/remote`) & Layar Ponsel (`390px`)
1. Buka **`https://skema-techleague.web.app/screen`** pada tab baru: verifikasi tampilan pemasangan QR 6 karakter tanpa login dan klik **`Coba Papan Demo`** untuk menguji alat laser, penutup label kuis (*ketuk untuk buka*), dan kursor hidup.
2. Buka DevTools (`390 × 844 px` / tampilan ponsel) pada beranda (`/`) dan ruang kerja (`/app`):
   - Pastikan demo beranda dan kartu tim tidak terpotong secara horizontal.
   - Pastikan di ruang kerja ponsel rail desktop disembunyikan dan diganti **Bottom Sheet 3 Tahap** (*Minimal / Separuh / Penuh*) yang lega untuk membaca dan menggambar.
