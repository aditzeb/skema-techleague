import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SkemaLogo } from "../../components/shared/SkemaLogo";
import { COMPETITION_INSTITUTION, TEAM_NAME } from "../../data/team";
import { useAuth } from "../../lib/auth";

const NAV_LINKS = [
  { href: "#demo-langsung", label: "Coba Demo" },
  { href: "#arsitektur-agen", label: "Cara Kerja" },
  { href: "#hasil", label: "Hasil" },
  { href: "#tim", label: "Tim" },
] as const;

export function HomeNavbar() {
  const navigate = useNavigate();
  const { signInWithJudgeDemo } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [launching, setLaunching] = useState(false);

  const handleOpenJudgeMode = async () => {
    setLaunching(true);
    try {
      await signInWithJudgeDemo();
      navigate("/app?juri=1");
    } finally {
      setLaunching(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E5E7EB]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Kiri: Logo Resmi Skema + Tag Lomba */}
        <div className="flex items-center gap-2.5 min-w-0">
          <Link to="/" aria-label="Beranda Skema Tech League" className="inline-flex items-center shrink-0">
            <SkemaLogo variant="light" height={24} />
          </Link>
          <span className="hidden md:inline-flex items-center px-2 py-0.5 border border-[#E5E7EB] bg-[#FAF9F6] font-mono text-[10px] text-[#4B5563] whitespace-nowrap">
            {TEAM_NAME} · Tech League GDGoC IPB
          </span>
        </div>

        {/* Tengah: Tautan Ringkas */}
        <nav aria-label="Navigasi utama" className="hidden lg:flex items-center gap-6">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-xs font-medium text-[#4B5563] hover:text-[#111827] transition-colors whitespace-nowrap"
            >
              {item.label}
            </a>
          ))}
          <a
            href={COMPETITION_INSTITUTION.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#4B5563] hover:text-[#111827] transition-colors whitespace-nowrap"
          >
            <span>GitHub</span>
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path
                d="M3.5 8.5L8.5 3.5M4.5 3.5H8.5V7.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
        </nav>

        {/* Kanan: Tombol Utama + Menu Mobile */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={launching}
            onClick={() => {
              void handleOpenJudgeMode();
            }}
            className="inline-flex items-center justify-center bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold px-3 sm:px-3.5 py-2 transition-colors disabled:opacity-55 cursor-pointer whitespace-nowrap"
          >
            <span className="sm:hidden">{launching ? "Membuka..." : "Mode Juri →"}</span>
            <span className="hidden sm:inline">
              {launching ? "Membuka..." : "Coba Sekarang (Mode Juri) →"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label="Buka menu navigasi"
            className="lg:hidden w-9 h-9 border border-[#E5E7EB] hover:border-[#111827] bg-white flex items-center justify-center text-[#111827] cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              {menuOpen ? (
                <path
                  d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M2.5 4.5H13.5M2.5 8H13.5M2.5 11.5H13.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Menu Mobile */}
      {menuOpen ? (
        <nav
          aria-label="Navigasi seluler"
          className="lg:hidden border-t border-[#E5E7EB] bg-white px-4 py-3 space-y-1"
        >
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280] pb-1.5 border-b border-[#F3F4F6]">
            {TEAM_NAME} · Tech League · Software Development
          </p>
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="block py-2 text-sm font-medium text-[#111827] hover:text-[#2563EB]"
            >
              {item.label}
            </a>
          ))}
          <a
            href={COMPETITION_INSTITUTION.repoUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => setMenuOpen(false)}
            className="block py-2 text-sm font-medium text-[#111827] hover:text-[#2563EB]"
          >
            GitHub ↗
          </a>
          <div className="pt-2 border-t border-[#E5E7EB] flex items-center gap-2">
            <Link
              to="/masuk"
              onClick={() => setMenuOpen(false)}
              className="flex-1 text-center border border-[#111827] py-2 text-xs font-medium text-[#111827]"
            >
              Halaman Masuk
            </Link>
            <Link
              to="/screen"
              onClick={() => setMenuOpen(false)}
              className="flex-1 text-center border border-[#E5E7EB] py-2 text-xs font-medium text-[#4B5563]"
            >
              Smartboard
            </Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
