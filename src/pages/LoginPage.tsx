import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { SkemaLogo } from "../components/shared/SkemaLogo";
import { COMPETITION_INSTITUTION, TEAM_NAME, TEAM_UNIVERSITIES } from "../data/team";
import { formatSkemaAuthErrorId, useAuth } from "../lib/auth";
import { resolveTransition, TRANSITION_SMOOTH_SETTLE } from "../lib/motion";

function OfficialGoogleLogo() {
  return (
    <svg width="17" height="17" viewBox="0 0 18 18" aria-hidden="true">
      <path
        d="M17.64 9.20455C17.64 8.56636 17.5827 7.95273 17.4764 7.36364H9V10.845H13.8436C13.635 11.97 13.0009 12.9232 12.0477 13.5614V15.8195H14.9564C16.6582 14.2527 17.64 11.9455 17.64 9.20455Z"
        fill="#4285F4"
      />
      <path
        d="M9 18C11.43 18 13.4673 17.1941 14.9564 15.8195L12.0477 13.5614C11.2418 14.1014 10.2109 14.4205 9 14.4205C6.65591 14.4205 4.67182 12.8373 3.96409 10.71H0.957275V13.0418C2.43818 15.9832 5.48182 18 9 18Z"
        fill="#34A853"
      />
      <path
        d="M3.96409 10.71C3.78409 10.17 3.68182 9.59318 3.68182 9C3.68182 8.40682 3.78409 7.83 3.96409 7.29V4.95818H0.957275C0.347727 6.17318 0 7.54773 0 9C0 10.4523 0.347727 11.8268 0.957275 13.0418L3.96409 10.71Z"
        fill="#FBBC05"
      />
      <path
        d="M9 3.57955C10.3214 3.57955 11.5077 4.03364 12.4405 4.92545L15.0218 2.34409C13.4632 0.891818 11.4259 0 9 0C5.48182 0 2.43818 2.01682 0.957275 4.95818L3.96409 7.29C4.67182 5.16273 6.65591 3.57955 9 3.57955Z"
        fill="#EA4335"
      />
    </svg>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const reducedMotion = useReducedMotion();
  const {
    user,
    isJudgeMode,
    hasJudgeEnvCredentials,
    loading,
    signInWithJudgeDemo,
    signInWithGoogle,
    signInWithEmail,
  } = useAuth();

  const [submittingJudge, setSubmittingJudge] = useState(false);
  const [submittingGoogle, setSubmittingGoogle] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submittingEmail, setSubmittingEmail] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const nextUrl = () => {
    const forward = new URLSearchParams();
    const prompt = searchParams.get("prompt");
    const board = searchParams.get("board");
    if (prompt) forward.set("prompt", prompt);
    if (board) forward.set("board", board);
    forward.set("juri", "1");
    const qs = forward.toString();
    return qs ? `/app?${qs}` : "/app";
  };

  useEffect(() => {
    if (!loading && (user || isJudgeMode) && searchParams.get("stay") !== "1") {
      navigate(nextUrl(), { replace: true });
    }
  }, [loading, user, isJudgeMode]);

  const handleJudgeOneClick = async () => {
    setErrorMessage(null);
    setSubmittingJudge(true);
    try {
      await signInWithJudgeDemo();
      navigate(nextUrl(), { replace: true });
    } catch (err) {
      setErrorMessage(formatSkemaAuthErrorId(err));
    } finally {
      setSubmittingJudge(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMessage(null);
    setSubmittingGoogle(true);
    try {
      await signInWithGoogle();
      navigate("/app?juri=1", { replace: true });
    } catch (err) {
      setErrorMessage(formatSkemaAuthErrorId(err));
    } finally {
      setSubmittingGoogle(false);
    }
  };

  const handleEmailLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    if (!email.trim() || !password) {
      setErrorMessage("Masukkan email dan kata sandi akun Anda.");
      return;
    }
    setSubmittingEmail(true);
    try {
      await signInWithEmail(email.trim(), password);
      navigate("/app?juri=1", { replace: true });
    } catch (err) {
      setErrorMessage(formatSkemaAuthErrorId(err));
    } finally {
      setSubmittingEmail(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white text-[#111827]">
      {/* Panel Kiri: Konteks Lomba Tech League GDGoC IPB */}
      <aside className="hidden lg:flex lg:w-[44%] shrink-0 flex-col justify-between bg-[#FAF9F6] border-r border-[#E5E7EB] relative overflow-hidden p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(17, 24, 39, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(17, 24, 39, 0.045) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        <div className="relative z-10 flex items-center justify-between gap-3">
          <Link to="/" aria-label="Kembali ke beranda Skema" className="inline-flex items-center gap-2.5">
            <SkemaLogo variant="light" height={26} />
            <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 border border-[#E5E7EB] bg-white text-[#2563EB]">
              Edisi Tech League
            </span>
          </Link>
        </div>

        <div className="relative z-10 my-auto py-8 max-w-md space-y-6">
          <div className="space-y-2.5">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#2563EB]">
              AKSES CEPAT DEWAN JURI
            </p>
            <h2
              className="text-3xl font-bold tracking-[-0.03em] leading-[1.15] text-[#111827]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Coba papan tulis AI dengan kendali penuh di tangan Anda.
            </h2>
            <p className="text-sm leading-6 text-[#4B5563]">
              Langsung masuk dalam satu klik tanpa isi formulir. Sudah tersedia 3 papan contoh
              siap uji: foto daun berpin, rumus matematika bersuara, dan alur QRIS UMKM.
            </p>
          </div>

          <div className="bg-white border border-[#E5E7EB] divide-y divide-[#E5E7EB]">
            {[
              { code: "01", title: "Anatomi Daun Berpin", desc: "Foto daun + 3 pin akurat + PDF Kuis Kosong" },
              { code: "02", title: "Turunan & Perkalian KaTeX", desc: "Rumus matematika rapi + lingkaran sorotan + suara ID" },
              { code: "03", title: "Alur Pembayaran QRIS UMKM", desc: "Alur transaksi anti-dobel + contoh SQL + Mermaid" },
            ].map((item) => (
              <div key={item.code} className="px-4 py-3 flex items-start gap-3">
                <span className="font-mono text-[11px] font-semibold text-[#2563EB] pt-0.5">
                  {item.code}
                </span>
                <div>
                  <p className="text-xs font-semibold text-[#111827]">{item.title}</p>
                  <p className="text-[11.5px] text-[#4B5563] mt-0.5">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3 pt-2">
            <div className="flex items-center gap-1.5 shrink-0">
              {TEAM_UNIVERSITIES.map((uni) => (
                <img
                  key={uni.id}
                  src={uni.logoUrl}
                  alt={`Logo Resmi ${uni.name}`}
                  title={uni.name}
                  className="w-9 h-9 object-contain shrink-0"
                />
              ))}
            </div>
            <div className="text-xs min-w-0">
              <p className="font-semibold text-[#111827]">
                {TEAM_NAME} · {COMPETITION_INSTITUTION.event}
              </p>
              <p className="font-mono text-[10.5px] text-[#6B7280] leading-snug">
                {COMPETITION_INSTITUTION.collaborationLabel}
              </p>
            </div>
          </div>
        </div>

        <footer className="relative z-10 pt-5 border-t border-[#E5E7EB] font-mono text-[10.5px] text-[#6B7280]">
          Aktif penuh hingga {COMPETITION_INSTITUTION.activeUntil} · Backend terhubung ke proyek getskema (asia-southeast1)
        </footer>
      </aside>

      {/* Panel Kanan: 2 Opsi Masuk Ramah Juri */}
      <div className="flex-1 min-w-0 flex flex-col bg-white">
        <header className="h-16 px-4 sm:px-8 border-b border-[#E5E7EB] lg:border-b-0 flex items-center justify-between gap-3">
          <Link to="/" className="inline-flex lg:invisible" aria-label="Beranda Skema">
            <SkemaLogo variant="light" height={22} />
          </Link>
          <Link
            to="/"
            className="font-mono text-xs text-[#4B5563] hover:text-[#111827] transition-colors ml-auto"
          >
            ← Kembali ke beranda
          </Link>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-10">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={resolveTransition(reducedMotion, TRANSITION_SMOOTH_SETTLE)}
            className="w-full max-w-[440px] space-y-6"
          >
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#2563EB]">
                RUANG KERJA SKEMA · EDISI TECH LEAGUE
              </p>
              <h1
                className="mt-2 text-2xl sm:text-[28px] font-bold tracking-[-0.03em] text-[#111827]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Masuk ke Ruang Kerja
              </h1>
              <p className="mt-2 text-sm leading-6 text-[#4B5563]">
                Klik Mode Juri (1-Klik) untuk langsung mencoba semua fitur AI &amp; server aktif,
                atau masuk dengan akun Google Anda sendiri.
              </p>
            </div>

            {errorMessage ? (
              <div
                role="alert"
                className="border border-[#DC2626]/40 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
              >
                {errorMessage}
              </div>
            ) : null}

            {/* Opsi 1: Masuk Mode Juri (1-Klik) */}
            <div className="border border-[#2563EB] bg-[#FAF9F6] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] uppercase tracking-wider font-semibold text-[#2563EB]">
                  REKOMENDASI PENGUJIAN JURI
                </span>
                <span className="font-mono text-[10px] text-[#4B5563]">
                  3 papan contoh siap uji
                </span>
              </div>
              <button
                type="button"
                disabled={submittingJudge || submittingGoogle}
                onClick={() => {
                  void handleJudgeOneClick();
                }}
                data-judge-oneclick-btn="true"
                className="w-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold py-3 px-4 transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
              >
                <span>
                  {submittingJudge ? "Membuka Ruang Kerja Juri..." : "Masuk Mode Juri (1-Klik) →"}
                </span>
              </button>
              <p className="text-[11.5px] leading-5 text-[#4B5563]">
                {hasJudgeEnvCredentials
                  ? "Langsung masuk ke akun demo juri terverifikasi — semua fitur AI, suara Indonesia, QR, dan Smartboard langsung aktif."
                  : "Membuka 3 papan contoh, 3 izin kendali manusia, ekspor PDF A4 & MP4 langsung tanpa daftar."}
              </p>
            </div>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#E5E7EB]" />
              <span className="mx-3 font-mono text-[10.5px] uppercase tracking-wider text-[#6B7280]">
                Atau akun penuh
              </span>
              <div className="flex-grow border-t border-[#E5E7EB]" />
            </div>

            {/* Opsi 2: Masuk dengan Google */}
            <button
              type="button"
              disabled={submittingGoogle || submittingJudge}
              onClick={() => {
                void handleGoogleLogin();
              }}
              className="w-full border border-[#111827] hover:bg-[#F8F9FA] bg-white text-[#111827] text-sm font-medium py-3 px-4 transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2.5"
            >
              <OfficialGoogleLogo />
              <span>{submittingGoogle ? "Menghubungkan Google..." : "Masuk dengan Google"}</span>
            </button>

            {/* Opsional: Masuk Email & Sandi */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowEmailForm((prev) => !prev)}
                className="font-mono text-[11px] text-[#6B7280] hover:text-[#111827] transition-colors cursor-pointer"
              >
                {showEmailForm ? "Sembunyikan masuk email" : "Sudah punya akun email? Masuk manual →"}
              </button>

              {showEmailForm ? (
                <form onSubmit={handleEmailLogin} className="mt-3 space-y-3 border-t border-[#E5E7EB] pt-3">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-medium text-[#374151] mb-1">
                      Alamat Email
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@kampus.ac.id"
                      className="w-full border border-[#D1D5DB] focus:border-[#2563EB] px-3 py-2 text-sm text-[#111827] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="login-password" className="block text-xs font-medium text-[#374151] mb-1">
                      Kata Sandi
                    </label>
                    <input
                      id="login-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full border border-[#D1D5DB] focus:border-[#2563EB] px-3 py-2 text-sm text-[#111827] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingEmail}
                    className="w-full bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-medium py-2.5 px-4 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {submittingEmail ? "Memproses..." : "Masuk dengan Email"}
                  </button>
                </form>
              ) : null}
            </div>
          </motion.div>
        </main>
      </div>
    </div>
  );
}
