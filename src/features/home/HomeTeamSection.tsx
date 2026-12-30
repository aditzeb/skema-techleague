import { useState } from "react";
import { COMPETITION_INSTITUTION, TEAM_MEMBERS, type TeamMember } from "../../data/team";

function TeamPhotoFrame({ member }: { readonly member: TeamMember }) {
  const [imgFailed, setImgFailed] = useState(false);
  const showRealPhoto =
    Boolean(member.photoUrl) && !member.isPlaceholderPhoto && !imgFailed;

  return (
    <div className="relative aspect-[4/5] w-full bg-[#F3F4F6] border-b border-[#E5E7EB] overflow-hidden">
      {showRealPhoto && member.photoUrl ? (
        <img
          src={member.photoUrl}
          alt={`Foto ${member.name} — ${member.university}`}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#F3F4F6] text-[#6B7280] select-none">
          <svg width="56" height="56" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <circle cx="32" cy="24" r="11" stroke="#9CA3AF" strokeWidth="1.5" />
            <path
              d="M14 54C15.5 43.5 22.8 38 32 38C41.2 38 48.5 43.5 50 54"
              stroke="#9CA3AF"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <span
            className="font-mono text-lg font-semibold tracking-[0.14em] text-[#4B5563]"
            aria-hidden="true"
          >
            {member.initials}
          </span>
        </div>
      )}
    </div>
  );
}

function resolveBalancedGridClass(memberCount: number): string {
  if (memberCount <= 1) {
    return "grid grid-cols-1 max-w-[360px] mx-auto";
  }
  if (memberCount === 2) {
    return "grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-2xl mx-auto";
  }
  if (memberCount === 3) {
    return "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto";
  }
  return "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5";
}

export function HomeTeamSection() {
  const gridClass = resolveBalancedGridClass(TEAM_MEMBERS.length);

  return (
    <section id="tim" className="bg-[#FAF9F6] border-b border-[#E5E7EB] py-14 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Tajuk Seksi + Lencana Resmi Universitas Kristen Indonesia Tomohon */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-6 border-b border-[#E5E7EB]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#2563EB]">
              PESERTA CABANG SOFTWARE DEVELOPMENT
            </p>
            <h2
              className="mt-2 text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-[#111827]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Tim Pengembang
            </h2>
          </div>

          <div className="inline-flex items-center gap-3.5 bg-white border border-[#E5E7EB] px-4 py-3 self-start md:self-auto">
            <img
              src={COMPETITION_INSTITUTION.logoUrl}
              alt="Logo Resmi Universitas Kristen Indonesia Tomohon"
              className="w-11 h-11 object-contain shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#111827] leading-snug">
                {COMPETITION_INSTITUTION.name}
              </p>
              <p className="font-mono text-[10.5px] text-[#6B7280] mt-0.5">
                {COMPETITION_INSTITUTION.event} · {COMPETITION_INSTITUTION.track}
              </p>
            </div>
          </div>
        </div>

        {/* Grid Anggota Otomatis Simetris (1, 2, 3, maupun 4 Anggota) */}
        <div className={gridClass}>
          {TEAM_MEMBERS.map((member) => (
            <article
              key={member.id}
              className="bg-white border border-[#E5E7EB] flex flex-col overflow-hidden"
            >
              <TeamPhotoFrame member={member} />

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <h3
                    className="text-lg font-bold tracking-[-0.02em] text-[#111827]"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    {member.name}
                  </h3>
                  <p className="text-xs font-semibold text-[#2563EB]">{member.role}</p>
                  <p className="text-xs leading-5 text-[#4B5563] pt-1">{member.focusArea}</p>
                </div>

                {/* Footer Kartu: Logo Resmi UKIT + Nama Kampus + Tautan Profil */}
                <div className="pt-3.5 border-t border-[#E5E7EB] flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={member.universityLogoUrl}
                      alt={`Logo ${member.university}`}
                      className="w-7 h-7 object-contain shrink-0"
                    />
                    <span className="text-[11px] font-medium text-[#374151] leading-tight">
                      {member.university}
                    </span>
                  </div>

                  {member.githubUrl ? (
                    <a
                      href={member.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[10.5px] text-[#4B5563] hover:text-[#2563EB] shrink-0"
                    >
                      GitHub ↗
                    </a>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
