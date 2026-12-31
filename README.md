<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/skema-header-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./docs/assets/skema-header-light.svg" />
    <img src="./docs/assets/skema-header-light.svg" alt="Skema — Edisi Tech League GDGoC IPB" width="540" />
  </picture>

  <p>
    <strong>Ketik topiknya. Biar AI yang gambar dan jelaskan — tetap dengan kendali penuh manusia.</strong>
  </p>

  <p>
    <a href="https://skema-techleague.web.app"><img src="https://img.shields.io/badge/Live_App-skema--techleague.web.app-2563EB?style=flat-square" alt="Live App" /></a>
    <img src="https://img.shields.io/badge/Tech_League-GDGoC_IPB-0F172A?style=flat-square" alt="Tech League GDGoC IPB" />
    <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/React_19_+_Vite_8-111827?style=flat-square&logo=react&logoColor=61DAFB" alt="React + Vite" />
    <img src="https://img.shields.io/badge/Excalidraw-Canvas-6965DB?style=flat-square" alt="Excalidraw" />
    <img src="https://img.shields.io/badge/KaTeX-Math-15803D?style=flat-square" alt="KaTeX" />
    <img src="https://img.shields.io/badge/Firebase-Hosting-DD2C00?style=flat-square&logo=firebase&logoColor=white" alt="Firebase Hosting" />
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-475569?style=flat-square" alt="MIT License" /></a>
  </p>

  <p>
    <a href="https://skema-techleague.web.app"><strong>Coba Aplikasi Live</strong></a>
    &nbsp;·&nbsp;
    <a href="#galeri-fitur-utama">Demo &amp; Tangkapan Layar</a>
    &nbsp;·&nbsp;
    <a href="#arsitektur-agen-ai--3-gerbang-hitl">Arsitektur &amp; HITL</a>
    &nbsp;·&nbsp;
    <a href="#panduan-uji-cepat-untuk-dewan-juri-5-menit">Panduan Juri</a>
    &nbsp;·&nbsp;
    <a href="#cara-menjalankan-di-komputer-lokal">Instalasi Lokal</a>
  </p>
</div>

<p align="center">
  <img src="./docs/screenshots/01-beranda-hero.png" alt="Beranda Skema dengan kotak input langsung di Hero dan demo izin AI" width="100%" />
</p>

---

## Ringkasan Masalah & Perbandingan Langsung

Guru, pengelola bimbel, mahasiswa, dan kreator edukasi di Indonesia masih harus berpindah antar empat alat terpisah untuk membuat materi visual, merekam video penjelasan, menyusun lembar soal cetak, dan mengadakan kuis kelas. Chatbot AI konvensional memang cepat, tetapi hanya menghasilkan dinding teks pasif dan sering berjalan sendiri tanpa memberi kendali di tangan pengajar. **Skema** menyatukan semuanya dalam satu papan tulis AI berbahasa Indonesia yang menyusun rencana lebih dulu, meminta persetujuan manusia di setiap tahap kritis, lalu mengekspor langsung ke video MP4, PDF A4, QR kelas, dan Smartboard.

| Aspek Penilaian | Chatbot AI Biasa | Skema (Tech League Edition) |
| :--- | :--- | :--- |
| **Output Utama** | Paragraf teks statis | Kanvas Excalidraw interaktif, foto berpin, rumus KaTeX, audio ID, MP4, & PDF A4 |
| **Kendali Manusia (HITL)** | Tidak ada gerbang izin | **3 Gerbang HITL:** Izin Rencana (#1), Izin Publikasi (#2), & Interupsi Seketika (#3) |
| **Tool Calling** | Tertutup / tidak transparan | **8 Tool Nyata** tercatat live lengkap dengan status, persetujuan, & latensi (`ms`) |
| **Penggunaan di Kelas** | Copy-paste manual ke slide | **Link QR Tanpa Login** (`/r/:id`), Kuis Kelas Live, serta **Smartboard + Remote HP** |
| **Hasil Siap Cetak & Upload** | Harus dibuat ulang manual | **Video MP4 (`16:9` & `9:16`)** dan **PDF A4 Mode Kuis Kosong + Kunci Jawaban** 1-klik |

---

## Galeri Fitur Utama

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="./docs/screenshots/01-beranda-hero.png" alt="Beranda Hero Langsung Ketik" width="100%" />
      <p align="center"><strong>1. Hero Langsung Ketik &amp; Demo Izin AI</strong><br /><sub>Ketik topik langsung di beranda, otomatis masuk ke papan baru di Gerbang HITL #1.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="./docs/screenshots/02-ruang-kerja-hitl.png" alt="Gerbang Persetujuan Rencana HITL #1" width="100%" />
      <p align="center"><strong>2. Gerbang Izin Rencana (HITL #1)</strong><br /><sub>AI memecah tugas jadi langkah centang dan berhenti sebelum menggambar satu garis pun.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="./docs/screenshots/03-kanvas-foto-dan-katex.png" alt="Kanvas KaTeX & Inspektor Tool Calling" width="100%" />
      <p align="center"><strong>3. Kanvas Visual, KaTeX &amp; Inspektor Tool</strong><br /><sub>Rumus tajam dengan sorotan presisi plus log real-time 8 fitur AI dan durasinya (ms).</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="./docs/screenshots/04-replay-qr-dan-ekspor.png" alt="Ekspor PDF A4 Kuis Kosong & QR" width="100%" />
      <p align="center"><strong>4. Ekspor PDF A4 Kuis Kosong &amp; MP4</strong><br /><sub>Lembar kerja siap cetak lengkap dengan kolom identitas, kode QR, dan Kunci Jawaban.</sub></p>
    </td>
  </tr>
</table>

---

## Arsitektur Agen AI & 3 Gerbang HITL

```mermaid
flowchart TD
    U["Input Pengguna<br/>(Teks / Foto Buku / Suara)"] --> P["Rencana AI<br/>(3–5 sub-tugas terstruktur)"]
    P --> G1{"IZIN #1 · HITL<br/>Setujui Rencana?"}
    G1 -- "Ubah / Batal" --> U
    G1 -- "Setujui & Jalankan" --> E["Eksekusi Tool Nyata<br/>(Kanvas · Visual · Pin · Suara ID)"]
    E -. "Hentikan / Esc / Pena" .-> G3["IZIN #3 · HITL<br/>Interupsi Seketika"]
    G3 --> U
    E --> L["Ekspor Lokal<br/>(Video MP4 · PDF A4 · PNG/SVG)"]
    E --> G2{"IZIN #2 · HITL<br/>Otorisasi Publikasi?"}
    G2 -- "Batal" --> E
    G2 -- "Konfirmasi" --> PUB["Publikasi Eksternal<br/>(Link QR · Kuis Live · Smartboard)"]
```

### Spesifikasi 8 Tool Nyata (`Tool Calling`)

| No | Nama Fitur | Kode Tool | Gerbang Izin | Input → Output |
| :---: | :--- | :--- | :---: | :--- |
| 1 | **Buat Rencana Belajar** | `rencanakan_pelajaran` | Izin #1 | Topik / foto → 3–5 sub-tugas centang di Kartu Rencana |
| 2 | **Lukis Gambar Edukasi** | `lukis_visual` | Izin #1 | Prompt visual → Ilustrasi bersih tanpa teks bawaan di kanvas |
| 3 | **Pasang Pin di Foto** | `petakan_pin_foto` | Izin #1 | Foto unggahan → Koordinat pin + kartu keterangan terhubung |
| 4 | **Gambar di Papan Tulis** | `gambar_kanvas` | Izin #1 | Stream NDJSON → Elemen Excalidraw, rumus KaTeX & sorotan |
| 5 | **Bacakan Suara Indonesia** | `sintesis_suara_id` | Izin #1 | Teks + rumus → Audio `id-ID` sinkron gerak kursor & kamera |
| 6 | **Bagikan Link & QR** | `publikasi_tautan_qr` | Izin #2 | Snapshot papan → URL baca-saja `/r/:shareId` + QR vektor |
| 7 | **Mulai Kuis Kelas** | `mulai_kuis_kelas` | Izin #2 | Soal papan → Sesi kuis live tanpa login & rekap skor guru |
| 8 | **Tampilkan di Smartboard** | `kirim_ke_smartboard` | Izin #2 | Kode 6 huruf → Papan proyektor (`/screen`) + kontrol `/remote` |

---

## Sorotan Rekayasa Teknis (*Engineering Highlights*)

1. **Orkestrator Agen & Jejak Tool (*Trace*) (`src/features/agent/`):**
   Setiap permintaan melewati state machine HITL (`awaiting_plan_approval → executing → awaiting_external_auth / interrupted / completed`). Seluruh panggilan tool dicatat secara real-time di Panel Inspektor lengkap dengan status (`Menunggu Persetujuan`, `Berjalan`, `Selesai`, `Dibatalkan Manusia`), lencana `Disetujui Pengguna`, dan durasi eksekusi (`ms`).
2. **Normalisasi Matematika-ke-Suara Indonesia & `latexSanitizer` (`src/lib/math/`):**
   Token LaTeX rusak dari streaming diperbaiki otomatis (`\times`, `\frac`, `\cdots`, `\underbrace`) sebelum dirender KaTeX, sementara `mathToSpokenText` mengonversi rumus menjadi frasa lisan Bahasa Indonesia (*"satu per dua dikali m dikali v kuadrat"*) agar TTS tidak memotong atau melompati simbol.
3. **Kompositor Video MP4 2-Pass di Browser (`src/features/compositor/`):**
   Merender video `16:9` dan `9:16` langsung di browser memakai WebCodecs + `mp4-muxer` dalam 2 pass (bentuk latar lalu teks terikat `containerId`) sehingga tidak pernah muncul kotak kosong tanpa teks, dengan kamera zoom presisi per pin pada format vertikal `9:16`.
4. **Generator PDF A4 Client-Side + Mode Kuis Kosong (`src/features/pdf/`):**
   Mengonversi papan langsung di browser menjadi PDF ISO A4 hemat tinta (bebas beban server) dalam pilihan **Ringkasan Belajar** atau **Mode Kuis Isian Kosong** lengkap dengan kolom Nama/Kelas/Tanggal, kode QR vektor, dan **Kunci Jawaban Halaman 2**.
5. **Isolasi Hosting `techleague` + Reuse Backend `getskema` (`firebase.json`):**
   Repositori ini hanya men-deploy target `hosting:techleague` (`skema-techleague.web.app`) tanpa folder `functions/` dan tanpa menyentuh database produksi. Endpoint gambar replay (`/api/replay-asset/**`) diteruskan same-origin lewat `hosting.rewrites` agar aset terbuka 100% di jendela Incognito tanpa login.

---

## Struktur Folder & Kontrak Endpoint

```text
skema-techleague/
├── public/
│   ├── demos/                # Foto sampel (daun hijau & anatomi)
│   ├── logos/                # Logo resmi Universitas Klabat (UNKLAB) & UKIT
│   └── team/                 # Foto profil resmi anggota Tim CAG
├── src/
│   ├── data/                 # Data tim (team.ts) & 3 papan contoh siap uji
│   ├── features/
│   │   ├── agent/            # Orkestrator AI, state machine HITL & Inspektor Tool
│   │   ├── canvas/           # Adapter Excalidraw, kursor hidup, kamera & upload foto
│   │   ├── compositor/       # Render video MP4 2-pass (16:9 & 9:16) di browser
│   │   ├── home/             # Beranda khusus Tech League dengan Hero langsung ketik
│   │   ├── pdf/              # Generator PDF A4 (Ringkasan & Mode Kuis Kosong)
│   │   ├── replay/           # Modal QR & halaman putar ulang tanpa login (/r/:id)
│   │   └── smartboard/       # Layar proyektor (/screen) & remote HP (/remote)
│   ├── lib/                  # Firebase SDK, klien skemaApi, KaTeX sanitizer & TTS
│   └── pages/                # Rute aplikasi (/, /masuk, /app, /r/:id, /screen, /remote)
├── docs/
│   ├── assets/               # Logo SVG adaptif Dark/Light Mode GitHub
│   ├── screenshots/          # 4 tangkapan layar asli resolusi 1440×900
│   ├── ARSITEKTUR.md         # Sequence diagram, keamanan & penanganan galat
│   ├── PANDUAN_JURI.md       # Checklist pengujian 5 menit per rubrik lomba
│   └── DEKLARASI_AI_LIBRARY.md
├── firebase.json             # Konfigurasi hosting-only (target: techleague)
└── .env.example              # Templat variabel lingkungan bersih (tanpa secret)
```

### Endpoint & Layanan Terhubung (`getskema` · `asia-southeast1`)

| Jalur / Fungsi | Mekanisme | Kegunaan |
| :--- | :--- | :--- |
| `/api/geo` → `geo` | Hosting Rewrite (same-origin) | Deteksi wilayah & preferensi regional |
| `/api/replay-asset/**` → `replayAsset` | Hosting Rewrite (same-origin) | Hidrasi aset gambar papan publik `/r/:shareId` bebas CORS |
| `/api/org-logo/**` → `orgLogo` | Hosting Rewrite (same-origin) | Penyajian aset logo organisasi |
| `streamBoardTurn` | Cloud Function Callable | Streaming langkah kanvas NDJSON & penjelasan Bahasa Indonesia |
| `generateBoardVisual` | Cloud Function Callable | Generasi ilustrasi bersih & pemetaan pin visual |
| `synthesizeSpeech`, `transcribeVoicePrompt` | Cloud Function Callable | Suara TTS Bahasa Indonesia & transkrip mikrofon |
| `publishBoardReplay`, `manageQuizSession` | Cloud Function Callable | Publikasi link QR `/r/:shareId` & sesi Kuis Kelas Live |
| `createDisplaySession`, `claimDisplaySession`, `sendDisplayCommand` | Cloud Function Callable | Pairing kode 6 huruf Smartboard (`/screen`) & Remote HP (`/remote`) |

---

## Panduan Uji Cepat untuk Dewan Juri (5 Menit)

1. **Ketik Langsung di Beranda (`/`):** Buka [skema-techleague.web.app](https://skema-techleague.web.app), ketik pertanyaan atau klik chip **`Rumus energi kinetik`** lalu tekan **`Jelaskan →`**. Aplikasi otomatis mengaktifkan Mode Juri, membuka papan baru, dan berhenti di **Gerbang Izin #1**.
2. **Uji HITL #1, Tool Calling & KaTeX:** Coba rumus `E = 1/2 x m x v^2` (contoh benda 2 kg bergerak 3 m/s), klik **`Setujui & Jalankan`**, lalu buka tombol **`Aktivitas Agen`** untuk melihat log fitur AI, status `Disetujui Pengguna`, dan durasi (`ms`). Tekan **`Hentikan`** kapan saja untuk menguji **HITL #3**.
3. **Cek 3 Papan Contoh & Ekspor:** Di bilah kiri tersedia **Anatomi Daun (Foto Berpin)**, **Turunan & Perkalian KaTeX**, dan **Alur Pembayaran QRIS UMKM**. Klik **`Ekspor → Video MP4`** (`9:16` / `16:9`) dan **`Ekspor → Lembar Kerja Cetak A4 (PDF)`** (**Mode Kuis Isian Kosong** + Kunci Jawaban Halaman 2).
4. **Uji HITL #2, Link QR Incognito & Smartboard:** Klik **`Bagikan QR`** → konfirmasi di **Modal Izin Publikasi (#2)** → buka tautan `/r/:shareId` di jendela **Incognito tanpa login** untuk memastikan foto, pin, `Uji Ingatan`, dan Kuis Kelas berjalan utuh. Uji juga [skema-techleague.web.app/screen](https://skema-techleague.web.app/screen).

Checklist penilaian lengkap tersedia di [`docs/PANDUAN_JURI.md`](./docs/PANDUAN_JURI.md).

---

## Tim Pengembang — Tim CAG

<table>
  <tr>
    <td width="144" align="center" valign="middle">
      <img src="./public/logos/unklab-official.png" alt="Logo Resmi Universitas Klabat" width="54" />
      &nbsp;&nbsp;
      <img src="./public/logos/ukit-official.png" alt="Logo Resmi Universitas Kristen Indonesia Tomohon" width="54" />
    </td>
    <td valign="middle">
      <strong>Tim CAG — Kolaborasi Universitas Klabat &amp; Universitas Kristen Indonesia Tomohon</strong><br />
      Cabang <em>Software Development</em> · Tech League GDGoC IPB<br />
      Live App: <a href="https://skema-techleague.web.app">skema-techleague.web.app</a>
    </td>
  </tr>
</table>

| Nama | Peran | Program Studi &amp; NIM | Kampus | Profil |
| :--- | :--- | :--- | :--- | :---: |
| **Grantly Antonio Edward Sorongan** | Fullstack Developer &amp; Team Lead | `Informatika` (`105022310044`) | **Universitas Klabat** | [LinkedIn](https://www.linkedin.com/in/grantly-antonio-edward-sorongan-87109b349/) |
| **Cintami Kirana Samsini** | UI/UX Designer | `Informatika` (`105022310002`) | **Universitas Klabat** | [LinkedIn](https://www.linkedin.com/in/cintami-kirana-samsini-9909a2251/) |
| **Art Abraham Rotinsulu** | Product Owner &amp; Business Analyst | `Manajemen` (`2608015007`) | **Universitas Kristen Indonesia Tomohon** | [LinkedIn](https://www.linkedin.com/in/artrotinsulu/) |

**Advisor:** **Ananda Aditya** — [LinkedIn](https://www.linkedin.com/in/aditzeb/)

---

## Cara Menjalankan di Komputer Lokal

Prasyarat: **Node.js `>= 20`** dan **pnpm `>= 9`**.

```bash
# 1. Clone repositori
git clone https://github.com/aditzeb/skema-techleague.git
cd skema-techleague

# 2. Pasang dependensi
pnpm install

# 3. Salin templat variabel lingkungan (file .env.local diabaikan oleh Git)
cp .env.example .env.local

# 4. Jalankan server pengembangan lokal
pnpm dev

# 5. Verifikasi TypeScript & build produksi
npx tsc --noEmit
pnpm run build
```

---

## Dokumentasi Lengkap

- [`docs/ARSITEKTUR.md`](./docs/ARSITEKTUR.md) — Sequence diagram lengkap, keamanan repositori publik, dan strategi penanganan galat.
- [`docs/PANDUAN_JURI.md`](./docs/PANDUAN_JURI.md) — Checklist uji 5 menit per rubrik penjurian.
- [`docs/DEKLARASI_AI_LIBRARY.md`](./docs/DEKLARASI_AI_LIBRARY.md) — Daftar pustaka open-source & deklarasi transparan penggunaan AI.
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — Panduan kontribusi & pembaruan profil Tim CAG.
- [`LICENSE`](./LICENSE) — Lisensi MIT © 2026 Tim CAG · Universitas Klabat & Universitas Kristen Indonesia Tomohon.
