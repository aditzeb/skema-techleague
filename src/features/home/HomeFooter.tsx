import { Link } from "react-router-dom";
import { SkemaLogo } from "../../components/shared/SkemaLogo";
import { COMPETITION_INSTITUTION, TEAM_NAME, TEAM_UNIVERSITIES } from "../../data/team";

export function HomeFooter() {
  return (
    <footer className="bg-white py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-wrap items-center gap-3">
            <SkemaLogo variant="light" height={22} />
            <span className="text-[#D1D5DB]" aria-hidden="true">|</span>
            <div className="inline-flex items-center gap-2">
              {TEAM_UNIVERSITIES.map((uni) => (
                <img
                  key={uni.id}
                  src={uni.logoUrl}
                  alt={`Logo Resmi ${uni.name}`}
                  title={uni.name}
                  className="w-7 h-7 object-contain shrink-0"
                />
              ))}
              <span className="font-mono text-[11px] font-semibold text-[#374151] pl-0.5">
                {TEAM_NAME}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#4B5563]">
            <a
              href={COMPETITION_INSTITUTION.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#111827] transition-colors"
            >
              GitHub ↗
            </a>
            <a href="#akses-juri" className="hover:text-[#111827] transition-colors">
              Cara Uji Juri
            </a>
            <Link to="/masuk" className="hover:text-[#111827] transition-colors">
              Halaman /masuk
            </Link>
            <Link to="/screen" className="hover:text-[#111827] transition-colors">
              Smartboard (/screen)
            </Link>
            <Link to="/remote" className="hover:text-[#111827] transition-colors">
              Remote HP (/remote)
            </Link>
          </div>
        </div>

        <div className="pt-5 border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6B7280]">
          <p>
            Skema oleh {TEAM_NAME} · Cabang Software Development · Tech League GDGoC IPB
          </p>
          <p className="font-mono text-[11px] text-[#6B7280]">
            skema-techleague.web.app
          </p>
        </div>
      </div>
    </footer>
  );
}
