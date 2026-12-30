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
    label: "Buat Rencana Belajar",
    description: "Pecah topik jadi 3–5 langkah sebelum menggambar.",
    gate: "gerbang_1",
  },
  {
    name: "lukis_visual",
    label: "Lukis Gambar Edukasi",
    description: "Buat gambar ilustrasi bersih untuk papan tulis.",
    gate: "gerbang_1",
  },
  {
    name: "petakan_pin_foto",
    label: "Pasang Pin di Foto",
    description: "Tancapkan pin penunjuk tepat di foto unggahan.",
    gate: "gerbang_1",
  },
  {
    name: "gambar_kanvas",
    label: "Gambar di Papan Tulis",
    description: "Gambar diagram, panah alur, dan rumus KaTeX.",
    gate: "gerbang_1",
  },
  {
    name: "sintesis_suara_id",
    label: "Bacakan Suara Indonesia",
    description: "Bacakan penjelasan dan rumus pakai suara Indonesia.",
    gate: "gerbang_1",
  },
  {
    name: "publikasi_tautan_qr",
    label: "Bagikan Link & QR",
    description: "Terbitkan link dan QR belajar tanpa login.",
    gate: "gerbang_2",
  },
  {
    name: "mulai_kuis_kelas",
    label: "Mulai Kuis Kelas",
    description: "Buka kuis kelas live langsung dari HP siswa.",
    gate: "gerbang_2",
  },
  {
    name: "kirim_ke_smartboard",
    label: "Tampilkan di Smartboard",
    description: "Kirim papan ke proyektor dengan remote HP.",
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
