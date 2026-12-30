import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { COMPETITION_INSTITUTION } from "../../data/team";
import { useAuth } from "../../lib/auth";
import { resolveTransition, TRANSITION_SMOOTH_SETTLE } from "../../lib/motion";

export function HomeHero() {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const { signInWithJudgeDemo } = useAuth();
  const [launching, setLaunching] = useState(false);

  const handleTryJudgeOneClick = async () => {
    setLaunching(true);
    try {
      await signInWithJudgeDemo();
      navigate("/app?juri=1");
    } finally {
      setLaunching(false);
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
          className="max-w-4xl"
        >
          {/* Label Tema Resmi Lomba */}
          <p className="inline-flex items-center gap-2 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.1em] text-[#2563EB] bg-white border border-[#2563EB]/30 px-3 py-1">
            TECH LEAGUE GDGOC IPB · AGENTIC ERA: HUMAN-AI COLLABORATION IN THE DIGITAL ECONOMY
          </p>

          {/* Judul Utama Singkat & Jelas */}
          <h1
            className="mt-5 text-[32px] sm:text-[46px] lg:text-[52px] font-bold tracking-[-0.035em] leading-[1.1] text-[#111827]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Papan Tulis AI yang Menggambar, Menjelaskan, dan Selalu Minta Izin Anda.
          </h1>

          {/* Subjudul Bahasa Sehari-hari */}
          <p className="mt-5 text-[15px] sm:text-[17px] leading-[1.68] text-[#374151] max-w-3xl">
            Cukup ketik pertanyaan atau unggah foto buku. Skema membantu guru, siswa, dan kreator
            membuat papan belajar bersuara, video MP4, lembar kerja A4, dan kuis kelas—tanpa takut
            AI jalan sendiri.
          </p>

          {/* Dua Tombol Aksi Utama */}
          <div className="mt-7 flex flex-col sm:flex-row sm:items-center gap-3">
            <button
              type="button"
              disabled={launching}
              onClick={() => {
                void handleTryJudgeOneClick();
              }}
              data-hero-judge-cta="true"
              className="inline-flex items-center justify-center bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold px-6 py-3.5 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {launching ? "Membuka Ruang Kerja..." : "Coba Mode Juri (1-Klik) →"}
            </button>

            <a
              href="#arsitektur-agen"
              className="inline-flex items-center justify-center border border-[#111827] hover:bg-[#111827] hover:text-white bg-white text-[#111827] text-sm font-semibold px-6 py-3.5 transition-colors"
            >
              Lihat Cara Kerja
            </a>
          </div>
        </motion.div>

        {/* Strip Akses Pengujian Juri (tanpa titik menggantung) */}
        <div
          id="akses-juri"
          className="mt-9 bg-white border border-[#E5E7EB] grid grid-cols-1 md:grid-cols-12"
        >
          <div className="md:col-span-4 px-5 py-4 border-b md:border-b-0 md:border-r border-[#E5E7EB] bg-[#FAF9F6] flex flex-col justify-center">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#2563EB]">
              AKSES PENGUJIAN JURI
            </p>
            <p
              className="mt-1 text-sm font-semibold text-[#111827]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Bisa langsung dicoba dalam 5 menit
            </p>
          </div>

          <div className="md:col-span-5 px-5 py-4 border-b md:border-b-0 md:border-r border-[#E5E7EB] flex flex-col justify-center gap-1.5">
            <p className="text-xs text-[#111827] font-medium leading-5">
              Langsung coba tanpa daftar · Sudah ada 3 contoh papan · Aktif hingga{" "}
              {COMPETITION_INSTITUTION.activeUntil}
            </p>
            <p className="text-[11.5px] text-[#4B5563] leading-5">
              Coba 3 izin kendali manusia, 8 fitur AI, foto berpin, rumus bersuara Indonesia,
              video MP4 9:16, lembar kerja A4, dan QR kelas.
            </p>
          </div>

          <div className="md:col-span-3 px-5 py-4 flex items-center justify-between md:justify-end gap-3">
            <Link
              to="/masuk"
              className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
            >
              Halaman /masuk →
            </Link>
            <span className="text-[#D1D5DB]" aria-hidden="true">|</span>
            <Link
              to="/screen"
              className="text-xs font-medium text-[#4B5563] hover:text-[#111827] whitespace-nowrap"
            >
              Smartboard
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
