import { Link } from "react-router-dom";
import { SkemaLogo } from "../../components/shared/SkemaLogo";
import { COMPETITION_INSTITUTION } from "../../data/team";

export function HomeFooter() {
  return (
    <footer className="bg-white py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <SkemaLogo variant="light" height={22} />
            <span className="text-[#D1D5DB]" aria-hidden="true">|</span>
            <img
              src={COMPETITION_INSTITUTION.logoUrl}
              alt="Logo Resmi Universitas Kristen Indonesia Tomohon"
              className="w-7 h-7 object-contain"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#4B5563]">
            <a
              href={COMPETITION_INSTITUTION.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#111827] transition-colors"
            >
              Repositori GitHub Publik ↗
            </a>
            <a href="#akses-juri" className="hover:text-[#111827] transition-colors">
              Panduan Uji Juri
            </a>
            <Link to="/masuk" className="hover:text-[#111827] transition-colors">
              Mode Juri (/masuk)
            </Link>
            <Link to="/screen" className="hover:text-[#111827] transition-colors">
              Mode Smartboard (/screen)
            </Link>
            <Link to="/remote" className="hover:text-[#111827] transition-colors">
              Remote HP (/remote)
            </Link>
          </div>
        </div>

        <div className="pt-5 border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6B7280]">
          <p>
            Skema — Karya Cabang Software Development · Tech League GDGoC IPB · Universitas Kristen Indonesia Tomohon
          </p>
          <p className="font-mono text-[11px] text-[#6B7280]">
            skema-techleague.web.app
          </p>
        </div>
      </div>
    </footer>
  );
}
