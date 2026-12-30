# Panduan Kontribusi & Penambahan Anggota Tim

Terima kasih telah berkontribusi pada **Skema — Edisi Tech League GDGoC IPB** (Universitas Kristen Indonesia Tomohon). Panduan singkat ini membantu anggota tim baru menambahkan profil ke halaman utama dan menjaga kualitas kode serta keamanan repositori.

---

## 1. Menambahkan Anggota Tim Baru (Cukup Edit 1 Berkas)

Tata letak kartu tim pada [`src/features/home/HomeTeamSection.tsx`](./src/features/home/HomeTeamSection.tsx) otomatis menyesuaikan secara simetris untuk **1, 2, 3, maupun 4 anggota** di desktop dan ponsel.

1. **(Opsional) Tambahkan Foto Potret `4:5`:**
   - Simpan foto anggota di folder `public/team/` (misalnya `public/team/nama-anggota.jpg` atau `.webp`, disarankan rasio `4:5` seperti `800 × 1000 px`).
   - Jika belum memiliki foto, kosongkan `photoUrl: null` agar sistem menampilkan bingkai inisial editorial Swiss secara rapi.
2. **Tambahkan Objek Anggota pada [`src/data/team.ts`](./src/data/team.ts):**
   - Buka `src/data/team.ts` dan tambahkan entri baru ke dalam array `TEAM_MEMBERS` (contoh anggota ke-2 sudah tersedia dalam komentar di berkas tersebut):
     ```ts
     {
       id: "nama-anggota-2",
       name: "Nama Lengkap Anggota",
       role: "UI/UX Designer & Frontend Engineer",
       university: UNIVERSITY_IDENTITY.name,
       universityLogoUrl: UNIVERSITY_IDENTITY.logoUrl,
       photoUrl: "/team/nama-anggota.jpg", // atau null untuk bingkai inisial
       initials: "NA",
       focusArea: "Desain antarmuka, pengujian responsif, dan dokumentasi pengguna",
       githubUrl: "https://github.com/username",
       linkedinUrl: "https://linkedin.com/in/username",
     }
     ```
3. **Memperbarui Foto Ketua Tim (`Art Rotinsulu`):**
   - Simpan foto asli di `public/team/art-rotinsulu.jpg` lalu ubah properti `photoUrl` pada objek `art-rotinsulu` di `src/data/team.ts` menjadi `"/team/art-rotinsulu.jpg"`.
4. **Logo Resmi Universitas:**
   - Berkas logo resmi **Universitas Kristen Indonesia Tomohon** terletak di `public/logos/ukit-official.png`. Timpa berkas tersebut dengan berkas PNG berlatar transparan apabila tersedia versi beresolusi lebih tinggi tanpa perlu mengubah kode komponen.

---

## 2. Aturan Keamanan & Kualitas Sebelum Commit

1. **Dilarang Men-commit Rahasia:** Jangan pernah men-commit `.env`, `.env.local`, kunci API privat, service account, maupun kredensial akun demo juri. Selalu periksa `git status` sebelum commit.
2. **Bahasa & Estetika:** Pertahankan antarmuka **100% Bahasa Indonesia** dengan gaya **Swiss Minimalis** (tanpa emoji stok, tanpa *glowing dots*, tanpa penyebutan nama vendor/model AI mentah di antarmuka).
3. **Isolasi Deployment:** Repositori ini hanya men-deploy situs Firebase Hosting khusus lomba:
   ```bash
   pnpm run typecheck
   pnpm run build
   firebase deploy --only hosting:techleague --project getskema
   ```
   Jangan menambahkan folder `functions/` atau blok `firestore`/`storage` ke dalam `firebase.json`.
