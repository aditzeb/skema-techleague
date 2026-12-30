import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Excalidraw,
  exportToBlob,
  exportToSvg,
} from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import type {
  AppState,
  BinaryFiles,
  ExcalidrawImperativeAPI,
} from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { useReducedMotion } from "framer-motion";
import { LeftBoardRail } from "../components/workspace/LeftBoardRail";
import { WorkspaceTopBar } from "../components/workspace/WorkspaceTopBar";
import { CanvasFloatingBar } from "../components/workspace/CanvasFloatingBar";
import {
  CanvasFloatingDock,
  type CanvasDockTool,
} from "../components/workspace/CanvasFloatingDock";
import { MobileWorkspaceHeader } from "../components/workspace/MobileWorkspaceHeader";
import { MobileNavDrawer } from "../components/workspace/MobileNavDrawer";
import { MobileWelcomeView } from "../components/workspace/MobileWelcomeView";
import { MobileBottomSheet } from "../components/workspace/MobileBottomSheet";
import {
  RightNarrationPanel,
  type SelectedCanvasTarget,
} from "../components/workspace/RightNarrationPanel";
import { AttachSourceModal } from "../components/workspace/AttachSourceModal";
import { ExportModal, type ExportTabId } from "../components/workspace/ExportModal";
import { ModeStarterOverlay } from "../components/workspace/ModeStarterOverlay";
import {
  SkemaLiveCursorOverlay,
  type SkemaLiveCursorHandle,
} from "../features/canvas/SkemaLiveCursorOverlay";
import {
  generateOrganicEmphasisPath,
  resolveCursorTargetPoint,
  resolveEmphasisTargetRect,
} from "../features/canvas/emphasisStrokes";
import {
  collectTargetElementIds,
  computeSafeCameraTarget,
  SAFE_VIEWPORT_INSETS,
} from "../features/canvas/cameraController";
import {
  buildExcalidrawScene,
  getSemanticIdFromElement,
  isSkemaManagedElement,
  syncManualEditsFromCanvas,
  type EphemeralCanvasFocus,
} from "../features/canvas/excalidrawAdapter";
import { serializeVisibleBoardDiff } from "../features/canvas/stateSerializer";
import { captureFreehandInkSnapshot } from "../features/canvas/inkCapture";
import {
  prepareLocalPhotoForComposer,
  uploadBoardPhotoAsset,
  type PreparedLocalPhoto,
} from "../features/canvas/photoUpload";
import { ExportVideoModal } from "../features/compositor/ExportVideoModal";
import { ExportWorksheetModal } from "../features/pdf/ExportWorksheetModal";
import {
  ShareQrModal,
  type FrozenReplayCapturePayload,
} from "../features/replay/ShareQrModal";
import { resolveReplayBeats } from "../features/replay/replayScene";
import { LaserOverlayCanvas } from "../features/smartboard/LaserOverlayCanvas";
import {
  clearHeroPendingPrompt,
  readHeroPendingPrompt,
} from "../lib/pendingPrompt";
import {
  SmartboardTouchDock,
  type SmartboardTool,
} from "../features/smartboard/SmartboardTouchDock";
import { HitlExternalAuthModal } from "../features/agent/HitlExternalAuthModal";
import {
  buildApprovedExecutionSpec,
  createTraceEntry,
  decomposePromptToPlan,
  finalizeTraceEntry,
} from "../features/agent/agentOrchestrator";
import type {
  AgentPlanProposal,
  AgentRunState,
  AgentToolTraceEntry,
  ExternalActionKind,
  ExternalAuthRequest,
} from "../features/agent/agentTypes";
import {
  createCompetitionExampleBoards,
  type CompetitionExampleMeta,
} from "../data/competitionExamples";
import {
  computeMobileCameraInsets,
  useMobileViewport,
  type MobileSheetSnap,
} from "../hooks/useMobileViewport";
import { useAuth } from "../lib/auth";
import { getSkemaServices } from "../lib/firebase";
import {
  computeBoardFingerprint,
  createNewBoardRecord,
  deleteBoardRecord,
  getBoardById,
  isBoardEmpty,
  listBoardsForUser,
  saveBoardLocalOnly,
  saveBoardRemote,
  type AttachedSourceSummary,
  type StoredBoardRecord,
} from "../lib/boards/boardStore";
import {
  QuotaSafePersistenceController,
  type PersistenceStatus,
} from "../lib/boards/persistenceController";
import {
  compressFrozenReplayScene,
  type SavedViewportState,
} from "../lib/boards/sceneCompression";
import {
  applyCanvasOp,
  attachBeatOwnership,
  createEmptySemanticGraph,
  ensureFollowUpPinBridgeEdge,
  markAllPlanStepsDone,
  startBoardTurn,
  type CanvasOp,
  type NarrationEntry,
  type SemanticGraphState,
  type SemanticVisual,
  type VisualOp,
} from "../lib/dsl/schema";
import { NdjsonStreamBuffer } from "../lib/dsl/ndjsonBuffer";
import { BeatPacer, type TeachingBeat } from "../lib/dsl/beatPacer";
import { exportGraphToMarkdown, exportGraphToMermaid } from "../lib/dsl/exporters";
import { sanitizePlainTitle } from "../lib/latexSanitizer";
import {
  SkemaTtsEngine,
  type SpeechSpeed,
  type VoiceStyle,
} from "../lib/audio/ttsEngine";
import {
  SkemaVoiceRecorder,
  VOICE_LEVEL_BAR_COUNT,
  type RecordedVoiceClip,
} from "../lib/audio/voiceRecorder";
import {
  computeDeterministicLayout,
  findPinInGraph,
  type LayoutResult,
} from "../lib/layout/elkLayout";
import {
  getLocalizedModeSpec,
  getLocalizedModeStarterNdjson,
  type ModePromptPreset,
} from "../lib/modes/modePresets";
import {
  generateBoardVisualRemote,
  getCachedVisualFile,
  hydrateVisualBinaryFile,
  publishBoardReplayRemote,
  streamBoardTurnRemote,
  transcribeVoicePromptRemote,
  type AttachedBoardPhotoPayload,
  type InlineReplayAssetPayload,
} from "../lib/skemaApi";
import type { SkemaMode, SkemaTemplateId } from "../types/skema";

function waitNextAnimationFrame(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
}

function downloadFile(filename: string, content: string | Blob, mimeType: string): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "papan-skema"
  );
}

/**
 * Menghasilkan boardId aman per-pengguna untuk 3 papan contoh juri agar panggilan
 * Cloud Functions (streamBoardTurn, generateBoardVisual, publishBoardReplay)
 * tidak pernah bertabrakan kepemilikan antar pengguna di Firestore.
 */
function resolveRemoteBoardId(boardId: string, uid?: string | null): string {
  if (uid && boardId.startsWith("demo_juri_")) {
    return `${boardId}_${uid.slice(0, 8)}`;
  }
  return boardId;
}

function deriveBoardTitleFromPromptId(rawPrompt: string): string {
  const cleaned = rawPrompt
    .replace(/\$([^$]+)\$/g, "$1")
    .replace(/^(tolong\s+)?(jelaskan|gambarkan|buatkan|ceritakan)\s+(tentang|bagaimana|cara\s+kerja|proses)?\s*/i, "")
    .replace(/[?!.,;]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "Papan Baru";
  const words = cleaned.split(/\s+/).slice(0, 7).join(" ");
  const capped = words.length > 54 ? `${words.slice(0, 51).trimEnd()}…` : words;
  return capped.charAt(0).toUpperCase() + capped.slice(1);
}

export function BoardWorkspacePage() {
  const { boardId: routeBoardId } = useParams<{ boardId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const {
    user,
    profile,
    isJudgeMode,
    hasJudgeEnvCredentials,
    signInWithJudgeDemo,
    signInWithGoogle,
    signOutUser,
  } = useAuth();

  const judgeExamples = useMemo(
    () => createCompetitionExampleBoards(user?.uid ?? "judge_demo_local"),
    [user?.uid]
  );

  const [excalidrawAPI, setExcalidrawAPI] = useState<ExcalidrawImperativeAPI | null>(null);
  const { isMobile, keyboardOpen: mobileKeyboardOpen } = useMobileViewport();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileSheetSnap, setMobileSheetSnap] = useState<MobileSheetSnap>("collapsed");
  const isMobileRef = useRef(isMobile);
  const mobileSheetSnapRef = useRef(mobileSheetSnap);

  useEffect(() => {
    isMobileRef.current = isMobile;
    if (!isMobile) setMobileDrawerOpen(false);
  }, [isMobile]);

  useEffect(() => {
    mobileSheetSnapRef.current = mobileSheetSnap;
  }, [mobileSheetSnap]);

  const [leftCollapsed, setLeftCollapsed] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth < 1280 : false
  );
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : true
  );

  const [attachModalOpen, setAttachModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportModalTab, setExportModalTab] = useState<ExportTabId>("mermaid");
  const [exportVideoModalOpen, setExportVideoModalOpen] = useState(false);
  const [exportWorksheetModalOpen, setExportWorksheetModalOpen] = useState(false);
  const [shareQrModalOpen, setShareQrModalOpen] = useState(false);

  const [smartboardTouchMode, setSmartboardTouchMode] = useState(false);
  const [smartboardTool, setSmartboardTool] = useState<SmartboardTool>("selection");
  const [activeDockTool, setActiveDockTool] = useState<CanvasDockTool>("selection");
  const [lastLayoutState, setLastLayoutState] = useState<LayoutResult | null>(null);
  const [maskLabelsEnabled, setMaskLabelsEnabled] = useState(false);
  const [revealedMaskIds, setRevealedMaskIds] = useState<ReadonlySet<string>>(new Set());
  const maskEnabledRef = useRef(false);
  const revealedMaskIdsRef = useRef<ReadonlySet<string>>(new Set());

  useEffect(() => {
    maskEnabledRef.current = maskLabelsEnabled;
    revealedMaskIdsRef.current = revealedMaskIds;
  }, [maskLabelsEnabled, revealedMaskIds]);

  // State Orkestrator Agen AI & 3 Gerbang HITL (Fase 3)
  const [agentRunState, setAgentRunState] = useState<AgentRunState>("completed");
  const [agentTraces, setAgentTraces] = useState<readonly AgentToolTraceEntry[]>(
    () => judgeExamples[0]?.initialTraces ?? []
  );
  const [pendingPlan, setPendingPlan] = useState<AgentPlanProposal | null>(null);
  const [pendingAuthProposal, setPendingAuthProposal] = useState<AgentPlanProposal | null>(null);
  const [authRetryBusy, setAuthRetryBusy] = useState(false);
  const [externalAuthRequest, setExternalAuthRequest] = useState<ExternalAuthRequest | null>(null);
  const [externalAuthBusy, setExternalAuthBusy] = useState(false);
  const externalAuthActionRef = useRef<(() => Promise<void>) | null>(null);
  const pendingPlanTraceIdsRef = useRef<Record<string, string>>({});

  // Voice recording state
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isTranscribingVoice, setIsTranscribingVoice] = useState(false);
  const [voiceLevels, setVoiceLevels] = useState<readonly number[]>(() =>
    Array.from({ length: VOICE_LEVEL_BAR_COUNT }, () => 0.15)
  );
  const [voiceElapsedSec, setVoiceElapsedSec] = useState(0);

  // Boards state
  const [boards, setBoards] = useState<StoredBoardRecord[]>(() =>
    judgeExamples.map((e) => e.board)
  );
  const [draftBoard, setDraftBoard] = useState<StoredBoardRecord | null>(null);
  const [activeBoardId, setActiveBoardId] = useState<string>(
    routeBoardId ?? judgeExamples[0].id
  );

  const [promptValue, setPromptValue] = useState<string>(searchParams.get("prompt") ?? "");
  const [playbackSpeed, setPlaybackSpeed] = useState<SpeechSpeed>(1);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [voiceStyle, setVoiceStyle] = useState<VoiceStyle>("warm");
  const [isPaused, setIsPaused] = useState(false);
  const [speakingNarrationId, setSpeakingNarrationId] = useState<string | null>(null);
  const [pendingPhoto, setPendingPhoto] = useState<PreparedLocalPhoto | null>(null);
  const [canvasDragOver, setCanvasDragOver] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [selectedElementIds, setSelectedElementIds] = useState<Record<string, boolean>>({});
  const [freehandStrokeCount, setFreehandStrokeCount] = useState(0);
  const [focusedNarrationId, setFocusedNarrationId] = useState<string | null>(null);

  const [isStreaming, setIsStreaming] = useState(false);
  const [paintVisualRequested, setPaintVisualRequested] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<PersistenceStatus>({
    state: "saved",
    remoteWriteCount: 0,
    lastSavedAt: null,
  });

  const promptInputRef = useRef<HTMLTextAreaElement | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const canvasDragCounterRef = useRef(0);
  const activeGraphRef = useRef<SemanticGraphState>(judgeExamples[0].board.graph);
  const lastLayoutRef = useRef<LayoutResult | null>(null);
  const liveCursorRef = useRef<SkemaLiveCursorHandle | null>(null);
  const animatingEmphasisIdsRef = useRef<Set<string>>(new Set());
  const elementIdsBySemanticIdRef = useRef<Record<string, string[]>>({});
  const isApplyingProgrammaticUpdateRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const streamBufferRef = useRef<NdjsonStreamBuffer>(new NdjsonStreamBuffer());
  const ttsEngineRef = useRef<SkemaTtsEngine | null>(null);
  if (!ttsEngineRef.current) ttsEngineRef.current = new SkemaTtsEngine();
  const voiceRecorderRef = useRef<SkemaVoiceRecorder | null>(null);
  if (!voiceRecorderRef.current) voiceRecorderRef.current = new SkemaVoiceRecorder();
  const beatPacerRef = useRef<BeatPacer | null>(null);
  const activeBoardRef = useRef<StoredBoardRecord | null>(null);
  const uidRef = useRef<string | null>(user?.uid ?? null);
  const excalidrawAPIRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const cameraAnimFrameRef = useRef<number | null>(null);
  const hydratedVisualFilesRef = useRef<BinaryFiles>({});
  const visualControllersRef = useRef<Map<string, AbortController>>(new Map());
  const hydrationControllerRef = useRef<AbortController | null>(null);
  const playbackSpeedRef = useRef<SpeechSpeed>(1);
  const voiceEnabledRef = useRef<boolean>(voiceEnabled);
  const voiceStyleRef = useRef<VoiceStyle>(voiceStyle);
  const ephemeralFocusRef = useRef<EphemeralCanvasFocus | null>(null);
  const turnCounterRef = useRef(1);
  const activeTurnSelectedPinIdRef = useRef<string | null>(null);
  const activeTurnNarrationIdRef = useRef<string | null>(null);
  const activeCanvasTraceIdRef = useRef<string | null>(null);

  useEffect(() => {
    playbackSpeedRef.current = playbackSpeed;
  }, [playbackSpeed]);

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
  }, [voiceEnabled]);

  useEffect(() => {
    voiceStyleRef.current = voiceStyle;
  }, [voiceStyle]);

  useEffect(() => {
    uidRef.current = user?.uid ?? null;
  }, [user?.uid]);

  useEffect(() => {
    excalidrawAPIRef.current = excalidrawAPI;
  }, [excalidrawAPI]);

  // Helper mencatat log tool di Inspektor Aktivitas Agen
  const pushTrace = useCallback((entry: AgentToolTraceEntry) => {
    setAgentTraces((prev) => [...prev.slice(-39), entry]);
    return entry.id;
  }, []);

  const updateTraceStatus = useCallback(
    (
      traceId: string,
      status: "Berjalan" | "Selesai" | "Dibatalkan Manusia" | "Gagal",
      opts?: { readonly approvedByHuman?: boolean; readonly resultSummary?: string }
    ) => {
      setAgentTraces((prev) =>
        prev.map((item) => {
          if (item.id !== traceId) return item;
          if (status === "Berjalan") {
            return {
              ...item,
              status: "Berjalan",
              startedAtMs: typeof performance !== "undefined" ? performance.now() : Date.now(),
              approvedByHuman: opts?.approvedByHuman ?? item.approvedByHuman,
            };
          }
          return {
            ...finalizeTraceEntry(item, status, opts?.resultSummary),
            approvedByHuman: opts?.approvedByHuman ?? item.approvedByHuman,
          };
        })
      );
    },
    []
  );

  // Memuat papan tersimpan + menjaga 3 papan contoh juri selalu siap diakses
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const loaded = await listBoardsForUser(user?.uid ?? null);
      if (cancelled) return;
      const exampleRecords = judgeExamples.map((e) => e.board);
      const exampleIdSet = new Set(exampleRecords.map((b) => b.id));
      const merged = [
        ...exampleRecords,
        ...loaded.filter((b) => !exampleIdSet.has(b.id)),
      ];
      setBoards((prev) => {
        const loadedIdSet = new Set(loaded.map((b) => b.id));
        const activeRefBoard = activeBoardRef.current;
        const preservedInMemory = prev.filter(
          (b) =>
            !exampleIdSet.has(b.id) &&
            !loadedIdSet.has(b.id) &&
            (b.id === activeRefBoard?.id || !isBoardEmpty(b))
        );
        if (
          activeRefBoard &&
          !activeRefBoard.isDraft &&
          !exampleIdSet.has(activeRefBoard.id) &&
          !loadedIdSet.has(activeRefBoard.id) &&
          !preservedInMemory.some((b) => b.id === activeRefBoard.id)
        ) {
          preservedInMemory.unshift(activeRefBoard);
        }
        return [
          ...exampleRecords,
          ...preservedInMemory,
          ...loaded.filter((b) => !exampleIdSet.has(b.id)),
        ];
      });

      if (routeBoardId) {
        const found = merged.find((b) => b.id === routeBoardId);
        if (found) {
          setActiveBoardId(found.id);
          const matchedExample = judgeExamples.find((e) => e.id === found.id);
          if (matchedExample) setAgentTraces(matchedExample.initialTraces);
        } else {
          const remote = await getBoardById(routeBoardId, user?.uid ?? null);
          if (!cancelled && remote) {
            setBoards((prev) => [remote, ...prev]);
            setActiveBoardId(remote.id);
          }
        }
      } else {
        const qBoard = searchParams.get("board");
        if (qBoard && merged.some((b) => b.id === qBoard)) {
          setActiveBoardId(qBoard);
          const matchedExample = judgeExamples.find((e) => e.id === qBoard);
          if (matchedExample) setAgentTraces(matchedExample.initialTraces);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.uid, routeBoardId, judgeExamples, searchParams]);

  const activeBoard = useMemo(() => {
    if (draftBoard && activeBoardId === draftBoard.id) return draftBoard;
    return boards.find((b) => b.id === activeBoardId) ?? draftBoard ?? boards[0] ?? null;
  }, [boards, draftBoard, activeBoardId]);

  useEffect(() => {
    activeBoardRef.current = activeBoard;
    if (activeBoard) activeGraphRef.current = activeBoard.graph;
  }, [activeBoard]);

  const activeModeSpec = useMemo(
    () => getLocalizedModeSpec(activeBoard?.templateId ?? "photo_visual_lab"),
    [activeBoard?.templateId]
  );

  const persistenceRef = useRef<QuotaSafePersistenceController<StoredBoardRecord> | null>(null);
  if (!persistenceRef.current) {
    persistenceRef.current = new QuotaSafePersistenceController<StoredBoardRecord>({
      inactivityDebounceMs: 13_500,
      maxContinuousWindowMs: 14_000,
      localDebounceMs: 500,
      getFingerprint: computeBoardFingerprint,
      onSaveLocal: (board) => saveBoardLocalOnly(board, uidRef.current),
      onSaveRemote: async (board) => {
        if (uidRef.current && !board.id.startsWith("demo_juri_")) {
          await saveBoardRemote(board, uidRef.current);
        }
      },
      onStateChange: (status) => setSaveStatus(status),
    });
  }

  const cancelCameraAnimation = useCallback(() => {
    if (cameraAnimFrameRef.current !== null) {
      window.cancelAnimationFrame(cameraAnimFrameRef.current);
      cameraAnimFrameRef.current = null;
    }
  }, []);

  const animateCameraTo = useCallback(
    (
      target: { readonly scrollX: number; readonly scrollY: number; readonly zoom: number },
      durationMs = 420
    ): Promise<void> => {
      const api = excalidrawAPIRef.current;
      if (!api) return Promise.resolve();
      cancelCameraAnimation();
      if (reducedMotion || durationMs <= 0) {
        api.updateScene({
          appState: {
            scrollX: target.scrollX,
            scrollY: target.scrollY,
            zoom: { value: target.zoom as AppState["zoom"]["value"] },
          },
        });
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        const startState = api.getAppState();
        const fromX = startState.scrollX;
        const fromY = startState.scrollY;
        const fromZoom = startState.zoom?.value ?? 1;
        const startedAt = performance.now();
        const step = (now: number) => {
          const rawT = Math.min(1, (now - startedAt) / durationMs);
          const eased = 1 - Math.pow(1 - rawT, 3);
          api.updateScene({
            appState: {
              scrollX: fromX + (target.scrollX - fromX) * eased,
              scrollY: fromY + (target.scrollY - fromY) * eased,
              zoom: { value: (fromZoom + (target.zoom - fromZoom) * eased) as AppState["zoom"]["value"] },
            },
          });
          if (rawT < 1) {
            cameraAnimFrameRef.current = window.requestAnimationFrame(step);
          } else {
            cameraAnimFrameRef.current = null;
            resolve();
          }
        };
        cameraAnimFrameRef.current = window.requestAnimationFrame(step);
      });
    },
    [cancelCameraAnimation, reducedMotion]
  );

  const measureCanvasViewport = useCallback(() => {
    const rect = canvasContainerRef.current?.getBoundingClientRect();
    if (rect && rect.width > 120 && rect.height > 120) {
      return { width: rect.width, height: rect.height };
    }
    return {
      width: typeof window !== "undefined" ? window.innerWidth * 0.62 : 960,
      height: typeof window !== "undefined" ? window.innerHeight - 56 : 720,
    };
  }, []);

  const focusCameraOnTarget = useCallback(
    async (
      semanticIds: readonly string[] | string | undefined,
      options?: { readonly fitAll?: boolean; readonly waitForCommit?: boolean }
    ) => {
      const api = excalidrawAPIRef.current;
      if (!api) return;
      if (options?.waitForCommit !== false) await waitNextAnimationFrame();
      const elements = api.getSceneElements();
      const { width, height } = measureCanvasViewport();
      const idList = Array.isArray(semanticIds)
        ? semanticIds
        : typeof semanticIds === "string" && semanticIds !== "all"
          ? [semanticIds]
          : [];
      const targetElementIds =
        options?.fitAll || idList.length === 0
          ? null
          : collectTargetElementIds(activeGraphRef.current, elementIdsBySemanticIdRef.current, idList);
      const activeInsets = isMobileRef.current
        ? computeMobileCameraInsets(mobileSheetSnapRef.current, height)
        : SAFE_VIEWPORT_INSETS;
      const computed = computeSafeCameraTarget({
        elements,
        targetElementIds,
        containerWidth: width,
        containerHeight: height,
        insets: activeInsets,
        fillRatio: options?.fitAll ? 0.9 : 0.76,
        minZoom: options?.fitAll ? 0.35 : 0.65,
        maxZoom: 1.0,
      });
      if (computed) {
        await animateCameraTo(
          { scrollX: computed.scrollX, scrollY: computed.scrollY, zoom: computed.zoom },
          400
        );
      }
    },
    [animateCameraTo, measureCanvasViewport]
  );

  const fitBoardToViewport = useCallback(() => {
    void focusCameraOnTarget(undefined, { fitAll: true, waitForCommit: false });
  }, [focusCameraOnTarget]);

  const commitGraphToCanvas = useCallback(
    async (
      graph: SemanticGraphState,
      options?: { readonly fitAll?: boolean; readonly focusTargetId?: string }
    ) => {
      const api = excalidrawAPIRef.current;
      if (!api) return;

      const direction = activeModeSpec.layoutDirection;
      const layout = await computeDeterministicLayout(graph, direction);
      lastLayoutRef.current = layout;
      setLastLayoutState(layout);

      const existing = api.getSceneElements();
      const built = buildExcalidrawScene(
        graph,
        layout,
        existing,
        hydratedVisualFilesRef.current,
        ephemeralFocusRef.current,
        maskEnabledRef.current
          ? { enabled: true, revealedIds: revealedMaskIdsRef.current }
          : null,
        animatingEmphasisIdsRef.current
      );
      elementIdsBySemanticIdRef.current = built.elementIdsBySemanticId;

      const filesToAdd = Object.values({
        ...hydratedVisualFilesRef.current,
        ...built.files,
      });
      if (filesToAdd.length > 0) {
        api.addFiles(filesToAdd);
      }

      isApplyingProgrammaticUpdateRef.current = true;
      try {
        api.updateScene({ elements: built.elements });
      } finally {
        window.setTimeout(() => {
          isApplyingProgrammaticUpdateRef.current = false;
        }, 45);
      }

      if (options?.fitAll) {
        void focusCameraOnTarget(undefined, { fitAll: true });
      } else if (options?.focusTargetId) {
        void focusCameraOnTarget([options.focusTargetId]);
      }
    },
    [activeModeSpec.layoutDirection, focusCameraOnTarget]
  );

  // Hydrate visual assets (including /demos/leaf-photo.jpg) & commit active board on switch
  useEffect(() => {
    if (!activeBoard || !excalidrawAPI) return;
    let cancelled = false;
    hydrationControllerRef.current?.abort();
    const ctrl = new AbortController();
    hydrationControllerRef.current = ctrl;

    void (async () => {
      const visuals = Object.values(activeBoard.graph.visuals ?? {}).filter(
        (v) => v.status === "ready" && Boolean(v.fileId)
      );
      await Promise.all(
        visuals.map(async (vis) => {
          if (!vis.fileId) return;
          const cached = getCachedVisualFile(vis.fileId);
          if (cached) {
            hydratedVisualFilesRef.current[vis.fileId] = cached;
            return;
          }
          const bin = await hydrateVisualBinaryFile({
            fileId: vis.fileId,
            storagePath: vis.storagePath,
            downloadUrl: vis.downloadUrl,
            mimeType: vis.mimeType,
            signal: ctrl.signal,
          });
          if (bin && !cancelled) {
            hydratedVisualFilesRef.current[vis.fileId] = bin;
          }
        })
      );
      if (cancelled) return;
      await commitGraphToCanvas(activeBoard.graph, { fitAll: true });
    })();

    return () => {
      cancelled = true;
      ctrl.abort();
    };
  }, [activeBoard?.id, excalidrawAPI, commitGraphToCanvas]);

  const mutateActiveBoardGraph = useCallback(
    (updater: (prev: SemanticGraphState) => SemanticGraphState, commitNow = false) => {
      const currentBoard = activeBoardRef.current;
      if (!currentBoard) return;
      const nextGraph = updater(activeGraphRef.current);
      activeGraphRef.current = nextGraph;
      const nextTitle =
        nextGraph.title &&
        nextGraph.title !== "Papan Tanpa Judul" &&
        nextGraph.title !== "Papan Baru"
          ? nextGraph.title
          : currentBoard.title;
      const nextBoard: StoredBoardRecord = {
        ...currentBoard,
        ownerId: uidRef.current ?? currentBoard.ownerId,
        title: nextTitle,
        graph: nextGraph,
        isDraft: false,
        updatedAt: new Date().toISOString(),
      };
      activeBoardRef.current = nextBoard;

      if (draftBoard && currentBoard.id === draftBoard.id) {
        setDraftBoard(null);
        setBoards((prev) => [nextBoard, ...prev.filter((b) => b.id !== nextBoard.id)]);
      } else {
        setBoards((prev) =>
          prev.some((b) => b.id === nextBoard.id)
            ? prev.map((b) => (b.id === nextBoard.id ? nextBoard : b))
            : [nextBoard, ...prev]
        );
      }
      persistenceRef.current?.markDirty(nextBoard);
      if (commitNow) {
        void commitGraphToCanvas(nextGraph);
      }
    },
    [commitGraphToCanvas, draftBoard]
  );

  // Gerbang HITL #3: Interupsi Tengah Proses
  const handleStopStreaming = useCallback(
    (reason = "Dihentikan langsung oleh manusia (Gerbang HITL #3)") => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      beatPacerRef.current?.abort();
      ttsEngineRef.current?.stop();
      liveCursorRef.current?.cancelImmediately();
      for (const ctrl of visualControllersRef.current.values()) ctrl.abort();
      visualControllersRef.current.clear();

      setIsStreaming(false);
      setIsPaused(false);
      setSpeakingNarrationId(null);
      setStatusMessage(reason);
      setAgentRunState("interrupted");

      setAgentTraces((prev) =>
        prev.map((item) =>
          item.status === "Berjalan" || item.status === "Menunggu Persetujuan"
            ? finalizeTraceEntry(item, "Dibatalkan Manusia", reason)
            : item
        )
      );
      activeCanvasTraceIdRef.current = null;
    },
    []
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (isStreaming || speakingNarrationId)) {
        handleStopStreaming("Dihentikan lewat tombol Esc (Gerbang HITL #3)");
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [handleStopStreaming, isStreaming, speakingNarrationId]);

  const handlePaintVisualOp = useCallback(
    async (op: VisualOp) => {
      const board = activeBoardRef.current;
      if (!board) return;
      const traceId = pushTrace(
        createTraceEntry({
          toolName: "lukis_visual",
          argsSummary: `Ilustrasi "${op.title}" (${op.aspectRatio}) · ${op.targetLabels.length} label`,
          status: "Berjalan",
          approvedByHuman: true,
          gate: "gerbang_1",
        })
      );
      const ctrl = new AbortController();
      visualControllersRef.current.set(op.id, ctrl);

      try {
        const res = await generateBoardVisualRemote({
          boardId: resolveRemoteBoardId(board.id, uidRef.current),
          visualId: op.id,
          title: op.title,
          visualPrompt: op.visualPrompt,
          aspectRatio: op.aspectRatio,
          targetLabels: op.targetLabels,
          lang: "id",
        });
        if (ctrl.signal.aborted) return;

        const bin = await hydrateVisualBinaryFile({
          fileId: res.fileId,
          storagePath: res.storagePath,
          downloadUrl: res.downloadUrl,
          mimeType: res.mimeType,
          signal: ctrl.signal,
        });
        if (bin) hydratedVisualFilesRef.current[res.fileId] = bin;

        const pinTraceId = pushTrace(
          createTraceEntry({
            toolName: "petakan_pin_foto",
            argsSummary: `${res.pins.length} pin pada "${op.title}"`,
            status: "Berjalan",
            approvedByHuman: true,
            gate: "gerbang_1",
          })
        );

        mutateActiveBoardGraph((prev) => {
          const existing = prev.visuals[op.id];
          if (!existing) return prev;
          return {
            ...prev,
            visuals: {
              ...prev.visuals,
              [op.id]: {
                ...existing,
                status: "ready",
                imageId: res.imageId,
                fileId: res.fileId,
                storagePath: res.storagePath,
                downloadUrl: res.downloadUrl,
                mimeType: res.mimeType,
                naturalWidth: res.width,
                naturalHeight: res.height,
                pins: res.pins.map((p) => ({ ...p, revealed: true })),
              },
            },
          };
        }, true);

        updateTraceStatus(pinTraceId, "Selesai", {
          approvedByHuman: true,
          resultSummary: `${res.pins.length} pin tertambat`,
        });
        updateTraceStatus(traceId, "Selesai", {
          approvedByHuman: true,
          resultSummary: `${res.width}×${res.height} px`,
        });
      } catch (err) {
        updateTraceStatus(traceId, "Gagal", {
          resultSummary: err instanceof Error ? err.message : "Gagal melukis visual",
        });
      } finally {
        visualControllersRef.current.delete(op.id);
      }
    },
    [mutateActiveBoardGraph, pushTrace, updateTraceStatus]
  );

  // Membuat instance BeatPacer dengan sinkronisasi kursor Skema, animasi penekanan, & log TTS
  const createWorkspacePacer = useCallback(
    (onDrained: () => void, isAuthedOverride?: boolean) => {
      const authed = isAuthedOverride ?? Boolean(user ?? getSkemaServices()?.auth.currentUser);
      const beatVoiceTraceIds = new Map<string, string>();
      return new BeatPacer({
        speed: playbackSpeedRef.current,
        voiceEnabled: voiceEnabledRef.current,
        isAuthenticated: authed,
        voiceStyle: voiceStyleRef.current,
        reducedMotion: Boolean(reducedMotion),
        ttsEngine: ttsEngineRef.current ?? undefined,
        onImmediateOp: (op) => {
          mutateActiveBoardGraph((prev) => applyCanvasOp(prev, op));
        },
        onBeatCameraPrep: async (beat: TeachingBeat) => {
          if (beat.cameraTarget && beat.cameraTarget !== "all") {
            const pt = resolveCursorTargetPoint(beat.cameraTarget, lastLayoutRef.current);
            if (pt) void liveCursorRef.current?.glideToScenePoint(pt, 320);
          }
        },
        onBeatStart: (beat: TeachingBeat) => {
          if (beat.narrateOp) {
            mutateActiveBoardGraph((prev) => {
              let next = applyCanvasOp(prev, beat.narrateOp!);
              const lastNarr = next.narrations[next.narrations.length - 1];
              if (lastNarr) {
                activeTurnNarrationIdRef.current = lastNarr.id;
                setSpeakingNarrationId(voiceEnabledRef.current ? lastNarr.id : null);
                next = attachBeatOwnership(
                  next,
                  lastNarr.id,
                  beat.introducedElementIds,
                  beat.targetIds
                );
              }
              return next;
            });
            if (voiceEnabledRef.current) {
              const plannedVoiceTraceId = pendingPlanTraceIdsRef.current.sintesis_suara_id;
              if (plannedVoiceTraceId) {
                delete pendingPlanTraceIdsRef.current.sintesis_suara_id;
                updateTraceStatus(plannedVoiceTraceId, "Berjalan", { approvedByHuman: true });
                beatVoiceTraceIds.set(beat.id, plannedVoiceTraceId);
              } else {
                const ttsTraceId = pushTrace(
                  createTraceEntry({
                    toolName: "sintesis_suara_id",
                    argsSummary: `Narasi ID: "${beat.narrateOp.text.slice(0, 56)}..."`,
                    status: "Berjalan",
                    approvedByHuman: true,
                    gate: "gerbang_1",
                  })
                );
                beatVoiceTraceIds.set(beat.id, ttsTraceId);
              }
            }
          }
        },
        onBeatVisualOp: async (op: CanvasOp) => {
          mutateActiveBoardGraph((prev) => {
            let next = applyCanvasOp(prev, op);
            if (op.op === "node" && activeTurnSelectedPinIdRef.current) {
              next = ensureFollowUpPinBridgeEdge(next, activeTurnSelectedPinIdRef.current, op.id);
              activeTurnSelectedPinIdRef.current = null;
            }
            return next;
          });
          await commitGraphToCanvas(activeGraphRef.current);

          const focusId =
            op.op === "node" || op.op === "group" || op.op === "visual" || op.op === "callout" || op.op === "scale_note" || op.op === "pin" || op.op === "takeaway"
              ? op.id
              : op.op === "emphasize"
                ? op.targetId
                : undefined;
          if (focusId) {
            const pt = resolveCursorTargetPoint(focusId, lastLayoutRef.current);
            if (pt) void liveCursorRef.current?.glideToScenePoint(pt, 260);
          }

          if (op.op === "emphasize" && lastLayoutRef.current) {
            const stroke = activeGraphRef.current.emphases?.[op.id];
            if (stroke) {
              const rect = resolveEmphasisTargetRect(
                stroke,
                activeGraphRef.current,
                lastLayoutRef.current
              );
              if (rect) {
                const path = generateOrganicEmphasisPath(stroke, rect);
                void liveCursorRef.current?.animateEmphasisStroke(path, 460);
              }
            }
          }

          if (op.op === "visual" && user) {
            void handlePaintVisualOp(op);
          }
        },
        onBeatFrameFinal: async (beat: TeachingBeat) => {
          await commitGraphToCanvas(activeGraphRef.current, {
            fitAll: beat.cameraTarget === "all",
            focusTargetId:
              beat.cameraTarget && beat.cameraTarget !== "all"
                ? beat.cameraTarget
                : beat.targetIds[0],
          });
        },
        onBeatEnd: (beat: TeachingBeat) => {
          const traceId = beatVoiceTraceIds.get(beat.id);
          if (traceId) {
            updateTraceStatus(traceId, "Selesai", {
              approvedByHuman: true,
              resultSummary: "Narasi Bahasa Indonesia selesai",
            });
            beatVoiceTraceIds.delete(beat.id);
          }
          setSpeakingNarrationId(null);
        },
        onDrain: () => {
          const leftoverVoiceId = pendingPlanTraceIdsRef.current.sintesis_suara_id;
          if (leftoverVoiceId) {
            delete pendingPlanTraceIdsRef.current.sintesis_suara_id;
            updateTraceStatus(leftoverVoiceId, "Selesai", {
              approvedByHuman: true,
              resultSummary: "Narasi Bahasa Indonesia selesai",
            });
          }
          setSpeakingNarrationId(null);
          liveCursorRef.current?.scheduleIdleFade(1200);
          onDrained();
        },
      });
    },
    [
      commitGraphToCanvas,
      handlePaintVisualOp,
      mutateActiveBoardGraph,
      pushTrace,
      reducedMotion,
      updateTraceStatus,
      user,
    ]
  );

  // Tahap 1 Pengiriman Instruksi: SELALU BERHENTI di Gerbang HITL #1 (Persetujuan Rencana)
  const selectedTargets = useMemo<SelectedCanvasTarget[]>(() => {
    const api = excalidrawAPI;
    const board = activeBoard;
    if (!api || !board) return [];
    const selectedIds = Object.keys(selectedElementIds).filter((id) => selectedElementIds[id]);
    if (selectedIds.length === 0) return [];
    const elements = api.getSceneElements();
    const targets: SelectedCanvasTarget[] = [];
    const seen = new Set<string>();
    for (const elId of selectedIds) {
      const el = elements.find((item) => item.id === elId);
      if (!el) continue;
      const semId = getSemanticIdFromElement(el);
      if (!semId || seen.has(semId)) continue;
      seen.add(semId);
      const pinMatch = findPinInGraph(board.graph, semId);
      if (pinMatch) {
        targets.push({
          id: semId,
          label: pinMatch.pin.label,
          isPin: true,
          parentVisualTitle: pinMatch.visual.title,
        });
        continue;
      }
      const node = board.graph.nodes[semId];
      if (node) {
        targets.push({ id: semId, label: node.label, isPin: false });
      }
    }
    return targets;
  }, [activeBoard, excalidrawAPI, selectedElementIds]);

  const handleSubmitPrompt = useCallback(
    (
      rawPrompt: string,
      options?: { readonly paintVisual?: boolean; readonly inputSource?: "text" | "voice" }
    ) => {
      const trimmed = rawPrompt.trim();
      if (!trimmed && !pendingPhoto) return;

      // Gerbang #3: jika agen sedang berjalan, hentikan dulu siklus sebelumnya!
      if (isStreaming || speakingNarrationId) {
        handleStopStreaming("Diinterupsi oleh instruksi baru pengguna (Gerbang HITL #3)");
      }

      const board = activeBoardRef.current;
      const effectiveMode = board?.mode ?? "fast_draw";
      const effectiveTemplate = board?.templateId ?? "teaching_classroom";
      const proposal = decomposePromptToPlan({
        prompt:
          trimmed ||
          `Tambatkan pin penanda dan jelaskan foto "${pendingPhoto?.title ?? "ini"}" secara bertahap.`,
        mode: effectiveMode,
        templateId: effectiveTemplate,
        inputSource: options?.inputSource ?? "text",
        hasAttachedPhoto: Boolean(pendingPhoto),
        attachedPhotoTitle: pendingPhoto?.title,
        paintVisualRequested: options?.paintVisual ?? paintVisualRequested,
        voiceEnabled,
        selectedLabel: selectedTargets[0]?.label,
      });

      // Catat tool yang menunggu persetujuan di Inspektor Aktivitas Agen
      const mapIds: Record<string, string> = {};
      for (const task of proposal.tasks) {
        if (!task.enabled) continue;
        const id = pushTrace(
          createTraceEntry({
            toolName: task.toolName,
            argsSummary: task.title,
            status: "Menunggu Persetujuan",
            approvedByHuman: false,
            gate: "gerbang_1",
          })
        );
        mapIds[task.toolName] = id;
      }
      pendingPlanTraceIdsRef.current = mapIds;

      // Jika juri membuka /app langsung tanpa login terlebih dahulu, aktifkan sesi server Mode Juri
      // di latar belakang sembari menampilkan Gerbang HITL #1 untuk pertanyaan asli mereka!
      if (!user && !getSkemaServices()?.auth.currentUser && hasJudgeEnvCredentials) {
        void signInWithJudgeDemo();
      }

      setPendingAuthProposal(null);
      setPendingPlan(proposal);
      setAgentRunState("awaiting_plan_approval");
      setErrorMessage(null);
      setPromptValue("");
      setRightPanelOpen(true);
      if (isMobileRef.current) setMobileSheetSnap("peek");
    },
    [
      handleStopStreaming,
      hasJudgeEnvCredentials,
      isStreaming,
      paintVisualRequested,
      pendingPhoto,
      pushTrace,
      selectedTargets,
      signInWithJudgeDemo,
      speakingNarrationId,
      user,
      voiceEnabled,
    ]
  );

  const consumedHeroPendingRef = useRef<string | null>(null);
  const handleSubmitPromptRef = useRef(handleSubmitPrompt);
  handleSubmitPromptRef.current = handleSubmitPrompt;

  // Tangani pertanyaan langsung yang dikirim dari kotak input Hero beranda (`skema_pending_prompt`)
  useEffect(() => {
    const pending = readHeroPendingPrompt();
    if (!pending) return;
    if (consumedHeroPendingRef.current === pending.createdAt) return;
    consumedHeroPendingRef.current = pending.createdAt;
    clearHeroPendingPrompt();

    const fresh = createNewBoardRecord({
      ownerId: getSkemaServices()?.auth.currentUser?.uid ?? "judge_demo_local",
      title: "Papan Baru",
      mode: "fast_draw",
      templateId: "teaching_classroom",
      isDraft: true,
    });
    activeBoardRef.current = fresh;
    activeGraphRef.current = fresh.graph;
    setDraftBoard(fresh);
    setActiveBoardId(fresh.id);
    setAgentTraces([]);
    setPendingAuthProposal(null);
    setRightPanelOpen(true);

    handleSubmitPromptRef.current(pending.prompt, { inputSource: "text" });
  }, []);

  // Eksekusi Nyata SETELAH Manusia Menekan "Setujui & Jalankan" di Gerbang #1
  const executeApprovedPlan = useCallback(
    async (proposal: AgentPlanProposal) => {
      const board = activeBoardRef.current;
      if (!board) return;

      // Pastikan sesi server terautentikasi (auto-auth Mode Juri jika kredensial tersedia di .env.local).
      // JANGAN PERNAH memalsukan jawaban offline atau membajak pertanyaan pengguna!
      let activeUser = user ?? getSkemaServices()?.auth.currentUser ?? null;
      if (!activeUser && hasJudgeEnvCredentials) {
        setStatusMessage("Menghubungkan sesi server Mode Juri...");
        try {
          await signInWithJudgeDemo();
          activeUser = getSkemaServices()?.auth.currentUser ?? null;
        } catch {
          activeUser = null;
        }
      }

      if (!activeUser) {
        setPendingPlan(null);
        setPendingAuthProposal(proposal);
        setAgentRunState("idle");
        setStatusMessage(null);
        setErrorMessage(null);
        return;
      }

      uidRef.current = activeUser.uid;
      const execSpec = buildApprovedExecutionSpec(proposal);
      setVoiceEnabled(execSpec.voiceEnabled);
      voiceEnabledRef.current = execSpec.voiceEnabled;
      setPendingAuthProposal(null);
      setPendingPlan(null);
      setAgentRunState("executing");
      setErrorMessage(null);
      setIsStreaming(true);
      setStatusMessage("Agen sedang mengeksekusi rencana yang disetujui manusia...");

      // Beri judul papan dari pertanyaan asli pengguna jika masih papan baru kosong
      if (
        board.title === "Papan Baru" ||
        board.title === "Papan Tanpa Judul" ||
        board.title === "Untitled Board"
      ) {
        const derivedTitle = deriveBoardTitleFromPromptId(proposal.prompt);
        mutateActiveBoardGraph((prev) => ({ ...prev, title: derivedTitle }));
      }

      const traceMap = pendingPlanTraceIdsRef.current;
      if (traceMap.rencanakan_pelajaran) {
        updateTraceStatus(traceMap.rencanakan_pelajaran, "Selesai", {
          approvedByHuman: true,
          resultSummary: `${proposal.tasks.filter((t) => t.enabled).length} sub-tugas disetujui`,
        });
      }

      const canvasTraceId =
        traceMap.gambar_kanvas ??
        pushTrace(
          createTraceEntry({
            toolName: "gambar_kanvas",
            argsSummary: `Menggambar respons untuk "${proposal.prompt.slice(0, 48)}"`,
            status: "Berjalan",
            approvedByHuman: true,
            gate: "gerbang_1",
          })
        );
      updateTraceStatus(canvasTraceId, "Berjalan", { approvedByHuman: true });
      activeCanvasTraceIdRef.current = canvasTraceId;

      if (selectedTargets[0]?.isPin) {
        activeTurnSelectedPinIdRef.current = selectedTargets[0].id;
      }

      // Menyiapkan foto unggahan jika ada
      let attachedPhotoPayload: AttachedBoardPhotoPayload | undefined;
      if (pendingPhoto) {
        const photoTraceId =
          traceMap.petakan_pin_foto ??
          pushTrace(
            createTraceEntry({
              toolName: "petakan_pin_foto",
              argsSummary: `Memetakan foto "${pendingPhoto.title}"`,
              status: "Berjalan",
              approvedByHuman: true,
              gate: "gerbang_1",
            })
          );
        updateTraceStatus(photoTraceId, "Berjalan", { approvedByHuman: true });
        try {
          const uploaded = await uploadBoardPhotoAsset({
            prepared: pendingPhoto,
            uid: activeUser.uid,
            boardId: resolveRemoteBoardId(board.id, activeUser.uid),
          });
          attachedPhotoPayload = {
            visualId: uploaded.visualId,
            title: uploaded.title,
            width: uploaded.width,
            height: uploaded.height,
            dataUrl: uploaded.visionDataUrl,
          };
          const vis: SemanticVisual = {
            id: uploaded.visualId,
            title: uploaded.title,
            source: "uploaded",
            visualPrompt: "Foto unggahan pengguna",
            aspectRatio: uploaded.aspectRatio,
            targetLabels: [],
            status: "ready",
            imageId: uploaded.uploadId,
            fileId: uploaded.fileId,
            storagePath: uploaded.storagePath,
            downloadUrl: uploaded.downloadUrl,
            mimeType: uploaded.mimeType,
            naturalWidth: uploaded.width,
            naturalHeight: uploaded.height,
            pins: [],
          };
          mutateActiveBoardGraph(
            (prev) => ({
              ...prev,
              visuals: { ...prev.visuals, [vis.id]: vis },
            }),
            true
          );
          updateTraceStatus(photoTraceId, "Selesai", {
            approvedByHuman: true,
            resultSummary: `Foto ${uploaded.width}×${uploaded.height} siap dipin`,
          });
        } catch (err) {
          updateTraceStatus(photoTraceId, "Gagal", {
            resultSummary: err instanceof Error ? err.message : "Gagal memproses foto",
          });
        }
        setPendingPhoto(null);
      }

      // Mulai giliran baru pada SemanticGraphState
      mutateActiveBoardGraph((prev) =>
        startBoardTurn(prev, {
          prompt: proposal.prompt,
          mode: proposal.mode,
          inputSource: proposal.inputSource,
          selectedLabel: proposal.selectedLabel,
          selectedPinId: activeTurnSelectedPinIdRef.current ?? undefined,
        })
      );

      let resolveDrain!: () => void;
      const drainedPromise = new Promise<void>((resolve) => {
        resolveDrain = resolve;
      });
      const pacer = createWorkspacePacer(resolveDrain, true);
      beatPacerRef.current = pacer;

      const ctrl = new AbortController();
      abortControllerRef.current = ctrl;
      ctrl.signal.addEventListener("abort", () => resolveDrain(), { once: true });

      // Panggil Cloud Function `streamBoardTurn` langsung pada server getskema
      try {
        const api = excalidrawAPIRef.current;
        const sceneElements = api?.getSceneElements() ?? [];
        const inkSnapshot =
          freehandStrokeCount > 0 && api
            ? await captureFreehandInkSnapshot(sceneElements, api.getFiles()).catch(() => undefined)
            : undefined;
        const boardDiff = serializeVisibleBoardDiff(
          activeGraphRef.current,
          sceneElements,
          selectedElementIds,
          []
        );
        streamBufferRef.current = new NdjsonStreamBuffer();
        let opCount = 0;

        const res = await streamBoardTurnRemote(
          {
            boardId: resolveRemoteBoardId(board.id, activeUser.uid),
            prompt: execSpec.prompt,
            mode: proposal.mode,
            templateId: proposal.templateId,
            uiLanguage: "id",
            turnNumber: turnCounterRef.current++,
            paintVisualRequested: execSpec.paintVisualRequested,
            attachedPhoto: attachedPhotoPayload,
            boardDiff,
            inkSnapshotDataUrl: inkSnapshot?.dataUrl,
          },
          {
            signal: ctrl.signal,
            onChunk: (chunk) => {
              if (chunk.type === "ndjson" && chunk.delta) {
                const ops = streamBufferRef.current.push(chunk.delta);
                opCount += ops.length;
                pacer.pushOps(ops);
              } else if (chunk.type === "title" && chunk.title) {
                mutateActiveBoardGraph((prev) => ({
                  ...prev,
                  title: sanitizePlainTitle(chunk.title!) || prev.title,
                }));
              }
            },
          }
        );

        const flushed = streamBufferRef.current.flush();
        opCount += flushed.length;
        if (flushed.length > 0) pacer.pushOps(flushed);
        pacer.finishStream();
        await drainedPromise;

        if (!ctrl.signal.aborted && !res.aborted) {
          mutateActiveBoardGraph((prev) => markAllPlanStepsDone(prev), true);
          updateTraceStatus(canvasTraceId, "Selesai", {
            approvedByHuman: true,
            resultSummary: `${opCount} operasi kanvas digambar`,
          });
          setAgentRunState("completed");
        }
      } catch (err) {
        if (!ctrl.signal.aborted) {
          const msg = err instanceof Error ? err.message : "Gagal menjalankan agen.";
          setErrorMessage(msg);
          updateTraceStatus(canvasTraceId, "Gagal", { resultSummary: msg });
          setAgentRunState("idle");
        }
      } finally {
        setIsStreaming(false);
        setStatusMessage(null);
        setPaintVisualRequested(false);
        abortControllerRef.current = null;
        activeCanvasTraceIdRef.current = null;
      }
    },
    [
      createWorkspacePacer,
      freehandStrokeCount,
      hasJudgeEnvCredentials,
      mutateActiveBoardGraph,
      pendingPhoto,
      pushTrace,
      selectedElementIds,
      selectedTargets,
      signInWithJudgeDemo,
      updateTraceStatus,
      user,
    ]
  );

  // Gerbang HITL #2: Helper Otorisasi Publikasi Eksternal (QR / Kuis / Smartboard)
  const requestExternalAuth = useCallback(
    (params: {
      readonly toolName: ExternalActionKind;
      readonly title: string;
      readonly destinationLabel: string;
      readonly publicDataSummary: readonly string[];
      readonly confirmLabel: string;
      readonly action: () => Promise<void>;
    }) => {
      const traceId = pushTrace(
        createTraceEntry({
          toolName: params.toolName,
          argsSummary: `${params.title} → ${params.destinationLabel}`,
          status: "Menunggu Persetujuan",
          approvedByHuman: false,
          gate: "gerbang_2",
        })
      );

      setAgentRunState("awaiting_external_auth");
      externalAuthActionRef.current = async () => {
        updateTraceStatus(traceId, "Berjalan", { approvedByHuman: true });
        try {
          await params.action();
          updateTraceStatus(traceId, "Selesai", {
            approvedByHuman: true,
            resultSummary: `Terbit ke ${params.destinationLabel}`,
          });
          setAgentRunState("completed");
        } catch (err) {
          updateTraceStatus(traceId, "Gagal", {
            approvedByHuman: true,
            resultSummary: err instanceof Error ? err.message : "Gagal mengeksekusi aksi eksternal",
          });
          setAgentRunState("idle");
          throw err;
        }
      };

      setExternalAuthRequest({
        id: traceId,
        toolName: params.toolName,
        title: params.title,
        destinationLabel: params.destinationLabel,
        boardTitle: activeBoardRef.current?.title ?? "Papan Skema",
        publicDataSummary: params.publicDataSummary,
        privacyNote:
          "Papan kerja asli Anda tetap pribadi. Hanya cuplikan yang tercantum di atas yang dipublikasikan setelah Anda menyetujui.",
        confirmLabel: params.confirmLabel,
      });
    },
    [pushTrace, updateTraceStatus]
  );

  const handleConfirmExternalAuth = async () => {
    const fn = externalAuthActionRef.current;
    if (!fn) return;
    setExternalAuthBusy(true);
    try {
      await fn();
      setExternalAuthRequest(null);
      externalAuthActionRef.current = null;
    } finally {
      setExternalAuthBusy(false);
    }
  };

  const handleCancelExternalAuth = () => {
    if (externalAuthRequest) {
      updateTraceStatus(externalAuthRequest.id, "Dibatalkan Manusia", {
        approvedByHuman: false,
        resultSummary: "Dibatalkan pada Gerbang HITL #2",
      });
    }
    setExternalAuthRequest(null);
    externalAuthActionRef.current = null;
    setAgentRunState("cancelled");
  };

  const handleSendToSmartboard = () => {
    requestExternalAuth({
      toolName: "kirim_ke_smartboard",
      title: "Otorisasi Tampilan Smartboard Kelas",
      destinationLabel: "skema-techleague.web.app/screen",
      publicDataSummary: [
        `Membuka layar Smartboard kelas (/screen) atau kendali Remote HP (/remote)`,
        `Papan aktif: "${activeBoard?.title ?? "Papan Skema"}" siap dipasangkan lewat kode QR 6 karakter`,
        "Sesi layar bersama otomatis kedaluwarsa dalam 4 jam tanpa menyimpan kata sandi.",
      ],
      confirmLabel: "Konfirmasi & Buka Smartboard",
      action: async () => {
        window.open("/screen", "_blank", "noopener,noreferrer");
      },
    });
  };

  // Capture frozen replay payload for Incognito-safe /r/:shareId image hydration
  const handleCaptureFrozenReplayPayload = useCallback((): FrozenReplayCapturePayload | null => {
    const api = excalidrawAPIRef.current;
    const board = activeBoardRef.current;
    if (!api || !board) return null;

    const liveElements = api.getSceneElements().filter((el) => !el.isDeleted);
    const appState = api.getAppState();
    const viewport: SavedViewportState = {
      scrollX: appState.scrollX ?? 0,
      scrollY: appState.scrollY ?? 0,
      zoom: appState.zoom?.value ?? 1,
    };
    const frozenScene = compressFrozenReplayScene(
      liveElements,
      viewport,
      elementIdsBySemanticIdRef.current
    );

    const inlineAssets: Record<string, InlineReplayAssetPayload> = {};
    const allFiles = { ...hydratedVisualFilesRef.current, ...api.getFiles() };
    for (const [fileId, bin] of Object.entries(allFiles)) {
      if (bin?.dataURL && typeof bin.dataURL === "string") {
        inlineAssets[fileId] = {
          dataURL: bin.dataURL,
          mimeType: bin.mimeType,
        };
      }
    }

    const beats = resolveReplayBeats(
      {
        shareId: "draft",
        title: board.title,
        lang: "id",
        graph: board.graph,
      },
      elementIdsBySemanticIdRef.current,
      `Jelajahi "${board.title}" secara interaktif.`
    );

    return { frozenScene, inlineAssets, beats };
  }, []);

  // Voice recording handlers
  const handleStartVoiceRecording = () => {
    if (isStreaming) handleStopStreaming("Diinterupsi oleh perintah suara (Gerbang HITL #3)");
    setIsRecordingVoice(true);
    setErrorMessage(null);
    void voiceRecorderRef.current?.start({
      onLevels: (bars) => setVoiceLevels(bars),
      onElapsedSec: (sec) => setVoiceElapsedSec(sec),
      onAutoStop: (clip) => {
        setIsRecordingVoice(false);
        void handleProcessVoiceClip(clip, true);
      },
      onError: (msg) => {
        setIsRecordingVoice(false);
        setErrorMessage(msg);
      },
    });
  };

  const handleProcessVoiceClip = async (clip: RecordedVoiceClip, autoSubmit: boolean) => {
    if (!user) {
      setErrorMessage("Masuk dengan Google terlebih dahulu untuk transkripsi suara server.");
      return;
    }
    setIsTranscribingVoice(true);
    try {
      const res = await transcribeVoicePromptRemote({
        audioBase64: clip.base64,
        mimeType: clip.mimeType,
      });
      const text = res.text.trim();
      if (!text) {
        setErrorMessage("Suara belum terdengar jelas. Silakan coba lagi.");
        return;
      }
      if (autoSubmit) {
        handleSubmitPrompt(text, { inputSource: "voice" });
      } else {
        setPromptValue((prev) => (prev ? `${prev} ${text}` : text));
        promptInputRef.current?.focus();
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Gagal mentranskrip suara.");
    } finally {
      setIsTranscribingVoice(false);
    }
  };

  // Board selection & creation handlers
  const handleSelectJudgeExample = (example: CompetitionExampleMeta) => {
    if (isStreaming) handleStopStreaming();
    setPendingPlan(null);
    setDraftBoard(null);
    setBoards((prev) =>
      prev.some((b) => b.id === example.id) ? prev : [example.board, ...prev]
    );
    setAgentTraces(example.initialTraces);
    setAgentRunState("completed");
    setActiveBoardId(example.id);
    navigate(`/board/${example.id}`, { replace: true });
  };

  const handleCreateBoard = () => {
    if (isStreaming) handleStopStreaming();
    setPendingPlan(null);
    setPendingAuthProposal(null);
    if (draftBoard && activeBoardId === draftBoard.id && isBoardEmpty(draftBoard)) {
      setPromptValue("");
      promptInputRef.current?.focus();
      return;
    }
    setAgentTraces([]);
    setAgentRunState("idle");
    const fresh = createNewBoardRecord({
      ownerId: user?.uid ?? "judge_demo_local",
      title: "Papan Baru",
      mode: activeBoard?.mode ?? "fast_draw",
      templateId: activeBoard?.templateId ?? "teaching_classroom",
      isDraft: true,
    });
    setDraftBoard(fresh);
    setActiveBoardId(fresh.id);
    navigate("/app", { replace: true });
  };

  const handleSelectPhotoFile = async (file: File) => {
    try {
      const prepared = await prepareLocalPhotoForComposer(file);
      setPendingPhoto(prepared);
      setRightPanelOpen(true);
      if (isMobile) setMobileSheetSnap("peek");
      promptInputRef.current?.focus();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Gagal memuat berkas foto.");
    }
  };

  const handleLoadStarterTemplate = () => {
    const templateId = activeBoard?.templateId ?? "teaching_classroom";
    const ndjson = getLocalizedModeStarterNdjson(templateId);
    const buf = new NdjsonStreamBuffer();
    const ops = [...buf.push(ndjson), ...buf.flush()];
    mutateActiveBoardGraph((prev) => {
      let next = startBoardTurn(prev, {
        prompt: `Muat contoh ${activeModeSpec.label}`,
        mode: activeModeSpec.defaultMode,
      });
      for (const op of ops) next = applyCanvasOp(next, op);
      return markAllPlanStepsDone(next);
    }, true);
    void focusCameraOnTarget(undefined, { fitAll: true });
  };

  const handleExportPng = async () => {
    const api = excalidrawAPIRef.current;
    if (!api || !activeBoard) return;
    const blob = await exportToBlob({
      elements: api.getSceneElements().filter((e) => !e.isDeleted),
      appState: { exportBackground: true, viewBackgroundColor: "#FFFFFF" },
      files: { ...hydratedVisualFilesRef.current, ...api.getFiles() },
      exportPadding: 24,
    });
    downloadFile(`${slugifyTitle(activeBoard.title)}.png`, blob, "image/png");
    setExportStatus("PNG terunduh");
    window.setTimeout(() => setExportStatus(null), 2200);
  };

  const handleExportSvg = async () => {
    const api = excalidrawAPIRef.current;
    if (!api || !activeBoard) return;
    const svg = await exportToSvg({
      elements: api.getSceneElements().filter((e) => !e.isDeleted),
      appState: { exportBackground: true, viewBackgroundColor: "#FFFFFF" },
      files: { ...hydratedVisualFilesRef.current, ...api.getFiles() },
      exportPadding: 24,
    });
    downloadFile(`${slugifyTitle(activeBoard.title)}.svg`, svg.outerHTML, "image/svg+xml");
    setExportStatus("SVG terunduh");
    window.setTimeout(() => setExportStatus(null), 2200);
  };

  const handleCopyMermaid = async () => {
    if (!activeBoard) return;
    const mmd = exportGraphToMermaid(activeBoard.graph);
    await navigator.clipboard.writeText(mmd);
    setExportStatus("Mermaid tersalin");
    window.setTimeout(() => setExportStatus(null), 2200);
  };

  const handleExportMarkdown = () => {
    if (!activeBoard) return;
    const md = exportGraphToMarkdown(activeBoard.graph);
    downloadFile(`${slugifyTitle(activeBoard.title)}.md`, md, "text/markdown;charset=utf-8");
    setExportStatus("Markdown terunduh");
    window.setTimeout(() => setExportStatus(null), 2200);
  };

  const handleCanvasChange = useCallback(
    (elements: readonly ExcalidrawElement[], appState: AppState) => {
      if (isApplyingProgrammaticUpdateRef.current) return;
      const nextZoom = Math.round((appState.zoom?.value ?? 1) * 100);
      setZoomPercent((prev) => (prev === nextZoom ? prev : nextZoom));
      setSelectedElementIds(appState.selectedElementIds ?? {});

      const userFreehand = elements.filter(
        (el) => !el.isDeleted && el.type === "freedraw" && !isSkemaManagedElement(el)
      );
      // Gerbang HITL #3: coretan baru alat "Tulis" saat agen sedang streaming langsung menginterupsi!
      if (userFreehand.length > freehandStrokeCount && (isStreaming || speakingNarrationId)) {
        handleStopStreaming("Diinterupsi oleh coretan alat Tulis pada kanvas (Gerbang HITL #3)");
      }
      setFreehandStrokeCount(userFreehand.length);

      if (activeBoardRef.current && elements.length > 0) {
        const synced = syncManualEditsFromCanvas(
          activeGraphRef.current,
          lastLayoutRef.current,
          elements
        );
        if (synced.changed) {
          activeGraphRef.current = synced.graph;
        }
      }
    },
    [freehandStrokeCount, handleStopStreaming, isStreaming, speakingNarrationId]
  );

  const handleSelectDockTool = (tool: CanvasDockTool) => {
    setActiveDockTool(tool);
    if (!excalidrawAPI) return;
    if (tool === "freedraw" && (isStreaming || speakingNarrationId)) {
      handleStopStreaming("Beralih ke alat Tulis untuk mengarahkan agen (Gerbang HITL #3)");
    }
    excalidrawAPI.setActiveTool({ type: tool });
  };

  const handleReplayNarration = async (entry: NarrationEntry) => {
    if (entry.targetId) {
      setFocusedNarrationId(entry.id);
      void focusCameraOnTarget([entry.targetId]);
      const pt = resolveCursorTargetPoint(entry.targetId, lastLayoutRef.current);
      if (pt) void liveCursorRef.current?.glideToScenePoint(pt, 360);
    }
    setSpeakingNarrationId(entry.id);
    const traceId = pushTrace(
      createTraceEntry({
        toolName: "sintesis_suara_id",
        argsSummary: `Putar ulang narasi ID: "${entry.text.slice(0, 52)}..."`,
        status: "Berjalan",
        approvedByHuman: true,
        gate: "gerbang_1",
      })
    );
    const res = await ttsEngineRef.current?.speak(entry.spokenText ?? entry.text, {
      isAuthenticated: Boolean(user),
      speed: playbackSpeed,
      voiceStyle,
      lang: "id-ID",
    });
    updateTraceStatus(traceId, res?.aborted ? "Dibatalkan Manusia" : "Selesai", {
      approvedByHuman: true,
      resultSummary: `${res?.durationMs ?? 0} ms (${res?.locale ?? "id-ID"})`,
    });
    setSpeakingNarrationId(null);
  };

  const boardIsEmpty = activeBoard ? isBoardEmpty(activeBoard) : true;
  const activeNarration = activeBoard?.graph.narrations.at(-1) ?? null;

  const narrationPanelNode = (mobileMode: boolean, composerOnly = false) => (
    <RightNarrationPanel
      graph={activeBoard?.graph ?? createEmptySemanticGraph()}
      mode={activeBoard?.mode ?? "fast_draw"}
      templateId={activeBoard?.templateId ?? "teaching_classroom"}
      playbackSpeed={playbackSpeed}
      voiceEnabled={voiceEnabled}
      voiceStyle={voiceStyle}
      isPaused={isPaused}
      speakingNarrationId={speakingNarrationId}
      sources={activeBoard?.sources ?? []}
      pendingPhoto={pendingPhoto}
      selectedTargets={selectedTargets}
      freehandStrokeCount={freehandStrokeCount}
      focusedNarrationId={focusedNarrationId}
      isStreaming={isStreaming}
      isRecordingVoice={isRecordingVoice}
      isTranscribingVoice={isTranscribingVoice}
      voiceLevels={voiceLevels}
      voiceElapsedSec={voiceElapsedSec}
      isAuthenticated={Boolean(user)}
      paintVisualRequested={paintVisualRequested}
      statusMessage={statusMessage}
      errorMessage={errorMessage}
      promptValue={promptValue}
      promptInputRef={promptInputRef}
      agentRunState={agentRunState}
      agentTraces={agentTraces}
      pendingPlan={pendingPlan}
      onTogglePlanTask={(taskId) => {
        setPendingPlan((prev) =>
          prev
            ? {
                ...prev,
                tasks: prev.tasks.map((task) =>
                  task.id === taskId ? { ...task, enabled: !task.enabled } : task
                ),
              }
            : null
        );
      }}
      onTogglePlanVisual={(next) => {
        setPendingPlan((prev) =>
          prev
            ? {
                ...prev,
                includeVisual: next,
                tasks: prev.tasks.map((task) =>
                  task.toolName === "lukis_visual" ? { ...task, enabled: next } : task
                ),
              }
            : null
        );
      }}
      onTogglePlanVoice={(next) => {
        setPendingPlan((prev) =>
          prev
            ? {
                ...prev,
                includeVoice: next,
                tasks: prev.tasks.map((task) =>
                  task.toolName === "sintesis_suara_id" ? { ...task, enabled: next } : task
                ),
              }
            : null
        );
      }}
      onApprovePlan={() => {
        if (pendingPlan) void executeApprovedPlan(pendingPlan);
      }}
      onEditPlanPrompt={() => {
        if (!pendingPlan) return;
        setPromptValue(pendingPlan.prompt);
        setPendingPlan(null);
        setAgentRunState("idle");
        promptInputRef.current?.focus();
      }}
      onCancelPlan={() => {
        setPendingPlan(null);
        setAgentRunState("cancelled");
        setAgentTraces((prev) =>
          prev.map((tr) =>
            tr.status === "Menunggu Persetujuan"
              ? finalizeTraceEntry(tr, "Dibatalkan Manusia", "Rencana dibatalkan pada Gerbang HITL #1")
              : tr
          )
        );
      }}
      onClearAgentTraces={() => setAgentTraces([])}
      pendingAuthPrompt={pendingAuthProposal?.prompt ?? null}
      authRetryBusy={authRetryBusy}
      onQuickJudgeSignIn={() => {
        if (!pendingAuthProposal) return;
        const savedProposal = pendingAuthProposal;
        setAuthRetryBusy(true);
        void signInWithJudgeDemo()
          .then((res) => {
            if (res.authenticatedBackend) {
              setPendingAuthProposal(null);
              void executeApprovedPlan(savedProposal);
            } else {
              setErrorMessage("Sesi server Mode Juri belum tersedia. Silakan masuk dengan Google.");
            }
          })
          .finally(() => setAuthRetryBusy(false));
      }}
      onQuickGoogleSignIn={() => {
        if (!pendingAuthProposal) return;
        const savedProposal = pendingAuthProposal;
        setAuthRetryBusy(true);
        void signInWithGoogle()
          .then(() => {
            setPendingAuthProposal(null);
            void executeApprovedPlan(savedProposal);
          })
          .catch((err) => {
            setErrorMessage(err instanceof Error ? err.message : "Gagal masuk dengan Google.");
          })
          .finally(() => setAuthRetryBusy(false));
      }}
      onDismissPendingAuth={() => setPendingAuthProposal(null)}
      onPromptChange={setPromptValue}
      onTogglePaintVisual={() => setPaintVisualRequested((p) => !p)}
      onToggleVoice={() => setVoiceEnabled((p) => !p)}
      onChangeVoiceStyle={setVoiceStyle}
      onModeChange={(nextMode: SkemaMode) => {
        if (!activeBoard) return;
        const updated = { ...activeBoard, mode: nextMode };
        setBoards((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
        if (draftBoard?.id === updated.id) setDraftBoard(updated);
      }}
      onCyclePlaybackSpeed={() =>
        setPlaybackSpeed((p) => (p === 0.75 ? 1 : p === 1 ? 1.25 : p === 1.25 ? 1.5 : 0.75))
      }
      onFocusAnchor={(targetId, narrId) => {
        if (narrId) setFocusedNarrationId(narrId);
        void focusCameraOnTarget([targetId]);
        if (isMobile) setMobileSheetSnap("collapsed");
      }}
      onPreviewAnchor={(targetId) => {
        ephemeralFocusRef.current = targetId ? { targetId, mode: "preview" } : null;
      }}
      onReplayNarration={(entry) => {
        void handleReplayNarration(entry);
      }}
      onClearSelection={() => {
        excalidrawAPI?.updateScene({ appState: { selectedElementIds: {} } });
        setSelectedElementIds({});
      }}
      onSelectPhotoFile={(f) => {
        void handleSelectPhotoFile(f);
      }}
      onRemovePendingPhoto={() => setPendingPhoto(null)}
      onSubmitPrompt={handleSubmitPrompt}
      onStartVoiceRecording={handleStartVoiceRecording}
      onCancelVoiceRecording={() => {
        voiceRecorderRef.current?.cancel();
        setIsRecordingVoice(false);
      }}
      onInsertVoiceAsText={() => {
        const clip = voiceRecorderRef.current?.stopAndEncode();
        setIsRecordingVoice(false);
        if (clip) void handleProcessVoiceClip(clip, false);
      }}
      onSendVoiceRecording={() => {
        const clip = voiceRecorderRef.current?.stopAndEncode();
        setIsRecordingVoice(false);
        if (clip) void handleProcessVoiceClip(clip, true);
      }}
      onPauseResume={() => {
        if (isPaused) {
          ttsEngineRef.current?.resume();
          beatPacerRef.current?.resume();
          setIsPaused(false);
        } else {
          ttsEngineRef.current?.pause();
          beatPacerRef.current?.pause();
          setIsPaused(true);
        }
      }}
      onStop={() => handleStopStreaming()}
      onOpenAttachSource={() => setAttachModalOpen(true)}
      onSelectPreset={(preset: ModePromptPreset) => handleSubmitPrompt(preset.prompt)}
      onLoadStarterTemplate={handleLoadStarterTemplate}
      onClearConversation={() => {
        mutateActiveBoardGraph((prev) => ({ ...prev, narrations: [], turns: [] }));
      }}
      onExportMarkdown={handleExportMarkdown}
      onCollapsePanel={() => setRightPanelOpen(false)}
      mobileMode={mobileMode}
      composerOnly={composerOnly}
      keyboardOpen={mobileKeyboardOpen}
    />
  );

  return (
    <div className="skema-workspace-shell w-screen overflow-hidden flex bg-white text-[#111827]">
      <input
        ref={canvasPhotoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void handleSelectPhotoFile(f);
        }}
      />

      {/* Desktop Left Rail — disembunyikan total pada ponsel (< 768px) */}
      {!isMobile ? (
        <LeftBoardRail
          collapsed={leftCollapsed}
          onToggleCollapse={() => setLeftCollapsed((p) => !p)}
          onExpandDrawer={() => setLeftCollapsed(false)}
          boards={boards}
          judgeExamples={judgeExamples}
          activeBoardId={activeBoard?.id ?? ""}
          activeBoardIsDraft={Boolean(activeBoard?.isDraft)}
          activeTemplateId={activeBoard?.templateId ?? "photo_visual_lab"}
          userDisplayName={profile?.displayName}
          userEmail={profile?.email}
          isAuthenticated={Boolean(user)}
          isJudgeMode={isJudgeMode}
          onSelectBoard={(id) => {
            if (isStreaming) handleStopStreaming();
            setPendingPlan(null);
            setDraftBoard(null);
            setActiveBoardId(id);
          }}
          onSelectJudgeExample={handleSelectJudgeExample}
          onCreateBoard={handleCreateBoard}
          onTogglePinBoard={(id) =>
            setBoards((prev) => prev.map((b) => (b.id === id ? { ...b, pinned: !b.pinned } : b)))
          }
          onRenameBoard={(id, title) =>
            setBoards((prev) => prev.map((b) => (b.id === id ? { ...b, title } : b)))
          }
          onDuplicateBoard={(id) => {
            const src = boards.find((b) => b.id === id);
            if (!src) return;
            const copy = createNewBoardRecord({
              ownerId: user?.uid ?? "judge_demo_local",
              title: `${src.title} (Salinan)`,
              mode: src.mode,
              templateId: src.templateId,
              graph: src.graph,
            });
            setBoards((prev) => [copy, ...prev]);
            setActiveBoardId(copy.id);
          }}
          onDeleteBoard={(id) => {
            void deleteBoardRecord(id, user?.uid ?? null);
            setBoards((prev) => prev.filter((b) => b.id !== id));
            if (activeBoardId === id) setActiveBoardId(judgeExamples[0].id);
          }}
          onSelectTemplate={(tpl: SkemaTemplateId) => {
            if (!activeBoard) return;
            const next = { ...activeBoard, templateId: tpl };
            if (draftBoard?.id === next.id) setDraftBoard(next);
            else setBoards((prev) => prev.map((b) => (b.id === next.id ? next : b)));
          }}
          onSignOut={() => {
            void signOutUser().then(() => navigate("/"));
          }}
        />
      ) : (
        <MobileNavDrawer
          open={mobileDrawerOpen}
          onClose={() => setMobileDrawerOpen(false)}
          boards={boards}
          judgeExamples={judgeExamples}
          activeBoardId={activeBoard?.id ?? ""}
          isAuthenticated={Boolean(user)}
          userDisplayName={profile?.displayName}
          onSelectBoard={(id) => {
            setDraftBoard(null);
            setActiveBoardId(id);
          }}
          onSelectJudgeExample={handleSelectJudgeExample}
          onCreateBoard={handleCreateBoard}
          onSignOut={() => {
            void signOutUser().then(() => navigate("/"));
          }}
        />
      )}

      {/* Kolom Utama: Header + Kanvas + Panel Kanan / Bottom Sheet Mobile */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {isMobile ? (
          <MobileWorkspaceHeader
            boardTitle={activeBoard?.title ?? "Papan Skema"}
            isActiveBoard={!boardIsEmpty}
            sheetSnap={mobileSheetSnap}
            exportFeedback={exportStatus}
            onOpenDrawer={() => setMobileDrawerOpen(true)}
            onSelectSheetSnap={setMobileSheetSnap}
            onRenameTitle={(nextTitle) => {
              if (!activeBoard) return;
              setBoards((prev) => prev.map((b) => (b.id === activeBoard.id ? { ...b, title: nextTitle } : b)));
            }}
            onOpenShareQr={() => setShareQrModalOpen(true)}
            onExportVideo={() => setExportVideoModalOpen(true)}
            onExportWorksheet={() => setExportWorksheetModalOpen(true)}
            onOpenExportSuite={() => setExportModalOpen(true)}
            onOpenPreferences={() => setMobileDrawerOpen(true)}
          />
        ) : (
          <WorkspaceTopBar
            boardId={activeBoard?.id ?? ""}
            boardTitle={activeBoard?.title ?? "Papan Skema"}
            templateId={activeBoard?.templateId}
            modeLabel={activeModeSpec.label}
            isAuthenticated={Boolean(user)}
            isJudgeMode={isJudgeMode}
            isDraft={Boolean(activeBoard?.isDraft)}
            saveState={saveStatus.state}
            rightPanelOpen={rightPanelOpen}
            smartboardTouchMode={smartboardTouchMode}
            exportFeedback={exportStatus}
            onRenameTitle={(nextTitle) => {
              if (!activeBoard) return;
              setBoards((prev) => prev.map((b) => (b.id === activeBoard.id ? { ...b, title: nextTitle } : b)));
            }}
            onExportVideo={() => setExportVideoModalOpen(true)}
            onExportWorksheet={() => setExportWorksheetModalOpen(true)}
            onExportPng={() => void handleExportPng()}
            onExportSvg={() => void handleExportSvg()}
            onCopyMermaid={() => void handleCopyMermaid()}
            onExportMarkdown={handleExportMarkdown}
            onOpenExportSuite={() => {
              setExportModalTab("mermaid");
              setExportModalOpen(true);
            }}
            onOpenShareQr={() => setShareQrModalOpen(true)}
            onSendToSmartboard={handleSendToSmartboard}
            onToggleSmartboardTouchMode={() => setSmartboardTouchMode((p) => !p)}
            onToggleRightPanel={() => setRightPanelOpen((p) => !p)}
          />
        )}

        <div className="flex-1 min-h-0 flex relative overflow-hidden">
          {/* Kanvas Excalidraw */}
          <div
            ref={canvasContainerRef}
            onDragEnter={(e: DragEvent<HTMLDivElement>) => {
              if (Array.from(e.dataTransfer.types).includes("Files")) {
                canvasDragCounterRef.current += 1;
                setCanvasDragOver(true);
              }
            }}
            onDragOver={(e) => {
              if (Array.from(e.dataTransfer.types).includes("Files")) e.preventDefault();
            }}
            onDragLeave={() => {
              canvasDragCounterRef.current = Math.max(0, canvasDragCounterRef.current - 1);
              if (canvasDragCounterRef.current === 0) setCanvasDragOver(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              canvasDragCounterRef.current = 0;
              setCanvasDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f && f.type.startsWith("image/")) void handleSelectPhotoFile(f);
            }}
            className={`skema-canvas-host skema-dock-active flex-1 min-w-0 relative bg-white ${
              canvasDragOver ? "ring-2 ring-inset ring-[#2563EB]" : ""
            }`}
          >
            <Excalidraw
              excalidrawAPI={(api) => setExcalidrawAPI(api)}
              theme="light"
              onChange={handleCanvasChange}
              initialData={{
                appState: {
                  viewBackgroundColor: "#FFFFFF",
                  currentItemStrokeColor: "#111827",
                  currentItemRoughness: 0,
                  gridSize: 24,
                },
              }}
              UIOptions={{
                canvasActions: {
                  changeViewBackgroundColor: false,
                  clearCanvas: false,
                  export: false,
                  loadScene: false,
                  saveToActiveFile: false,
                  toggleTheme: false,
                  saveAsImage: false,
                },
              }}
            />

            <SkemaLiveCursorOverlay
              ref={liveCursorRef}
              excalidrawAPI={excalidrawAPI}
              reducedMotion={Boolean(reducedMotion)}
            />

            <LaserOverlayCanvas
              active={smartboardTouchMode && smartboardTool === "laser"}
              color="vermilion"
            />

            {boardIsEmpty && !isStreaming && !pendingPlan ? (
              isMobile ? (
                <MobileWelcomeView
                  userFirstName={profile?.displayName}
                  activeTemplateId={activeBoard?.templateId ?? "teaching_classroom"}
                  onSelectTemplate={(tpl) => {
                    if (!activeBoard) return;
                    const next = { ...activeBoard, templateId: tpl };
                    if (draftBoard?.id === next.id) setDraftBoard(next);
                  }}
                  onSelectPreset={(preset) => handleSubmitPrompt(preset.prompt)}
                  onPickPhoto={() => canvasPhotoInputRef.current?.click()}
                  onOpenAttachSource={() => setAttachModalOpen(true)}
                  composerSlot={narrationPanelNode(true, true)}
                />
              ) : (
                <ModeStarterOverlay
                  activeTemplateId={activeBoard?.templateId ?? "teaching_classroom"}
                  onSelectTemplate={(tpl) => {
                    if (!activeBoard) return;
                    const next = { ...activeBoard, templateId: tpl };
                    if (draftBoard?.id === next.id) setDraftBoard(next);
                    else setBoards((prev) => prev.map((b) => (b.id === next.id ? next : b)));
                  }}
                  onSelectPreset={(preset) => handleSubmitPrompt(preset.prompt)}
                  onLoadStarterTemplate={() => handleLoadStarterTemplate()}
                  onOpenAttachSource={() => setAttachModalOpen(true)}
                  onPickPhoto={() => canvasPhotoInputRef.current?.click()}
                />
              )
            ) : null}

            {/* Desktop Floating Dock & Nav Bar */}
            {!isMobile && !smartboardTouchMode ? (
              <>
                <CanvasFloatingDock
                  activeTool={activeDockTool}
                  isDrawing={isStreaming}
                  onSelectTool={handleSelectDockTool}
                  onStopDrawing={() => handleStopStreaming()}
                />
                <CanvasFloatingBar
                  zoomPercent={zoomPercent}
                  graph={activeBoard?.graph ?? createEmptySemanticGraph()}
                  layout={lastLayoutState}
                  onFocusSection={(id) => void focusCameraOnTarget([id])}
                  onZoomIn={() => {
                    const st = excalidrawAPI?.getAppState();
                    if (st && excalidrawAPI) {
                      excalidrawAPI.updateScene({
                        appState: {
                          zoom: { value: Math.min(2, (st.zoom?.value ?? 1) + 0.15) as AppState["zoom"]["value"] },
                        },
                      });
                    }
                  }}
                  onZoomOut={() => {
                    const st = excalidrawAPI?.getAppState();
                    if (st && excalidrawAPI) {
                      excalidrawAPI.updateScene({
                        appState: {
                          zoom: { value: Math.max(0.3, (st.zoom?.value ?? 1) - 0.15) as AppState["zoom"]["value"] },
                        },
                      });
                    }
                  }}
                  onZoomReset={() => {
                    excalidrawAPI?.updateScene({
                      appState: { zoom: { value: 1 as AppState["zoom"]["value"] } },
                    });
                  }}
                  onFitBoard={fitBoardToViewport}
                />
              </>
            ) : null}

            {/* Smartboard Touch Dock */}
            {smartboardTouchMode ? (
              <SmartboardTouchDock
                activeTool={smartboardTool}
                maskEnabled={maskLabelsEnabled}
                isPlaying={Boolean(speakingNarrationId)}
                showPlayback={Boolean(activeNarration)}
                onSelectTool={(tool) => {
                  setSmartboardTool(tool);
                  if (tool !== "laser") excalidrawAPI?.setActiveTool({ type: tool });
                }}
                onToggleMask={() => {
                  setMaskLabelsEnabled((prev) => {
                    if (!prev) setRevealedMaskIds(new Set());
                    return !prev;
                  });
                  if (activeBoard) void commitGraphToCanvas(activeBoard.graph);
                }}
                onTogglePlay={() => {
                  if (speakingNarrationId) ttsEngineRef.current?.stop();
                  else if (activeNarration) void handleReplayNarration(activeNarration);
                }}
                onFitBoard={fitBoardToViewport}
                onOpenClassQr={() => setShareQrModalOpen(true)}
                onExitTouchMode={() => setSmartboardTouchMode(false)}
              />
            ) : null}

            {/* Mobile 3-Stage Bottom Sheet (< 768px) */}
            {isMobile && !boardIsEmpty ? (
              <MobileBottomSheet
                snap={mobileSheetSnap}
                onChangeSnap={setMobileSheetSnap}
                activeTool={activeDockTool}
                isBusyDrawing={isStreaming}
                isPaused={isPaused}
                speakingNarrationId={speakingNarrationId}
                activeNarration={activeNarration}
                selectedTargets={selectedTargets}
                freehandStrokeCount={freehandStrokeCount}
                turnCount={activeBoard?.graph.turns?.length ?? 0}
                onSelectTool={handleSelectDockTool}
                onFitBoard={fitBoardToViewport}
                onStopDrawing={() => handleStopStreaming()}
                onPauseResume={() => setIsPaused((p) => !p)}
                onOpenAskComposer={() => {
                  setMobileSheetSnap("peek");
                  window.setTimeout(() => promptInputRef.current?.focus(), 180);
                }}
                onStartVoicePrompt={handleStartVoiceRecording}
                onClearSelection={() => {
                  excalidrawAPI?.updateScene({ appState: { selectedElementIds: {} } });
                  setSelectedElementIds({});
                }}
                onQuickSelectionAction={(kind) => {
                  const target = selectedTargets[0]?.label ?? "bagian ini";
                  handleSubmitPrompt(
                    kind === "explain"
                      ? `Jelaskan peran "${target}" secara bertahap.`
                      : `Berikan analogi sehari-hari untuk "${target}".`
                  );
                }}
                threadAndComposer={narrationPanelNode(true, false)}
              />
            ) : null}
          </div>

          {/* Desktop Right Narration & Agent Panel */}
          {!isMobile && rightPanelOpen ? (
            <div className="w-[380px] xl:w-[408px] shrink-0 h-full overflow-hidden">
              {narrationPanelNode(false, false)}
            </div>
          ) : null}
        </div>
      </div>

      {/* Modals */}
      <AttachSourceModal
        open={attachModalOpen}
        boardId={resolveRemoteBoardId(activeBoard?.id ?? "", user?.uid)}
        isAuthenticated={Boolean(user)}
        onClose={() => setAttachModalOpen(false)}
        onAttached={(source: AttachedSourceSummary) => {
          if (!activeBoard) return;
          setBoards((prev) =>
            prev.map((b) => (b.id === activeBoard.id ? { ...b, sources: [source, ...b.sources] } : b))
          );
        }}
      />

      <ExportModal
        open={exportModalOpen}
        initialTab={exportModalTab}
        graph={activeBoard?.graph ?? createEmptySemanticGraph()}
        direction={activeModeSpec.layoutDirection === "DOWN" ? "TD" : "LR"}
        modeLabel={activeBoard?.mode === "deep_plan" ? "Rencana Mendalam" : "Sketsa Cepat"}
        templateLabel={activeModeSpec.label}
        onClose={() => setExportModalOpen(false)}
        onDownloadPng={handleExportPng}
        onDownloadSvg={handleExportSvg}
        onDownloadMermaid={() => {
          if (!activeBoard) return;
          const mmd = exportGraphToMermaid(
            activeBoard.graph,
            activeModeSpec.layoutDirection === "DOWN" ? "TD" : "LR"
          );
          downloadFile(`${slugifyTitle(activeBoard.title)}.mmd`, mmd, "text/plain;charset=utf-8");
          setExportStatus("Mermaid terunduh");
          window.setTimeout(() => setExportStatus(null), 2200);
        }}
        onDownloadMarkdown={handleExportMarkdown}
      />

      <ExportVideoModal
        open={exportVideoModalOpen}
        boardTitle={activeBoard?.title ?? "Papan Skema"}
        graph={activeBoard?.graph ?? createEmptySemanticGraph()}
        preferredDirection={activeModeSpec.layoutDirection}
        getUserElements={() => excalidrawAPIRef.current?.getSceneElements() ?? []}
        hydratedFiles={hydratedVisualFilesRef.current}
        isAuthenticated={Boolean(user)}
        playbackSpeed={playbackSpeed}
        voiceStyle={voiceStyle}
        ttsEngine={ttsEngineRef.current ?? undefined}
        onClose={() => setExportVideoModalOpen(false)}
      />

      <ExportWorksheetModal
        open={exportWorksheetModalOpen}
        boardTitle={activeBoard?.title ?? "Papan Skema"}
        modeLabel={activeModeSpec.label}
        graph={activeBoard?.graph ?? createEmptySemanticGraph()}
        preferredDirection={activeModeSpec.layoutDirection}
        getUserElements={() => excalidrawAPIRef.current?.getSceneElements() ?? []}
        hydratedFiles={hydratedVisualFilesRef.current}
        onEnsureShareUrl={async () => {
          if (!user || !activeBoard) return null;
          const captured = handleCaptureFrozenReplayPayload();
          const res = await publishBoardReplayRemote({
            action: "publish",
            boardId: resolveRemoteBoardId(activeBoard.id, user.uid),
            includeQuiz: true,
            lang: "id",
            title: activeBoard.title,
            mode: activeBoard.mode,
            templateId: activeBoard.templateId,
            graph: activeBoard.graph,
            ...(captured?.frozenScene ? { frozenScene: captured.frozenScene } : {}),
            ...(captured?.inlineAssets ? { inlineAssets: captured.inlineAssets } : {}),
            ...(captured?.beats ? { beats: captured.beats } : {}),
          });
          return res.shareId ? { shareUrl: `${window.location.origin}/r/${res.shareId}` } : null;
        }}
        onClose={() => setExportWorksheetModalOpen(false)}
      />

      <ShareQrModal
        open={shareQrModalOpen}
        board={
          activeBoard
            ? { ...activeBoard, id: resolveRemoteBoardId(activeBoard.id, user?.uid) }
            : null
        }
        isAuthenticated={Boolean(user)}
        userDisplayName={profile?.displayName}
        onClose={() => setShareQrModalOpen(false)}
        onCaptureFrozenReplayPayload={handleCaptureFrozenReplayPayload}
        onRequestExternalAuth={requestExternalAuth}
      />

      {/* Gerbang HITL #2: Modal Otorisasi Aksi Eksternal / Publik */}
      <HitlExternalAuthModal
        request={externalAuthRequest}
        busy={externalAuthBusy}
        onConfirm={() => {
          void handleConfirmExternalAuth();
        }}
        onCancel={handleCancelExternalAuth}
      />
    </div>
  );
}
