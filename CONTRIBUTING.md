# Panduan Menambah Anggota Tim & Kontribusi

Panduan singkat ini memudahkan anggota tim **Universitas Kristen Indonesia Tomohon** menambah profil ke halaman utama dan menjaga kode tetap bersih.

---

## 1. Cara Menambah Anggota Tim Baru (Cukup Edit 1 File)

Kartu tim di halaman utama otomatis tertata rapi untuk **1, 2, 3, hingga 4 anggota** di desktop maupun HP.

1. **Taruh Foto di `public/team/`:**
   - Simpan foto potret dengan rasio mendekati `4:5` (misalnya `public/team/nama-anggota.jpeg`).
   - Jika nama file memiliki spasi, pakai `%20` saat menulis link-nya (contoh: `/team/Art%20Rotinsulu.jpeg`).
   - Kalau foto belum ada, isi `photoUrl: null` agar tampil bingkai inisial otomatis.
2. **Tambahkan Data di [`src/data/team.ts`](./src/data/team.ts):**
   ```ts
   {
     id: "anggota-kedua",
     name: "Nama Lengkap Anggota",
     role: "UI/UX & Frontend Engineer",
     university: "Universitas Kristen Indonesia Tomohon",
     universityShort: "UKIT",
     universityLogoUrl: "/logos/ukit-official.png",
     photoUrl: "/team/nama-anggota.jpeg",
     isPlaceholderPhoto: false,
     initials: "NA",
     focusArea: "Desain tampilan, pengujian pengguna & dokumentasi",
     githubUrl: "https://github.com/username",
   }
   ```

---

## 2. Aturan Sebelum Commit & Deploy

1. **Jangan Pernah Upload File Rahasia:** File `.env.local` otomatis diabaikan oleh `.gitignore`. Jangan pernah menulis password atau kunci API langsung di dalam folder `src/`.
2. **Jaga Gaya Bahasa Ringan:** Gunakan Bahasa Indonesia sehari-hari yang pendek, jelas, dan mudah dibaca tanpa istilah rumit.
3. **Cek Error & Deploy Hosting Saja:**
   ```bash
   pnpm run typecheck
   pnpm run build
   firebase deploy --only hosting:techleague --project getskema
   ```
   Jangan menambahkan folder `functions/` atau blok `firestore`/`storage` ke `firebase.json`.
