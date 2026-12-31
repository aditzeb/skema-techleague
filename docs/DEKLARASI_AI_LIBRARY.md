# Daftar Pustaka Open-Source & Deklarasi Penggunaan AI

Dokumen ini mencatat seluruh pustaka *open-source* yang dipakai dan menjelaskan secara terbuka bagaimana AI digunakan di dalam aplikasi maupun saat proses pengembangan **Skema — Edisi Tech League GDGoC IPB**.

---

## 1. Pustaka Open-Source yang Dipakai

| Pustaka | Versi | Lisensi | Kegunaan |
| :--- | :---: | :---: | :--- |
| **React & React DOM** | `19.x` | MIT | Membangun tampilan antarmuka web |
| **TypeScript** | `5.9.x` | Apache-2.0 | Menjaga keamanan tipe data di seluruh kode |
| **Vite** | `8.x` | MIT | Server pengembangan cepat & build produksi |
| **Tailwind CSS** | `4.x` | MIT | Pengaturan gaya tampilan Swiss Minimalis yang responsif |
| **React Router** | `7.x` | MIT | Pengaturan halaman (`/`, `/masuk`, `/app`, `/r/:id`, `/screen`, `/remote`) |
| **Excalidraw** | `0.18.x` | MIT | Papan tulis vektor interaktif yang bisa diedit pengguna |
| **ELK.js** | `0.11.x` | EPL-2.0 | Mengatur posisi diagram otomatis agar kotak tidak saling menumpuk |
| **KaTeX** | `0.16.x` | MIT | Menampilkan rumus matematika dengan tajam |
| **Framer Motion** | `12.x` | MIT | Animasi gerakan halus yang ramah aksesibilitas |
| **jsPDF** | `4.x` | MIT | Membuat lembar kerja PDF A4 & kunci jawaban langsung di browser |
| **mp4-muxer** | `5.x` | MIT | Membungkus hasil rekaman kanvas menjadi file video MP4 `16:9` & `9:16` |
| **qrcode** | `1.5.x` | MIT | Membuat kode QR vektor untuk link kelas, Smartboard, dan PDF A4 |
| **Firebase Web SDK** | `12.x` | Apache-2.0 | Login akun, penyimpanan papan, dan pemanggilan fungsi server |

---

## 2. Peran AI di Dalam Aplikasi

Seluruh pemrosesan AI berjalan aman di server backend (`getskema`, region `asia-southeast1`) sehingga tidak ada kunci API rahasia di sisi browser:

1. **Membuat Rencana & Menggambar Papan (`streamBoardTurn`):** Mengubah pertanyaan teks, dokumen, atau foto menjadi langkah gambar dan penjelasan Bahasa Indonesia—selalu setelah disetujui pengguna di **Izin #1**.
2. **Membuat Gambar Edukasi & Pasang Pin (`generateBoardVisual`):** Menghasilkan gambar diagram bersih tanpa teks bawaan dan menaruh pin di bagian pentingnya.
3. **Suara Bahasa Indonesia & Mikrofon (`synthesizeSpeech`, `transcribeVoicePrompt`):** Membacakan penjelasan serta rumus matematika dalam Bahasa Indonesia dan mengubah suara mikrofon menjadi teks.

**Prinsip Kendali & Privasi:**
- AI tidak pernah menggambar atau menerbitkan link publik tanpa persetujuan pengguna.
- Semua fitur yang dijalankan AI tercatat transparan lengkap dengan waktunya (`ms`) di panel **Aktivitas Agen**.

---

## 3. Penggunaan AI Saat Pengembangan

Selama proses pembuatan **Skema — Edisi Tech League GDGoC IPB**, asisten pengkodean AI dipakai sebagai alat bantu di bawah kendali penuh pengembang (**Tim CAG — Universitas Klabat & Universitas Kristen Indonesia Tomohon**) untuk mempercepat penulisan kode antarmuka, pengecekan tipe TypeScript, audit keamanan file sensitif, dan penyusunan dokumentasi. Seluruh rancangan fitur, alur kendali manusia, aset resmi tim/kampus, serta pengujian akhir diverifikasi langsung oleh tim peserta.
