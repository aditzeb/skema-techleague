# Panduan Kontribusi — Tim CAG

Panduan singkat ini memudahkan anggota **Tim CAG** (kolaborasi **Universitas Klabat** & **Universitas Kristen Indonesia Tomohon**) menjaga kualitas kode, memperbarui profil tim, dan merilis situs secara aman.

---

## 1. Memperbarui Profil Anggota atau Advisor (`src/data/team.ts`)

1. **Simpan Foto di `public/team/`:**
   - Gunakan penamaan *kebab-case* bersih tanpa spasi (misalnya `public/team/nama-anggota.jpeg`).
   - Rasio bingkai kartu di beranda terkunci di `aspect-[4/5]` dengan `object-cover object-top` agar posisi wajah tetap proporsional.
   - Untuk **Advisor** (`TEAM_ADVISOR`), isi properti `photoUrl` (misalnya `"/team/ananda-aditya.jpeg"`) bila ingin mengganti avatar inisial monokrom `AA` dengan foto asli.
2. **Perbarui Data di [`src/data/team.ts`](./src/data/team.ts):**
   ```ts
   {
     id: "nama-anggota",
     name: "Nama Lengkap Anggota",
     role: "Peran Anggota",
     nim: "105022310000",
     programStudi: "Informatika",
     university: "Universitas Klabat",
     universityShort: "UNKLAB",
     universityLogoUrl: "/logos/unklab-official.png",
     photoUrl: "/team/nama-anggota.jpeg",
     initials: "NA",
     linkedinUrl: "https://www.linkedin.com/in/username/",
   }
   ```
   - Gunakan hanya logo resmi universitas di `public/logos/` (`unklab-official.png` untuk Universitas Klabat dan `ukit-official.png` untuk Universitas Kristen Indonesia Tomohon).

---

## 2. Aturan Sebelum Commit & Deploy

1. **Jangan Pernah Upload File Rahasia:** File `.env.local` otomatis diabaikan oleh `.gitignore`. Jangan pernah menulis kata sandi atau kunci API langsung di dalam folder `src/`.
2. **Jaga Gaya Bahasa & Kebersihan Teks:** Gunakan Bahasa Indonesia yang ringkas, jelas, dan pastikan tidak ada karakter Unicode tak terlihat (seperti `\u200E`) pada NIM atau nama program studi.
3. **Cek Error & Deploy Hosting Saja:**
   ```bash
   npx tsc --noEmit
   pnpm run build
   firebase deploy --only hosting:techleague --project getskema
   ```
   Jangan menambahkan folder `functions/` atau blok `firestore`/`storage` ke `firebase.json`.
