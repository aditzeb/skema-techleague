# Arsitektur Teknis — Skema Edisi Tech League GDGoC IPB

Dokumen ini menjelaskan rancangan arsitektur frontend, lapisan **Orkestrator Agen AI & 3 Gerbang Human-in-the-Loop (HITL)**, mesin sinkronisasi kanvas (*Excalidraw + ELK.js + KaTeX + TTS Indonesia + Video Compositor + PDF A4*), serta isolasi infrastruktur **Firebase Hosting** (`target: techleague`) yang memakai ulang backend produksi `getskema` (`asia-southeast1`) secara aman.

---

## 1. Gambaran Umum Arsitektur Sistem

Skema Edisi Tech League dibangun sebagai aplikasi *Single-Page Application* (SPA) modern berbasis **React 19 + TypeScript + Vite 8 + Tailwind CSS v4** yang terisolasi sepenuhnya pada sisi klien dan di-deploy pada situs Firebase Hosting khusus lomba (`https://skema-techleague.web.app`).

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (skema-techleague.web.app)"]
        UI["Antarmuka Swiss Minimalis\n(/ , /masuk , /app , /r/:id , /screen , /remote)"]
        ORCH["Orkestrator Agen AI\n(src/features/agent/agentOrchestrator.ts)"]
        HITL["State Machine 3 Gerbang HITL\n(Gerbang #1 Rencana · #2 Otorisasi Publik · #3 Interupsi)"]
        DSL["Graf Semantik Deterministik & BeatPacer\n(NDJSON -> SemanticGraphState -> ELK.js)"]
        CANVAS["Adaptor Excalidraw + KaTeX SVG +\nKursor Hidup + Penekanan Organik"]
        ART["Mesin Artefak Client-Side\n(MP4 Compositor 16:9 & 9:16 · PDF A4 · QR SVG)"]
    end

    subgraph Hosting["Firebase Hosting (target: techleague)"]
        STATIC["Aset Statis dist/\n(Cache-Control: no-cache di /index.html)"]
        REWRITE["Same-Origin Rewrites\n(/api/geo, /api/replay-asset/**, /api/org-logo/**)"]
    end

    subgraph Backend["Backend Produksi Terpakai Ulang (Proyek getskema · asia-southeast1)"]
        CF["Cloud Functions v2 (onCall & onRequest)\nstreamBoardTurn · generateBoardVisual · synthesizeSpeech\ntranscribeVoicePrompt · ingestSource · publishBoardReplay\ndisplaySessions · quizPulse"]
        AUTH["Firebase Authentication\n(Google Sign-In & Akun Demo Juri)"]
        FS["Cloud Firestore\n(boards, publicReplays, displaySessions, quizSessions)"]
        ST["Cloud Storage\n(aset visual terunggah & lukisan papan)"]
    end

    UI --> ORCH
    ORCH <--> HITL
    HITL --> DSL
    DSL --> CANVAS
    CANVAS --> ART
    UI --> STATIC
    ORCH --> CF
    UI --> REWRITE
    REWRITE --> CF
    UI --> AUTH
    UI --> FS
    CF --> FS
    CF --> ST
```

### Prinsip Isolasi Backend Produksi
- Repositori `skema-techleague` **tidak memuat folder `functions/`**, tidak mengubah aturan Firestore/Storage, dan berkas [`firebase.json`](../firebase.json) **hanya** mendefinisikan blok `"hosting"` dengan `"target": "techleague"`.
- Endpoint HTTP `onRequest` pada proyek `getskema` (`/api/geo`, `/api/replay-asset/**`, `/api/org-logo/**`) dipetakan melalui `hosting.rewrites` pada `region: "asia-southeast1"` sehingga berjalan *same-origin* di `skema-techleague.web.app` tanpa mengubah konfigurasi CORS produksi.
- Deployment dibatasi mutlak pada:
  ```bash
  firebase deploy --only hosting:techleague --project getskema
  ```

---

## 2. State Machine 3 Gerbang Human-in-the-Loop (HITL)

Inti penilaian *Agentic Era: Human-AI Collaboration* diwujudkan lewat state machine eksplisit pada `src/features/agent/agentTypes.ts` dan `src/features/agent/agentOrchestrator.ts`.

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> awaiting_plan_approval: Pengguna kirim instruksi / foto / suara\n(decomposePromptToPlan)
    awaiting_plan_approval --> idle: Pengguna pilih "Ubah Instruksi"
    awaiting_plan_approval --> cancelled: Pengguna pilih "Batalkan" (Gerbang #1)
    awaiting_plan_approval --> executing: Pengguna klik "Setujui & Jalankan Agen"
    executing --> interrupted: Tombol Hentikan / Esc / Coretan Alat Tulis\n(Gerbang #3)
    executing --> completed: BeatPacer tuntas & semua tool tercatat
    completed --> awaiting_external_auth: Klik Bagikan QR / Kuis Live / Smartboard
    idle --> awaiting_external_auth: Klik Bagikan QR / Kuis Live / Smartboard
    awaiting_external_auth --> cancelled: Pengguna pilih "Batal" (Gerbang #2)
    awaiting_external_auth --> completed: Pengguna klik "Konfirmasi & Publikasikan"
    interrupted --> idle: Siap menerima arah baru
    cancelled --> idle: Siap menerima instruksi baru
```

### Transparansi Tool Calling (`AgentActivityInspector`)
Setiap eksekusi yang melewati Gerbang #1 atau Gerbang #2 dicatat ke daftar `agentTraces` dengan atribut:
- `toolName`: salah satu dari 8 tool nyata (`rencanakan_pelajaran`, `lukis_visual`, `petakan_pin_foto`, `gambar_kanvas`, `sintesis_suara_id`, `publikasi_tautan_qr`, `mulai_kuis_kelas`, `kirim_ke_smartboard`).
- `argsSummary`: ringkasan parameter eksekusi yang terbaca manusia.
- `status`: `Menunggu Persetujuan` → `Berjalan` → `Selesai` / `Dibatalkan Manusia` / `Gagal`.
- `approvedByHuman`: indikator eksplisit bahwa langkah telah disahkan manusia.
- `durationMs`: pengukuran latensi presisi berbasis `performance.now()`.

---

## 3. Alur Sinkronisasi Kanvas, KaTeX, Kursor Hidup & TTS Indonesia

Agar papan terasa seperti tutor hidup (*Living Whiteboard*) dan tidak sekadar menumpahkan diagram sekaligus, Skema memakai pipeline **NDJSON → BeatPacer → ELK.js → Excalidraw**:

```mermaid
sequenceDiagram
    participant U as Manusia
    participant O as AgentOrchestrator
    participant B as BeatPacer
    participant E as ELK + ExcalidrawAdapter
    participant C as LiveCursor & Emphasis
    participant T as SkemaTtsEngine (id-ID)

    U->>O: Setujui Rencana (Gerbang HITL #1)
    O->>B: pushOps(NDJSON CanvasOp[])
    loop Setiap Langkah (Beat N)
        B->>E: Terapkan visualOps -> hitung tata letak ELK.js
        E-->>U: Render simpul, panah, KaTeX SVG, pin foto
        B->>C: Gerakkan kursor Skema & lukis lingkaran vermilion
        B->>T: Normalisasi rumus -> sintesis suara Bahasa Indonesia
        T-->>B: Selesai berbicara (prefetch Beat N+1 paralel)
    end
    Note over U,T: Kapan saja manusia menekan Hentikan / Esc / alat Tulis,\nBeatPacer.abort() + TtsEngine.stop() segera membekukan kanvas.
```

### Detail Rekayasa Kualitas (Fase 4)
1. **KaTeX & Pembersihan LaTeX (`src/lib/latexSanitizer.ts`, `src/features/canvas/mathSvg.ts`):**
   - Memulihkan escape LaTeX yang rusak dalam JSON (`\times`, `\frac`, `\cdots`, `\underbrace`), membersihkan judul polos (`\times` → `×`), dan merender persamaan menjadi SVG tajam tanpa kebocoran kode mentah.
   - `computeMathFormulaBodyRect` pada `src/features/canvas/emphasisStrokes.ts` memusatkan lingkaran penekanan vermilion tepat pada badan persamaan di bawah garis header `MATH · ...` sehingga tidak pernah memotong tajuk kartu.
2. **Normalisasi Ucapan Matematika Bahasa Indonesia (`normalizeForSpeech`):**
   - Mengubah operator dan notasi (`×`, `^2`, `\frac`, `=`, variabel tunggal) menjadi frasa alami Bahasa Indonesia (`dikali`, `kuadrat`, `per`, `sama dengan`) agar TTS membaca lancar tanpa memotong kata.
3. **Pelestarian Suntingan Manual (`syncManualEditsFromCanvas`):**
   - Simpul, kartu visual, atau pin yang diseret/diedit pengguna ditandai `pinned: true` sehingga pembaruan tata letak ELK berikutnya tidak menimpa posisi pilihan manusia.
4. **Kompositor Video MP4 2-Pass (`src/features/compositor/videoExporter.ts`):**
   - Menggunakan `mp4-muxer` + WebCodecs (`VideoEncoder`) di browser.
   - Memecah elemen terikat (*bound text* melalui `containerId`) ke dalam **2 pass raster** sehingga teks selalu dilukis di atas kotak latar (nol kotak kosong tanpa teks) serta mendukung zoom ketat per pin pada rasio vertikal `9:16`.
5. **Generator Lembar Kerja A4 (`src/features/pdf/a4WorksheetPdf.ts`):**
   - Menghasilkan PDF vektor A4 langsung di sisi klien (*jsPDF*) dalam 2 mode: **Ringkasan Belajar** dan **Mode Kuis Isian Kosong** (dilengkapi kolom Nama/Kelas/Tanggal, kode QR vektor untuk putar ulang, dan Halaman 2 Kunci Jawaban).
6. **Hidrasi Putar Ulang Publik Aman Incognito (`src/features/replay/PublicReplayPage.tsx`):**
   - Memuat seluruh berkas gambar (`addFiles()`) sebelum `updateScene()`, menjaga tata letak beku asli (*frozenScene*) tanpa merusak posisi elemen, serta menyediakan tombol **`Uji Ingatan`** dan **Kuis Kelas Live**.
7. **Papan Pintar & Remote HP (`/screen`, `/remote`):**
   - Pemasangan kode QR 6 karakter tanpa mengetik kata sandi di layar kelas bersama, dukungan sentuh stylus vs jari, pointer laser, penutup label kuis (*ketuk untuk buka*), dan foto buku langsung dari kamera HP.

---

## 4. Strategi Responsif & Estetika Swiss Minimalis

- **Palet Warna:** Kertas hangat `#FAF9F6`, putih bersih `#FFFFFF`, tinta arang `#111827`, aksen biru kobalt `#2563EB`, dan aksen penekanan merah vermilion `#DC2626`.
- **Geometri & Ikon:** Garis tepi tipis `1px` (`#E5E7EB`), ikon SVG monokrom `1.5px`, tanpa emoji stok, tanpa *glowing dots*, tanpa gradasi pelangi, dan tanpa penyebutan nama vendor/model AI mentah pada antarmuka.
- **Layar Ponsel (`< 768px`):** Rail papan desktop disembunyikan penuh dan diganti dengan *Drawer* navigasi geser serta **Bottom Sheet 3 Tahap** (*Minimal / Separuh / Penuh*) agar area kanvas tetap lega dan dapat dioperasikan dengan satu ibu jari.
