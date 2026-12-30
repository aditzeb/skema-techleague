import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "../../lib/auth";
import { resolveTransition, TRANSITION_SMOOTH_SETTLE } from "../../lib/motion";
import { saveHeroPendingPrompt } from "../../lib/pendingPrompt";

const QUICK_PROMPT_CHIPS = [
  {
    label: "Anatomi daun hijau",
    prompt: "Jelaskan anatomi daun hijau dan proses fotosintesisnya secara bertahap",
  },
  {
    label: "Rumus energi kinetik",
    prompt:
      "Jelaskan rumus energi kinetik E = 1/2 x m x v^2 dengan contoh benda 2 kg bergerak 3 m/s",
  },
  {
    label: "Cara kerja QRIS UMKM",
    prompt:
      "Jelaskan alur pembayaran QRIS untuk kasir UMKM dari pelanggan pindai sampai dana tercatat",
  },
] as const;

export function HomeHero() {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const { signInWithJudgeDemo } = useAuth();

  const inputRef = useRef<HTMLInputElement | null>(null);
  const [promptInput, setPromptInput] = useState("");
  const [submittingPrompt, setSubmittingPrompt] = useState(false);
  const [launchingJudge, setLaunchingJudge] = useState(false);

  const handleSubmitHeroPrompt = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = promptInput.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }
    setSubmittingPrompt(true);
    try {
      saveHeroPendingPrompt(trimmed);
      void signInWithJudgeDemo();
      navigate("/app");
    } finally {
      setSubmittingPrompt(false);
    }
  };

  const handlePickChip = (prompt: string) => {
    setPromptInput(prompt);
    inputRef.current?.focus();
  };

  const handleOpenJudgeExamples = async () => {
    setLaunchingJudge(true);
    try {
      await signInWithJudgeDemo();
      navigate("/app?juri=1");
    } finally {
      setLaunchingJudge(false);
    }
  };

  return (
    <section className="skema-drafting-hero border-b border-[#E5E7EB]">
      <div className="skema-drafting-grid-layer" aria-hidden="true" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-12 sm:pt-16 sm:pb-16">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={resolveTransition(reducedMotion, TRANSITION_SMOOTH_SETTLE)}
          className="max-w-3xl"
        >
          {/* Tag Atas 1 Baris Bersih */}
          <p className="inline-flex items-center font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.12em] text-[#2563EB] bg-white border border-[#2563EB]/30 px-3 py-1">
            TECH LEAGUE GDGOC IPB · SOFTWARE DEVELOPMENT
          </p>

          {/* Judul Utama Pendek & Punchy */}
          <h1
            className="mt-5 text-[34px] sm:text-[48px] lg:text-[56px] font-bold tracking-[-0.035em] leading-[1.06] text-[#111827]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Ketik topiknya. Biar AI yang gambar dan jelaskan.
          </h1>

          {/* Subjudul Maks 2 Kalimat Pendek */}
          <p className="mt-4 text-[15px] sm:text-[17px] leading-[1.65] text-[#374151] max-w-2xl">
            Tulis pertanyaan atau unggah foto buku. Skema menggambar di papan tulis sambil
            menjelaskan pakai suara, lalu mengubahnya jadi video MP4, lembar A4, dan kuis kelas.
            Anda tetap pegang izin sebelum AI berjalan.
          </p>

          {/* Kotak Input Langsung di Hero */}
          <form
            onSubmit={(e) => {
              void handleSubmitHeroPrompt(e);
            }}
            data-hero-prompt-form="true"
            className="mt-7 bg-white border border-[#111827]/20 focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/15 shadow-[0_2px_14px_rgba(17,24,39,0.05)] p-1.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 transition-all"
          >
            <input
              ref={inputRef}
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              data-hero-prompt-input="true"
              aria-label="Ketik pertanyaan atau topik belajar"
              placeholder="Ketik apa saja, misal: Jelaskan fotosintesis daun atau rumus energi kinetik..."
              className="flex-1 min-w-0 bg-transparent px-3.5 py-3 text-sm text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
            />
            <button
              type="submit"
              disabled={submittingPrompt}
              data-hero-prompt-submit="true"
              className="shrink-0 inline-flex items-center justify-center bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold px-6 py-3 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submittingPrompt ? "Membuka..." : "Jelaskan →"}
            </button>
          </form>

          {/* 3 Chip Contoh Cepat */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#6B7280] mr-1">
              Coba cepat:
            </span>
            {QUICK_PROMPT_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                data-hero-chip={chip.label}
                onClick={() => handlePickChip(chip.prompt)}
                className="px-3 py-1.5 bg-white hover:bg-[#EFF6FF] border border-[#E5E7EB] hover:border-[#2563EB] text-xs font-medium text-[#374151] hover:text-[#2563EB] transition-colors cursor-pointer"
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* 2 Tautan Sekunder Rapi */}
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-[13px] font-semibold">
            <button
              type="button"
              disabled={launchingJudge}
              onClick={() => {
                void handleOpenJudgeExamples();
              }}
              data-hero-judge-cta="true"
              className="text-[#111827] hover:text-[#2563EB] underline underline-offset-4 decoration-[#D1D5DB] hover:decoration-[#2563EB] transition-colors cursor-pointer disabled:opacity-55"
            >
              {launchingJudge
                ? "Membuka Papan Contoh..."
                : "Buka 3 Papan Contoh (Mode Juri)"}
            </button>
            <a
              href="#demo-langsung"
              className="text-[#4B5563] hover:text-[#111827] transition-colors"
            >
              Lihat Demo Izin AI ↓
            </a>
          </div>
        </motion.div>

        {/* Indikator Ringkas 1 Baris */}
        <div
          id="akses-juri"
          className="mt-10 pt-5 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3 text-xs text-[#4B5563]"
        >
          <p className="font-mono text-[11.5px] text-[#374151]">
            Tanpa daftar · 3 papan siap uji · Aktif sampai 19 Jan 2027
          </p>
          <div className="flex items-center gap-4 font-medium">
            <Link to="/masuk" className="text-[#2563EB] hover:underline">
              Halaman /masuk →
            </Link>
            <Link to="/screen" className="text-[#4B5563] hover:text-[#111827]">
              Smartboard
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
