import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "../../lib/auth";

interface DemoPlanStep {
  readonly id: string;
  readonly toolName: string;
  readonly title: string;
  readonly caption: string;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly labelSide: "left" | "right";
  readonly pinTitle: string;
  readonly pinNote: string;
}

const DEMO_PLAN_STEPS: readonly DemoPlanStep[] = [
  {
    id: "step_surface",
    toolName: "petakan_pin_foto",
    title: "Tambatkan Pin 1: Permukaan Helai Daun",
    caption:
      "Kursor Skema mengarah ke lapisan permukaan daun yang menyerap sinar matahari sebagai sumber energi fotosintesis.",
    anchorX: 43,
    anchorY: 36,
    labelSide: "left",
    pinTitle: "Permukaan Daun",
    pinNote: "Menyerap energi matahari",
  },
  {
    id: "step_veins",
    toolName: "petakan_pin_foto",
    title: "Tambatkan Pin 2: Tulang Daun Utama (Xilem)",
    caption:
      "Panah penunjuk mengarah tepat ke tulang daun tengah yang mengalirkan air dari akar dan menyalurkan hasil gula.",
    anchorX: 55,
    anchorY: 54,
    labelSide: "right",
    pinTitle: "Tulang Daun Utama",
    pinNote: "Jalur air xilem & floem",
  },
  {
    id: "step_stomata",
    toolName: "gambar_kanvas",
    title: "Tambatkan Pin 3: Stomata & Ringkasan",
    caption:
      "Lingkaran merah menandai area pori stomata bawah daun tempat pertukaran CO2 dan oksigen berlangsung.",
    anchorX: 60,
    anchorY: 71,
    labelSide: "right",
    pinTitle: "Pori Stomata",
    pinNote: "Pertukaran CO2 & O2",
  },
];

type SimPhase = "awaiting_approval" | "running" | "completed" | "interrupted";

export function HomeInteractiveDemo() {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const { signInWithJudgeDemo } = useAuth();

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    DEMO_PLAN_STEPS.map((s) => s.id)
  );
  const [phase, setPhase] = useState<SimPhase>("awaiting_approval");
  const [activeStepIdx, setActiveStepIdx] = useState<number>(-1);
  const [revealedCount, setRevealedCount] = useState<number>(0);

  const activeSteps = DEMO_PLAN_STEPS.filter((s) => selectedIds.includes(s.id));

  useEffect(() => {
    if (phase !== "running") return;
    if (activeSteps.length === 0) {
      setPhase("completed");
      return;
    }

    const startStep = activeStepIdx < 0 ? 0 : activeStepIdx;
    if (activeStepIdx < 0) {
      setActiveStepIdx(0);
      setRevealedCount(1);
      return;
    }

    const timer = window.setTimeout(() => {
      if (startStep < activeSteps.length - 1) {
        setActiveStepIdx(startStep + 1);
        setRevealedCount(startStep + 2);
      } else {
        setPhase("completed");
      }
    }, 2100);

    return () => window.clearTimeout(timer);
  }, [phase, activeStepIdx, activeSteps.length]);

  const toggleStep = (id: string) => {
    if (phase === "running") return;
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev; // minimal 1 langkah aktif
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  const handleApproveAndRun = () => {
    setRevealedCount(0);
    setActiveStepIdx(-1);
    setPhase("running");
  };

  const handleInterrupt = () => {
    setPhase("interrupted");
  };

  const handleReset = () => {
    setPhase("awaiting_approval");
    setActiveStepIdx(-1);
    setRevealedCount(0);
  };

  const currentStep =
    activeStepIdx >= 0 ? activeSteps[Math.min(activeStepIdx, activeSteps.length - 1)] : null;

  const cursorX = currentStep ? currentStep.anchorX : 50;
  const cursorY = currentStep ? currentStep.anchorY : 48;

  return (
    <section id="demo-langsung" className="bg-white border-b border-[#E5E7EB] py-14 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#2563EB]">
              DEMO LANGSUNG · GERBANG PERSETUJUAN RENCANA (HITL)
            </p>
            <h2
              className="mt-2 text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-[#111827]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Coba kendali manusia sebelum agen menggambar di atas foto asli.
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#4B5563]">
              Pilih langkah yang ingin Anda izinkan pada kartu Gerbang HITL #1, lalu klik{" "}
              <strong className="font-semibold text-[#111827]">Setujui &amp; Jalankan Agen</strong>{" "}
              untuk melihat kursor hidup Skema menambatkan pin secara bertahap.
            </p>
          </div>

          <button
            type="button"
            onClick={async () => {
              await signInWithJudgeDemo();
              navigate("/app?juri=1");
            }}
            className="self-start md:self-auto inline-flex items-center gap-1.5 border border-[#E5E7EB] hover:border-[#111827] px-3.5 py-2 text-xs font-semibold text-[#111827] transition-colors cursor-pointer"
          >
            <span>Buka di Kanvas Penuh</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>

        {/* Grid 2 Kolom (Mobile Stack Rapi tanpa Potong Label pada 360px-390px) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#E5E7EB] bg-[#FAF9F6]">
          {/* Kolom Kiri: Kartu Gerbang HITL #1 */}
          <div className="lg:col-span-5 p-4 sm:p-6 bg-white border-b lg:border-b-0 lg:border-r border-[#E5E7EB] flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#2563EB]">
                    GERBANG HITL #1 · PERSETUJUAN RENCANA
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[#111827]">
                    Instruksi: &ldquo;Jelaskan bagian daun ini untuk siswa kelas 10&rdquo;
                  </p>
                </div>
                <span
                  className={`font-mono text-[10px] px-2 py-0.5 border shrink-0 ${
                    phase === "awaiting_approval"
                      ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                      : phase === "running"
                        ? "border-[#111827] bg-[#111827] text-white"
                        : phase === "interrupted"
                          ? "border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]"
                          : "border-[#15803D] bg-[#F0FDF4] text-[#15803D]"
                  }`}
                >
                  {phase === "awaiting_approval"
                    ? "MENUNGGU IZIN"
                    : phase === "running"
                      ? "BERJALAN"
                      : phase === "interrupted"
                        ? "DIHENTIKAN"
                        : "SELESAI"}
                </span>
              </div>

              <div className="space-y-2">
                {DEMO_PLAN_STEPS.map((step, idx) => {
                  const checked = selectedIds.includes(step.id);
                  const activeIndex = activeSteps.findIndex((s) => s.id === step.id);
                  const isActiveNow =
                    phase === "running" && activeIndex === activeStepIdx;
                  const isDone =
                    checked &&
                    activeIndex >= 0 &&
                    (phase === "completed" || activeIndex < activeStepIdx);

                  return (
                    <label
                      key={step.id}
                      className={`flex items-start gap-2.5 p-2.5 border transition-colors cursor-pointer ${
                        isActiveNow
                          ? "border-[#2563EB] bg-[#EFF6FF]/60"
                          : checked
                            ? "border-[#E5E7EB] bg-[#FAF9F6]"
                            : "border-[#F3F4F6] bg-white opacity-60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={phase === "running"}
                        onChange={() => toggleStep(step.id)}
                        className="mt-0.5 h-4 w-4 accent-[#2563EB] cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#111827]">
                            {idx + 1}. {step.title}
                          </span>
                          {isDone ? (
                            <span className="font-mono text-[9.5px] text-[#15803D] shrink-0">
                              Selesai
                            </span>
                          ) : isActiveNow ? (
                            <span className="font-mono text-[9.5px] text-[#2563EB] shrink-0">
                              Aktif
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 font-mono text-[10px] text-[#6B7280]">
                          tool: {step.toolName}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              {/* Narasi Langkah Aktif */}
              <div className="border border-[#E5E7EB] bg-[#FAF9F6] p-3 min-h-[74px]">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                  {phase === "interrupted"
                    ? "GERBANG HITL #3 · INTERUPSI MANUSIA"
                    : "NARASI LANGKAH TERPADU"}
                </p>
                <p className="mt-1 text-xs leading-5 text-[#111827]">
                  {phase === "interrupted"
                    ? "Siklus agen dihentikan seketika oleh manusia. Pengguna dapat mengubah pilihan langkah atau mengarahkan fokus ke bagian lain."
                    : currentStep
                      ? currentStep.caption
                      : "Agen menahan eksekusi hingga Anda menyetujui rencana di atas. Centang atau hapus langkah sesuai kebutuhan kelas."}
                </p>
              </div>
            </div>

            {/* Tombol Kendali Gerbang */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5E7EB]">
              {phase === "running" ? (
                <button
                  type="button"
                  onClick={handleInterrupt}
                  className="flex-1 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold py-2.5 px-4 transition-colors cursor-pointer"
                >
                  Hentikan Tengah Proses (HITL #3)
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleApproveAndRun}
                    data-demo-approve-btn="true"
                    className="flex-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold py-2.5 px-4 transition-colors cursor-pointer"
                  >
                    {phase === "completed" || phase === "interrupted"
                      ? "Setujui & Ulangi Simulasi"
                      : "Setujui & Jalankan Agen"}
                  </button>
                  {phase !== "awaiting_approval" ? (
                    <button
                      type="button"
                      onClick={handleReset}
                      className="border border-[#E5E7EB] hover:border-[#111827] bg-white text-[#111827] text-xs font-medium py-2.5 px-3.5 transition-colors cursor-pointer"
                    >
                      Atur Ulang
                    </button>
                  ) : null}
                </>
              )}
            </div>
          </div>

          {/* Kolom Kanan: Kanvas Foto Berpin + Kursor Hidup Skema */}
          <div className="lg:col-span-7 p-4 sm:p-6 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#4B5563]">
              <span className="truncate">KANVAS VISUAL · /demos/leaf-photo.jpg</span>
              <span className="shrink-0 text-[#2563EB]">
                {revealedCount}/{activeSteps.length} pin aktif
              </span>
            </div>

            {/* Area Kanvas 16:10 */}
            <div className="relative aspect-[4/3] sm:aspect-[16/10] bg-white border border-[#E5E7EB] skema-paper-grid overflow-hidden">
              <img
                src="/demos/leaf-photo.jpg"
                alt="Foto makro daun hijau segar untuk simulasi pin Skema"
                className="absolute inset-0 w-full h-full object-contain p-4 sm:p-6 select-none pointer-events-none"
                draggable={false}
              />

              {/* Garis Panah & Titik Pin SVG (Presisi di Semua Ukuran Layar) */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                {activeSteps.slice(0, revealedCount).map((step, idx) => {
                  const isLatest = idx === activeStepIdx;
                  const targetX = step.labelSide === "left" ? 18 : 82;
                  const targetY = idx === 0 ? 22 : idx === 1 ? 50 : 78;

                  return (
                    <g key={step.id}>
                      <motion.path
                        d={`M ${targetX} ${targetY} L ${step.anchorX} ${step.anchorY}`}
                        fill="none"
                        stroke={isLatest ? "#2563EB" : "#111827"}
                        strokeWidth={isLatest ? "0.75" : "0.55"}
                        initial={reducedMotion ? false : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      />
                      {step.id === "step_stomata" ? (
                        <motion.ellipse
                          cx={step.anchorX}
                          cy={step.anchorY}
                          rx="7"
                          ry="5.5"
                          fill="none"
                          stroke="#DC2626"
                          strokeWidth="0.7"
                          initial={reducedMotion ? false : { pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                        />
                      ) : null}
                      <circle
                        cx={step.anchorX}
                        cy={step.anchorY}
                        r={isLatest ? "1.9" : "1.5"}
                        fill={isLatest ? "#2563EB" : "#111827"}
                        stroke="#FFFFFF"
                        strokeWidth="0.6"
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Label Pin Desktop (di dalam bingkai aman tanpa terpotong) */}
              <div className="hidden sm:block pointer-events-none absolute inset-0">
                {activeSteps.slice(0, revealedCount).map((step, idx) => {
                  const isLatest = idx === activeStepIdx;
                  const topPct = idx === 0 ? 12 : idx === 1 ? 42 : 70;
                  return (
                    <motion.div
                      key={step.id}
                      initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25 }}
                      style={{ top: `${topPct}%` }}
                      className={`absolute max-w-[168px] px-2.5 py-1.5 bg-white/95 border shadow-[0_2px_8px_rgba(17,24,39,0.06)] ${
                        step.labelSide === "left" ? "left-2.5" : "right-2.5"
                      } ${isLatest ? "border-[#2563EB]" : "border-[#D1D5DB]"}`}
                    >
                      <p className="text-[11px] font-semibold text-[#111827] leading-tight">
                        {idx + 1}. {step.pinTitle}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[#4B5563] leading-tight">
                        {step.pinNote}
                      </p>
                    </motion.div>
                  );
                })}
              </div>

              {/* Kursor Hidup Skema */}
              {phase === "running" || phase === "completed" ? (
                <motion.div
                  aria-hidden="true"
                  initial={false}
                  animate={{ left: `${cursorX}%`, top: `${cursorY}%` }}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { duration: 0.55, ease: [0.22, 1, 0.36, 1] }
                  }
                  className="pointer-events-none absolute z-20 -translate-x-1 -translate-y-1"
                >
                  <svg width="16" height="18" viewBox="0 0 18 20" fill="none">
                    <path
                      d="M1 1L16 9.5L8.6 11L5.6 18.5L1 1Z"
                      fill="#2563EB"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="ml-2.5 -mt-1 inline-block px-2 py-0.5 rounded-full bg-[#2563EB] text-white font-sans text-[10px] font-semibold shadow-sm">
                    Skema
                  </span>
                </motion.div>
              ) : null}
            </div>

            {/* Kartu Label Pin Khusus Mobile (< 640px) agar NOL label terpotong di 360px-390px */}
            <div className="sm:hidden grid grid-cols-1 gap-1.5">
              {revealedCount === 0 ? (
                <p className="text-[11.5px] text-[#6B7280] bg-white border border-[#E5E7EB] px-3 py-2">
                  Tekan &ldquo;Setujui &amp; Jalankan Agen&rdquo; di atas untuk melihat pin muncul di foto.
                </p>
              ) : (
                activeSteps.slice(0, revealedCount).map((step, idx) => (
                  <div
                    key={step.id}
                    className={`px-3 py-2 bg-white border flex items-center justify-between gap-2 ${
                      idx === activeStepIdx ? "border-[#2563EB]" : "border-[#E5E7EB]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#111827] truncate">
                        Pin {idx + 1}: {step.pinTitle}
                      </p>
                      <p className="text-[11px] text-[#4B5563] truncate">{step.pinNote}</p>
                    </div>
                    <span className="font-mono text-[10px] text-[#2563EB] shrink-0">
                      {step.toolName}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
