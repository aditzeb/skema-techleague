# Daftar Tangkapan Layar Utama (`docs/screenshots/`)

Folder ini disiapkan untuk menyimpan **5 tangkapan layar dokumentasi resmi** karya **Skema — Edisi Tech League GDGoC IPB** (untuk kebutuhan repositori GitHub, proposal/pitch deck, dan lampiran penjurian).

## Daftar Berkas yang Disiapkan

| No | Nama Berkas | Resolusi Disarankan | Konten yang Ditampilkan |
| :---: | :--- | :---: | :--- |
| 1 | `01-beranda-lomba-dan-tim.png` | `1440 × 900` | Halaman utama (`/`): Hero tema Tech League GDGoC IPB, demo interaktif mini, 4 pilar Agen AI & HITL, serta seksi **Tim Pengembang (Art Rotinsulu — Universitas Kristen Indonesia Tomohon)** beserta logo resmi UKIT. |
| 2 | `02-gerbang-hitl-persetujuan-rencana.png` | `1440 × 900` | Ruang kerja (`/app`): Agen berhenti pada **Gerbang HITL #1** menampilkan daftar sub-tugas terdekomposisi dengan kotak centang dan tombol `Setujui & Jalankan Agen`. |
| 3 | `03-inspektor-tool-dan-kanvas-katex.png` | `1440 × 900` | Ruang kerja aktif: Papan rumus KaTeX / foto berpin dengan lingkaran penekanan vermilion + **Panel Inspektor Aktivitas Agen** terbuka menampilkan log tool, durasi (`ms`), dan label `Disetujui Manusia`. |
| 4 | `04-ekspor-mp4-dan-pdf-a4-kuis.png` | `1440 × 900` | Modal ekspor **Video MP4 (`9:16` / `16:9`)** dan hasil **Lembar Kerja PDF A4 Mode Kuis Isian Kosong** (+ Kunci Jawaban Halaman 2 & kode QR). |
| 5 | `05-tampilan-ponsel-dan-smartboard.png` | `390 × 844` & `1440 × 900` | Responsif ponsel (`Bottom Sheet 3 Tahap` + demo beranda bebas terpotong) berdampingan dengan layar **Smartboard (`/screen`)** dan **Gerbang HITL #2**. |

## Cara Memperbarui Tangkapan Layar
1. Jalankan aplikasi (`pnpm run dev`) atau buka `https://skema-techleague.web.app`.
2. Ambil tangkapan layar bersih tanpa bilah bookmark browser menggunakan nama berkas persis seperti tabel di atas ke dalam folder `docs/screenshots/`.
3. Referensikan gambar di `README.md` menggunakan jalur relatif `./docs/screenshots/<nama-berkas>.png`.
