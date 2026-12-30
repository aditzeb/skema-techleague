# Deklarasi Penggunaan AI & Pustaka Open-Source

Dokumen ini menyediakan deklarasi transparan mengenai seluruh pustaka perangkat lunak (*open-source libraries*), layanan infrastruktur, serta peran kecerdasan buatan (AI) baik di dalam sistem runtime aplikasi maupun dalam proses rekayasa pengembangan **Skema — Edisi Tech League GDGoC IPB**.

---

## 1. Daftar Pustaka Open-Source Utama

Seluruh dependensi frontend tercantum secara deterministik pada [`package.json`](../package.json) dan `pnpm-lock.yaml`:

| Pustaka | Versi Utama | Lisensi | Peran dalam Aplikasi |
| :--- | :---: | :---: | :--- |
| **React & React DOM** | `19.x` | MIT | Antarmuka pengguna deklaratif berbasis komponen |
| **TypeScript** | `5.9.x` | Apache-2.0 | Pengetikan statis penuh di seluruh lapisan agen, DSL, dan kanvas |
| **Vite** | `8.x` | MIT | Bundler & server pengembangan cepat |
| **Tailwind CSS** | `4.x` | MIT | Sistem desain Swiss Minimalis responsif (*utility-first*) |
| **React Router** | `7.x` | MIT | Perutean SPA (`/`, `/masuk`, `/app`, `/board/:id`, `/r/:id`, `/screen`, `/remote`) |
| **@excalidraw/excalidraw** | `0.18.x` | MIT | Mesin kanvas vektor interaktif tempat agen & manusia berkolaborasi |
| **elkjs** | `0.11.x` | EPL-2.0 | Mesin tata letak graf deterministik untuk mencegah tumpang tindih diagram |
| **KaTeX** | `0.16.x` | MIT | Perenderan persamaan matematika berkualitas cetak menjadi SVG/HTML |
| **Framer Motion** | `12.x` | MIT | Animasi transisi halus yang menghormati preferensi *reduced motion* |
| **jsPDF** | `4.x` | MIT | Generator Lembar Kerja Cetak A4 & Kunci Jawaban di sisi klien |
| **mp4-muxer** | `5.x` | MIT | Pengemasan aliran video WebCodecs menjadi berkas MP4 `16:9` & `9:16` |
| **qrcode** | `1.5.x` | MIT | Pembangkit kode QR vektor (SVG) untuk putar ulang, Smartboard, dan PDF A4 |
| **Firebase Web SDK** | `12.x` | Apache-2.0 | Autentikasi (Google Sign-In / Akun Demo), Firestore, Storage, dan pemanggilan Cloud Functions |

---

## 2. Deklarasi Penggunaan AI di Dalam Sistem (*Runtime*)

Skema menggunakan orkestrasi AI pada sisi backend terkelola (proyek Firebase `getskema`, region `asia-southeast1`) yang dipanggil secara transparan melalui lapisan agen di frontend:

1. **Perencanaan & Generasi Graf Semantik (`streamBoardTurn`):** Mengubah instruksi Bahasa Indonesia, konteks dokumen (`ingestSource`), atau foto terunggah menjadi urutan operasi kanvas NDJSON terstruktur (`title`, `plan`, `group`, `node`, `edge`, `pin`, `emphasize`, `narrate`) yang tunduk pada **Gerbang Persetujuan Rencana (HITL #1)**.
2. **Pembuatan Ilustrasi & Penambatan Pin Visual (`generateBoardVisual`):** Menghasilkan gambar edukasi pendukung dan menghitung koordinat pin terverifikasi pada struktur penting saat pengguna mengaktifkan opsi lukisan visual.
3. **Sintesis & Transkripsi Suara Bahasa Indonesia (`synthesizeSpeech`, `transcribeVoicePrompt`):** Menghasilkan narasi suara Bahasa Indonesia yang dinormalisasi untuk istilah matematika (dengan cadangan *Web Speech API* lokal browser) serta transkripsi perintah suara guru/pengguna.

**Prinsip Kendali Manusia & Privasi:**
- Tidak ada aksi menggambar atau publikasi tautan eksternal yang berjalan diam-diam tanpa melalui gerbang persetujuan manusia (**Gerbang HITL #1, #2, #3**).
- Seluruh panggilan tool tercatat lengkap dengan status persetujuan dan durasi eksekusi (`ms`) di Panel Inspektor Aktivitas Agen.
- Antarmuka pengguna tidak menyimpan kunci API AI di sisi klien; seluruh rahasia pihak ketiga dikelola terisolasi pada server Cloud Functions `getskema`.

---

## 3. Deklarasi Penggunaan AI dalam Proses Pengembangan

Dalam pembangunan **Skema — Edisi Tech League GDGoC IPB**, asisten pengkodean berbasis AI digunakan secara produktif dan diawasi penuh oleh pengembang manusia (**Art Rotinsulu — Universitas Kristen Indonesia Tomohon**) untuk:
- Mempercepat penulisan kode modular TypeScript/React, penyusunan komponen UI Swiss Minimalis, serta pemetaan integrasi endpoint Cloud Functions eksisting.
- Audit tipe statis (`tsc -b --noEmit`), audit keamanan repositori publik (pemastian nol rahasia/kredensial ter-commit), serta penyusunan dokumentasi teknis berbahasa Indonesia.

Seluruh keputusan arsitektur produk, perancangan pengalaman pengguna lomba, pengujian alur HITL, pemilihan aset resmi universitas, serta validasi build dan deployment akhir ditinjau dan diverifikasi langsung oleh tim peserta.
