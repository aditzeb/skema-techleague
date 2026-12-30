import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  getBoardTurns,
  resolveHumanAnchorLabel,
  type BoardTurnThread,
  type NarrationEntry,
  type SemanticGraphState,
} from "../../lib/dsl/schema";
import type { SpeechSpeed, VoiceStyle } from "../../lib/audio/ttsEngine";
import type { AttachedSourceSummary } from "../../lib/boards/boardStore";
import type { PreparedLocalPhoto } from "../../features/canvas/photoUpload";
import { renderKatexHtmlSafe, sanitizePlainTitle } from "../../features/canvas/mathSvg";
import { recoverBrokenLatexEscapes } from "../../lib/latexSanitizer";
import {
  getLocalizedModeSpec,
  type ModePromptPreset,
} from "../../lib/modes/modePresets";
import { useLanguage, type SkemaTranslations } from "../../lib/i18n";
import {
  SKEMA_MODES,
  type SkemaMode,
  type SkemaTemplateId,
} from "../../types/skema";
import { AgentActivityInspector } from "../../features/agent/AgentActivityInspector";
import { HitlPlanGateCard } from "../../features/agent/HitlPlanGateCard";
import type {
  AgentPlanProposal,
  AgentRunState,
  AgentToolTraceEntry,
} from "../../features/agent/agentTypes";

export interface SelectedCanvasTarget {
  readonly id: string;
  readonly label: string;
  readonly isPin: boolean;
  readonly parentVisualTitle?: string;
}

interface RightNarrationPanelProps {
  readonly graph: SemanticGraphState;
  readonly mode: SkemaMode;
  readonly templateId: SkemaTemplateId;
  readonly playbackSpeed: SpeechSpeed;
  readonly voiceEnabled: boolean;
  readonly voiceStyle: VoiceStyle;
  readonly isPaused: boolean;
  readonly speakingNarrationId: string | null;
  readonly sources: readonly AttachedSourceSummary[];
  readonly pendingPhoto: PreparedLocalPhoto | null;
  readonly selectedTargets: readonly SelectedCanvasTarget[];
  readonly freehandStrokeCount: number;
  readonly focusedNarrationId: string | null;
  readonly isStreaming: boolean;
  readonly isRecordingVoice: boolean;
  readonly isTranscribingVoice: boolean;
  readonly voiceLevels: readonly number[];
  readonly voiceElapsedSec: number;
  readonly isAuthenticated: boolean;
  readonly paintVisualRequested: boolean;
  readonly statusMessage: string | null;
  readonly errorMessage: string | null;
  readonly promptValue: string;
  readonly promptInputRef: RefObject<HTMLTextAreaElement | null>;
  // Integrasi Agen AI & 3 Gerbang HITL (Fase 3)
  readonly agentRunState: AgentRunState;
  readonly agentTraces: readonly AgentToolTraceEntry[];
  readonly pendingPlan: AgentPlanProposal | null;
  readonly onTogglePlanTask: (taskId: string) => void;
  readonly onTogglePlanVisual: (next: boolean) => void;
  readonly onTogglePlanVoice: (next: boolean) => void;
  readonly onApprovePlan: () => void;
  readonly onEditPlanPrompt: () => void;
  readonly onCancelPlan: () => void;
  readonly onClearAgentTraces: () => void;
  readonly pendingAuthPrompt?: string | null;
  readonly authRetryBusy?: boolean;
  readonly onQuickJudgeSignIn?: () => void;
  readonly onQuickGoogleSignIn?: () => void;
  readonly onDismissPendingAuth?: () => void;
  // Callback ruang kerja
  readonly onPromptChange: (value: string) => void;
  readonly onTogglePaintVisual: () => void;
  readonly onToggleVoice: () => void;
  readonly onChangeVoiceStyle: (style: VoiceStyle) => void;
  readonly onModeChange: (mode: SkemaMode) => void;
  readonly onCyclePlaybackSpeed: () => void;
  readonly onFocusAnchor: (targetId: string, narrationId?: string) => void;
  readonly onPreviewAnchor: (targetId: string | null) => void;
  readonly onReplayNarration: (entry: NarrationEntry) => void;
  readonly onClearSelection: () => void;
  readonly onSelectPhotoFile: (file: File) => void;
  readonly onRemovePendingPhoto: () => void;
  readonly onSubmitPrompt: (prompt: string, options?: { readonly paintVisual?: boolean }) => void;
  readonly onStartVoiceRecording: () => void;
  readonly onCancelVoiceRecording: () => void;
  readonly onInsertVoiceAsText: () => void;
  readonly onSendVoiceRecording: () => void;
  readonly onPauseResume: () => void;
  readonly onStop: () => void;
  readonly onOpenAttachSource: () => void;
  readonly onSelectPreset: (preset: ModePromptPreset) => void;
  readonly onLoadStarterTemplate: () => void;
  readonly onClearConversation: () => void;
  readonly onExportMarkdown: () => void;
  readonly onCollapsePanel: () => void;
  readonly mobileMode?: boolean;
  readonly composerOnly?: boolean;
  readonly keyboardOpen?: boolean;
}

interface QuickChipSpec {
  readonly id: string;
  readonly label: string;
  readonly prompt: string;
  readonly paintVisual?: boolean;
}

function RichNarrationProse({ text }: { readonly text: string }) {
  const recovered = recoverBrokenLatexEscapes(text);
  const mathParts = recovered.split(/(\$[^$]+\$|\\\([\s\S]+?\\\))/g);
  return (
    <span>
      {mathParts.map((part, idx) => {
        if (
          (part.startsWith("$") && part.endsWith("$") && part.length > 2) ||
          (part.startsWith("\\(") && part.endsWith("\\)") && part.length > 4)
        ) {
          const inner = part.startsWith("$") ? part.slice(1, -1) : part.slice(2, -2);
          const html = renderKatexHtmlSafe(inner, false);
          return (
            <span
              key={idx}
              className="inline-block align-middle mx-0.5"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }
        const boldParts = part.split(/(\*\*[^*]+\*\*)/g);
        return (
          <span key={idx}>
            {boldParts.map((seg, sIdx) => {
              if (seg.startsWith("**") && seg.endsWith("**") && seg.length > 4) {
                return (
                  <strong key={sIdx} className="font-semibold text-[#111827]">
                    {sanitizePlainTitle(seg.slice(2, -2))}
                  </strong>
                );
              }
              const displaySeg =
                /\\(?:times|div|cdot|pm|approx|neq|leq|geq|rightarrow|cdots|ldots)/.test(seg)
                  ? sanitizePlainTitle(seg)
                  : seg;
              return <span key={sIdx}>{displaySeg}</span>;
            })}
          </span>
        );
      })}
    </span>
  );
}

function formatTurnTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  return new Date(ms).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatVoiceTimer(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function buildTopicAwareQuickChips(
  graph: SemanticGraphState,
  templateId: SkemaTemplateId,
  selectedTargets: readonly SelectedCanvasTarget[],
  hasTurns: boolean,
  hasPendingPhoto: boolean,
  t: SkemaTranslations
): QuickChipSpec[] {
  // Tampilkan "Tambah pin detail" HANYA jika papan memuat gambar/foto (Fase 4)
  const hasBoardImage =
    hasPendingPhoto ||
    Object.values(graph.visuals ?? {}).some((v) => v.status !== "error");
  const qc = t.workspace.quickChips;

  if (selectedTargets.length > 0) {
    const primary = selectedTargets[0];
    const targetPhrase =
      selectedTargets.length === 1
        ? `"${primary.label}"`
        : selectedTargets
            .slice(0, 3)
            .map((item) => `"${item.label}"`)
            .join(", ");
    const pinGuard = primary.isPin ? " tanpa membuat ulang gambar yang sudah ada" : "";

    return [
      {
        id: "explain-part",
        label: qc.explainPart,
        prompt: `Jelaskan peran ${targetPhrase} secara jelas dan mudah diingat, lalu cabangkan detail pentingnya${pinGuard}.`,
      },
      {
        id: "analogy",
        label: qc.analogy,
        prompt: `Berikan analogi sehari-hari yang mudah diingat untuk ${targetPhrase}${pinGuard}.`,
      },
      {
        id: "class-quiz",
        label: qc.classQuiz,
        prompt: `Tambahkan 1 kartu kuis kelas singkat untuk mengecek pemahaman tentang ${targetPhrase}${pinGuard}.`,
      },
    ];
  }

  if (!hasTurns) return [];

  if (templateId === "photo_visual_lab") {
    return [
      hasBoardImage
        ? {
            id: "pin-detail",
            label: qc.pinDetail,
            prompt:
              "Tambahkan 1–2 pin penunjuk tambahan pada bagian penting lain di foto tanpa mengganti gambar.",
          }
        : {
            id: "another-example",
            label: qc.anotherExample,
            prompt: "Tambahkan 1 contoh soal lain langkah demi langkah pada papan ini.",
          },
      {
        id: "analogy",
        label: qc.analogy,
        prompt: "Tambahkan catatan analogi singkat di sisi papan agar mudah diingat siswa.",
      },
      {
        id: "class-quiz",
        label: qc.classQuiz,
        prompt: "Tambahkan 1 kartu kuis singkat berdasarkan konsep pada papan ini.",
      },
    ];
  }

  if (templateId === "study_math") {
    return [
      {
        id: "another-example",
        label: qc.anotherExample,
        prompt: "Tambahkan 1 contoh soal lain lengkap dengan langkah penyelesaian dan rumus KaTeX.",
      },
      {
        id: "analogy",
        label: qc.analogy,
        prompt: "Tambahkan catatan analogi sederhana agar rumus ini mudah diingat siswa.",
      },
      {
        id: "class-quiz",
        label: qc.classQuiz,
        prompt: "Tambahkan 1 kartu kuis singkat dengan soal latihan dari materi ini.",
      },
    ];
  }

  if (templateId === "system_design") {
    return [
      {
        id: "another-example",
        label: qc.anotherExample,
        prompt: "Tambahkan contoh skenario transaksi nyata langkah demi langkah pada alur ini.",
      },
      {
        id: "failure",
        label: qc.stressTest,
        prompt: "Tambahkan jalur penanganan saat koneksi putus atau timeout pada alur ini.",
      },
      {
        id: "trace",
        label: qc.codeTrace,
        prompt: "Tambahkan contoh kode SQL singkat yang menunjukkan pencatatan transaksi aman.",
      },
    ];
  }

  return [
    hasBoardImage
      ? {
          id: "pin-detail",
          label: qc.pinDetail,
          prompt:
            "Tambahkan 1–2 pin penunjuk tambahan pada bagian penting lain di foto tanpa mengganti gambar.",
        }
      : {
          id: "another-example",
          label: qc.anotherExample,
          prompt: "Tambahkan 1 contoh soal lain langkah demi langkah berdasarkan materi ini.",
        },
    {
      id: "class-quiz",
      label: qc.classQuiz,
      prompt: "Tambahkan kartu kuis kelas singkat yang menguji pemahaman materi papan ini.",
    },
    {
      id: "analogy",
      label: qc.analogy,
      prompt: "Tambahkan catatan analogi sehari-hari agar konsep ini cepat dipahami.",
    },
  ];
}

function TurnPlanAccordion({
  turn,
  isActiveTurnStreaming,
  onFocusStep,
}: {
  readonly turn: BoardTurnThread;
  readonly isActiveTurnStreaming: boolean;
  readonly onFocusStep: (stepIndex: number) => void;
}) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(isActiveTurnStreaming);

  useEffect(() => {
    if (isActiveTurnStreaming) setExpanded(true);
  }, [isActiveTurnStreaming]);

  if (turn.planSteps.length === 0) return null;

  return (
    <div className="my-1.5">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="inline-flex items-center gap-1.5 py-1 text-xs font-medium text-[#4B5563] hover:text-[#111827] cursor-pointer"
      >
        <span>
          {t.workspace.planWord} · {turn.planSteps.length} {t.workspace.stepPlural}
        </span>
        <span className="font-mono text-[10px] text-[#9CA3AF]">{expanded ? "▾" : "▸"}</span>
      </button>

      {expanded ? (
        <ol className="pl-2 ml-1.5 border-l border-[#E5E7EB] space-y-1 pt-1 pb-1.5">
          {turn.planSteps.map((step, idx) => (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onFocusStep(idx)}
                className="w-full text-left py-1 px-2 rounded-md hover:bg-[#F8F9FA] flex items-center gap-2 text-xs text-[#4B5563] hover:text-[#111827] cursor-pointer"
              >
                <span className="font-mono text-[10px] text-[#2563EB]">{idx + 1}.</span>
                <span className="truncate">{step.title}</span>
              </button>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

export function RightNarrationPanel({
  graph,
  mode,
  templateId,
  playbackSpeed,
  voiceEnabled,
  voiceStyle,
  isPaused,
  speakingNarrationId,
  sources,
  pendingPhoto,
  selectedTargets,
  freehandStrokeCount,
  focusedNarrationId,
  isStreaming,
  isRecordingVoice,
  isTranscribingVoice,
  voiceLevels,
  voiceElapsedSec,
  isAuthenticated,
  paintVisualRequested,
  statusMessage,
  errorMessage,
  promptValue,
  promptInputRef,
  agentRunState,
  agentTraces,
  pendingPlan,
  onTogglePlanTask,
  onTogglePlanVisual,
  onTogglePlanVoice,
  onApprovePlan,
  onEditPlanPrompt,
  onCancelPlan,
  onClearAgentTraces,
  pendingAuthPrompt,
  authRetryBusy = false,
  onQuickJudgeSignIn,
  onQuickGoogleSignIn,
  onDismissPendingAuth,
  onPromptChange,
  onTogglePaintVisual,
  onToggleVoice,
  onChangeVoiceStyle,
  onModeChange,
  onCyclePlaybackSpeed,
  onFocusAnchor,
  onPreviewAnchor,
  onReplayNarration,
  onClearSelection,
  onSelectPhotoFile,
  onRemovePendingPhoto,
  onSubmitPrompt,
  onStartVoiceRecording,
  onCancelVoiceRecording,
  onInsertVoiceAsText,
  onSendVoiceRecording,
  onPauseResume,
  onStop,
  onOpenAttachSource,
  onSelectPreset,
  onLoadStarterTemplate,
  onClearConversation,
  onExportMarkdown,
  onCollapsePanel,
  mobileMode = false,
  composerOnly = false,
  keyboardOpen = false,
}: RightNarrationPanelProps) {
  const reducedMotion = useReducedMotion();
  const { t } = useLanguage();
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [presetsExpanded, setPresetsExpanded] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);
  const [composerDragOver, setComposerDragOver] = useState(false);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const narrationNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const modeSpec = getLocalizedModeSpec(templateId);
  const turns = useMemo(() => getBoardTurns(graph), [graph]);

  useEffect(() => {
    const el = promptInputRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextHeight = Math.min(132, Math.max(40, el.scrollHeight));
    el.style.height = `${nextHeight}px`;
  }, [promptValue, promptInputRef]);

  useEffect(() => {
    if (speakingNarrationId) {
      const activeNode = narrationNodeRefs.current[speakingNarrationId];
      if (activeNode) {
        activeNode.scrollIntoView({
          behavior: reducedMotion ? "auto" : "smooth",
          block: "nearest",
        });
        return;
      }
    }
    threadEndRef.current?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
  }, [turns.length, graph.narrations.length, speakingNarrationId, pendingPlan?.id, reducedMotion]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = promptValue.trim();
    if (!trimmed && !pendingPhoto) return;
    onSubmitPrompt(
      trimmed ||
        `Tambatkan pin penanda dan jelaskan bagian penting pada foto "${pendingPhoto?.title ?? "ini"}" langkah demi langkah dalam Bahasa Indonesia.`
    );
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const trimmed = promptValue.trim();
      if (trimmed || pendingPhoto) {
        onSubmitPrompt(
          trimmed ||
            `Tambatkan pin penanda dan jelaskan bagian penting pada foto "${pendingPhoto?.title ?? "ini"}" langkah demi langkah dalam Bahasa Indonesia.`
        );
      }
    }
  };

  const handleTextareaPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          onSelectPhotoFile(file);
          return;
        }
      }
    }
  };

  const handleComposerDragOver = (event: DragEvent<HTMLFormElement>) => {
    if (Array.from(event.dataTransfer.types).includes("Files")) {
      event.preventDefault();
      setComposerDragOver(true);
    }
  };

  const handleComposerDrop = (event: DragEvent<HTMLFormElement>) => {
    event.preventDefault();
    setComposerDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      onSelectPhotoFile(file);
    }
  };

  const handleCopyTurn = async (turn: BoardTurnThread) => {
    const text = turn.narrations.map((n) => n.text).join("\n\n").trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTurnId(turn.id);
      window.setTimeout(() => setCopiedTurnId((prev) => (prev === turn.id ? null : prev)), 1800);
    } catch {
      // abaikan
    }
  };

  const handleFocusTurnStep = (turn: BoardTurnThread, stepIndex: number) => {
    const match = turn.narrations.find((item) => item.stepIndex === stepIndex && Boolean(item.targetId));
    if (match?.targetId) {
      onFocusAnchor(match.targetId, match.id);
      return;
    }
    const groupIds = Object.keys(graph.groups);
    if (groupIds[stepIndex]) {
      onFocusAnchor(groupIds[stepIndex]);
      return;
    }
    const nodeIds = Object.keys(graph.nodes);
    if (nodeIds.length > 0) {
      onFocusAnchor(nodeIds[Math.min(nodeIds.length - 1, stepIndex)]);
    }
  };

  const hasSelection = selectedTargets.length > 0 || freehandStrokeCount > 0;
  const selectionPillLabel =
    selectedTargets.length === 1
      ? selectedTargets[0].label
      : selectedTargets.length > 1
        ? `${selectedTargets.length} elemen dipilih`
        : freehandStrokeCount > 0
          ? `Coretan kanvas (${freehandStrokeCount})`
          : "";

  const textareaPlaceholder = isStreaming
    ? t.workspace.placeholderInterrupt
    : pendingPhoto
      ? `Tanyakan tentang foto "${pendingPhoto.title}"...`
      : selectedTargets.length === 1
        ? `Tanyakan tentang "${selectedTargets[0].label}"...`
        : freehandStrokeCount > 0
          ? t.workspace.placeholderCircle
          : mobileMode
            ? t.workspace.mobile.composerPlaceholder
            : t.workspace.placeholderDefault;

  const quickChips = useMemo(
    () =>
      buildTopicAwareQuickChips(
        graph,
        templateId,
        selectedTargets,
        turns.length > 0,
        Boolean(pendingPhoto),
        t
      ),
    [graph, templateId, selectedTargets, turns.length, pendingPhoto, t]
  );

  const showQuickChips = !composerOnly && !isStreaming && !pendingPlan && quickChips.length > 0;
  const activeModeMeta = SKEMA_MODES.find((item) => item.id === mode) ?? SKEMA_MODES[0];
  const canSubmit = promptValue.trim().length > 0 || Boolean(pendingPhoto);

  return (
    <aside
      aria-label="Panel penjelasan dan agen AI"
      className={`w-full shrink-0 bg-white flex flex-col ${
        composerOnly
          ? "h-auto overflow-visible"
          : mobileMode
            ? "h-full overflow-hidden"
            : "border-l border-[#E5E7EB] h-full overflow-hidden"
      }`}
    >
      <input
        ref={photoInputRef}
        type="file"
        accept={mobileMode ? "image/*" : "image/png,image/jpeg,image/webp"}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onSelectPhotoFile(file);
        }}
      />

      {/* Header Panel Desktop */}
      {!mobileMode && !composerOnly ? (
        <div className="h-13 px-4 bg-white border-b border-[#E5E7EB] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[13px] font-semibold text-[#111827] truncate" style={{ fontFamily: "var(--font-display)" }}>
              {t.workspace.walkthrough}
            </span>
            {turns.length > 0 ? (
              <span className="font-mono text-[10.5px] text-[#9CA3AF]">
                · {turns.length} {t.workspace.turnPlural}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1 shrink-0 relative">
            <button
              type="button"
              onClick={() => setOptionsOpen((p) => !p)}
              aria-label="Opsi percakapan"
              className="w-7 h-7 rounded-md flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
            >
              ⋯
            </button>
            {optionsOpen ? (
              <div className="absolute right-8 top-8 w-48 rounded-lg bg-white border border-[#E5E7EB] shadow-lg py-1 z-40">
                <button
                  type="button"
                  onClick={() => {
                    setOptionsOpen(false);
                    photoInputRef.current?.click();
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#111827] hover:bg-[#F8F9FA] cursor-pointer"
                >
                  Unggah foto / diagram
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOptionsOpen(false);
                    onLoadStarterTemplate();
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#111827] hover:bg-[#F8F9FA] cursor-pointer"
                >
                  Muat contoh {modeSpec.label}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOptionsOpen(false);
                    onExportMarkdown();
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#111827] hover:bg-[#F8F9FA] cursor-pointer"
                >
                  Unduh catatan (.md)
                </button>
                {turns.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOptionsOpen(false);
                      onClearConversation();
                    }}
                    className="w-full px-3 py-2 text-left text-xs text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer border-t border-[#E5E7EB]"
                  >
                    Bersihkan catatan sesi
                  </button>
                ) : null}
              </div>
            ) : null}

            <button
              type="button"
              onClick={onCollapsePanel}
              title="Sembunyikan panel"
              aria-label="Sembunyikan panel penjelasan"
              className="w-7 h-7 rounded-md flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
            >
              ›
            </button>
          </div>
        </div>
      ) : null}

      {/* Inspektor Aktivitas Agen & Tool Calling (Collapsible Pill) */}
      {!composerOnly ? (
        <AgentActivityInspector
          traces={agentTraces}
          runState={agentRunState}
          onClearTraces={onClearAgentTraces}
        />
      ) : null}

      {/* Area Gulir Penjelasan (pb-12 agar teks terbawah tidak pernah terpotong chip cepat!) */}
      {!composerOnly ? (
        <div
          data-walkthrough-scroll="true"
          className={`flex-1 min-h-0 overflow-y-auto ${
            mobileMode ? "px-3.5 pt-3 pb-12 space-y-5" : "px-4 pt-4 pb-12 space-y-6"
          }`}
        >
          {/* Gerbang Persetujuan #1 (HITL Plan Gate) */}
          {pendingPlan ? (
            <HitlPlanGateCard
              proposal={pendingPlan}
              onToggleTask={onTogglePlanTask}
              onToggleVisual={onTogglePlanVisual}
              onToggleVoice={onTogglePlanVoice}
              onApprove={onApprovePlan}
              onEditPrompt={onEditPlanPrompt}
              onCancel={onCancelPlan}
            />
          ) : null}

          {/* Kartu Fallback Aman jika Sesi Server Belum Aktif (TIDAK PERNAH memalsukan jawaban!) */}
          {pendingAuthPrompt ? (
            <section
              aria-label="Aktivasi sesi server"
              data-server-auth-prompt-card="true"
              className="border border-[#2563EB] bg-[#FAF9F6] p-3.5 space-y-3"
            >
              <div className="space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] font-semibold text-[#2563EB]">
                  HUBUNGKAN SESI SERVER
                </p>
                <p className="text-xs leading-5 text-[#111827] font-medium">
                  Sesi server belum aktif. Klik Masuk Mode Juri atau Masuk dengan Google untuk
                  menjalankan pertanyaan Anda.
                </p>
              </div>
              <div className="bg-white border border-[#E5E7EB] px-2.5 py-2">
                <p className="font-mono text-[9.5px] uppercase tracking-wider text-[#6B7280]">
                  PERTANYAAN ANDA TERSIMPAN
                </p>
                <p className="mt-0.5 text-xs text-[#111827] leading-5 line-clamp-3">
                  &ldquo;{pendingAuthPrompt}&rdquo;
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onQuickJudgeSignIn ? (
                  <button
                    type="button"
                    disabled={authRetryBusy}
                    onClick={onQuickJudgeSignIn}
                    className="flex-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold py-2 px-3 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    {authRetryBusy ? "Menghubungkan..." : "Masuk Mode Juri"}
                  </button>
                ) : null}
                {onQuickGoogleSignIn ? (
                  <button
                    type="button"
                    disabled={authRetryBusy}
                    onClick={onQuickGoogleSignIn}
                    className="flex-1 border border-[#111827] hover:bg-white bg-white text-[#111827] text-xs font-medium py-2 px-3 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    Masuk dengan Google
                  </button>
                ) : null}
                {onDismissPendingAuth ? (
                  <button
                    type="button"
                    disabled={authRetryBusy}
                    onClick={onDismissPendingAuth}
                    className="border border-[#E5E7EB] hover:border-[#111827] bg-white text-[#6B7280] text-xs py-2 px-2.5 cursor-pointer"
                  >
                    Tutup
                  </button>
                ) : null}
              </div>
            </section>
          ) : null}

          {turns.length === 0 && !pendingPlan ? (
            <div className="pt-3 space-y-4">
              <div className="space-y-1.5">
                <p className="font-mono text-[10.5px] uppercase tracking-wider text-[#2563EB]">
                  {modeSpec.label}
                </p>
                <p className="text-[13px] leading-[1.6] text-[#4B5563]">
                  {modeSpec.tagline} Tulis instruksi atau unggah foto—agen akan menyusun rencana
                  bertahap untuk Anda setujui sebelum menggambar.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="w-full rounded-lg border border-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] py-2 px-3 text-xs font-medium text-[#2563EB] cursor-pointer"
                >
                  {t.workspace.uploadPhotoCta}
                </button>
                <button
                  type="button"
                  onClick={onLoadStarterTemplate}
                  className="w-full rounded-lg border border-[#E5E7EB] hover:border-[#111827] bg-[#F8F9FA] hover:bg-white py-2 px-3 text-xs font-medium text-[#111827] cursor-pointer"
                >
                  {t.workspace.playStarterPrefix} {modeSpec.label}
                </button>
              </div>
            </div>
          ) : (
            turns.map((turn, turnIndex) => {
              const isLatestTurn = turnIndex === turns.length - 1;
              const isActiveTurnStreaming = isLatestTurn && isStreaming;
              const timeLabel = formatTurnTime(turn.completedAt ?? turn.createdAt);

              return (
                <section key={turn.id} className="space-y-3">
                  <div className="flex flex-col items-end gap-1">
                    {turn.selectedLabel ? (
                      <span className="text-[10.5px] text-[#6B7280] px-1">
                        Dipilih: {turn.selectedLabel}
                      </span>
                    ) : null}
                    <div className="max-w-[90%] rounded-2xl rounded-tr-sm bg-[#F4F5F7] px-3.5 py-2.5 text-[13px] leading-[1.55] text-[#111827]">
                      {turn.prompt}
                    </div>
                  </div>

                  <TurnPlanAccordion
                    turn={turn}
                    isActiveTurnStreaming={isActiveTurnStreaming}
                    onFocusStep={(stepIndex) => handleFocusTurnStep(turn, stepIndex)}
                  />

                  <div className="space-y-3.5">
                    {turn.narrations.map((entry) => {
                      const anchorLabel = resolveHumanAnchorLabel(graph, entry.targetId);
                      const isFocused = focusedNarrationId === entry.id;
                      const isSpeakingNow = speakingNarrationId === entry.id;

                      return (
                        <motion.div
                          key={entry.id}
                          ref={(el) => {
                            narrationNodeRefs.current[entry.id] = el;
                          }}
                          data-narration-id={entry.id}
                          initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.18 }}
                          className={`group relative space-y-1.5 transition-colors ${
                            isSpeakingNow
                              ? "pl-3 border-l-2 border-[#2563EB]"
                              : "pl-0 border-l-2 border-transparent"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            {anchorLabel && entry.targetId ? (
                              <button
                                type="button"
                                data-anchor-chip="true"
                                onMouseEnter={
                                  mobileMode ? undefined : () => onPreviewAnchor(entry.targetId ?? null)
                                }
                                onMouseLeave={mobileMode ? undefined : () => onPreviewAnchor(null)}
                                onClick={() => onFocusAnchor(entry.targetId!, entry.id)}
                                className={`inline-flex items-center gap-1.5 max-w-[85%] rounded-md border px-2 py-0.5 text-[11.5px] font-medium transition-colors cursor-pointer ${
                                  isFocused || isSpeakingNow
                                    ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                                    : "border-[#E5E7EB] bg-[#F8F9FA] text-[#374151] hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                                }`}
                              >
                                <span className="truncate">{anchorLabel}</span>
                              </button>
                            ) : (
                              <span />
                            )}

                            <button
                              type="button"
                              onClick={() => onReplayNarration(entry)}
                              title="Putar ulang suara Indonesia & sorot elemen"
                              aria-label="Putar ulang narasi suara"
                              className={`w-7 h-7 rounded-md flex items-center justify-center transition-opacity cursor-pointer shrink-0 ${
                                isSpeakingNow
                                  ? "opacity-100 text-[#2563EB] bg-[#EFF6FF]"
                                  : "opacity-80 hover:opacity-100 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6]"
                              }`}
                            >
                              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                <path d="M2.5 6.25H5.25L8.75 3.25V12.75L5.25 9.75H2.5V6.25Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                                <path d="M11 5.75C11.75 6.4 12.15 7.15 12.15 8C12.15 8.85 11.75 9.6 11 10.25" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                              </svg>
                            </button>
                          </div>

                          <p className="text-[13.5px] leading-[1.62] text-[#111827]">
                            <RichNarrationProse text={entry.text} />
                          </p>
                        </motion.div>
                      );
                    })}
                  </div>

                  {!isActiveTurnStreaming && turn.narrations.length > 0 ? (
                    <div className="flex items-center justify-between pt-1 text-[11px] text-[#9CA3AF]">
                      <span>{timeLabel}</span>
                      <button
                        type="button"
                        onClick={() => {
                          void handleCopyTurn(turn);
                        }}
                        className="px-1.5 py-0.5 rounded hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
                      >
                        {copiedTurnId === turn.id ? t.workspace.copied : t.workspace.copy}
                      </button>
                    </div>
                  ) : null}
                </section>
              );
            })
          )}

          {errorMessage ? (
            <div role="alert" className="rounded-lg border border-[#DC2626]/35 bg-[#FEF2F2] px-3.5 py-2.5 text-xs leading-5 text-[#991B1B]">
              {errorMessage}
            </div>
          ) : null}

          <div ref={threadEndRef} />
        </div>
      ) : null}

      {/* Area Bawah: Chip Cepat + Composer */}
      <div
        style={
          mobileMode
            ? {
                paddingBottom: keyboardOpen
                  ? "8px"
                  : "calc(env(safe-area-inset-bottom, 0px) + 10px)",
              }
            : undefined
        }
        className={`${mobileMode ? "px-3 pt-2 border-t border-[#E5E7EB]/80" : "px-3.5 pt-2 pb-3"} bg-white shrink-0 space-y-2`}
      >
        {!isAuthenticated && !composerOnly && !mobileMode ? (
          <div className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#4B5563]">
              Hubungkan sesi server
            </span>
            <Link to="/masuk?stay=1" className="text-[11px] font-semibold text-[#2563EB] hover:underline shrink-0">
              Masuk
            </Link>
          </div>
        ) : null}

        {showQuickChips ? (
          <div
            className={
              mobileMode
                ? "flex flex-nowrap items-center gap-1.5 overflow-x-auto skema-no-scrollbar py-0.5"
                : "flex flex-wrap gap-1.5"
            }
            aria-label="Aksi cepat"
          >
            {quickChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => onSubmitPrompt(chip.prompt, { paintVisual: chip.paintVisual })}
                className={`rounded-full border border-[#E5E7EB] hover:border-[#2563EB] bg-white hover:bg-[#EFF6FF] px-3 py-1 text-[11.5px] font-medium text-[#374151] hover:text-[#2563EB] transition-colors cursor-pointer ${
                  mobileMode ? "shrink-0 whitespace-nowrap" : ""
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        ) : null}

        <form
          onSubmit={handleSubmit}
          onDragOver={handleComposerDragOver}
          onDragLeave={() => setComposerDragOver(false)}
          onDrop={handleComposerDrop}
          className={`relative rounded-xl border bg-white shadow-[0_2px_12px_rgba(17,24,39,0.06)] focus-within:border-[#2563EB] transition-all ${
            composerDragOver ? "border-[#2563EB] border-dashed bg-[#EFF6FF]/40" : "border-[#E5E7EB]"
          }`}
        >
          {speakingNarrationId || isStreaming || isTranscribingVoice ? (
            <div className="overflow-hidden rounded-t-xl">
              <div className="h-[2px] w-full bg-[#EFF6FF] relative overflow-hidden">
                <div
                  className={`h-full bg-[#2563EB] ${
                    isPaused && !isTranscribingVoice ? "w-full opacity-40" : "skema-streaming-sweep"
                  }`}
                />
              </div>
              <div className="px-3.5 py-1.5 bg-[#FAF9F6] border-b border-[#E5E7EB] flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#111827] truncate">
                  {isTranscribingVoice
                    ? t.workspace.transcribing
                    : isPaused
                      ? t.workspace.pausedResume
                      : speakingNarrationId
                        ? t.workspace.canvasDock.skemaSpeaking
                        : statusMessage ?? t.workspace.presenting}
                </span>
                <button
                  type="button"
                  onClick={onStop}
                  className="font-mono text-[10px] font-semibold text-[#DC2626] hover:underline shrink-0 cursor-pointer"
                >
                  Hentikan (Esc)
                </button>
              </div>
            </div>
          ) : null}

          {hasSelection ? (
            <div className="px-3 py-1.5 bg-[#F8F9FA] border-b border-[#E5E7EB] flex items-center justify-between gap-2 rounded-t-xl">
              <span className="text-[11px] font-medium text-[#111827] truncate">
                <span className="font-mono text-[10px] text-[#2563EB] mr-1.5">DIPILIH:</span>
                {selectionPillLabel}
              </span>
              <button
                type="button"
                onClick={onClearSelection}
                className="text-xs text-[#6B7280] hover:text-[#111827] cursor-pointer"
              >
                ×
              </button>
            </div>
          ) : null}

          {pendingPhoto ? (
            <div className="px-3 pt-2.5 flex items-center gap-2.5">
              <div className="inline-flex items-center gap-2.5 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] p-1.5 pr-2.5">
                <img src={pendingPhoto.previewUrl} alt={pendingPhoto.title} className="w-9 h-9 rounded object-cover border border-[#E5E7EB]" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#111827] truncate max-w-[160px]">{pendingPhoto.title}</p>
                  <p className="font-mono text-[10px] text-[#6B7280]">Siap dipetakan pin</p>
                </div>
                <button type="button" onClick={onRemovePendingPhoto} className="text-xs text-[#6B7280] hover:text-[#111827] cursor-pointer">
                  ×
                </button>
              </div>
            </div>
          ) : null}

          {paintVisualRequested || sources.length > 0 ? (
            <div className="px-3 pt-2 flex flex-wrap items-center gap-1.5">
              {paintVisualRequested ? (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#2563EB] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#2563EB]">
                  <span>Lukis ilustrasi</span>
                  <button type="button" onClick={onTogglePaintVisual} className="cursor-pointer">×</button>
                </span>
              ) : null}
              {sources.map((src) => (
                <span key={src.id} className="rounded-md border border-[#E5E7EB] bg-[#F8F9FA] px-2 py-0.5 text-[11px] text-[#374151] truncate max-w-[150px]">
                  {src.name}
                </span>
              ))}
            </div>
          ) : null}

          {isRecordingVoice ? (
            <div className="px-3.5 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex items-center gap-[3px] h-6 shrink-0">
                  {voiceLevels.map((lvl, i) => (
                    <span
                      key={i}
                      className={`w-[2px] rounded-full ${lvl >= 0.45 ? "bg-[#2563EB]" : "bg-[#111827]"}`}
                      style={{ height: `${Math.round(4 + Math.max(0.1, Math.min(1, lvl)) * 18)}px` }}
                    />
                  ))}
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-xs font-medium text-[#111827]">
                    {formatVoiceTimer(voiceElapsedSec)} / 2:00
                  </p>
                  <p className="text-[10.5px] text-[#6B7280] truncate">{t.workspace.listeningHint}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button type="button" onClick={onCancelVoiceRecording} title="Batal" className="w-8 h-8 rounded-lg border border-[#E5E7EB] text-xs cursor-pointer">×</button>
                <button type="button" onClick={onInsertVoiceAsText} title="Masukkan sebagai teks" className="w-8 h-8 rounded-lg border border-[#E5E7EB] text-xs cursor-pointer">✎</button>
                <button type="button" onClick={onSendVoiceRecording} title="Kirim suara" className="w-8 h-8 rounded-lg bg-[#2563EB] text-white text-xs cursor-pointer">↑</button>
              </div>
            </div>
          ) : (
            <>
              <div className="px-3.5 pt-2.5 pb-1">
                <textarea
                  ref={promptInputRef}
                  rows={1}
                  value={promptValue}
                  disabled={isTranscribingVoice}
                  onChange={(event) => onPromptChange(event.target.value)}
                  onKeyDown={handleKeyDown}
                  onPaste={handleTextareaPaste}
                  placeholder={isTranscribingVoice ? t.workspace.transcribing : textareaPlaceholder}
                  aria-label="Instruksi untuk Agen Skema"
                  className="w-full resize-none bg-transparent text-[13px] leading-[1.55] text-[#111827] placeholder:text-[#6B7280] focus:outline-none overflow-y-auto disabled:opacity-60"
                />
              </div>

              <div className="px-2.5 pb-2.5 pt-1 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1 relative">
                  <button
                    type="button"
                    onClick={() => {
                      setModeMenuOpen(false);
                      setPlusMenuOpen((p) => !p);
                      setPresetsExpanded(false);
                    }}
                    title="Unggah Foto, Lampirkan PDF/URL, Lukis Visual, atau Templat"
                    className="w-7 h-7 rounded-lg border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827] flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>

                  {plusMenuOpen ? (
                    <div className="absolute left-0 bottom-9 w-60 rounded-lg bg-white border border-[#E5E7EB] shadow-lg py-1.5 z-40">
                      {!presetsExpanded ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setPlusMenuOpen(false);
                              photoInputRef.current?.click();
                            }}
                            className="w-full px-3 py-2 text-left text-xs font-medium text-[#111827] hover:bg-[#F8F9FA] cursor-pointer"
                          >
                            {t.workspace.uploadPhotoMenu}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPlusMenuOpen(false);
                              onOpenAttachSource();
                            }}
                            className="w-full px-3 py-2 text-left text-xs text-[#111827] hover:bg-[#F8F9FA] cursor-pointer"
                          >
                            {t.workspace.attachPdfUrl}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPlusMenuOpen(false);
                              onTogglePaintVisual();
                            }}
                            className="w-full px-3 py-2 text-left text-xs text-[#111827] hover:bg-[#F8F9FA] cursor-pointer"
                          >
                            {paintVisualRequested ? t.workspace.disablePaintVisual : t.workspace.paintVisual}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPresetsExpanded(true)}
                            className="w-full px-3 py-2 text-left text-xs text-[#2563EB] hover:bg-[#EFF6FF] border-t border-[#E5E7EB] cursor-pointer"
                          >
                            {t.workspace.starterPresets} →
                          </button>
                        </>
                      ) : (
                        <div className="px-2 py-1 space-y-1">
                          <button
                            type="button"
                            onClick={() => setPresetsExpanded(false)}
                            className="px-1.5 py-1 text-[11px] text-[#6B7280] cursor-pointer"
                          >
                            ← Kembali
                          </button>
                          {modeSpec.presets.map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => {
                                setPlusMenuOpen(false);
                                setPresetsExpanded(false);
                                onSelectPreset(preset);
                              }}
                              className="w-full text-left px-2 py-1.5 rounded hover:bg-[#F8F9FA] text-xs text-[#111827] cursor-pointer"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : null}

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setPlusMenuOpen(false);
                        setModeMenuOpen((p) => !p);
                      }}
                      className="h-7 px-2 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] text-[11px] font-medium text-[#111827] cursor-pointer whitespace-nowrap"
                    >
                      {mobileMode
                        ? mode === "deep_plan"
                          ? t.workspace.mobile.modeDeepShort
                          : t.workspace.mobile.modeFastShort
                        : activeModeMeta.label}
                    </button>
                    {modeMenuOpen ? (
                      <div className="absolute left-0 bottom-9 w-56 rounded-lg bg-white border border-[#E5E7EB] shadow-lg p-1.5 space-y-1 z-40">
                        {SKEMA_MODES.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              onModeChange(m.id);
                              setModeMenuOpen(false);
                            }}
                            className={`w-full text-left rounded p-2 text-xs cursor-pointer ${
                              m.id === mode ? "bg-[#EFF6FF] text-[#2563EB] font-semibold" : "hover:bg-[#F8F9FA] text-[#111827]"
                            }`}
                          >
                            <p>{m.label}</p>
                            <p className="text-[10.5px] font-normal text-[#4B5563] mt-0.5">{m.summary}</p>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  {!mobileMode ? (
                    <>
                      <button
                        type="button"
                        onClick={onCyclePlaybackSpeed}
                        title={`Kecepatan suara ${playbackSpeed}x`}
                        className="h-7 px-2 rounded-lg border border-[#E5E7EB] bg-white font-mono text-[11px] text-[#4B5563] cursor-pointer"
                      >
                        {playbackSpeed}x
                      </button>
                      <button
                        type="button"
                        onClick={onToggleVoice}
                        title={voiceEnabled ? "Matikan narasi suara" : "Aktifkan narasi suara Indonesia"}
                        className={`h-7 px-2 rounded-lg border text-[11px] font-medium cursor-pointer ${
                          voiceEnabled
                            ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                            : "border-[#E5E7EB] bg-white text-[#6B7280]"
                        }`}
                      >
                        {voiceEnabled ? "Suara" : "Bisu"}
                      </button>
                      {voiceEnabled ? (
                        <button
                          type="button"
                          onClick={() => onChangeVoiceStyle(voiceStyle === "warm" ? "calm" : "warm")}
                          className="h-7 px-2 rounded-lg border border-[#E5E7EB] bg-white font-mono text-[10.5px] text-[#4B5563] cursor-pointer"
                        >
                          {voiceStyle === "warm" ? "Hangat" : "Tenang"}
                        </button>
                      ) : null}
                    </>
                  ) : null}
                </div>

                <div className="flex items-center gap-1">
                  {isStreaming || speakingNarrationId ? (
                    <>
                      <button
                        type="button"
                        onClick={onPauseResume}
                        title={isPaused ? "Lanjutkan" : "Jeda"}
                        className="h-7 px-2 rounded-lg border border-[#E5E7EB] bg-white text-[11px] font-medium text-[#111827] cursor-pointer"
                      >
                        {isPaused ? "Lanjut" : "Jeda"}
                      </button>
                      <button
                        type="button"
                        onClick={onStop}
                        data-agent-stop-btn="true"
                        className="h-7 px-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Hentikan
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={onStartVoiceRecording}
                        title={t.workspace.speakPrompt}
                        aria-label={t.workspace.speakPrompt}
                        className="w-7 h-7 rounded-lg border border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#2563EB] hover:border-[#2563EB] flex items-center justify-center cursor-pointer"
                      >
                        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                          <rect x="5.75" y="2" width="4.5" height="7.5" rx="2.25" stroke="currentColor" strokeWidth="1.5" />
                          <path d="M3.5 7.75C3.5 10.24 5.51 12.25 8 12.25C10.49 12.25 12.5 10.24 12.5 7.75M8 12.25V14.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                        </svg>
                      </button>
                      <button
                        type="submit"
                        disabled={!canSubmit || isTranscribingVoice}
                        title="Ajukan rencana ke Gerbang HITL #1"
                        aria-label="Kirim instruksi ke Agen Skema"
                        className="h-7 px-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Kirim
                      </button>
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </form>

        {!composerOnly ? (
          <p className="text-[10.5px] text-center text-[#9CA3AF] leading-4">
            {t.workspace.disclaimer}
          </p>
        ) : null}
      </div>
    </aside>
  );
}
