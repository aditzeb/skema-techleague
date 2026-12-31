export interface TeamUniversity {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly logoUrl: string;
}

export interface TeamMember {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly nim: string;
  readonly programStudi: string;
  readonly university: string;
  readonly universityShort: string;
  readonly universityLogoUrl: string;
  readonly photoUrl: string | null;
  readonly initials: string;
  readonly linkedinUrl: string;
}

export interface TeamAdvisor {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly initials: string;
  readonly linkedinUrl: string;
  readonly photoUrl?: string;
}

export const TEAM_NAME = "Tim CAG" as const;

export const TEAM_UNIVERSITIES: readonly TeamUniversity[] = [
  {
    id: "unklab",
    name: "Universitas Klabat",
    shortName: "UNKLAB",
    logoUrl: "/logos/unklab-official.png",
  },
  {
    id: "ukit",
    name: "Universitas Kristen Indonesia Tomohon",
    shortName: "UKIT",
    logoUrl: "/logos/ukit-official.png",
  },
] as const;

export const COMPETITION_INSTITUTION = {
  teamName: TEAM_NAME,
  universities: TEAM_UNIVERSITIES,
  collaborationLabel: "Universitas Klabat & Universitas Kristen Indonesia Tomohon",
  event: "Tech League GDGoC IPB",
  track: "Software Development",
  theme: "Agentic Era: Human-AI Collaboration in the Digital Economy",
  liveUrl: "https://skema-techleague.web.app",
  repoUrl: "https://github.com/aditzeb/skema-techleague",
  activeUntil: "19 Januari 2027",
} as const;

export const TEAM_MEMBERS: readonly TeamMember[] = [
  {
    id: "grantly-antonio-edward-sorongan",
    name: "Grantly Antonio Edward Sorongan",
    role: "Fullstack Developer & Team Lead",
    nim: "105022310044",
    programStudi: "Informatika",
    university: "Universitas Klabat",
    universityShort: "UNKLAB",
    universityLogoUrl: "/logos/unklab-official.png",
    photoUrl: "/team/grantly-antonio-edward-sorongan.jpeg",
    initials: "GS",
    linkedinUrl: "https://www.linkedin.com/in/grantly-antonio-edward-sorongan-87109b349/",
  },
  {
    id: "cintami-kirana-samsini",
    name: "Cintami Kirana Samsini",
    role: "UI/UX Designer",
    nim: "105022310002",
    programStudi: "Informatika",
    university: "Universitas Klabat",
    universityShort: "UNKLAB",
    universityLogoUrl: "/logos/unklab-official.png",
    photoUrl: "/team/cintami-kirana-samsini.jpeg",
    initials: "CS",
    linkedinUrl: "https://www.linkedin.com/in/cintami-kirana-samsini-9909a2251/",
  },
  {
    id: "art-abraham-rotinsulu",
    name: "Art Abraham Rotinsulu",
    role: "Product Owner & Business Analyst",
    nim: "2608015007",
    programStudi: "Manajemen",
    university: "Universitas Kristen Indonesia Tomohon",
    universityShort: "UKIT",
    universityLogoUrl: "/logos/ukit-official.png",
    photoUrl: "/team/art-abraham-rotinsulu.jpeg",
    initials: "AR",
    linkedinUrl: "https://www.linkedin.com/in/artrotinsulu/",
  },
] as const;

export const TEAM_ADVISOR: TeamAdvisor = {
  id: "ananda-aditya",
  name: "Ananda Aditya",
  role: "Advisor",
  initials: "AA",
  linkedinUrl: "https://www.linkedin.com/in/aditzeb/",
  photoUrl: undefined,
};
