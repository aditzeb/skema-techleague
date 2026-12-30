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
    description: "Memecah permintaan Anda jadi 3–5 langkah jelas sebelum AI mulai menggambar.",
    gate: "gerbang_1",
  },
  {
    name: "lukis_visual",
    label: "Lukis Gambar Edukasi",
    description: "Membuat gambar diagram atau ilustrasi bersih untuk membantu penjelasan di papan.",
    gate: "gerbang_1",
  },
  {
    name: "petakan_pin_foto",
    label: "Pasang Pin di Foto",
    description: "Menaruh pin penunjuk tepat di gambar buku paket atau foto yang Anda unggah.",
    gate: "gerbang_1",
  },
  {
    name: "gambar_kanvas",
    label: "Gambar di Papan Tulis",
    description: "Menggambar kotak, panah, rumus matematika, dan sorotan langsung di papan interaktif.",
    gate: "gerbang_1",
  },
  {
    name: "sintesis_suara_id",
    label: "Bacakan Suara Indonesia",
    description: "Membacakan penjelasan dan rumus matematika dalam suara Bahasa Indonesia yang jelas.",
    gate: "gerbang_1",
  },
  {
    name: "publikasi_tautan_qr",
    label: "Bagikan Link & QR",
    description: "Membuat link baca-saja dan kode QR agar siswa bisa belajar ulang tanpa login.",
    gate: "gerbang_2",
  },
  {
    name: "mulai_kuis_kelas",
    label: "Mulai Kuis Kelas",
    description: "Membuka kuis langsung dari HP siswa tanpa daftar dengan rekap nilai otomatis.",
    gate: "gerbang_2",
  },
  {
    name: "kirim_ke_smartboard",
    label: "Tampilkan di Smartboard",
    description: "Mengirim papan ke layar kelas atau proyektor lengkap dengan remote dari HP.",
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
