# Cara Kerja Sistem — Skema Edisi Tech League

Dokumen ini menjelaskan cara kerja aplikasi **Skema** secara ringkas: bagaimana tampilan di browser terhubung ke server yang sudah ada, bagaimana 3 izin kendali manusia bekerja, dan bagaimana 4 hasil siap pakai dibuat.

---

## 1. Gambaran Umum

Skema berjalan sebagai aplikasi web modern (**React 19 + TypeScript + Vite + Tailwind CSS + Excalidraw + KaTeX**). Situs khusus lomba ini tayang terpisah di **`https://skema-techleague.web.app`** dan memakai ulang server Firebase **`getskema`** (`asia-southeast1`) yang sudah berjalan.

```mermaid
flowchart TB
    subgraph Browser["Aplikasi Web di Browser (skema-techleague.web.app)"]
        UI["Halaman Utama, Ruang Kerja, QR Replay, Smartboard & Remote HP"]
        HITL["Pengatur AI & 3 Izin Manusia\n(Izin Rencana · Izin Bagikan · Tombol Hentikan)"]
        BOARD["Papan Tulis Excalidraw + Rumus KaTeX + Kursor Hidup + Suara ID"]
        EXPORT["Pembuat File Langsung di Browser\n(Video MP4 16:9 & 9:16 · PDF A4 · QR SVG)"]
    end

    subgraph Server["Server Firebase getskema (asia-southeast1)"]
        HOST["Firebase Hosting (target: techleague)\nMenyajikan situs & meneruskan /api/replay-asset/**"]
        FN["Cloud Functions\nPenjelasan Streaming · Gambar Edukasi · Suara ID ·\nTranskrip Suara · Link QR · Kuis Live · Smartboard"]
        DATA["Firebase Auth · Firestore · Cloud Storage"]
    end

    UI --> HITL
    HITL --> BOARD
    BOARD --> EXPORT
    UI --> HOST
    HITL --> FN
    HOST --> FN
    FN --> DATA
```

### Pemisahan Deploy yang Aman
- Repositori ini **hanya mengatur tampilan web** (`hosting` dengan target `techleague` di [`firebase.json`](../firebase.json)).
- Tidak ada folder `functions/` dan tidak mengubah aturan database atau penyimpanan server produksi.
- Path seperti `/api/geo` dan `/api/replay-asset/**` diteruskan langsung ke server `getskema` lewat `hosting.rewrites` agar gambar link QR terbuka mulus tanpa kendala CORS.

---

## 2. Alur 3 Izin Kendali Manusia (HITL)

```mermaid
stateDiagram-v2
    [*] --> Siap
    Siap --> TungguIzinRencana: Pengguna kirim pertanyaan / foto / suara
    TungguIzinRencana --> Siap: Klik "Ubah" atau "Batal"
    TungguIzinRencana --> AI_Bekerja: Klik "Setujui & Jalankan" (Izin #1)
    AI_Bekerja --> Dihentikan: Klik "Hentikan" / Esc / coret pena (Izin #3)
    AI_Bekerja --> Selesai: Semua gambar & suara selesai
    Selesai --> TungguIzinBagikan: Klik "Bagikan QR" / "Kuis Live" / "Smartboard"
    Siap --> TungguIzinBagikan: Klik "Bagikan QR" / "Kuis Live" / "Smartboard"
    TungguIzinBagikan --> Selesai: Klik "Batal"
    TungguIzinBagikan --> Terbit: Klik "Konfirmasi" (Izin #2)
```

- **Izin #1 (Sebelum Menggambar):** AI memecah permintaan jadi 3–5 langkah lalu berhenti. Pengguna bisa mematikan langkah tertentu, mengatur opsi gambar/suara, lalu menekan **`Setujui & Jalankan`**.
- **Izin #2 (Sebelum Dibagikan):** Sebelum membuat link publik `/r/:shareId`, membuka Kuis Kelas, atau membuka Smartboard, muncul jendela ringkasan data yang akan dibagikan.
- **Izin #3 (Berhenti Kapan Saja):** Saat AI sedang menggambar atau berbicara, klik **`Hentikan`**, tekan **`Esc`**, atau langsung mencoret dengan alat **`Tulis`**. AI berhenti seketika tanpa menghapus gambar yang sudah jadi.

---

## 3. Bagaimana Papan, Suara, Video MP4 & PDF A4 Bekerja

1. **Gambar & Suara Berjalan Seirama:** Setiap langkah menggambar satu bagian dulu, mengarahkan kamera dan kursor `Skema`, lalu membacakan penjelasannya dalam Bahasa Indonesia sebelum lanjut ke langkah berikutnya.
2. **Rumus Matematika Rapi & Mudah Dibaca:** Kode LaTeX yang terpotong dibersihkan otomatis sebelum ditampilkan dengan KaTeX. Saat dibacakan suara Indonesia, simbol seperti `×`, `\frac{1}{2}`, dan `v^2` otomatis dibaca *"dikali"*, *"satu per dua"*, dan *"v kuadrat"*.
3. **Lingkaran Sorotan Tepat di Isi Rumus:** Lingkaran merah pada kartu rumus dihitung khusus pada bagian persamaan di bawah garis judul kartu, jadi tidak pernah menabrak header kartu.
4. **Video MP4 (`16:9` & `9:16`) di Browser:** Teks di dalam kotak dilukis terpisah di atas kotak agar tidak pernah muncul kotak kosong tanpa tulisan. Pada rasio vertikal `9:16`, kamera otomatis mendekat ke pin foto yang sedang dibahas.
5. **Lembar Kerja PDF A4 Siap Cetak:** Dibuat langsung di browser dalam 2 pilihan—**Ringkasan Belajar** atau **Mode Kuis Kosong** lengkap dengan kolom Nama/Kelas/Tanggal, Kunci Jawaban di Halaman 2, dan kode QR.
6. **Link QR Aman Tanpa Login:** Saat link `/r/:shareId` dibuka siswa di mode Incognito, semua gambar dimuat dulu lewat `/api/replay-asset/**` sebelum papan ditampilkan, sehingga foto dan pin selalu muncul utuh.
7. **Tampilan Nyaman di HP (`< 768px`):** Bilah kiri desktop disembunyikan otomatis dan diganti menu geser serta **Bottom Sheet 3 posisi** (*Minimal / Separuh / Penuh*).
