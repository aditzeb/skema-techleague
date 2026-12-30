import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../lib/auth";

const READY_OUTPUTS = [
  {
    code: "01",
    tag: "VIDEO PEMBELAJARAN",
    title: "Video Penjelasan MP4 (16:9 & 9:16)",
    description:
      "Buat video animasi bersuara langsung dari browser. Kamera otomatis mengikuti pin yang dibahas, siap unggah ke YouTube, Reels, Shorts, atau grup kelas.",
    meta: "Teks selalu terbaca · Format 9:16 & 16:9 · Langsung dari browser",
    actionType: "judge" as const,
    cta: "Uji ekspor MP4 →",
  },
  {
    code: "02",
    tag: "SOAL & RINGKASAN CETAK",
    title: "Lembar Kerja Cetak A4 (Mode Kuis Kosong)",
    description:
      "Satu klik ubah papan jadi PDF A4 hemat tinta. Bisa pilih versi ringkasan belajar atau kuis isian kosong lengkap dengan Kunci Jawaban Halaman 2 dan QR.",
    meta: "Ukuran A4 siap cetak · Kolom Nama/Kelas · Kunci jawaban otomatis",
    actionType: "judge" as const,
    cta: "Uji PDF A4 →",
  },
  {
    code: "03",
    tag: "BELAJAR TANPA LOGIN",
    title: "Link QR Putar Ulang & Kuis Kelas",
    description:
      "Bagikan papan lewat QR di layar kelas. Gambar & pin tetap muncul meski siswa tidak login, lengkap dengan tombol Uji Ingatan dan Kuis Kelas langsung.",
    meta: "Minta izin dulu sebelum dibagikan · Siswa langsung pindai",
    actionType: "judge" as const,
    cta: "Uji QR & Kuis →",
  },
  {
    code: "04",
    tag: "LAYAR KELAS & PROYEKTOR",
    title: "Smartboard (/screen) & Remote HP (/remote)",
    description:
      "Pasangkan layar kelas dengan kode 6 huruf tanpa mengetik kata sandi. Guru bisa ganti langkah, foto buku dari HP, dan buka jawaban kuis dari jauh.",
    meta: "Pasang 5 detik · Laser sentuh · Tutup/buka label kuis",
    actionType: "screen" as const,
    cta: "Buka Smartboard /screen →",
  },
] as const;

export function HomeEconomicImpact() {
  const navigate = useNavigate();
  const { signInWithJudgeDemo } = useAuth();
  const [launchingCode, setLaunchingCode] = useState<string | null>(null);

  const handleOpenJudgeWorkspace = async (code: string) => {
    setLaunchingCode(code);
    try {
      await signInWithJudgeDemo();
      navigate("/app?juri=1");
    } finally {
      setLaunchingCode(null);
    }
  };

  return (
    <section id="hasil" className="bg-white border-b border-[#E5E7EB] py-14 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#2563EB]">
              4 HASIL SIAP PAKAI · MANFAAT NYATA DI EKONOMI DIGITAL
            </p>
            <h2
              className="mt-2 text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-[#111827]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Satu papan tulis, langsung jadi empat hasil siap pakai.
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#4B5563]">
              Guru, pengelola bimbel, mahasiswa, dan kreator tak perlu lagi membuat slide, merekam
              video, lalu mengetik soal cetak secara terpisah. Semua selesai dalam satu ruang kerja.
            </p>
          </div>

          <div className="lg:col-span-4 border border-[#E5E7EB] bg-[#FAF9F6] p-4 grid grid-cols-2 gap-3">
            <div>
              <p className="font-mono text-xl font-bold text-[#111827]">1 → 4</p>
              <p className="text-[11px] text-[#4B5563] mt-0.5">
                Satu papan langsung jadi 4 format siap bagikan
              </p>
            </div>
            <div className="border-l border-[#E5E7EB] pl-3">
              <p className="font-mono text-xl font-bold text-[#2563EB]">100% ID</p>
              <p className="text-[11px] text-[#4B5563] mt-0.5">
                Tampilan, rumus, suara, dan soal berbahasa Indonesia
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {READY_OUTPUTS.map((item) => (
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
                {item.actionType === "screen" ? (
                  <Link
                    to="/screen"
                    className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                  >
                    {item.cta}
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={launchingCode !== null}
                    onClick={() => {
                      void handleOpenJudgeWorkspace(item.code);
                    }}
                    className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap cursor-pointer disabled:opacity-55"
                  >
                    {launchingCode === item.code ? "Membuka..." : item.cta}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
