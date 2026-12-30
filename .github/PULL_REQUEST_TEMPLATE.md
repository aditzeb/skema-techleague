## Ringkasan Perubahan

<!-- Jelaskan secara singkat apa yang diubah dan mengapa perubahan ini dibutuhkan -->

## Jenis Perubahan

- [ ] Fitur baru (`feat`)
- [ ] Perbaikan bug (`fix`)
- [ ] Penyempurnaan tampilan / copywriting (`ui` / `copy`)
- [ ] Dokumentasi & aset (`docs`)
- [ ] Pemeliharaan / refactor (`chore` / `refactor`)

## Checklist Verifikasi & Keamanan

- [ ] `npx tsc --noEmit` lulus tanpa galat
- [ ] `pnpm run build` lulus tanpa galat
- [ ] Tidak ada file `.env`, `.env.local`, API key, atau kredensial yang ikut ter-commit
- [ ] `firebase.json` tetap hanya memuat blok `hosting` (`target: "techleague"`) tanpa folder `functions/`
- [ ] Sudah dicek pada layar desktop (`1440px`) dan ponsel (`390px`) tanpa horizontal overflow
