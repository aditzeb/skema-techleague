# Arsitektur Sistem — Skema Edisi Tech League GDGoC IPB

Dokumen ini memaparkan rancangan arsitektur frontend **Skema**, alur *sequence* dari input pengguna hingga publikasi QR/Smartboard, mekanisme 3 Gerbang **Human-in-the-Loop (HITL)**, isolasi deployment Firebase Hosting, strategi keamanan repositori publik, serta penanganan galat (*error handling*).

---

## 1. Gambaran Arsitektur & Pemisahan Deploy

Aplikasi berjalan sebagai SPA **React 19 + TypeScript + Vite 8 + Tailwind CSS 4 + Excalidraw + KaTeX** pada situs terisolasi **`https://skema-techleague.web.app`** dan memakai ulang layanan backend aktif pada proyek Firebase **`getskema`** (`asia-southeast1`).

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (skema-techleague.web.app)"]
        HERO["Beranda Hero Langsung Ketik & Demo HITL"]
        ORCH["Orkestrator Agen AI & 3 Gerbang HITL"]
        CANVAS["Excalidraw + KaTeX Sanitizer + Kursor Hidup + BeatPacer"]
        MEDIA["Kompositor MP4 2-Pass & Generator PDF A4 Client-Side"]
    end

    subgraph Cloud["Firebase getskema (asia-southeast1)"]
        HOST["Firebase Hosting (target: techleague)<br/>SPA + Same-Origin Rewrites (/api/**)"]
        FN["Cloud Functions Eksisting<br/>streamBoardTurn · generateBoardVisual · synthesizeSpeech<br/>publishBoardReplay · manageQuizSession · DisplaySession"]
        STORE["Firebase Auth · Firestore · Cloud Storage"]
    end

    HERO -- "skema_pending_prompt" --> ORCH
    ORCH --> CANVAS
    CANVAS --> MEDIA
    Client --> HOST
    ORCH --> FN
    HOST -- "rewrites" --> FN
    FN --> STORE
```

### Aturan Isolasi Produksi
- [`firebase.json`](../firebase.json) **hanya** mendefinisikan blok `"hosting"` dengan `"target": "techleague"`.
- Tidak ada folder `functions/`, dan tidak ada aturan `firestore` maupun `storage` di repositori ini, sehingga backend produksi tetap 100% aman.
- Perintah deploy tunggal yang diizinkan: `firebase deploy --only hosting:techleague --project getskema`.

---

## 2. Sequence Diagram: Request → HITL #1 → Tool Call → Canvas/TTS → HITL #2 → Replay QR

```mermaid
sequenceDiagram
    autonumber
    actor User as Pengguna / Juri
    participant UI as Workspace & Orkestrator
    participant Auth as Firebase Auth (getskema)
    participant API as Cloud Functions (asia-southeast1)
    participant Canvas as Excalidraw + BeatPacer + TTS
    participant Proxy as Hosting Rewrite (/api/replay-asset)

    User->>UI: Kirim pertanyaan / foto / suara (atau dari Hero)
    UI->>UI: Pecah jadi 3–5 sub-tugas (rencanakan_pelajaran)
    UI-->>User: BERHENTI di Gerbang HITL #1 (Kartu Izin Rencana)
    Note over UI,Auth: Auto-auth Mode Juri di latar belakang jika sesi belum aktif

    User->>UI: Klik "Setujui & Jalankan" (opsional ubah centang)
    UI->>Auth: Verifikasi ID Token aktif
    UI->>API: streamBoardTurn (prompt terverifikasi + diff kanvas)
    loop Streaming Langkah NDJSON
        API-->>UI: Op node / edge / math / visual / narrate
        UI->>Canvas: Tata layout ELK + sanitasi KaTeX + gerak kursor Skema
        UI->>API: synthesizeSpeech (teks hasil mathToSpokenText)
        API-->>Canvas: Audio id-ID (sinkronisasi onended ke langkah berikutnya)
        UI->>UI: Catat status, Disetujui Pengguna & durasi (ms) di Inspektor
    end

    opt Gerbang HITL #3 (Interupsi Tengah Proses)
        User->>UI: Klik "Hentikan" / tekan Esc / coret alat Tulis
        UI->>Canvas: Abort stream + hentikan TTS + pertahankan gambar yang sudah ada
    end

    User->>UI: Klik "Bagikan QR" / "Kuis Kelas" / "Smartboard"
    UI-->>User: BERHENTI di Gerbang HITL #2 (Modal Otorisasi Publikasi)
    User->>UI: Klik "Konfirmasi & Publikasikan"
    UI->>API: publishBoardReplay (snapshot scene + metadata visual)
    API-->>UI: URL publik /r/:shareId + QR vektor
    User->>Proxy: Siswa buka /r/:shareId di Incognito (tanpa login)
    Proxy-->>Canvas: Hidrasi biner gambar via addFiles() sebelum updateScene()
```

---

## 3. Strategi Keamanan Repositori Publik

1. **Zero Hardcoded Secrets & Credentials:**
   - Seluruh konfigurasi Firebase Web SDK (`VITE_FIREBASE_*`) dan kredensial akun demo juri (`VITE_JUDGE_DEMO_EMAIL`, `VITE_JUDGE_DEMO_PASSWORD`) dibaca eksklusif dari `.env.local` pada saat build.
   - `.gitignore` memblokir semua berkas `.env*` kecuali `.env.example` yang bersih.
2. **Same-Origin Proxy Tanpa Membuka CORS Produksi:**
   - Aset gambar untuk link berbagi publik `/r/:shareId` dimuat melalui rewrite same-origin `/api/replay-asset/** → replayAsset (asia-southeast1)` di `firebase.json`, sehingga browser siswa di mode Incognito menerima HTTP `200` tanpa perubahan konfigurasi CORS pada backend produksi.
3. **Pembersihan Permukaan Serangan (*Minimal Attack Surface*):**
   - Tidak menyertakan rute `/admin`, email admin privat, maupun logika billing/pembayaran SaaS di repositori publik.
4. **Otorisasi Eksplisit Sebelum Eksposur Data Publik (HITL #2):**
   - Tidak ada data papan yang dapat diterbitkan ke URL publik `/r/:shareId`, sesi kuis kelas, atau layar proyektor `/screen` tanpa konfirmasi eksplisit dari manusia pada Modal Otorisasi.

---

## 4. Strategi Penanganan Galat (*Error Handling*)

| Skenario Galat | Mekanisme Penanganan | Pengalaman Pengguna |
| :--- | :--- | :--- |
| **Auto-auth juri gagal / sesi server belum aktif** | Proposal rencana disimpan pada `pendingAuthProposal` tanpa membajak prompt ke demo palsu | Muncul kartu Bahasa Indonesia dengan tombol 1-klik `Masuk Mode Juri` & `Masuk dengan Google` untuk melanjutkan pertanyaan asli |
| **Pengguna memotong proses (HITL #3)** | `AbortController.abort()`, `beatPacer.abort()`, `ttsEngine.stop()`, dan pembersihan visual controller | Proses berhenti seketika tanpa error konsol; elemen yang sudah digambar tetap utuh |
| **Token LaTeX rusak / tidak seimbang dari AI** | `latexSanitizer` & `sanitizePlainTitle` menormalisasi `\times`, `\frac`, `\cdots`, dan kurung kurawal sebelum render | Rumus KaTeX tetap tampil rapi dan `mathToSpokenText` tetap membaca utuh tanpa simbol mentah |
| **Koneksi terputus saat penyimpanan papan** | `QuotaSafePersistenceController` menyimpan cache lokal segera (debounce 500ms) dan mensinkronkan Firestore terkelola | Pekerjaan pengguna tidak hilang; status simpan menampilkan indikator jujur |
| **Aset gambar tidak tersedia di Incognito** | Halaman `/r/:shareId` memanggil `hydrateVisualBinaryFile` melalui `/api/replay-asset/**` dan `addFiles()` sebelum `updateScene()` | Foto dan pin selalu tampil lengkap pada perangkat siswa tanpa login |
| **Foto anggota atau Advisor belum terpasang** | `TeamPhotoFrame` & `AdvisorAvatar` menangani `onError` dan `photoUrl` opsional secara elegan | Otomatis menampilkan bingkai inisial monokrom tanpa gambar pecah |

---

## 5. Pipeline Rendering Client-Side (MP4 & PDF A4)

- **Kompositor Video MP4 (`16:9` & `9:16`):** Menggambar elemen papan dalam 2 pass—pass pertama merender kontainer/bentuk/panah/foto, pass kedua merender teks terikat (`containerId`) di atas kontainer—agar nol kotak kosong selama animasi 30 FPS. Pada format vertikal `9:16`, viewport mengunci zoom per pin aktif dengan cincin fokus biru kobalt.
- **Generator PDF A4 (`jsPDF`):** Merender papan langsung di browser menjadi berkas A4 siap cetak dalam 2 mode (**Ringkasan Belajar** dan **Mode Kuis Isian Kosong** yang menutup label pin menjadi garis isian bernomor + **Kunci Jawaban Halaman 2** + QR putar ulang vektor `24mm`).
