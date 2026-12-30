import type { SkemaMode, SkemaTemplateId } from "../../types/skema";

export type AgentToolName =
  | "rencanakan_pelajaran"
  | "lukis_visual"
  | "petakan_pin_foto"
  | "gambar_kanvas"
  | "sintesis_suara_id"
  | "publikasi_tautan_qr"
  | "mulai_kuis_kelas"
  | "kirim_ke_smartboard";

export type HitlGateId = "gerbang_1" | "gerbang_2" | "gerbang_3";

export type AgentToolStatus =
  | "Menunggu Persetujuan"
  | "Berjalan"
  | "Selesai"
  | "Dibatalkan Manusia"
  | "Gagal";

export type AgentRunState =
  | "idle"
  | "awaiting_plan_approval"
  | "executing"
  | "awaiting_external_auth"
  | "interrupted"
  | "completed"
  | "cancelled";

export interface AgentToolDefinition {
  readonly name: AgentToolName;
  readonly label: string;
  readonly description: string;
  readonly gate: "gerbang_1" | "gerbang_2";
}

export const AGENT_TOOL_DEFINITIONS: readonly AgentToolDefinition[] = [
  {
    name: "rencanakan_pelajaran",
    label: "Rencanakan Pelajaran",
    description: "Memecah instruksi pengguna menjadi 3–5 sub-tugas terstruktur dan urutan langkah visual.",
    gate: "gerbang_1",
  },
  {
    name: "lukis_visual",
    label: "Lukis Visual Berlabel",
    description: "Menghasilkan ilustrasi penampang atau diagram edukasi bersih melalui Cloud Function.",
    gate: "gerbang_1",
  },
  {
    name: "petakan_pin_foto",
    label: "Petakan Pin Foto",
    description: "Menambatkan koordinat pin presisi dan panah penunjuk pada foto buku paket atau spesimen.",
    gate: "gerbang_1",
  },
  {
    name: "gambar_kanvas",
    label: "Gambar Kanvas Excalidraw",
    description: "Menerjemahkan operasi semantik menjadi simpul, rumus KaTeX, panah, dan sorotan interaktif.",
    gate: "gerbang_1",
  },
  {
    name: "sintesis_suara_id",
    label: "Sintesis Suara Indonesia",
    description: "Menormalisasi persamaan matematika ke ucapan Indonesia lalu memutar narasi suara natural.",
    gate: "gerbang_1",
  },
  {
    name: "publikasi_tautan_qr",
    label: "Publikasi Tautan QR",
    description: "Menerbitkan cuplikan baca-saja (/r/:shareId) & aset gambar agar siswa memindai tanpa login.",
    gate: "gerbang_2",
  },
  {
    name: "mulai_kuis_kelas",
    label: "Mulai Kuis Kelas Live",
    description: "Membuka sesi kuis langsung tanpa login siswa dengan rekap nilai agregat real-time.",
    gate: "gerbang_2",
  },
  {
    name: "kirim_ke_smartboard",
    label: "Kirim ke Smartboard",
    description: "Mendorong papan aktif beserta kontrol langkah dan penutup kuis ke layar kelas (/screen).",
    gate: "gerbang_2",
  },
] as const;

export interface AgentPlanSubTask {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly toolName: AgentToolName;
  readonly enabled: boolean;
}

export interface AgentPlanProposal {
  readonly id: string;
  readonly prompt: string;
  readonly mode: SkemaMode;
  readonly templateId: SkemaTemplateId;
  readonly inputSource: "text" | "voice";
  readonly hasAttachedPhoto: boolean;
  readonly attachedPhotoTitle?: string;
  readonly includeVisual: boolean;
  readonly includeVoice: boolean;
  readonly selectedLabel?: string;
  readonly tasks: readonly AgentPlanSubTask[];
  readonly createdAt: string;
}

export interface AgentToolTraceEntry {
  readonly id: string;
  readonly toolName: AgentToolName;
  readonly argsSummary: string;
  readonly status: AgentToolStatus;
  readonly startedAtMs: number;
  readonly durationMs?: number;
  readonly approvedByHuman: boolean;
  readonly gate: HitlGateId;
  readonly resultSummary?: string;
}

export type ExternalActionKind =
  | "publikasi_tautan_qr"
  | "mulai_kuis_kelas"
  | "kirim_ke_smartboard";

export interface ExternalAuthRequest {
  readonly id: string;
  readonly toolName: ExternalActionKind;
  readonly title: string;
  readonly destinationLabel: string;
  readonly boardTitle: string;
  readonly publicDataSummary: readonly string[];
  readonly privacyNote: string;
  readonly confirmLabel: string;
}
