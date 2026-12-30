import type { SkemaMode, SkemaTemplateId } from "../../types/skema";
import type {
  AgentPlanProposal,
  AgentPlanSubTask,
  AgentToolName,
  AgentToolTraceEntry,
  HitlGateId,
} from "./agentTypes";

let traceCounter = 0;

function nextTraceId(prefix: string): string {
  traceCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${traceCounter}`;
}

export interface DecomposePlanInput {
  readonly prompt: string;
  readonly mode: SkemaMode;
  readonly templateId: SkemaTemplateId;
  readonly inputSource?: "text" | "voice";
  readonly hasAttachedPhoto: boolean;
  readonly attachedPhotoTitle?: string;
  readonly paintVisualRequested: boolean;
  readonly voiceEnabled: boolean;
  readonly selectedLabel?: string;
}

/**
 * Orkestrator Dekomposisi Tugas Agen (Gerbang HITL #1):
 * Memecah instruksi tingkat tinggi pengguna menjadi 3–5 sub-tugas terstruktur
 * beserta pemetaan tool nyata sebelum mengeksekusi panggilan backend.
 */
export function decomposePromptToPlan(input: DecomposePlanInput): AgentPlanProposal {
  const prompt = input.prompt.trim();
  const lower = prompt.toLowerCase();
  const wantsMath =
    input.templateId === "study_math" ||
    /rumus|persamaan|turunan|integral|perkalian|matematika|limit|gradien|katex|kuadrat|pecahan/.test(
      lower
    );
  const wantsVisual =
    input.paintVisualRequested ||
    (!input.hasAttachedPhoto &&
      /lukis|ilustrasi|penampang|gambar anatomi|diagram potongan/.test(lower));

  const tasks: AgentPlanSubTask[] = [
    {
      id: "task_plan",
      title: "Susun struktur materi & alur langkah penjelasan",
      detail:
        input.mode === "deep_plan"
          ? "Dekomposisi mendalam antar kelompok konsep, relasi sebab-akibat, dan intisari."
          : "Susun 3–4 langkah ringkas bertahap dalam Bahasa Indonesia.",
      toolName: "rencanakan_pelajaran",
      enabled: true,
    },
  ];

  if (input.hasAttachedPhoto) {
    tasks.push({
      id: "task_pin_photo",
      title: `Petakan pin penanda pada foto "${input.attachedPhotoTitle || "Unggahan"}"`,
      detail: "Menambatkan koordinat (x, y) presisi & catatan samping tanpa menggambar ulang foto.",
      toolName: "petakan_pin_foto",
      enabled: true,
    });
  } else if (wantsVisual) {
    tasks.push({
      id: "task_paint_visual",
      title: "Lukis ilustrasi edukasi bersih & tambatkan label pin",
      detail: "Menghasilkan ilustrasi visual terverifikasi dengan pin penanda interaktif.",
      toolName: "lukis_visual",
      enabled: true,
    });
  }

  tasks.push({
    id: "task_draw_canvas",
    title: wantsMath
      ? "Gambar kartu rumus KaTeX, panah alur & lingkaran sorotan"
      : input.selectedLabel
        ? `Cabangkan penjelasan visual dari "${input.selectedLabel}"`
        : "Gambar simpul, kelompok, panah & kartu intisari di kanvas",
    detail:
      "Menata elemen Excalidraw secara deterministik tanpa tumpang tindih dengan kamera terpandu.",
    toolName: "gambar_kanvas",
    enabled: true,
  });

  if (input.voiceEnabled) {
    tasks.push({
      id: "task_tts_id",
      title: "Sintesis narasi suara Bahasa Indonesia tersinkron",
      detail: "Membacakan setiap tahap & persamaan matematika secara alami seiring kursor bergerak.",
      toolName: "sintesis_suara_id",
      enabled: true,
    });
  } else {
    tasks.push({
      id: "task_tts_id",
      title: "Siapkan narasi teks & opsi suara Bahasa Indonesia",
      detail: "Aktifkan bila ingin agen sekaligus membacakan narasi suara saat menggambar.",
      toolName: "sintesis_suara_id",
      enabled: false,
    });
  }

  return {
    id: nextTraceId("plan"),
    prompt,
    mode: input.mode,
    templateId: input.templateId,
    inputSource: input.inputSource ?? "text",
    hasAttachedPhoto: input.hasAttachedPhoto,
    attachedPhotoTitle: input.attachedPhotoTitle,
    includeVisual: wantsVisual,
    includeVoice: input.voiceEnabled,
    selectedLabel: input.selectedLabel,
    tasks,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Mengubah pilihan manusia di Gerbang #1 menjadi arahan eksekusi akhir yang
 * memastikan agen hanya menjalankan sub-tugas yang disetujui manusia.
 */
export function buildApprovedExecutionSpec(proposal: AgentPlanProposal): {
  readonly prompt: string;
  readonly paintVisualRequested: boolean;
  readonly voiceEnabled: boolean;
  readonly enabledTools: readonly AgentToolName[];
} {
  const enabledTasks = proposal.tasks.filter((t) => t.enabled);
  const disabledTasks = proposal.tasks.filter((t) => !t.enabled);

  const enabledTools = enabledTasks.map((t) => t.toolName);
  const paintVisualRequested =
    proposal.includeVisual &&
    !proposal.hasAttachedPhoto &&
    enabledTasks.some((t) => t.toolName === "lukis_visual");
  const voiceEnabled =
    proposal.includeVoice &&
    enabledTasks.some((t) => t.toolName === "sintesis_suara_id");

  if (disabledTasks.length === 0) {
    return {
      prompt: proposal.prompt,
      paintVisualRequested,
      voiceEnabled,
      enabledTools,
    };
  }

  const approvedTitles = enabledTasks.map((t, i) => `${i + 1}. ${t.title}`).join("; ");
  const prompt = `${proposal.prompt}\n[Batasan persetujuan manusia — jalankan hanya langkah berikut dalam Bahasa Indonesia: ${approvedTitles}]`;

  return {
    prompt,
    paintVisualRequested,
    voiceEnabled,
    enabledTools,
  };
}

export function createTraceEntry(params: {
  readonly toolName: AgentToolName;
  readonly argsSummary: string;
  readonly status: AgentToolTraceEntry["status"];
  readonly approvedByHuman: boolean;
  readonly gate: HitlGateId;
  readonly resultSummary?: string;
}): AgentToolTraceEntry {
  return {
    id: nextTraceId("tool"),
    toolName: params.toolName,
    argsSummary: params.argsSummary,
    status: params.status,
    startedAtMs: typeof performance !== "undefined" ? performance.now() : Date.now(),
    approvedByHuman: params.approvedByHuman,
    gate: params.gate,
    ...(params.resultSummary ? { resultSummary: params.resultSummary } : {}),
  };
}

export function finalizeTraceEntry(
  entry: AgentToolTraceEntry,
  status: "Selesai" | "Dibatalkan Manusia" | "Gagal",
  resultSummary?: string
): AgentToolTraceEntry {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  const durationMs = Math.max(1, Math.round(now - entry.startedAtMs));
  return {
    ...entry,
    status,
    durationMs,
    ...(resultSummary ? { resultSummary } : {}),
  };
}
