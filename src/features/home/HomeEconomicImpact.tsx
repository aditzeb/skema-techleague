import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../lib/auth";

const READY_OUTPUTS = [
  {
    code: "01",
    tag: "VIDEO",
    title: "Video MP4 16:9 & 9:16",
    description:
      "Render video animasi bersuara langsung di browser. Kamera otomatis mendekat ke pin yang dibahas.",
    actionType: "judge" as const,
    cta: "Uji ekspor MP4 →",
  },
  {
    code: "02",
    tag: "CETAK PDF",
    title: "Lembar Kerja A4",
    description:
      "Ubah papan jadi PDF ringkasan belajar atau Mode Kuis Kosong lengkap dengan Kunci Jawaban Halaman 2 dan QR.",
    actionType: "judge" as const,
    cta: "Uji PDF A4 →",
  },
  {
    code: "03",
    tag: "TANPA LOGIN",
    title: "Link QR & Kuis Live",
    description:
      "Siswa cukup pindai QR. Foto dan pin tampil utuh di Incognito lengkap dengan tombol Uji Ingatan dan Kuis Kelas.",
    actionType: "judge" as const,
    cta: "Uji QR & Kuis →",
  },
  {
    code: "04",
    tag: "LAYAR KELAS",
    title: "Smartboard & Remote HP",
    description:
      "Pasangkan proyektor lewat kode 6 huruf tanpa password. Ganti langkah dan buka jawaban kuis langsung dari HP.",
    actionType: "screen" as const,
    cta: "Buka Smartboard →",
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
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-9">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#2563EB]">
            OUTPUT END-TO-END
          </p>
          <h2
            className="mt-2 text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-[#111827]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Satu papan. Empat hasil siap pakai.
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#4B5563]">
            Tidak perlu pindah-pindah aplikasi slide, rekam layar, dan ketik soal lagi.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {READY_OUTPUTS.map((item) => (
            <article
              key={item.code}
              className="border border-[#E5E7EB] bg-white hover:border-[#2563EB] transition-colors p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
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

              <div className="pt-3 border-t border-[#E5E7EB]">
                {item.actionType === "screen" ? (
                  <Link
                    to="/screen"
                    className="inline-flex items-center text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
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
                    className="inline-flex items-center text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap cursor-pointer disabled:opacity-55"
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
