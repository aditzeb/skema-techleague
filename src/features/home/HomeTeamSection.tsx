import { useState } from "react";
import {
  TEAM_ADVISOR,
  TEAM_MEMBERS,
  TEAM_NAME,
  TEAM_UNIVERSITIES,
  type TeamAdvisor,
  type TeamMember,
} from "../../data/team";

function TeamPhotoFrame({ member }: { readonly member: TeamMember }) {
  const [imgFailed, setImgFailed] = useState(false);
  const showRealPhoto = Boolean(member.photoUrl) && !imgFailed;

  return (
    <div className="relative aspect-[4/5] w-full bg-[#F3F4F6] border-b border-[#E5E7EB] overflow-hidden">
      {showRealPhoto && member.photoUrl ? (
        <img
          src={member.photoUrl}
          alt={`Foto ${member.name}, ${member.university}`}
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

function AdvisorAvatar({ advisor }: { readonly advisor: TeamAdvisor }) {
  const [imgFailed, setImgFailed] = useState(false);
  const showPhoto = Boolean(advisor.photoUrl) && !imgFailed;

  return (
    <div className="w-11 h-11 border border-[#E5E7EB] bg-[#F3F4F6] flex items-center justify-center shrink-0 overflow-hidden select-none">
      {showPhoto && advisor.photoUrl ? (
        <img
          src={advisor.photoUrl}
          alt={`Foto ${advisor.name}, ${advisor.role}`}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <span className="font-mono text-xs font-semibold tracking-[0.12em] text-[#374151]">
          {advisor.initials}
        </span>
      )}
    </div>
  );
}

export function HomeTeamSection() {
  return (
    <section id="tim" className="scroll-mt-16 bg-[#FAF9F6] border-b border-[#E5E7EB] py-14 sm:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        {/* Header Seksi Tim CAG + Lencana Kolaborasi Dua Kampus */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[#E5E7EB]">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#2563EB]">
              PESERTA CABANG SOFTWARE DEVELOPMENT · TECH LEAGUE GDGOC IPB
            </p>
            <h2
              className="mt-2 text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-[#111827]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {TEAM_NAME}
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
            {TEAM_UNIVERSITIES.map((uni) => (
              <div
                key={uni.id}
                className="inline-flex items-center gap-3 bg-white border border-[#E5E7EB] px-3.5 py-2.5"
              >
                <img
                  src={uni.logoUrl}
                  alt={`Logo Resmi ${uni.name}`}
                  className="w-8 h-8 object-contain shrink-0"
                />
                <span className="text-xs sm:text-[13px] font-semibold text-[#111827] leading-snug">
                  {uni.name}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Grid 3 Kolom Simetris untuk Peserta Inti */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {TEAM_MEMBERS.map((member) => (
            <article
              key={member.id}
              className="bg-white border border-[#E5E7EB] flex flex-col overflow-hidden"
            >
              <TeamPhotoFrame member={member} />

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <h3
                    className="text-[17px] font-bold tracking-[-0.02em] leading-snug text-[#111827]"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    {member.name}
                  </h3>
                  <p className="text-xs font-semibold text-[#2563EB]">{member.role}</p>
                  <p className="font-mono text-[11.5px] text-[#4B5563] pt-0.5">
                    {member.programStudi} · {member.nim}
                  </p>
                </div>

                {/* Footer Kartu: Logo Resmi Kampus + Nama Kampus + Tautan LinkedIn */}
                <div className="pt-3.5 border-t border-[#E5E7EB] min-h-[46px] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={member.universityLogoUrl}
                      alt={`Logo Resmi ${member.university}`}
                      className="w-7 h-7 object-contain shrink-0"
                    />
                    <span className="text-[11.5px] font-medium text-[#374151] leading-tight">
                      {member.university}
                    </span>
                  </div>

                  <a
                    href={member.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[11px] font-medium text-[#4B5563] hover:text-[#2563EB] transition-colors shrink-0 whitespace-nowrap"
                  >
                    LinkedIn ↗
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Kartu Advisor Ringkas di Bawah Grid Utama */}
        <div className="bg-white border border-[#E5E7EB] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <AdvisorAvatar advisor={TEAM_ADVISOR} />
            <div className="min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <p
                className="text-[15px] font-bold tracking-[-0.015em] text-[#111827]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {TEAM_ADVISOR.name}
              </p>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] px-2 py-0.5 border border-[#E5E7EB] bg-[#FAF9F6] text-[#4B5563]">
                {TEAM_ADVISOR.role}
              </span>
            </div>
          </div>

          <a
            href={TEAM_ADVISOR.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center border border-[#E5E7EB] hover:border-[#2563EB] bg-white hover:bg-[#EFF6FF] px-3.5 py-2 font-mono text-[11px] font-medium text-[#111827] hover:text-[#2563EB] transition-colors shrink-0 self-start sm:self-auto whitespace-nowrap"
          >
            LinkedIn ↗
          </a>
        </div>
      </div>
    </section>
  );
}
