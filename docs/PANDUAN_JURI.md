# Panduan Uji Cepat untuk Dewan Juri (5 Menit)

Gunakan panduan ini di **[https://skema-techleague.web.app](https://skema-techleague.web.app)** untuk memverifikasi seluruh kriteria penilaian **Tech League GDGoC IPB** secara langsung tanpa registrasi.

---

## Checklist Rubrik Penilaian (Siap Centang)

| Kriteria Lomba | Bukti yang Diuji | Lokasi Uji | Status |
| :--- | :--- | :--- | :---: |
| **Beyond Text** | Menghasilkan kanvas Excalidraw, foto berpin, rumus KaTeX, audio ID, MP4, & PDF A4 | `/app` | [ ] |
| **Tool Calling (8 Fitur)** | Log real-time `Aktivitas Agen` lengkap dengan nama tool, status, & durasi (`ms`) | `/app` (Panel Kanan) | [ ] |
| **Perencanaan Tugas** | Memecah permintaan menjadi 3–5 sub-tugas centang sebelum menggambar | `/` → `/app` | [ ] |
| **HITL #1 · Izin Rencana** | AI berhenti di Kartu Izin Rencana hingga pengguna klik `Setujui & Jalankan` | `/app` | [ ] |
| **HITL #2 · Izin Publikasi** | Modal Otorisasi Manusia tampil sebelum menerbitkan Link QR, Kuis, atau Smartboard | `/app` (`Bagikan QR`) | [ ] |
| **HITL #3 · Interupsi** | Tombol `Hentikan`, tombol `Esc`, atau coretan alat `Tulis` langsung menghentikan AI | `/app` | [ ] |
| **Output Ekonomi Digital** | Ekspor Video MP4 (`9:16`/`16:9`), PDF A4 Mode Kuis Kosong, QR Incognito, & Smartboard | `/app`, `/r/:id`, `/screen` | [ ] |
| **Responsif Mobile** | Tampilan rapi pada `390 × 844 px` tanpa horizontal overflow + Bottom Sheet 3 tahap | `/` & `/app` | [ ] |
| **Keamanan Repo Publik** | Nol file `.env`/secret ter-commit, isolasi `hosting:techleague`, zero admin/billing | GitHub Repo | [ ] |

---

## Langkah Pengujian Cepat (5 Menit)

### Menit 1 — Beranda Langsung Ketik & Demo Izin AI (`/`)
1. Buka **[https://skema-techleague.web.app](https://skema-techleague.web.app)**.
2. Di seksi **Demo Izin AI**, ubah centang langkah lalu klik **`Setujui & Jalankan`** untuk melihat kursor `Skema` memasang pin satu per satu di atas foto daun.
3. Gulir ke bawah untuk memeriksa **4 Pilar Agen AI**, **8 Fitur AI**, **4 Hasil Siap Pakai**, dan seksi **Tim CAG** (kolaborasi **Universitas Klabat** & **Universitas Kristen Indonesia Tomohon** beserta 3 anggota inti, logo resmi kedua kampus, tautan LinkedIn, serta kartu **Advisor**).

### Menit 2 — Input Langsung di Hero → Auto-Auth Mode Juri & HITL #1
1. Kembali ke atas beranda, klik chip **`Rumus energi kinetik`** (atau ketik pertanyaan Anda sendiri), lalu klik **`Jelaskan →`**.
2. Aplikasi otomatis masuk ke `/app` dengan akun juri terverifikasi, membuka papan baru bersih (`Papan Baru`), dan langsung berhenti pada **Gerbang Izin Rencana (HITL #1)**.
3. Klik **`Setujui & Jalankan`**, lalu klik pil **`Aktivitas Agen`** di atas panel kanan untuk memantau pemanggilan tool nyata, lencana `Disetujui Pengguna`, dan durasi (`ms`).

### Menit 3 — Interupsi (HITL #3) & 3 Papan Contoh Siap Uji
1. Saat AI sedang menggambar atau membacakan narasi, klik **`Hentikan`** (atau tekan `Esc`) untuk memverifikasi **HITL #3** berhenti bersih tanpa error.
2. Coba ketiga papan contoh di bilah kiri:
   - **`01 · Anatomi Daun (Foto Berpin)`** — foto daun dengan 3 pin, rumus fotosintesis `6 CO₂ + 6 H₂O`, dan kartu `Kuis Kelas`.
   - **`02 · Turunan & Perkalian KaTeX`** — rumus KaTeX tajam, lingkaran penekanan merah tepat di isi rumus, dan suara Bahasa Indonesia (`dikali`, `per`, `kuadrat`).
   - **`03 · Alur Pembayaran QRIS UMKM`** — alur transaksi anti-dobel, contoh SQL, dan ekspor Mermaid.

### Menit 4 — Ekspor MP4, PDF A4 Mode Kuis Kosong & Link QR Incognito (HITL #2)
1. **Video MP4 (`9:16` / `16:9`):** Klik **`Ekspor → Video MP4`**, pilih rasio `9:16`, dan render video langsung dari browser.
2. **PDF A4 Kuis Kosong:** Klik **`Ekspor → Lembar Kerja Cetak A4 (PDF)`**, pilih **Mode Kuis Isian Kosong**, lalu unduh PDF (cek kolom Nama/Kelas/Tanggal, soal bernomor di Halaman 1, kode QR, dan **Kunci Jawaban** di Halaman 2).
3. **Link QR Tanpa Login (HITL #2):** Klik **`Bagikan QR`** → cek **Modal Izin Publikasi (#2)** → konfirmasi → buka URL `/r/:shareId` di jendela **Incognito (tanpa login)**. Pastikan foto daun & seluruh pin tampil utuh, lalu coba **`Uji Ingatan`**.

### Menit 5 — Smartboard (`/screen`) & Mobile (`390px`)
1. Buka **[https://skema-techleague.web.app/screen](https://skema-techleague.web.app/screen)** di tab baru. Verifikasi kode 6 karakter & QR tampil tanpa login, lalu coba **`Coba Papan Demo`** (laser sentuh & penutup label kuis).
2. Periksa tampilan ponsel (`390 × 844 px`) pada `/` dan `/app`: pastikan nol horizontal overflow dan panel ruang kerja menggunakan **Bottom Sheet 3 posisi**.
