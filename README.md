<div align="center">
  <img src="./public/skema-logo.svg" alt="Logo Skema" height="44" />
  <br /><br />
  <h1>Skema — Edisi Tech League GDGoC IPB</h1>
  <p>
    <strong>Papan Tulis AI yang Menggambar, Menjelaskan, dan Selalu Minta Izin Anda.</strong><br />
    Cabang <em>Software Development</em> · Tema: <em>Agentic Era: Human-AI Collaboration in the Digital Economy</em>
  </p>
  <p>
    <a href="https://skema-techleague.web.app"><strong>Buka Aplikasi Langsung (skema-techleague.web.app)</strong></a>
    &nbsp;·&nbsp;
    <a href="./docs/PANDUAN_JURI.md">Cara Uji Juri (5 Menit)</a>
    &nbsp;·&nbsp;
    <a href="./docs/ARSITEKTUR.md">Cara Kerja Sistem</a>
    &nbsp;·&nbsp;
    <a href="./docs/DEKLARASI_AI_LIBRARY.md">Daftar Library &amp; AI</a>
  </p>
</div>

---

## Apa itu Skema?

Guru, pengelola bimbel, mahasiswa, dan kreator edukasi sering menghabiskan berjam-jam membuat slide, merekam video, lalu mengetik soal cetak secara terpisah. Di sisi lain, chatbot AI biasa hanya menjawab lewat teks panjang dan sering jalan sendiri tanpa bisa dikendalikan.

**Skema** adalah papan tulis AI berbahasa Indonesia yang menyelesaikan semua itu dalam satu tempat. Cukup ketik pertanyaan atau unggah foto buku, lalu AI menyusun rencana, **meminta izin Anda dulu**, menggambar papan interaktif bersuara, dan langsung menghasilkan **video MP4 (`16:9` & `9:16`), lembar kerja PDF A4, link QR + Kuis Kelas, serta tampilan Smartboard**.

---

## Link Langsung

- **Aplikasi Live:** [https://skema-techleague.web.app](https://skema-techleague.web.app) *(aktif penuh hingga 19 Januari 2027)*
- **Cara Tercepat Mencoba:** Klik **`Coba Mode Juri (1-Klik) →`** di halaman utama (atau lewat `/masuk`). Anda langsung masuk tanpa isi formulir dengan 3 papan contoh siap pakai dan seluruh fitur server aktif.

---

## Tim Pengembang

<table>
  <tr>
    <td width="88" align="center" valign="middle">
      <img src="./public/logos/ukit-official.png" alt="Logo Resmi Universitas Kristen Indonesia Tomohon" width="64" />
    </td>
    <td valign="middle">
      <strong>Kampus:</strong> Universitas Kristen Indonesia Tomohon (UKIT)<br />
      <strong>Cabang Lomba:</strong> Software Development — Tech League GDGoC IPB<br />
      <strong>Ketua Tim:</strong> Art Rotinsulu (Software Engineer)
    </td>
  </tr>
</table>

| No | Nama | Peran | Kampus |
| :---: | :--- | :--- | :--- |
| 1 | **Art Rotinsulu** | Ketua Tim & Software Engineer | Universitas Kristen Indonesia Tomohon |
| — | *Anggota berikutnya* | *Bisa langsung ditambahkan di [`src/data/team.ts`](./src/data/team.ts)* | Universitas Kristen Indonesia Tomohon |

> **Ingin menambah anggota tim?** Tambahkan 1 data baru di [`src/data/team.ts`](./src/data/team.ts) dan taruh fotonya di `public/team/`. Panduan singkatnya ada di [`CONTRIBUTING.md`](./CONTRIBUTING.md).

---

## Kenapa Skema Sesuai Tema Lomba (AI + Kendali Manusia)

```mermaid
flowchart LR
    A["Anda Ketik Pertanyaan / Unggah Foto"] --> B["AI Buat Rencana 3–5 Langkah"]
    B --> C{"IZIN #1\nSetujui Rencana?"}
    C -- "Ubah / Batal" --> A
    C -- "Setujui & Jalankan" --> D["AI Jalankan Fitur Nyata\n(Gambar, Pin Foto, Suara ID)"]
    D -. "Tombol Hentikan / Esc / Pena" .-> E["IZIN #3\nBerhenti Seketika"]
    E --> A
    D --> F["Ekspor Langsung\n(Video MP4 · PDF A4 · PNG/SVG)"]
    D --> G{"IZIN #2\nBoleh Dibagikan?"}
    G -- "Batal" --> D
    G -- "Konfirmasi" --> H["Link QR · Kuis Kelas · Smartboard"]
```

Skema memenuhi 4 kriteria utama lomba dengan cara yang bisa langsung diuji:

1. **Bukan Sekadar Chat Teks (`BEYOND TEXT`):** AI menggambar diagram interaktif di Excalidraw, menaruh pin di foto, menulis rumus KaTeX rapi, berbicara Bahasa Indonesia, serta membuat video MP4 dan lembar kerja PDF A4.
2. **AI Langsung Bekerja dengan 8 Fitur Nyata (`TOOL CALLING`):** Semua langkah AI dan waktunya (`ms`) tercatat langsung di tombol **`Aktivitas Agen`**.
3. **Buat Rencana Langkah demi Langkah (`PERENCANAAN`):** Sebelum menggambar satu garis pun, AI memecah permintaan Anda jadi 3–5 langkah agar mudah diperiksa.
4. **Kendali Penuh Tetap di Tangan Anda (`HUMAN-IN-THE-LOOP`):** AI selalu berhenti di 3 momen penting: **Izin Rencana (#1)** sebelum menggambar, **Izin Bagikan (#2)** sebelum membuat link publik/Smartboard, dan **Tombol Hentikan (#3)** kapan saja di tengah proses.

### 8 Fitur Nyata yang Dijalankan AI

| No | Nama Fitur | Kode Teknis | Kendali Izin | Fungsinya |
| :---: | :--- | :--- | :---: | :--- |
| 1 | **Buat Rencana Belajar** | `rencanakan_pelajaran` | Izin #1 | Memecah permintaan Anda jadi 3–5 langkah jelas |
| 2 | **Lukis Gambar Edukasi** | `lukis_visual` | Izin #1 | Membuat gambar ilustrasi bersih untuk membantu penjelasan |
| 3 | **Pasang Pin di Foto** | `petakan_pin_foto` | Izin #1 | Menaruh pin penunjuk tepat di bagian penting pada foto |
| 4 | **Gambar di Papan Tulis** | `gambar_kanvas` | Izin #1 | Menggambar kotak, panah, rumus matematika, dan sorotan |
| 5 | **Bacakan Suara Indonesia** | `sintesis_suara_id` | Izin #1 | Membacakan penjelasan & rumus dengan suara Bahasa Indonesia |
| 6 | **Bagikan Link & QR** | `publikasi_tautan_qr` | Izin #2 | Membuat link baca-saja & QR agar siswa bisa belajar tanpa login |
| 7 | **Mulai Kuis Kelas** | `mulai_kuis_kelas` | Izin #2 | Membuka kuis langsung dari HP siswa tanpa daftar |
| 8 | **Tampilkan di Smartboard** | `kirim_ke_smartboard` | Izin #2 | Mengirim papan ke layar kelas (`/screen`) dengan remote HP |

---

## Cara Uji Cepat untuk Juri (5 Menit)

1. **Coba Demo di Beranda (`/`):** Buka [skema-techleague.web.app](https://skema-techleague.web.app), klik **`Setujui & Jalankan`** di demo foto daun, lalu gulir ke bawah untuk melihat 4 hasil siap pakai dan kartu **Tim Pengembang**.
2. **Masuk 1-Klik (`/masuk` → `/app`):** Klik **`Coba Mode Juri (1-Klik) →`**. Di bilah kiri langsung ada 3 papan siap coba: **Anatomi Daun**, **Turunan & Perkalian KaTeX**, dan **Alur Pembayaran QRIS UMKM**.
3. **Uji 3 Kali Izin Manusia & Log Fitur AI:** Ketik pertanyaan baru (misal: *"Jelaskan rumus energi kinetik $E_k = \frac{1}{2} \times m \times v^2$ dengan contoh 2 kg bergerak 3 m/s"*). Pastikan AI berhenti di **Izin #1**, klik **`Setujui & Jalankan`**, lalu buka tombol **`Aktivitas Agen`** untuk melihat log & durasinya (`ms`). Coba juga tombol **`Hentikan`** (**Izin #3**).
4. **Uji 4 Hasil Siap Pakai:** Klik **`Ekspor → Video MP4`** (`9:16` / `16:9`), **`Ekspor → Lembar Kerja A4`** (Mode Kuis Kosong + Kunci Jawaban), **`Bagikan QR`** (**Izin #2** — buka link-nya di Incognito tanpa login), dan **`Smartboard (/screen)`**.

Checklist lebih lengkap tersedia di [`docs/PANDUAN_JURI.md`](./docs/PANDUAN_JURI.md).

---

## Cara Menjalankan di Komputer Lokal

Pastikan **Node.js `>= 20`** dan **pnpm `>= 9`** sudah terpasang.

```bash
# 1. Unduh proyek
git clone https://github.com/aditzeb/skema-techleague.git
cd skema-techleague

# 2. Pasang paket
pnpm install

# 3. Salin pengaturan lingkungan
cp .env.example .env.local
# Isi VITE_FIREBASE_* di .env.local (file .env.local tidak ikut ter-upload ke GitHub)

# 4. Jalankan di komputer lokal
pnpm dev

# 5. Cek error & build siap tayang
pnpm run typecheck
pnpm run build
```

---

## Dokumen Lainnya

- [`docs/PANDUAN_JURI.md`](./docs/PANDUAN_JURI.md) — Checklist pengujian 5 menit untuk juri.
- [`docs/ARSITEKTUR.md`](./docs/ARSITEKTUR.md) — Penjelasan singkat alur sistem, 3 izin HITL, dan pemakaian ulang server `getskema`.
- [`docs/DEKLARASI_AI_LIBRARY.md`](./docs/DEKLARASI_AI_LIBRARY.md) — Daftar pustaka open-source dan peran AI di aplikasi ini.
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — Cara cepat menambah anggota tim dan foto profil.
- [`LICENSE`](./LICENSE) — Lisensi MIT © 2026 Art Rotinsulu · Universitas Kristen Indonesia Tomohon.
