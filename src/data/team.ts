export interface TeamMember {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly university: string;
  readonly universityShort: string;
  readonly universityLogoUrl: string;
  /** Path foto di public/team/ — gunakan %20 jika nama file memiliki spasi */
  readonly photoUrl: string | null;
  readonly isPlaceholderPhoto?: boolean;
  readonly initials: string;
  readonly focusArea: string;
  readonly githubUrl?: string;
  readonly linkedinUrl?: string;
}

export const COMPETITION_INSTITUTION = {
  name: "Universitas Kristen Indonesia Tomohon",
  shortName: "UKIT",
  logoUrl: "/logos/ukit-official.png",
  event: "Tech League GDGoC IPB",
  track: "Software Development",
  theme: "Agentic Era: Human-AI Collaboration in the Digital Economy",
  liveUrl: "https://skema-techleague.web.app",
  repoUrl: "https://github.com/aditzeb/skema-techleague",
  activeUntil: "19 Januari 2027",
} as const;

/**
 * Daftar anggota tim peserta Tech League GDGoC IPB.
 * Untuk menambah anggota baru, cukup tambahkan objek ke array ini dan taruh
 * fotonya di `public/team/` — tata letak grid otomatis seimbang untuk 1–4 anggota.
 */
export const TEAM_MEMBERS: readonly TeamMember[] = [
  {
    id: "art-rotinsulu",
    name: "Art Rotinsulu",
    role: "Ketua Tim & Software Engineer",
    university: "Universitas Kristen Indonesia Tomohon",
    universityShort: "UKIT",
    universityLogoUrl: "/logos/ukit-official.png",
    photoUrl: "/team/Art%20Rotinsulu.jpeg",
    isPlaceholderPhoto: false,
    initials: "AR",
    focusArea: "Pengembangan AI Papan Tulis, Kendali Manusia (HITL), Kanvas Interaktif & Ekspor Video",
    githubUrl: "https://github.com/aditzeb",
  },
  // Contoh penambahan anggota ke-2 (hapus komentar & lengkapi data saat anggota bergabung):
  // {
  //   id: "anggota-kedua",
  //   name: "Nama Anggota Kedua",
  //   role: "UI/UX & Frontend Engineer",
  //   university: "Universitas Kristen Indonesia Tomohon",
  //   universityShort: "UKIT",
  //   universityLogoUrl: "/logos/ukit-official.png",
  //   photoUrl: "/team/anggota-kedua.jpg", // atau null untuk memakai bingkai inisial otomatis
  //   isPlaceholderPhoto: false,
  //   initials: "NA",
  //   focusArea: "Desain Tampilan, Pengujian Pengguna & Dokumentasi",
  //   githubUrl: "https://github.com/username",
  //   linkedinUrl: "https://linkedin.com/in/username",
  // },
];
