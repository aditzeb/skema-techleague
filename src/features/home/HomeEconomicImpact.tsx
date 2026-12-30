import { Link } from "react-router-dom";

const END_TO_END_ARTIFACTS = [
  {
    code: "01",
    tag: "KONTEN KREATOR & BIMBEL",
    title: "Video Penjelasan MP4 (16:9 & 9:16)",
    description:
      "Render video animasi 30 FPS langsung di peramban dengan kamera mengikuti pin aktif, teks sinkron, dan narasi suara Bahasa Indonesia. Siap untuk YouTube, Reels, Shorts, dan grup WhatsApp kelas.",
    meta: "2-pass bound text · Zoom ketat 9:16 · Bebas proses server",
    to: "/masuk",
    cta: "Uji ekspor MP4 →",
  },
  {
    code: "02",
    tag: "KELAS & UJIAN CETAK",
    title: "Lembar Kerja Cetak A4 (Mode Kuis Isian Kosong)",
    description:
      "Satu klik mengubah papan belajar menjadi PDF A4 hemat tinta: Mode Ringkasan Belajar atau Mode Kuis Isian Kosong lengkap dengan kolom Nama/Kelas/Tanggal, Kunci Jawaban Halaman 2, dan QR vektor 24mm.",
    meta: "ISO A4 210×297mm · 100% client-side · Kunci guru otomatis",
    to: "/masuk",
    cta: "Uji PDF A4 →",
  },
  {
    code: "03",
    tag: "BELAJAR MANDIRI TANPA LOGIN",
    title: "Tautan QR Replay + Kuis Kelas Live",
    description:
      "Bagikan cuplikan baca-saja via QR proyektor. Siswa memindai dari ponsel tanpa registrasi untuk memutar ulang penjelasan bersuara, menekan tombol Uji Ingatan, dan ikut Kuis Kelas Live.",
    meta: "Otorisasi Gerbang HITL #2 · Hidrasi aset penuh di Incognito",
    to: "/masuk",
    cta: "Uji QR & Kuis →",
  },
  {
    code: "04",
    tag: "RUANG KELAS & PRESENTASI",
    title: "Smartboard (/screen) & Remote HP (/remote)",
    description:
      "Pasangkan layar kelas atau proyektor lewat kode QR 6 karakter tanpa mengetik kata sandi di perangkat bersama. Kendalikan langkah, kirim foto buku dari kamera HP, dan buka penutup kuis langsung.",
    meta: "Pairing 5 detik · Laser sentuh · Tutup/Buka label kuis",
    to: "/screen",
    cta: "Buka Smartboard /screen →",
  },
] as const;

export function HomeEconomicImpact() {
  return (
    <section id="artefak" className="bg-white border-b border-[#E5E7EB] py-14 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#2563EB]">
              DAMPAK EKONOMI DIGITAL &amp; ARTEFAK END-TO-END
            </p>
            <h2
              className="mt-2 text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-[#111827]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Satu papan visual menghasilkan empat aset edukasi &amp; produktivitas nyata.
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#4B5563]">
              Di ekonomi digital Indonesia, guru, pengelola bimbingan belajar UMKM, dan kreator
              edukasi menghabiskan berjam-jam membuat slide, merekam video, lalu mengetik soal
              cetak secara terpisah. Skema memadatkan seluruh alur itu ke satu ruang kerja
              kolaboratif manusia dan agen.
            </p>
          </div>

          <div className="lg:col-span-4 border border-[#E5E7EB] bg-[#FAF9F6] p-4 grid grid-cols-2 gap-3">
            <div>
              <p className="font-mono text-xl font-bold text-[#111827]">1 → 4</p>
              <p className="text-[11px] text-[#4B5563] mt-0.5">
                Satu sesi papan menghasilkan 4 format distribusi
              </p>
            </div>
            <div className="border-l border-[#E5E7EB] pl-3">
              <p className="font-mono text-xl font-bold text-[#2563EB]">100% ID</p>
              <p className="text-[11px] text-[#4B5563] mt-0.5">
                Antarmuka, rumus KaTeX, TTS, &amp; lembar cetak Indonesia
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {END_TO_END_ARTIFACTS.map((item) => (
            <article
              key={item.code}
              className="border border-[#E5E7EB] bg-white hover:border-[#2563EB] transition-colors p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#2563EB]">
                    {item.code}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                    {item.tag}
                  </span>
                </div>
                <h3
                  className="text-lg font-bold tracking-[-0.02em] text-[#111827]"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {item.title}
                </h3>
                <p className="text-xs sm:text-[13px] leading-6 text-[#4B5563]">
                  {item.description}
                </p>
              </div>

              <div className="pt-3.5 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] text-[#6B7280]">{item.meta}</span>
                <Link
                  to={item.to}
                  className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                >
                  {item.cta}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
