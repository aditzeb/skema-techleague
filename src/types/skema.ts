export type SkemaMode = "fast_draw" | "deep_plan";

export interface SkemaModeMeta {
  readonly id: SkemaMode;
  readonly label: string;
  readonly shortcut: string;
  readonly summary: string;
}

export const SKEMA_MODES: readonly SkemaModeMeta[] = [
  {
    id: "fast_draw",
    label: "Sketsa Cepat",
    shortcut: "1",
    summary: "Sketsa bertahap cepat dengan narasi ringkas langkah demi langkah.",
  },
  {
    id: "deep_plan",
    label: "Rencana Mendalam",
    shortcut: "2",
    summary: "Pemecahan struktural mendalam untuk sistem padat dan penurunan rumus.",
  },
] as const;

export type SkemaTemplateId =
  | "teaching_classroom"
  | "photo_visual_lab"
  | "study_math"
  | "system_design"
  | "strategy_pitch"
  | "doc_briefing"
  | "video_storyboard";

export interface SkemaTemplateMeta {
  readonly id: SkemaTemplateId;
  readonly label: string;
  readonly description: string;
  readonly defaultMode: SkemaMode;
  readonly placeholder: string;
  readonly samplePrompt: string;
}

export const SKEMA_TEMPLATES: readonly SkemaTemplateMeta[] = [
  {
    id: "teaching_classroom",
    label: "Mengajar & Kelas",
    description:
      "Materi kelas, ritme papan pintar, analogi sehari-hari, dan kuis pemahaman siswa.",
    defaultMode: "fast_draw",
    placeholder:
      "Jelaskan materi kelas secara runtut dengan analogi mudah dan kuis cepat...",
    samplePrompt:
      "Jelaskan bagaimana sistem peredaran darah manusia memompa darah kaya oksigen bertahap untuk siswa SMA lengkap dengan kartu kuis kelas",
  },
  {
    id: "photo_visual_lab",
    label: "Lab Foto & Visual",
    description:
      "Foto anatomi, spesimen sains, gambar buku paket, dan ilustrasi berpin presisi.",
    defaultMode: "fast_draw",
    placeholder:
      "Unggah foto atau gambar buku untuk diberi pin, atau minta Skema melukis penampang berlabel...",
    samplePrompt:
      "Lukis penampang daun dikotil bersih dengan pin penanda untuk epidermis, palisade, xilem, dan stomata",
  },
  {
    id: "study_math",
    label: "Belajar & Matematika",
    description:
      "Penurunan rumus bertahap, persamaan KaTeX tajam, bedah pembuktian, dan uji ingatan.",
    defaultMode: "fast_draw",
    placeholder:
      "Turunkan rumus bertahap, bedah bukti kalkulus, atau uraikan persamaan langkah demi langkah...",
    samplePrompt:
      "Jelaskan turunan fungsi f(x) = x^2 menggunakan definisi limit dan aturan rantai langkah demi langkah",
  },
  {
    id: "system_design",
    label: "Desain Sistem",
    description:
      "Arsitektur terdistribusi, alur API, skema basis data, dan skenario kegagalan.",
    defaultMode: "deep_plan",
    placeholder:
      "Petakan alur pembayaran QRIS anti-dobel dengan jalur coba ulang dan catatan transaksi...",
    samplePrompt:
      "Gambar alur pembayaran QRIS UMKM anti-dobel dengan gerbang API, pengecek kunci unik, dan buku besar transaksi",
  },
  {
    id: "strategy_pitch",
    label: "Strategi & Ekonomi Digital",
    description:
      "Model bisnis UMKM, corong produk, pohon keputusan, dan peta jalan eksekutif.",
    defaultMode: "fast_draw",
    placeholder:
      "Uraikan alur digitalisasi bimbel dan kelas daring dari akuisisi hingga retensi siswa...",
    samplePrompt:
      "Petakan model ekonomi digital bimbingan belajar lokal dengan modul interaktif dan retensi siswa",
  },
  {
    id: "doc_briefing",
    label: "Ringkasan Dokumen & Riset",
    description:
      "Merangkum PDF, makalah riset, dan dokumen kebijakan menjadi peta visual terstruktur.",
    defaultMode: "deep_plan",
    placeholder:
      "Lampirkan PDF/URL atau tempel kutipan dokumen untuk diubah menjadi peta visual...",
    samplePrompt:
      "Ubah ringkasan tata kelola kolaborasi manusia dan agen AI menjadi alur kendali berlapis",
  },
  {
    id: "video_storyboard",
    label: "Video & Storyboard",
    description:
      "Pelajaran mikro visual 30–60 detik siap ekspor video MP4 9:16 dan 16:9 dengan pembuka kuat.",
    defaultMode: "fast_draw",
    placeholder:
      "Susun penjelasan visual 45 detik dengan hook tajam untuk Reels, Shorts, atau YouTube...",
    samplePrompt:
      "Buat storyboard penjelasan visual 45 detik tentang cara kerja fotosintesis untuk ekspor MP4 9:16",
  },
] as const;

const CANONICAL_TEMPLATE_IDS = new Set<SkemaTemplateId>(
  SKEMA_TEMPLATES.map((t) => t.id)
);

export function normalizeWorkspaceModeId(raw: unknown): SkemaTemplateId | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (CANONICAL_TEMPLATE_IDS.has(trimmed as SkemaTemplateId)) {
    return trimmed as SkemaTemplateId;
  }
  const lower = trimmed.toLowerCase();
  if (lower.includes("classroom") || lower.includes("mengajar") || lower.includes("kelas")) {
    return "teaching_classroom";
  }
  if (lower.includes("photo") || lower.includes("visual") || lower.includes("foto")) {
    return "photo_visual_lab";
  }
  if (lower.includes("math") || lower.includes("matematika")) {
    return "study_math";
  }
  if (lower.includes("system") || lower.includes("sistem")) {
    return "system_design";
  }
  if (lower.includes("strategy") || lower.includes("strategi")) {
    return "strategy_pitch";
  }
  if (lower.includes("doc") || lower.includes("dokumen")) {
    return "doc_briefing";
  }
  if (lower.includes("video") || lower.includes("storyboard")) {
    return "video_storyboard";
  }
  return null;
}

export type ProfileRoleId =
  | "teacher_educator"
  | "university_student"
  | "high_school_student"
  | "software_engineer"
  | "founder_product"
  | "researcher_academic"
  | "content_creator"
  | "lifelong_learner";

export interface UserProfile {
  readonly uid: string;
  readonly email: string | null;
  readonly emailVerified?: boolean;
  readonly displayName: string | null;
  readonly photoURL: string | null;
  readonly isJudgeDemo?: boolean;
  readonly defaultWorkspaceMode?: SkemaTemplateId;
  readonly defaultDrawMode?: SkemaMode;
}
