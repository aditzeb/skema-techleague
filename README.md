<div align="center">
  <img src="./public/skema-logo.svg" alt="Logo Skema" height="44" />
  <br /><br />
  <h1>Skema — Edisi Tech League GDGoC IPB</h1>
  <p>
    <strong>Agen AI Papan Tulis Visual dengan Kendali Penuh di Tangan Manusia</strong><br />
    Cabang <em>Software Development</em> · Tema: <em>Agentic Era: Human-AI Collaboration in the Digital Economy</em>
  </p>
  <p>
    <a href="https://skema-techleague.web.app"><strong>Buka Aplikasi Live (skema-techleague.web.app)</strong></a>
    &nbsp;·&nbsp;
    <a href="./docs/PANDUAN_JURI.md">Panduan Uji Juri (5 Menit)</a>
    &nbsp;·&nbsp;
    <a href="./docs/ARSITEKTUR.md">Arsitektur Sistem</a>
    &nbsp;·&nbsp;
    <a href="./docs/DEKLARASI_AI_LIBRARY.md">Deklarasi AI &amp; Library</a>
  </p>
</div>

---

## Ringkasan Proyek

**Skema** adalah ruang kerja **Agen AI Papan Tulis Visual (*Living Whiteboard Agent*)** berbahasa Indonesia penuh yang mengubah satu instruksi singkat, foto buku paket/soal, atau dokumen referensi menjadi **diagram vektor interaktif (Excalidraw)**, **kartu rumus KaTeX**, **pin penanda foto**, **narasi suara Bahasa Indonesia**, **video pembelajaran MP4 (`16:9` & `9:16`)**, **lembar kerja cetak A4 (Mode Ringkasan & Mode Kuis Isian Kosong)**, **tautan putar ulang QR + Kuis Kelas Live**, serta **sinkronisasi Papan Pintar (`/screen`) & Remote HP (`/remote`)**.

Berbeda dari antarmuka percakapan teks biasa, Skema menerapkan arsitektur **Agen AI yang Transparan dengan 3 Gerbang Kendali Manusia (*Human-in-the-Loop*)**: agen selalu menyusun rencana terstruktur dan meminta persetujuan manusia sebelum menggambar atau memublikasikan tautan eksternal, mencatat seluruh eksekusi 8 tool nyata secara langsung pada Panel Inspektor, dan dapat dihentikan atau diarahkan ulang di tengah proses.

---

## Identitas Tim Peserta

<table>
  <tr>
    <td width="88" align="center" valign="middle">
      <img src="./public/logos/ukit-official.png" alt="Logo Resmi Universitas Kristen Indonesia Tomohon" width="64" />
    </td>
    <td valign="middle">
      <strong>Institusi:</strong> Universitas Kristen Indonesia Tomohon (UKIT)<br />
      <strong>Cabang Lomba:</strong> Software Development — Tech League GDGoC IPB<br />
      <strong>Aplikasi Aktif:</strong> <a href="https://skema-techleague.web.app">https://skema-techleague.web.app</a> (aktif penuh untuk pengujian juri hingga 19 Januari 2027)
    </td>
  </tr>
</table>

| No | Nama | Peran | Institusi | Status |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **Art Rotinsulu** | Ketua Tim & Software Engineer | Universitas Kristen Indonesia Tomohon | Aktif |
| — | *Slot Anggota Berikutnya* | *Siap ditambahkan lewat [`src/data/team.ts`](./src/data/team.ts)* | Universitas Kristen Indonesia Tomohon | Terbuka |

> **Penambahan Anggota Tim:** Tata letak grid tim pada halaman utama otomatis menyeimbangkan 1 hingga 4 kartu anggota. Lihat [`CONTRIBUTING.md`](./CONTRIBUTING.md) untuk langkah cepat menambahkan anggota baru dan foto potret `4:5` di `public/team/`.

---

## Analisis Masalah dalam Ekonomi Digital Indonesia

Di sektor pendidikan dan ekonomi kreatif digital Indonesia, **guru sekolah, pengelola bimbingan belajar (bimbel), dosen/mahasiswa, serta kreator edukasi UMKM** menghadapi kesenjangan produktivitas visual:

1. **Beban Produksi Materi Multi-Format:** Menjelaskan satu konsep (misalnya anatomi daun, integral kalkulus, atau alur pembayaran QRIS UMKM) menuntut waktu 2–4 jam jika harus dibuat terpisah menjadi slide papan tulis, video pendek vertikal `9:16` (Reels/Shorts/TikTok), lembar kerja cetak A4 untuk kelas, dan kuis evaluasi.
2. **Keterbatasan Chatbot Teks Biasa:** Tanggapan berupa dinding teks panjang sulit dipahami siswa secara spasial, sering memotong sintaks rumus matematika, dan tidak menghasilkan artefak siap pakai untuk kelas maupun distribusi digital.
3. **Risiko Otomasi Tanpa Kendali Manusia:** AI yang langsung mengeksekusi atau menerbitkan materi tanpa tinjauan rentan menghasilkan kesalahan konsep, penandaan foto meleset, atau kebocoran data kelas.

**Solusi Skema:** Satu papan kerja kolaboratif tempat agen AI bertindak sebagai asisten pelaksana yang **merencanakan**, **meminta persetujuan manusia**, **menggambar & menuturkan secara bertahap**, lalu **mengekspor seluruh artefak ekonomi digital** langsung dari satu sumber kebenaran (*single source of truth*).

---

## Pembuktian 4 Kriteria Wajib Agen AI & Human-in-the-Loop (HITL)

```mermaid
flowchart LR
    U["Instruksi / Foto / Suara Manusia"] --> P["1. Dekomposisi Rencana\n(3–5 Sub-Tugas & Daftar Tool)"]
    P --> G1{"GERBANG HITL #1\nPersetujuan Rencana"}
    G1 -- "Ubah / Batal" --> U
    G1 -- "Setujui & Jalankan" --> E["2. Eksekusi Tool Nyata\n(Kanvas, Visual, Pin, Suara ID)"]
    E --> I["Inspektor Aktivitas Agen\n(Log Real-Time, Status, ms)"]
    E -. "Tombol Hentikan / Esc / Alat Tulis" .-> G3["GERBANG HITL #3\nInterupsi & Arahkan Ulang"]
    G3 --> U
    E --> A["Artefak Multi-Format\n(MP4 9:16, PDF A4, SVG/PNG)"]
    E --> G2{"GERBANG HITL #2\nOtorisasi Publikasi Eksternal"}
    G2 -- "Batal" --> E
    G2 -- "Konfirmasi & Publikasikan" --> PUB["Tautan QR /r/:id · Kuis Live · Smartboard /screen"]
```

### 1. Melampaui Generasi Teks (*Beyond Text*)
Skema tidak berhenti pada jawaban paragraf. Setiap giliran agen menghasilkan graf semantik deterministik yang dirender menjadi:
- Kanvas vektor **Excalidraw** yang bisa diseret, disunting teksnya, dan dicoret ulang oleh pengguna.
- Kartu persamaan matematika **KaTeX** beresolusi tinggi beserta lingkaran penekanan organik yang presisi di badan persamaan.
- Penambatan **pin foto** dengan garis penunjuk (*leader lines*) bebas bentrok.
- **Narasi suara Bahasa Indonesia** tersinkron dengan kursor hidup `Skema` (*BeatPacer*) dan normalisasi ucapan matematika (`dikali`, `per`, `kuadrat`, `sama dengan`).
- **Video MP4 (`16:9` & `9:16`)**, **Lembar Kerja PDF A4** (Ringkasan & Kuis Isian Kosong + Kunci Jawaban), **SVG/PNG 2x**, **Mermaid**, dan **Markdown**.

### 2. Eksekusi Aksi Nyata (*Tool Calling* Terverifikasi — 8 Tool)
Seluruh pemanggilan tool direkam secara langsung pada tombol pill **`Aktivitas Agen · N tool`** lengkap dengan ringkasan argumen, status (`Menunggu Persetujuan` → `Berjalan` → `Selesai` / `Dibatalkan Manusia`), penanda **`Disetujui Manusia`**, dan durasi eksekusi (`ms`):

| No | Nama Tool | Kategori Aksi | Gerbang Kendali | Deskripsi Fungsi Nyata |
| :---: | :--- | :--- | :---: | :--- |
| 1 | `rencanakan_pelajaran` | Perencanaan | Gerbang #1 | Memecah instruksi tingkat tinggi menjadi 3–5 sub-tugas terstruktur sebelum eksekusi |
| 2 | `lukis_visual` | Generasi Visual | Gerbang #1 | Membuat ilustrasi pendukung terverifikasi via backend Cloud Functions |
| 3 | `petakan_pin_foto` | Analisis Spasial | Gerbang #1 | Menambatkan pin penanda akurat pada struktur penting foto/ilustrasi |
| 4 | `gambar_kanvas` | Manipulasi Kanvas | Gerbang #1 | Menulis simpul, panah, kelompok, rumus KaTeX, dan penekanan pada Excalidraw |
| 5 | `sintesis_suara_id` | Audio Narasi | Gerbang #1 | Menghasilkan dan memutar narasi suara Bahasa Indonesia per langkah |
| 6 | `publikasi_tautan_qr` | Publikasi Eksternal | Gerbang #2 | Menerbitkan cuplikan papan beku + aset inline ke `/r/:shareId` & kode QR |
| 7 | `mulai_kuis_kelas` | Sesi Kelas Live | Gerbang #2 | Membuka sesi Kuis Kelas Live dengan agregat anonim waktu nyata |
| 8 | `kirim_ke_smartboard` | Layar Kelas | Gerbang #2 | Menghubungkan dan mengirim papan ke layar Smartboard (`/screen`) |

### 3. Perencanaan & Dekomposisi Tugas
Sebelum menyentuh kanvas, `agentOrchestrator.ts` memecah instruksi menjadi daftar sub-tugas berurutan (3–5 langkah) yang terikat langsung pada tool target, memungkinkan pengguna menyalakan/mematikan langkah individual.

### 4. Tiga Gerbang Kendali Manusia (*Human-in-the-Loop*)
1. **Gerbang #1 — Persetujuan Rencana (`HitlPlanGateCard`):** Eksekusi berhenti otomatis sebelum menggambar; pengguna meninjau sub-tugas, mengatur opsi lukisan visual & suara, lalu memilih `Setujui & Jalankan Agen`, `Ubah Instruksi`, atau `Batalkan`.
2. **Gerbang #2 — Otorisasi Aksi Eksternal (`HitlExternalAuthModal`):** Sebelum menerbitkan Tautan QR publik (`/r/:shareId`), memulai Kuis Kelas Live, atau mendorong papan ke Smartboard (`/screen`), sistem menampilkan ringkasan data publik yang diterbitkan dan menunggu konfirmasi eksplisit.
3. **Gerbang #3 — Interupsi Tengah Proses:** Tombol `Hentikan`, pintasan `Esc`, pengiriman instruksi sela, atau coretan langsung memakai alat `Tulis` langsung menghentikan streaming & narasi suara secara aman tanpa kehilangan elemen yang sudah tergambar.

---

## Panduan Pengujian Mandiri Juri (5 Menit)

Dewan juri dapat langsung menguji seluruh kapabilitas tanpa registrasi rumit melalui **[https://skema-techleague.web.app](https://skema-techleague.web.app)**:

1. **Tinjau Beranda Lomba (`/`):** Uji simulasi interaktif mini Gerbang HITL #1 di beranda, tinjau 4 pilar agen AI, artefak ekonomi digital, serta kartu identitas tim (**Art Rotinsulu — Universitas Kristen Indonesia Tomohon**).
2. **Masuk 1-Klik (`/masuk`):** Klik **`Masuk Mode Juri (1-Klik)`** untuk langsung membuka ruang kerja berisi **3 papan contoh siap uji**:
   - *Anatomi Penampang Daun (Foto + Pin)* — uji pin foto, `Uji Ingatan`, dan ekspor MP4 `9:16`.
   - *Integral Tentu & Rumus KaTeX* — uji ketajaman rumus KaTeX, penekanan lingkaran merah di badan persamaan, dan suara TTS Bahasa Indonesia.
   - *Arsitektur Pembayaran QRIS UMKM Idempoten* — uji diagram sistem ekonomi digital, ekspor PDF A4 Mode Kuis Isian Kosong, dan Mermaid.
3. **Uji 3 Gerbang HITL & Inspektor Tool:** Ketik instruksi baru di panel kanan → verifikasi agen berhenti di **Gerbang #1** → klik **`Setujui & Jalankan Agen`** → buka pill **`Aktivitas Agen · N tool`** untuk melihat log & durasi (`ms`) → uji tombol **`Hentikan`** (**Gerbang #3**) dan modal **`Bagikan QR` / `Smartboard`** (**Gerbang #2**).
4. **Uji Ekspor & Mode Kelas:** Klik **`Video MP4`** (`16:9` / `9:16`), **`PDF A4`** (Mode Ringkasan & Mode Kuis Isian Kosong), serta buka **`/screen`** (Smartboard) dan **`/remote`** (Remote HP).

Panduan langkah-demi-langkah lengkap tersedia di [`docs/PANDUAN_JURI.md`](./docs/PANDUAN_JURI.md).

---

## Struktur Direktori

```text
skema-techleague/
├── public/
│   ├── demos/                     # Aset foto contoh siap uji (penampang daun)
│   ├── icons/                     # Ikon PWA & aplikasi
│   ├── logos/
│   │   └── ukit-official.png      # Logo resmi Universitas Kristen Indonesia Tomohon
│   ├── team/
│   │   └── art-rotinsulu-placeholder.svg  # Frame foto editorial 4:5 (siap diganti foto asli)
│   ├── favicon.svg
│   ├── skema-logo.svg
│   └── skema-logo-dark.svg
├── src/
│   ├── data/
│   │   ├── team.ts                # Data tim peserta (mudah ditambah 1–4 anggota)
│   │   └── competitionExamples.ts # 3 papan contoh siap uji khusus juri
│   ├── features/
│   │   ├── agent/                 # Orkestrator Agen AI, 3 Gerbang HITL, Inspektor Tool
│   │   ├── canvas/                # Adaptor Excalidraw, KaTeX SVG, Kursor Hidup, Kamera
│   │   ├── compositor/            # Mesin render Video MP4 16:9 & 9:16 (2-pass raster)
│   │   ├── home/                  # Homescreen khusus Tech League GDGoC IPB & seksi tim
│   │   ├── pdf/                   # Generator Lembar Kerja Cetak A4 & Kunci Jawaban
│   │   ├── replay/                # Pemutar Putar Ulang Publik (/r/:shareId) & Kuis Live
│   │   └── smartboard/            # Mode Papan Pintar (/screen) & Remote HP (/remote)
│   ├── components/
│   │   ├── shared/                # Logo, ikon mode, komponen QR SVG
│   │   └── workspace/             # Top bar, rail kiri, panel narasi, bottom sheet mobile
│   ├── lib/
│   │   ├── audio/                 # Mesin TTS Bahasa Indonesia & perekam suara
│   │   ├── boards/                # Penyimpanan papan lokal/Firestore & kompresi adegan
│   │   ├── dsl/                   # Skema graf semantik, BeatPacer, NDJSON, eksportir
│   │   ├── layout/                # Mesin tata letak deterministik ELK.js & pengukuran teks
│   │   ├── modes/                 # Preset 7 mode pembelajaran Bahasa Indonesia
│   │   ├── firebase.ts            # Koneksi Web SDK ke proyek Firebase getskema
│   │   ├── skemaApi.ts            # Klien Cloud Functions terpusat (asia-southeast1)
│   │   └── latexSanitizer.ts      # Pembersih LaTeX & normalisasi ucapan matematika ID
│   └── pages/                     # Halaman Masuk (/masuk) & Ruang Kerja (/app, /board/:id)
├── docs/
│   ├── ARSITEKTUR.md              # Dokumentasi arsitektur teknis & diagram Mermaid
│   ├── DEKLARASI_AI_LIBRARY.md    # Deklarasi penggunaan AI & pustaka open-source
│   ├── PANDUAN_JURI.md            # Checklist uji cepat 5 menit untuk juri
│   └── screenshots/               # Slot tangkapan layar aplikasi
├── firebase.json                  # Konfigurasi Firebase Hosting terisolasi (target: techleague)
├── .env.example                   # Contoh variabel lingkungan bersih (tanpa rahasia)
├── CONTRIBUTING.md                # Panduan menambah anggota tim & kontribusi
└── LICENSE                        # Lisensi MIT
```

---

## Menjalankan Proyek Secara Lokal

### Prasyarat
- **Node.js** `>= 20`
- **pnpm** `>= 9`

### Langkah Instalasi

```bash
# 1. Kloning repositori
git clone https://github.com/aditzeb/skema-techleague.git
cd skema-techleague

# 2. Pasang dependensi
pnpm install

# 3. Salin templat variabel lingkungan
cp .env.example .env.local
# Isi VITE_FIREBASE_* (dan opsional VITE_JUDGE_DEMO_EMAIL / VITE_JUDGE_DEMO_PASSWORD) di .env.local

# 4. Jalankan server pengembangan lokal
pnpm run dev

# 5. Verifikasi tipe TypeScript dan build produksi
pnpm run typecheck
pnpm run build
```

> **Keamanan Kredensial:** Berkas `.env.local` diblokir otomatis oleh `.gitignore` dan tidak pernah disertakan dalam repositori publik. Jika variabel `VITE_JUDGE_DEMO_EMAIL` dan `VITE_JUDGE_DEMO_PASSWORD` tidak diisi saat build, tombol **Masuk Mode Juri (1-Klik)** otomatis berjalan pada **Mode Juri Lokal** lengkap dengan 3 papan contoh, simulasi Gerbang HITL #1–#3, Inspektor Tool, narasi suara Bahasa Indonesia, ekspor MP4 & PDF A4, serta tombol **Masuk dengan Google** untuk mengakses Cloud Functions langsung.

---

## Dokumentasi Terkait

- [`docs/ARSITEKTUR.md`](./docs/ARSITEKTUR.md) — Arsitektur frontend, Orkestrator Agen AI, State Machine 3 Gerbang HITL, sinkronisasi Excalidraw/KaTeX/TTS/Compositor, dan isolasi Hosting.
- [`docs/DEKLARASI_AI_LIBRARY.md`](./docs/DEKLARASI_AI_LIBRARY.md) — Daftar pustaka *open-source* dan transparansi penggunaan AI.
- [`docs/PANDUAN_JURI.md`](./docs/PANDUAN_JURI.md) — Checklist pengujian terstruktur 5 menit bagi juri.
- [`docs/screenshots/README.md`](./docs/screenshots/README.md) — Daftar 5 tangkapan layar utama yang didokumentasikan.
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — Panduan menambah anggota tim pada `src/data/team.ts`.

---

## Lisensi

Proyek ini dirilis di bawah **[Lisensi MIT](./LICENSE)** — © 2026 Art Rotinsulu · Universitas Kristen Indonesia Tomohon.
