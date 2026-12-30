import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { doc, onSnapshot } from "firebase/firestore";
import { Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import type {
  AppState,
  BinaryFiles,
  ExcalidrawImperativeAPI,
} from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { SkemaLogo } from "../../components/shared/SkemaLogo";

import { QrCodeSvg } from "../../components/shared/QrCodeSvg";
import { useLanguage } from "../../lib/i18n";

import { APP_VERSION_TAG } from "../../lib/version";
import { LaserOverlayCanvas } from "./LaserOverlayCanvas";
import {
  SkemaLiveCursorOverlay,
  type SkemaLiveCursorHandle,
} from "../canvas/SkemaLiveCursorOverlay";
import {
  generateOrganicEmphasisPath,
  resolveCursorTargetPoint,
  resolveEmphasisTargetRect,
} from "../canvas/emphasisStrokes";
import {
  SmartboardTouchDock,
  type SmartboardTool,
} from "./SmartboardTouchDock";
import { LiveQuizPulseBar } from "./LiveQuizPulseBar";
import { getSkemaServices } from "../../lib/firebase";
import {
  createDisplaySessionRemote,
  endDisplaySessionRemote,
  hydrateVisualBinaryFile,
  type DisplayBoardPayload,
  type DisplaySessionDoc,
  type QuizPulseSummary,
} from "../../lib/skemaApi";
import {
  applyCanvasOp,
  createEmptySemanticGraph,
  normalizeSemanticGraph,
  type SemanticGraphState,
} from "../../lib/dsl/schema";
import { NdjsonStreamBuffer } from "../../lib/dsl/ndjsonBuffer";
import { getLocalizedModeStarterNdjson, WORKSPACE_MODE_SPECS } from "../../lib/modes/modePresets";
import {
  computeDeterministicLayout,
  type LayoutResult,
} from "../../lib/layout/elkLayout";
import {
  buildExcalidrawScene,
  getSemanticIdFromElement,
} from "../canvas/excalidrawAdapter";
import {
  collectTargetElementIds,
  computeSafeCameraTarget,
} from "../canvas/cameraController";

const SCREEN_STORAGE_KEY = "skema.screen.session.v1";

interface StoredScreenSession {
  readonly sessionId: string;
  readonly code: string;
  readonly screenSecret: string;
  readonly expiresAt: string;
}

function buildDemoSmartboardBoard(lang: "en" | "id" | "de"): DisplayBoardPayload {
  const buf = new NdjsonStreamBuffer();
  const ndjson = getLocalizedModeStarterNdjson("study_math", lang);
  const ops = [...buf.push(ndjson), ...buf.flush()];
  let graph = createEmptySemanticGraph("Pelajaran Demo Papan Pintar");
  for (const op of ops) {
    graph = applyCanvasOp(graph, op);
  }
  return {
    boardId: "demo_screen_board",
    title: graph.title || "Pelajaran Demo Papan Pintar",
    mode: "fast_draw",
    templateId: "study_math",
    graph,
  };
}

export function SmartboardScreenPage() {
  const { language, t } = useLanguage();
  const hasNativePrompt = false; const isInstalled = true; const promptInstall = async () => {};
  const [session, setSession] = useState<StoredScreenSession | null>(null);
  const [sessionDoc, setSessionDoc] = useState<DisplaySessionDoc | null>(null);
  const [creating, setCreating] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [demoBoard, setDemoBoard] = useState<DisplayBoardPayload | null>(null);
  const [excalidrawAPI, setExcalidrawAPI] = useState<ExcalidrawImperativeAPI | null>(null);
  const [activeTool, setActiveTool] = useState<SmartboardTool>("selection");
  const [localMaskEnabled, setLocalMaskEnabled] = useState<boolean>(false);
  const [localRevealedIds, setLocalRevealedIds] = useState<ReadonlySet<string>>(new Set());
  const [localBeatIdx, setLocalBeatIdx] = useState<number>(0);
  const [localPlaying, setLocalPlaying] = useState<boolean>(false);
  const [localQrOpen, setLocalQrOpen] = useState<boolean>(false);
  const [liveQuizPulse, setLiveQuizPulse] = useState<{
    readonly active: boolean;
    readonly hideNamesOnScreen: boolean;
    readonly summary: QuizPulseSummary;
  } | null>(null);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const liveCursorRef = useRef<SkemaLiveCursorHandle | null>(null);
  const layoutRef = useRef<LayoutResult | null>(null);
  const elementIdsBySemanticRef = useRef<Record<string, string[]>>({});
  const hydratedFilesRef = useRef<BinaryFiles>({});
  const lastHandledSeqRef = useRef<number>(0);
  const sessionRef = useRef<StoredScreenSession | null>(null);
  const lastToolBeforeTouchRef = useRef<SmartboardTool>("selection");

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  // Subscribe to anonymous aggregate Live Class Quiz Pulse stats when teacher shares a live quiz QR
  const activeQuizSessionId = sessionDoc?.activeQr?.quizSessionId ?? null;
  useEffect(() => {
    if (!activeQuizSessionId) {
      setLiveQuizPulse(null);
      return;
    }
    const services = getSkemaServices();
    if (!services) return;
    const unsub = onSnapshot(doc(services.db, "quizSessions", activeQuizSessionId), (snap) => {
      if (!snap.exists()) {
        setLiveQuizPulse(null);
        return;
      }
      const d = snap.data();
      if (d.active !== true || Date.parse(String(d.expiresAt ?? "")) <= Date.now()) {
        setLiveQuizPulse(null);
        return;
      }
      setLiveQuizPulse({
        active: true,
        hideNamesOnScreen: d.hideNamesOnScreen !== false,
        summary: d.summary as QuizPulseSummary,
      });
    });
    return () => unsub();
  }, [activeQuizSessionId]);

  const startFreshSession = useCallback(async () => {
    setCreating(true);
    setErrorMessage(null);
    setSessionDoc(null);
    setDemoBoard(null);
    setLocalMaskEnabled(false);
    setLocalRevealedIds(new Set());
    setLocalBeatIdx(0);
    setLocalPlaying(false);
    setLocalQrOpen(false);
    lastHandledSeqRef.current = 0;

    try {
      const created = await createDisplaySessionRemote();
      const stored: StoredScreenSession = {
        sessionId: created.sessionId,
        code: created.code,
        screenSecret: created.screenSecret,
        expiresAt: created.expiresAt,
      };
      try {
        window.sessionStorage.setItem(SCREEN_STORAGE_KEY, JSON.stringify(stored));
      } catch {
        // Ignore sessionStorage restriction
      }
      setSession(stored);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not initialize Classroom Display Mode."
      );
    } finally {
      setCreating(false);
    }
  }, []);

  // Boot session from sessionStorage or mint fresh ephemeral pairing QR
  useEffect(() => {
    let existing: StoredScreenSession | null = null;
    try {
      const raw = window.sessionStorage.getItem(SCREEN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredScreenSession;
        if (
          parsed?.sessionId &&
          parsed?.screenSecret &&
          Date.parse(parsed.expiresAt) > Date.now() + 60_000
        ) {
          existing = parsed;
        }
      }
    } catch {
      existing = null;
    }

    if (existing) {
      setSession(existing);
      setCreating(false);
    } else {
      void startFreshSession();
    }
  }, [startFreshSession]);

  // Listen to live discrete remote commands on displaySessions/{sessionId}
  useEffect(() => {
    if (!session) return;
    const services = getSkemaServices();
    if (!services) return;

    const unsub = onSnapshot(
      doc(services.db, "displaySessions", session.sessionId),
      (snap) => {
        if (!snap.exists()) {
          return;
        }
        const data = snap.data() as DisplaySessionDoc;
        if (data.status === "ended") {
          try {
            window.sessionStorage.removeItem(SCREEN_STORAGE_KEY);
          } catch {
            // ignore
          }
          void startFreshSession();
          return;
        }
        setSessionDoc(data);
        if (typeof data.maskEnabled === "boolean") {
          setLocalMaskEnabled(data.maskEnabled);
        }
        if (Array.isArray(data.revealedIds)) {
          setLocalRevealedIds(new Set(data.revealedIds));
        }
        if (typeof data.activeBeatIndex === "number") {
          setLocalBeatIdx(data.activeBeatIndex);
        }
        if (data.playbackState === "playing") {
          setLocalPlaying(true);
        } else if (data.playbackState === "paused") {
          setLocalPlaying(false);
        }
      },
      () => {
        // Ignore transient snapshot errors cleanly
      }
    );

    return () => unsub();
  }, [session, startFreshSession]);

  const handleEndClass = useCallback(async () => {
    const active = sessionRef.current;
    try {
      window.sessionStorage.removeItem(SCREEN_STORAGE_KEY);
    } catch {
      // ignore
    }
    if (active) {
      await endDisplaySessionRemote({
        sessionId: active.sessionId,
        screenSecret: active.screenSecret,
      });
    }
    await startFreshSession();
  }, [startFreshSession]);

  const isPaired = sessionDoc?.status === "paired";
  const activeBoard: DisplayBoardPayload | null = useMemo(() => {
    if (demoBoard) return demoBoard;
    if (isPaired && sessionDoc?.boardState) {
      return {
        ...sessionDoc.boardState,
        graph: normalizeSemanticGraph(
          sessionDoc.boardState.graph,
          sessionDoc.boardState.title
        ),
      };
    }
    return null;
  }, [demoBoard, isPaired, sessionDoc]);

  const beats = activeBoard?.graph.narrations ?? [];
  const activeBeat = beats[Math.min(localBeatIdx, Math.max(0, beats.length - 1))];

  const focusCamera = useCallback(
    (targetIds: readonly string[] | null, fitAll = false) => {
      if (!excalidrawAPI || !activeBoard) return;
      const rect = canvasHostRef.current?.getBoundingClientRect();
      const width = rect && rect.width > 120 ? rect.width : window.innerWidth;
      const height = rect && rect.height > 120 ? rect.height : window.innerHeight;
      const elements = excalidrawAPI.getSceneElements();

      const elIds =
        !fitAll && targetIds && targetIds.length > 0
          ? collectTargetElementIds(activeBoard.graph, elementIdsBySemanticRef.current, targetIds)
          : null;

      const cam = computeSafeCameraTarget({
        elements,
        targetElementIds: elIds,
        containerWidth: width,
        containerHeight: height,
        insets: { top: 76, bottom: 168, left: 48, right: 48 },
        fillRatio: fitAll ? 0.9 : 0.78,
        minZoom: fitAll ? 0.35 : 0.68,
        maxZoom: 1.05,
      });
      if (!cam) return;

      excalidrawAPI.updateScene({
        appState: {
          scrollX: cam.scrollX,
          scrollY: cam.scrollY,
          zoom: { value: cam.zoom as AppState["zoom"]["value"] },
        },
      });
    },
    [activeBoard, excalidrawAPI]
  );

  // Sync Excalidraw scene whenever boardState, maskEnabled, or revealedIds changes
  useEffect(() => {
    if (!excalidrawAPI || !activeBoard) return;
    let cancelled = false;
    const ctrl = new AbortController();

    const renderGraph = async (graph: SemanticGraphState, shouldFit: boolean) => {
      const spec =
        WORKSPACE_MODE_SPECS[activeBoard.templateId] ?? WORKSPACE_MODE_SPECS.system_design;
      const layout = await computeDeterministicLayout(graph, spec.layoutDirection);
      if (cancelled) return;
      layoutRef.current = layout;

      const existing = excalidrawAPI.getSceneElements();
      const built = buildExcalidrawScene(
        graph,
        layout,
        existing,
        hydratedFilesRef.current,
        null,
        { enabled: localMaskEnabled, revealedIds: localRevealedIds }
      );
      elementIdsBySemanticRef.current = built.elementIdsBySemanticId;

      const filesToAdd = Object.values(built.files);
      if (filesToAdd.length > 0) {
        excalidrawAPI.addFiles(filesToAdd);
      }
      excalidrawAPI.updateScene({ elements: built.elements });

      if (shouldFit) {
        window.requestAnimationFrame(() => focusCamera(null, true));
      }
    };

    void (async () => {
      await renderGraph(activeBoard.graph, true);

      const visuals = Object.values(activeBoard.graph.visuals ?? {}).filter(
        (v) => v.status === "ready" && Boolean(v.fileId) && Boolean(v.downloadUrl)
      );
      let hydratedAny = false;
      await Promise.all(
        visuals.map(async (vis) => {
          if (!vis.fileId || !vis.downloadUrl) return;
          if (hydratedFilesRef.current[vis.fileId]) return;
          const bin = await hydrateVisualBinaryFile({
            fileId: vis.fileId,
            downloadUrl: vis.downloadUrl,
            mimeType: vis.mimeType,
            signal: ctrl.signal,
          });
          if (bin && !cancelled) {
            hydratedFilesRef.current[vis.fileId] = bin;
            excalidrawAPI.addFiles([bin]);
            hydratedAny = true;
          }
        })
      );

      if (hydratedAny && !cancelled) {
        await renderGraph(activeBoard.graph, true);
      }
    })();

    return () => {
      cancelled = true;
      ctrl.abort();
    };
  }, [activeBoard, excalidrawAPI, focusCamera, localMaskEnabled, localRevealedIds]);

  const animateSmartboardBeatCursor = useCallback(
    (beatIdx: number, targetId?: string) => {
      const layout = layoutRef.current;
      const cursorPt = resolveCursorTargetPoint(targetId, layout);
      if (cursorPt) {
        void liveCursorRef.current?.glideToScenePoint(cursorPt, 380);
      }
      if (layout && activeBoard?.graph.emphases) {
        const beatStrokes = Object.values(activeBoard.graph.emphases).filter(
          (emp) =>
            !emp.userDeleted &&
            (emp.beatIndex === beatIdx ||
              (emp.beatIndex === undefined && emp.targetId === targetId))
        );
        if (beatStrokes.length > 0) {
          void (async () => {
            for (const emp of beatStrokes) {
              const rect = resolveEmphasisTargetRect(emp, activeBoard.graph, layout);
              if (!rect) continue;
              const path = generateOrganicEmphasisPath(emp, rect);
              await liveCursorRef.current?.animateEmphasisStroke(path, 520);
            }
          })();
        }
      }
    },
    [activeBoard]
  );

  // Execute discrete remote commands cleanly
  useEffect(() => {
    const cmd = sessionDoc?.lastCommand;
    if (!cmd || cmd.seq <= lastHandledSeqRef.current) return;
    lastHandledSeqRef.current = cmd.seq;

    if (cmd.type === "fit_board") {
      liveCursorRef.current?.cancelImmediately();
      focusCamera(null, true);
    } else if (cmd.type === "next_beat" || cmd.type === "prev_beat") {
      const idx =
        typeof cmd.beatIndex === "number"
          ? cmd.beatIndex
          : cmd.type === "next_beat"
            ? Math.min(beats.length - 1, localBeatIdx + 1)
            : Math.max(0, localBeatIdx - 1);
      setLocalBeatIdx(idx);
      const targetId = beats[idx]?.targetId;
      focusCamera(targetId ? [targetId] : null, !targetId);
      animateSmartboardBeatCursor(idx, targetId);
    }
  }, [animateSmartboardBeatCursor, beats, focusCamera, localBeatIdx, sessionDoc?.lastCommand]);

  // Local auto-advance when playing on the smartboard
  useEffect(() => {
    if (!localPlaying || beats.length <= 1) return;
    const targetId = beats[localBeatIdx]?.targetId;
    focusCamera(targetId ? [targetId] : null, !targetId);
    animateSmartboardBeatCursor(localBeatIdx, targetId);

    const timer = window.setTimeout(() => {
      if (localBeatIdx < beats.length - 1) {
        setLocalBeatIdx((i) => i + 1);
      } else {
        setLocalPlaying(false);
        liveCursorRef.current?.scheduleIdleFade(1200);
      }
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [animateSmartboardBeatCursor, beats, focusCamera, localBeatIdx, localPlaying]);

  // Stylus vs. Finger Differentiation (PointerEvent.pointerType):
  // Pen input prioritizes drawing; Finger touch pans smoothly unless explicitly drawing/erasing.
  const handleHostPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      liveCursorRef.current?.cancelImmediately();
      if (!excalidrawAPI || activeTool === "laser") return;
      if (event.pointerType === "pen") {
        if (activeTool !== "freedraw" && activeTool !== "eraser") {
          lastToolBeforeTouchRef.current = activeTool;
          excalidrawAPI.setActiveTool({ type: "freedraw" });
        }
      } else if (event.pointerType === "touch") {
        if (activeTool === "selection" && !localMaskEnabled) {
          excalidrawAPI.setActiveTool({ type: "hand" });
        }
      }
    },
    [activeTool, excalidrawAPI, localMaskEnabled]
  );

  // Tap-to-Uncover Masked Labels directly on the 75" touchscreen
  const handleCanvasChange = useCallback(
    (elements: readonly ExcalidrawElement[], appState: AppState) => {
      if (!localMaskEnabled) return;
      const selectedIds = Object.keys(appState.selectedElementIds ?? {}).filter(
        (id) => appState.selectedElementIds[id]
      );
      if (selectedIds.length === 0) return;
      let addedAny = false;
      const next = new Set(localRevealedIds);
      for (const id of selectedIds) {
        const el = elements.find((item) => item.id === id);
        if (!el) continue;
        const semId = getSemanticIdFromElement(el);
        if (semId && !next.has(semId)) {
          next.add(semId);
          addedAny = true;
        }
      }
      if (addedAny) {
        setLocalRevealedIds(next);
        excalidrawAPI?.updateScene({ appState: { selectedElementIds: {} } });
      }
    },
    [excalidrawAPI, localMaskEnabled, localRevealedIds]
  );

  const handleSelectTool = (tool: SmartboardTool) => {
    setActiveTool(tool);
    if (!excalidrawAPI) return;
    if (tool === "laser") {
      excalidrawAPI.setActiveTool({ type: "selection" });
    } else {
      excalidrawAPI.setActiveTool({ type: tool });
    }
  };

  const remotePairUrl =
    session && typeof window !== "undefined"
      ? `${window.location.origin}/remote/${session.sessionId}`
      : session
        ? `https://skema-techleague.web.app/remote/${session.sessionId}`
        : "";

  const activeQrOverlay = sessionDoc?.activeQr ?? null;

  // Unpaired Landing Screen (16:9 4K/1080p wall panel pairing layout)
  if (!isPaired && !demoBoard) {
    return (
      <div className="min-h-screen w-screen bg-[#FAF9F6] text-[#111827] flex flex-col justify-between p-6 sm:p-10 lg:p-14 skema-panel-grid">
        <header className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-4">
          <Link to="/" aria-label="Skema home" className="inline-flex items-center gap-3">
            <SkemaLogo variant="light" height={30} />
            <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#2563EB] border-l border-[#D1D5DB] pl-3">
              {t.classroom.displayModeBadge}
            </span>
          </Link>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {hasNativePrompt && !isInstalled ? (
              <button
                type="button"
                data-screen-install-btn="true"
                onClick={() => {
                  void promptInstall();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#2563EB] bg-[#EFF6FF] hover:bg-[#2563EB] text-[#2563EB] hover:text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M8 2.5V10M8 10L5.25 7.25M8 10L10.75 7.25"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M3 11.5V12.5C3 13.05 3.45 13.5 4 13.5H12C12.55 13.5 13 13.05 13 12.5V11.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
                <span>Pasang</span>
              </button>
            ) : null}
            
            <button
              type="button"
              onClick={() => setDemoBoard(buildDemoSmartboardBoard(language))}
              className="px-4 py-2.5 rounded-lg border border-[#111827] bg-white hover:bg-[#111827] hover:text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.classroom.tryDemoScreen}
            </button>
          </div>
        </header>

        <main className="max-w-5xl w-full mx-auto my-auto py-8">
          <div className="bg-white border border-[#E5E7EB] shadow-[0_8px_32px_rgba(17,24,39,0.06)] p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left: Projector-Legible QR Code */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center gap-4">
              {creating || !session ? (
                <div className="w-[264px] h-[264px] border border-dashed border-[#D1D5DB] bg-[#F8F9FA] flex items-center justify-center font-mono text-xs text-[#6B7280]">
                  Menyiapkan kode pemasangan QR...
                </div>
              ) : (
                <>
                  <QrCodeSvg
                    value={remotePairUrl}
                    size={264}
                    label="Scan with your phone to pair this classroom smartboard"
                    className="border-2 border-[#111827] p-3"
                  />
                  <div className="text-center">
                    <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6B7280]">
                      KODE PASANGAN · skema-techleague.web.app/remote
                    </p>
                    <p
                      data-pairing-code="true"
                      className="mt-1 font-mono text-3xl sm:text-4xl font-bold tracking-[0.16em] text-[#111827]"
                    >
                      {session.code}
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Right: Setup Steps & Zero-Password Assurance */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#2563EB]">
                  {t.classroom.zeroLoginEyebrow}
                </p>
                <h1
                  className="mt-2.5 text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#111827]"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {t.classroom.pairHeadline}
                </h1>
                <p className="mt-2.5 text-base text-[#4B5563] leading-7">
                  {t.classroom.pairSubheading}
                </p>
              </div>

              <ol className="space-y-3 border-t border-[#E5E7EB] pt-5">
                {t.classroom.pairSteps.map((step) => (
                  <li key={step} className="text-sm sm:text-base text-[#111827] leading-6">
                    {step}
                  </li>
                ))}
              </ol>

              {errorMessage ? (
                <div role="alert" className="border border-[#111827]/25 bg-[#F8F9FA] p-3 text-xs text-[#111827]">
                  {errorMessage}
                </div>
              ) : null}
            </div>
          </div>
        </main>

        <footer className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 font-mono text-xs text-[#6B7280]">
          <span>{t.classroom.autoExpireNote}</span>
          <div className="flex items-center gap-3">
            <Link
              to="/"
              data-screen-version="true"
              className="text-[#6B7280] hover:text-[#111827] transition-colors"
            >
              {APP_VERSION_TAG}
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/remote" className="text-[#2563EB] hover:underline">
              {t.classroom.openRemoteLink}
            </Link>
          </div>
        </footer>
      </div>
    );
  }

  // Paired Live State (or Demo Lesson Mode) on the Smartboard
  return (
    <div className="h-screen w-screen overflow-hidden relative bg-white text-[#111827] flex flex-col">
      {/* Discreet Top Bar: Custom Org Logo (or Skema Mark) + Title Left | Session Status Pill & End Class Right */}
      <div className="pointer-events-none absolute top-3.5 inset-x-4 z-30 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <div className="pointer-events-auto inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/95 border border-[#E5E7EB] shadow-sm max-w-[55vw]">
            {activeBoard?.brandLogoUrl ? (
              <img
                src={activeBoard.brandLogoUrl}
                alt={activeBoard.brandName ?? "Workspace"}
                className="h-5 max-w-[110px] object-contain shrink-0"
              />
            ) : (
              <SkemaLogo variant="light" height={18} />
            )}
            <span className="text-[#D1D5DB]" aria-hidden="true">/</span>
            <span
              className="text-sm sm:text-base font-semibold text-[#111827] truncate"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {activeBoard?.title ?? "Siap menerima kendali ponsel"}
            </span>
          </div>

          <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/95 border border-[#E5E7EB] shadow-sm">
            
            <span
              data-screen-version="true"
              className="hidden sm:inline font-mono text-[11px] text-[#6B7280]"
            >
              {APP_VERSION_TAG}
            </span>
            <span className="font-mono text-xs text-[#111827]">
              {demoBoard ? t.classroom.demoScreen : `${t.classroom.connected} · ${session?.code ?? ""}`}
            </span>
            <span className="text-[#D1D5DB]" aria-hidden="true">|</span>
            <button
              type="button"
              onClick={() => {
                if (demoBoard) {
                  setDemoBoard(null);
                } else {
                  void handleEndClass();
                }
              }}
              className="px-2.5 py-1 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              {t.classroom.endClass}
            </button>
          </div>
        </div>

        {/* Calm Live Class Quiz Pulse Summary Bar (anonymous aggregate only — zero student names on Smartboard) */}
        {liveQuizPulse?.active ? (
          <div className="pointer-events-auto max-w-2xl mx-auto w-full rounded-xl overflow-hidden shadow-sm">
            <LiveQuizPulseBar
              summary={liveQuizPulse.summary}
              hideNamesOnScreen={liveQuizPulse.hideNamesOnScreen}
              canManage={false}
            />
          </div>
        ) : null}
      </div>

      {/* Full-Screen Whiteboard Stage with Stylus/Touch Differentiation + Local Laser Overlay */}
      <div
        ref={canvasHostRef}
        onPointerDownCapture={handleHostPointerDown}
        className="skema-canvas-host flex-1 min-h-0 relative"
      >
        {activeBoard ? (
          <Excalidraw
            excalidrawAPI={(api) => setExcalidrawAPI(api)}
            theme="light"
            zenModeEnabled={true}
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
              tools: { image: false },
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#FAF9F6] p-8 text-center">
            <div className="max-w-md space-y-2">
              <p className="font-mono text-xs uppercase tracking-wider text-[#2563EB]">
                PONSEL TERHUBUNG · SIAP MENGAJAR
              </p>
              <h2
                className="text-2xl font-bold text-[#111827]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Pilih papan atau potret foto buku paket dari ponsel Anda.
              </h2>
              <p className="text-sm text-[#4B5563]">
                Semua papan, suara, dan foto dari ponsel tampil langsung di layar ini.
              </p>
            </div>
          </div>
        )}

        <SkemaLiveCursorOverlay
          ref={liveCursorRef}
          excalidrawAPI={excalidrawAPI}
        />

        <LaserOverlayCanvas active={activeTool === "laser"} color="vermilion" />
      </div>

      {/* 5-Meter Projector-Legible Caption Strip Above Bottom Touch Dock */}
      {activeBeat ? (
        <div className="pointer-events-none fixed bottom-[86px] left-1/2 -translate-x-1/2 z-30 w-[min(92vw,960px)]">
          <div className="bg-white/95 border border-[#D1D5DB] rounded-xl shadow-[0_6px_24px_rgba(17,24,39,0.08)] px-5 py-3 flex items-baseline justify-between gap-4">
            <p className="text-base sm:text-xl font-medium text-[#111827] leading-snug">
              {activeBeat.text}
            </p>
            <span className="font-mono text-xs text-[#2563EB] shrink-0">
              {localBeatIdx + 1}/{beats.length}
            </span>
          </div>
        </div>
      ) : null}

      {/* Bottom-Edge Reachable Smartboard Touch Dock (54px Touch Targets) */}
      <SmartboardTouchDock
        activeTool={activeTool}
        maskEnabled={localMaskEnabled}
        isPlaying={localPlaying}
        showPlayback={beats.length > 0}
        onSelectTool={handleSelectTool}
        onToggleMask={() => {
          setLocalMaskEnabled((prev) => {
            if (!prev) setLocalRevealedIds(new Set());
            return !prev;
          });
        }}
        onTogglePlay={() => setLocalPlaying((prev) => !prev)}
        onFitBoard={() => focusCamera(null, true)}
        onOpenClassQr={() => setLocalQrOpen((prev) => !prev)}
      />

      {/* Full-Screen Student QR Overlay triggered from Phone Remote or Dock */}
      {activeQrOverlay || localQrOpen ? (
        <div
          data-screen-qr-overlay="true"
          className="fixed inset-0 z-50 bg-white/98 flex flex-col items-center justify-center p-8 text-center gap-6"
        >
          <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#2563EB]">
            HANDOUT QR SISWA · PINDAI UNTUK PUTAR ULANG
          </span>
          <h2
            className="text-3xl sm:text-5xl font-bold tracking-tight text-[#111827] max-w-3xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {activeQrOverlay?.title ?? activeBoard?.title ?? "Pelajaran Kelas"}
          </h2>
          <QrCodeSvg
            value={
              activeQrOverlay?.shareUrl ??
              `${window.location.origin}/app?template=study_math`
            }
            size={360}
            className="border-2 border-[#111827] p-4"
            label="Full-screen classroom student QR code"
          />
          <p className="font-mono text-xl sm:text-2xl font-semibold text-[#111827]">
            {activeQrOverlay
              ? `skema-techleague.web.app/r/${activeQrOverlay.shareId}`
              : "Terbitkan tautan QR dari remote ponsel untuk membagikan papan ini."}
          </p>
          <button
            type="button"
            onClick={() => setLocalQrOpen(false)}
            className="mt-2 px-6 py-3 rounded-xl border border-[#111827] bg-white hover:bg-[#111827] hover:text-white text-sm font-medium cursor-pointer"
          >
            Kembali ke papan
          </button>
        </div>
      ) : null}
    </div>
  );
}
