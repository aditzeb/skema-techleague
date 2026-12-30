import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { doc, onSnapshot } from "firebase/firestore";
import { Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import type {
  AppState,
  BinaryFiles,
  ExcalidrawImperativeAPI,
} from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { SkemaLogo } from "../../components/shared/SkemaLogo";

import { ExportWorksheetModal } from "../pdf/ExportWorksheetModal";
import {
  SkemaLiveCursorOverlay,
  type SkemaLiveCursorHandle,
} from "../canvas/SkemaLiveCursorOverlay";
import {
  generateOrganicEmphasisPath,
  resolveCursorTargetPoint,
  resolveEmphasisTargetRect,
} from "../canvas/emphasisStrokes";
import { getSkemaServices } from "../../lib/firebase";
import { useLanguage } from "../../lib/i18n";
import {
  fetchPublicReplayById,
  submitQuizPulseResponseRemote,
  type PublicReplaySnapshot,
  type QuizPulseSummary,
} from "../../lib/skemaApi";
import {
  decompressExcalidrawScene,
  decompressFrozenReplayScene,
} from "../../lib/boards/sceneCompression";
import {
  applyStudentRecallMasks,
  collectMaskableRecallIds,
  collectReplayAssetDescriptors,
  fetchReplayAssetWithRetry,
  resolveCursorPointFromElements,
  resolveReplayBeatFocusElementIds,
  resolveReplayBeats,
  visibleElementsForStep,
  type ReplayAssetDescriptor,
} from "./replayScene";
import { normalizeSemanticGraph } from "../../lib/dsl/schema";
import {
  computeDeterministicLayout,
  type LayoutResult,
} from "../../lib/layout/elkLayout";
import {
  buildExcalidrawScene,
  getSemanticIdFromElement,
} from "../canvas/excalidrawAdapter";
import { computeSafeCameraTarget } from "../canvas/cameraController";
import { renderKatexHtmlSafe } from "../canvas/mathSvg";
import {
  SkemaTtsEngine,
  estimateSpeechDurationMs,
  type SpeechSpeed,
} from "../../lib/audio/ttsEngine";
import { WORKSPACE_MODE_SPECS } from "../../lib/modes/modePresets";

function RichCaption({ text }: { readonly text: string }) {
  const mathParts = text.split(/(\$[^$]+\$)/g);
  return (
    <span>
      {mathParts.map((part, idx) => {
        if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
          const html = renderKatexHtmlSafe(part.slice(1, -1), false);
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
            {boldParts.map((seg, sIdx) =>
              seg.startsWith("**") && seg.endsWith("**") && seg.length > 4 ? (
                <strong key={sIdx} className="font-semibold text-[#111827]">
                  {seg.slice(2, -2)}
                </strong>
              ) : (
                <span key={sIdx}>{seg}</span>
              )
            )}
          </span>
        );
      })}
    </span>
  );
}

function getOrCreateQuizClientToken(sessionId: string): string {
  const key = `skema.quiz.token.${sessionId}`;
  try {
    const existing = window.sessionStorage.getItem(key);
    if (existing && existing.length >= 12) return existing;
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().replace(/-/g, "")
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    window.sessionStorage.setItem(key, generated);
    return generated;
  } catch {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function PublicReplayPage({
  embedMode = false,
}: {
  readonly embedMode?: boolean;
} = {}) {
  const { shareId = "" } = useParams<{ shareId: string }>();
  const reducedMotion = useReducedMotion();
  const { t } = useLanguage();
  const rep = t.classroom.replay;
  const qp = t.quizPulse;
  const recall = t.testYourself;

  const [replay, setReplay] = useState<PublicReplaySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [excalidrawAPI, setExcalidrawAPI] = useState<ExcalidrawImperativeAPI | null>(null);
  const [activeBeatIdx, setActiveBeatIdx] = useState<number>(0);
  const [progressiveStepReveal, setProgressiveStepReveal] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [voiceOn, setVoiceOn] = useState<boolean>(false);
  const [speed, setSpeed] = useState<SpeechSpeed>(1);
  const [quizOpen, setQuizOpen] = useState<boolean>(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [worksheetModalOpen, setWorksheetModalOpen] = useState<boolean>(false);

  // Student "Test Yourself" Tap-to-Reveal Active Recall State (100% client-side)
  const [testYourselfMode, setTestYourselfMode] = useState<boolean>(false);
  const [revealedRecallIds, setRevealedRecallIds] = useState<ReadonlySet<string>>(new Set());

  // Live Class Quiz Pulse Zero-Login State
  const [liveQuizSessionId, setLiveQuizSessionId] = useState<string | null>(null);
  const [liveQuizActive, setLiveQuizActive] = useState<boolean>(false);
  const [studentNickname, setStudentNickname] = useState<string>("");
  const [quizSubmitting, setQuizSubmitting] = useState<boolean>(false);
  const [quizSubmittedResult, setQuizSubmittedResult] = useState<{
    readonly score: number;
    readonly questionCount: number;
    readonly summary: QuizPulseSummary;
  } | null>(null);
  const [quizSubmitError, setQuizSubmitError] = useState<string | null>(null);

  // Asset hydration state: Excalidraw scene only commits AFTER addFiles() finishes
  const [hydrationDone, setHydrationDone] = useState<boolean>(false);
  const [assetsRevision, setAssetsRevision] = useState<number>(0);
  const [failedAssets, setFailedAssets] = useState<readonly ReplayAssetDescriptor[]>([]);
  const [retryingAssets, setRetryingAssets] = useState<boolean>(false);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const bottomDeckRef = useRef<HTMLDivElement | null>(null);
  const liveCursorRef = useRef<SkemaLiveCursorHandle | null>(null);
  const layoutRef = useRef<LayoutResult | null>(null);
  const legacyAllElementsRef = useRef<readonly ExcalidrawElement[] | null>(null);
  const legacyBuiltFilesRef = useRef<BinaryFiles>({});
  const elementIdsBySemanticRef = useRef<Record<string, string[]>>({});
  const hydratedFilesRef = useRef<BinaryFiles>({});
  const didInitialFitRef = useRef<boolean>(false);
  const cameraRafRef = useRef<number | null>(null);
  const ttsRef = useRef<SkemaTtsEngine | null>(null);
  if (!ttsRef.current) {
    ttsRef.current = new SkemaTtsEngine();
  }

  // 1. Load frozen public replay snapshot
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setHydrationDone(false);
    setFailedAssets([]);
    setActiveBeatIdx(0);
    setProgressiveStepReveal(false);
    setIsPlaying(false);
    hydratedFilesRef.current = {};
    legacyAllElementsRef.current = null;
    legacyBuiltFilesRef.current = {};
    layoutRef.current = null;
    didInitialFitRef.current = false;

    void (async () => {
      try {
        const docData = await fetchPublicReplayById(shareId);
        if (cancelled) return;
        if (!docData || docData.revoked === true) {
          setNotFound(true);
          setReplay(null);
        } else {
          setReplay({
            ...docData,
            graph: normalizeSemanticGraph(docData.graph, docData.title),
          });
        }
      } catch {
        if (!cancelled) {
          setNotFound(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      ttsRef.current?.dispose();
      if (cameraRafRef.current !== null) {
        window.cancelAnimationFrame(cameraRafRef.current);
      }
    };
  }, [shareId]);

  // 2. Decompress exact frozen workspace Excalidraw scene if present (ZERO ELK.js re-layout!)
  const frozenPayload = useMemo(() => {
    if (!replay?.frozenScene) return null;
    return decompressFrozenReplayScene(replay.frozenScene);
  }, [replay?.frozenScene]);

  const frozenElements = useMemo<readonly ExcalidrawElement[] | null>(() => {
    if (!frozenPayload || frozenPayload.elements.length === 0) return null;
    return frozenPayload.elements as unknown as readonly ExcalidrawElement[];
  }, [frozenPayload]);

  // Keep semantic ID lookup synced immediately when frozen scene is present
  useEffect(() => {
    if (frozenPayload?.elementIdsBySemanticId) {
      elementIdsBySemanticRef.current = frozenPayload.elementIdsBySemanticId;
    }
  }, [frozenPayload]);

  const beats = useMemo(() => {
    if (!replay) return [];
    const fallbackText = `${rep.emptyBoardPrefix} "${replay.title}" ${rep.emptyBoardSuffix}`;
    return resolveReplayBeats(
      replay,
      frozenPayload?.elementIdsBySemanticId ?? elementIdsBySemanticRef.current,
      fallbackText
    );
  }, [frozenPayload, rep.emptyBoardPrefix, rep.emptyBoardSuffix, replay]);

  const maskableRecallIds = useMemo(
    () => (replay ? collectMaskableRecallIds(replay.graph) : []),
    [replay]
  );
  const maskableRecallSet = useMemo(
    () => new Set(maskableRecallIds),
    [maskableRecallIds]
  );

  // Subscribe to live publicReplay activeQuizSessionId & live quizSessions status
  useEffect(() => {
    if (!shareId || !replay) return;
    setLiveQuizSessionId(replay.activeQuizSessionId ?? null);
    const services = getSkemaServices();
    if (!services) return;
    const unsubReplay = onSnapshot(doc(services.db, "publicReplays", shareId), (snap) => {
      if (!snap.exists()) return;
      const qzId =
        typeof snap.data()?.activeQuizSessionId === "string"
          ? (snap.data()?.activeQuizSessionId as string)
          : null;
      setLiveQuizSessionId(qzId);
    });
    return () => unsubReplay();
  }, [replay, shareId]);

  useEffect(() => {
    if (!liveQuizSessionId) {
      setLiveQuizActive(false);
      return;
    }
    const services = getSkemaServices();
    if (!services) return;
    const unsub = onSnapshot(doc(services.db, "quizSessions", liveQuizSessionId), (snap) => {
      if (!snap.exists()) {
        setLiveQuizActive(false);
        return;
      }
      const d = snap.data();
      const active =
        d.active === true && Date.parse(String(d.expiresAt ?? "")) > Date.now();
      setLiveQuizActive(active);
      if (active && !embedMode) {
        setQuizOpen(true);
      }
    });
    return () => unsub();
  }, [embedMode, liveQuizSessionId]);

  const activeBeat = beats[activeBeatIdx] ?? beats[0];

  // 3. Deterministic parallel asset hydration (same-origin /api/replay-asset/:shareId/:fileId)
  //    Runs immediately on replay load, retries transient errors once, and tracks failed assets cleanly.
  const hydrateDescriptors = useCallback(
    async (
      descriptors: readonly ReplayAssetDescriptor[],
      signal?: AbortSignal
    ): Promise<ReplayAssetDescriptor[]> => {
      const failures: ReplayAssetDescriptor[] = [];
      await Promise.all(
        descriptors.map(async (desc) => {
          if (hydratedFilesRef.current[desc.fileId]) return;
          const binary = await fetchReplayAssetWithRetry(desc, signal);
          if (signal?.aborted) return;
          if (binary) {
            hydratedFilesRef.current[desc.fileId] = binary;
          } else {
            failures.push(desc);
          }
        })
      );
      return failures;
    },
    []
  );

  useEffect(() => {
    if (!replay) return;
    let cancelled = false;
    const ctrl = new AbortController();

    const descriptors = collectReplayAssetDescriptors(replay, frozenElements);
    if (descriptors.length === 0) {
      setFailedAssets([]);
      setHydrationDone(true);
      return () => {
        cancelled = true;
        ctrl.abort();
      };
    }

    setHydrationDone(false);
    void (async () => {
      const failures = await hydrateDescriptors(descriptors, ctrl.signal);
      if (cancelled) return;
      setFailedAssets(failures);
      setHydrationDone(true);
      setAssetsRevision((rev) => rev + 1);
    })();

    return () => {
      cancelled = true;
      ctrl.abort();
    };
  }, [frozenElements, hydrateDescriptors, replay]);

  const handleRetryFailedAssets = useCallback(async () => {
    if (failedAssets.length === 0 || retryingAssets) return;
    setRetryingAssets(true);
    try {
      const stillFailed = await hydrateDescriptors(failedAssets);
      setFailedAssets(stillFailed);
      setAssetsRevision((rev) => rev + 1);
    } finally {
      setRetryingAssets(false);
    }
  }, [failedAssets, hydrateDescriptors, retryingAssets]);

  // 4. Safe camera framing that ALWAYS subtracts the measured fixed bottom playback bar + footer height
  const measureBottomDeckHeight = useCallback((): number => {
    const measured = bottomDeckRef.current?.getBoundingClientRect().height ?? 0;
    if (measured > 40) return Math.ceil(measured);
    return typeof window !== "undefined" && window.innerWidth < 640 ? 184 : 168;
  }, []);

  const glideCameraTo = useCallback(
    (
      options: {
        readonly beatIdx?: number;
        readonly fitAll?: boolean;
        readonly explicitElements?: readonly ExcalidrawElement[];
      } = {}
    ) => {
      if (!excalidrawAPI || !replay) return;
      if (cameraRafRef.current !== null) {
        window.cancelAnimationFrame(cameraRafRef.current);
        cameraRafRef.current = null;
      }

      const rect = canvasHostRef.current?.getBoundingClientRect();
      const width = rect && rect.width > 120 ? rect.width : window.innerWidth;
      const height = rect && rect.height > 120 ? rect.height : window.innerHeight - 52;
      const bottomDeckHeight = measureBottomDeckHeight();
      const horizontalInset = width < 640 ? 18 : 32;
      const topInset = width < 640 ? 20 : 28;
      // Reserve full measured height of fixed bottom playback bar + footer + breathing room
      const bottomInset = Math.min(Math.round(height * 0.48), bottomDeckHeight + 28);

      const elements = options.explicitElements ?? excalidrawAPI.getSceneElements();
      const fitAll = options.fitAll === true;
      const targetElIds =
        !fitAll && typeof options.beatIdx === "number"
          ? resolveReplayBeatFocusElementIds(
              replay.graph,
              beats,
              options.beatIdx,
              elementIdsBySemanticRef.current,
              elements
            )
          : null;

      const cam = computeSafeCameraTarget({
        elements,
        targetElementIds: targetElIds,
        containerWidth: width,
        containerHeight: height,
        insets: {
          top: topInset,
          bottom: bottomInset,
          left: horizontalInset,
          right: horizontalInset,
        },
        fillRatio: fitAll ? 0.92 : 0.8,
        minZoom: fitAll ? 0.28 : 0.56,
        maxZoom: 1.0,
      });
      if (!cam) return;

      if (reducedMotion) {
        excalidrawAPI.updateScene({
          appState: {
            scrollX: cam.scrollX,
            scrollY: cam.scrollY,
            zoom: { value: cam.zoom as AppState["zoom"]["value"] },
          },
        });
        return;
      }

      const start = excalidrawAPI.getAppState();
      const fromX = start.scrollX;
      const fromY = start.scrollY;
      const fromZoom = start.zoom?.value ?? 1;
      const startedAt = performance.now();

      const tick = (now: number) => {
        const rawT = Math.min(1, (now - startedAt) / 420);
        const eased = 1 - Math.pow(1 - rawT, 3);
        excalidrawAPI.updateScene({
          appState: {
            scrollX: fromX + (cam.scrollX - fromX) * eased,
            scrollY: fromY + (cam.scrollY - fromY) * eased,
            zoom: {
              value: (fromZoom + (cam.zoom - fromZoom) * eased) as AppState["zoom"]["value"],
            },
          },
        });
        if (rawT < 1) {
          cameraRafRef.current = window.requestAnimationFrame(tick);
        } else {
          cameraRafRef.current = null;
        }
      };
      cameraRafRef.current = window.requestAnimationFrame(tick);
    },
    [beats, excalidrawAPI, measureBottomDeckHeight, reducedMotion, replay]
  );

  // 5. Commit Excalidraw scene ONLY AFTER excalidrawAPI mounts AND addFiles() registers all hydrated images.
  //    Never re-runs ELK.js when frozenElements already exist!
  useEffect(() => {
    if (!replay || !excalidrawAPI || !hydrationDone) return;
    let cancelled = false;

    const commitScene = async () => {
      let fullElements: readonly ExcalidrawElement[];
      const combinedFiles: BinaryFiles = { ...hydratedFilesRef.current };

      if (frozenElements && frozenElements.length > 0) {
        fullElements = frozenElements.map((el) =>
          el.type === "image"
            ? ({ ...el, status: "saved" } as ExcalidrawElement)
            : el
        );
      } else {
        // Legacy fallback for pre-fix publicReplays published without frozenScene
        if (!layoutRef.current) {
          const spec =
            WORKSPACE_MODE_SPECS[replay.templateId] ?? WORKSPACE_MODE_SPECS.system_design;
          const computed = await computeDeterministicLayout(
            replay.graph,
            spec.layoutDirection
          );
          if (cancelled) return;
          layoutRef.current = computed;
        }

        const restored = decompressExcalidrawScene(replay.sceneSnapshot);
        const userEls = (restored?.userElements ?? []) as unknown as ExcalidrawElement[];
        const built = buildExcalidrawScene(
          replay.graph,
          layoutRef.current,
          userEls,
          hydratedFilesRef.current,
          null
        );
        elementIdsBySemanticRef.current = built.elementIdsBySemanticId;
        legacyAllElementsRef.current = built.elements;
        legacyBuiltFilesRef.current = built.files;
        Object.assign(combinedFiles, built.files);
        fullElements = built.elements;
      }

      // CRITICAL: register every hydrated BinaryFileData into Excalidraw BEFORE committing elements
      const filesList = Object.values(combinedFiles);
      if (filesList.length > 0) {
        excalidrawAPI.addFiles(filesList);
      }

      const baseElements = progressiveStepReveal
        ? visibleElementsForStep(
            fullElements,
            beats,
            activeBeatIdx,
            elementIdsBySemanticRef.current
          )
        : fullElements.filter((el) => !el.isDeleted);
      const stepElements = testYourselfMode
        ? applyStudentRecallMasks(
            baseElements,
            maskableRecallSet,
            revealedRecallIds,
            recall.tapToReveal
          )
        : baseElements;
      excalidrawAPI.updateScene({ elements: stepElements });

      if (!didInitialFitRef.current) {
        didInitialFitRef.current = true;
        window.requestAnimationFrame(() => {
          if (!cancelled) {
            glideCameraTo({ fitAll: true, explicitElements: stepElements });
          }
        });
      }
    };

    void commitScene();
    return () => {
      cancelled = true;
    };
  }, [
    activeBeatIdx,
    assetsRevision,
    beats,
    excalidrawAPI,
    frozenElements,
    glideCameraTo,
    hydrationDone,
    maskableRecallSet,
    progressiveStepReveal,
    recall.tapToReveal,
    replay,
    revealedRecallIds,
    testYourselfMode,
  ]);

  // 6. Synchronized Beat Playback Runner (focuses active pin/card + live cursor + voice)
  useEffect(() => {
    if (!isPlaying || !replay || !hydrationDone || beats.length === 0) return;
    let cancelled = false;

    const runBeat = async () => {
      const current = beats[activeBeatIdx];
      const next = beats[activeBeatIdx + 1];
      if (!current) return;

      const hasFocus = Boolean(current.targetId || current.focusTargetIds.length > 0);
      glideCameraTo({ beatIdx: activeBeatIdx, fitAll: !hasFocus });

      // Glide live Skema teacher cursor cleanly on BOTH frozen and legacy scenes
      const sceneEls = excalidrawAPI?.getSceneElements() ?? [];
      const focusElIds = resolveReplayBeatFocusElementIds(
        replay.graph,
        beats,
        activeBeatIdx,
        elementIdsBySemanticRef.current,
        sceneEls
      );
      const layout = layoutRef.current;
      const cursorPt =
        resolveCursorPointFromElements(focusElIds, sceneEls) ??
        resolveCursorTargetPoint(current.targetId, layout);
      if (cursorPt) {
        void liveCursorRef.current?.glideToScenePoint(cursorPt, 380);
      }

      if (layout && replay.graph.emphases) {
        const beatStrokes = Object.values(replay.graph.emphases).filter(
          (emp) =>
            !emp.userDeleted &&
            (emp.beatIndex === activeBeatIdx ||
              (emp.beatIndex === undefined && emp.targetId === current.targetId))
        );
        if (beatStrokes.length > 0) {
          void (async () => {
            for (const emp of beatStrokes) {
              if (cancelled) return;
              const rect = resolveEmphasisTargetRect(emp, replay.graph, layout);
              if (!rect) continue;
              const path = generateOrganicEmphasisPath(emp, rect);
              await liveCursorRef.current?.animateEmphasisStroke(path, 520);
            }
          })();
        }
      }

      if (voiceOn && next) {
        ttsRef.current?.prefetchReplayBeat(replay.shareId, next.index, next.text, {
          speed,
          lang: next.lang,
        });
      }

      if (voiceOn) {
        const res = await ttsRef.current?.speakReplayBeat(
          replay.shareId,
          current.index,
          current.text,
          { speed, lang: current.lang }
        );
        if (cancelled || res?.aborted) return;
        await new Promise((r) => window.setTimeout(r, 450));
      } else {
        const holdMs = Math.max(
          2600,
          estimateSpeechDurationMs(current.text, speed, current.lang)
        );
        await new Promise((r) => window.setTimeout(r, holdMs));
      }

      if (cancelled) return;
      if (activeBeatIdx < beats.length - 1) {
        setActiveBeatIdx((idx) => idx + 1);
      } else {
        setIsPlaying(false);
        setProgressiveStepReveal(false);
        liveCursorRef.current?.scheduleIdleFade(1200);
        if (replay.includeQuiz && replay.quizQuestions.length > 0) {
          setQuizOpen(true);
        }
      }
    };

    void runBeat();
    return () => {
      cancelled = true;
      ttsRef.current?.stop();
      liveCursorRef.current?.cancelImmediately();
    };
  }, [
    activeBeatIdx,
    beats,
    excalidrawAPI,
    glideCameraTo,
    hydrationDone,
    isPlaying,
    replay,
    speed,
    voiceOn,
  ]);

  const handleSelectBeat = (idx: number) => {
    ttsRef.current?.stop();
    liveCursorRef.current?.cancelImmediately();
    setIsPlaying(false);
    const clamped = Math.max(0, Math.min(beats.length - 1, idx));
    setActiveBeatIdx(clamped);
    const beat = beats[clamped];
    const hasFocus = Boolean(beat?.targetId || (beat?.focusTargetIds.length ?? 0) > 0);
    window.requestAnimationFrame(() => {
      glideCameraTo({ beatIdx: clamped, fitAll: !hasFocus });
    });
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      ttsRef.current?.stop();
      liveCursorRef.current?.cancelImmediately();
      setIsPlaying(false);
      return;
    }
    if (activeBeatIdx >= beats.length - 1) {
      setActiveBeatIdx(0);
      setProgressiveStepReveal(true);
    } else if (activeBeatIdx === 0) {
      setProgressiveStepReveal(true);
    }
    setIsPlaying(true);
  };

  const handleCanvasSelect = useCallback(
    (elements: readonly ExcalidrawElement[], appState: AppState) => {
      const selectedIds = Object.keys(appState.selectedElementIds ?? {}).filter(
        (id) => appState.selectedElementIds[id]
      );
      if (selectedIds.length !== 1) return;
      const el = elements.find((item) => item.id === selectedIds[0]);
      if (!el) return;
      const semId = getSemanticIdFromElement(el);
      if (!semId) return;

      // Active-Recall "Test Yourself": tapping a masked pin/takeaway uncovers it immediately
      if (testYourselfMode && maskableRecallSet.has(semId) && !revealedRecallIds.has(semId)) {
        setRevealedRecallIds((prev) => {
          const next = new Set(prev);
          next.add(semId);
          return next;
        });
        excalidrawAPI?.updateScene({ appState: { selectedElementIds: {} } });
        return;
      }

      const matchingIdx = beats.findIndex(
        (b) => b.targetId === semId || b.focusTargetIds.includes(semId)
      );
      if (matchingIdx >= 0 && matchingIdx !== activeBeatIdx) {
        setActiveBeatIdx(matchingIdx);
      }
    },
    [
      activeBeatIdx,
      beats,
      excalidrawAPI,
      maskableRecallSet,
      revealedRecallIds,
      testYourselfMode,
    ]
  );

  const handleSubmitLiveQuiz = async (event: FormEvent) => {
    event.preventDefault();
    if (!liveQuizSessionId || !replay) return;
    const questions = replay.quizQuestions ?? [];
    const trimmedName = studentNickname.trim();
    if (trimmedName.length < 2 || trimmedName.length > 30) {
      setQuizSubmitError(qp.nicknameLengthError);
      return;
    }
    if (questions.some((q) => typeof selectedAnswers[q.id] !== "number")) {
      setQuizSubmitError(qp.answerAllFirst);
      return;
    }
    setQuizSubmitting(true);
    setQuizSubmitError(null);
    try {
      const answers = questions.map((q) => selectedAnswers[q.id] ?? -1);
      const res = await submitQuizPulseResponseRemote({
        sessionId: liveQuizSessionId,
        nickname: trimmedName,
        answers,
        clientToken: getOrCreateQuizClientToken(liveQuizSessionId),
      });
      setQuizSubmittedResult({
        score: res.score,
        questionCount: res.questionCount,
        summary: res.summary,
      });
    } catch (err) {
      setQuizSubmitError(err instanceof Error ? err.message : qp.submitError);
    } finally {
      setQuizSubmitting(false);
    }
  };

  const cycleSpeed = () => {
    setSpeed((prev) => (prev === 0.75 ? 1 : prev === 1 ? 1.25 : prev === 1.25 ? 1.5 : 0.75));
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#FAF9F6] text-[#111827]">
        <div className="border border-[#E5E7EB] bg-white px-5 py-3 font-mono text-xs text-[#4B5563]">
          {rep.loading}
        </div>
      </div>
    );
  }

  if (notFound || !replay) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#111827]">
        <header className="h-14 px-4 sm:px-6 bg-white border-b border-[#E5E7EB] flex items-center justify-between">
          <Link to="/" aria-label="Skema home">
            <SkemaLogo variant="light" height={24} />
          </Link>
          <Link
            to="/masuk"
            className="px-3.5 py-1.5 bg-[#2563EB] text-white text-xs font-medium rounded-md"
          >
            {rep.tryFree}
          </Link>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5E7EB] p-6 space-y-3 text-center">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#2563EB]">
              {rep.unavailableBadge}
            </p>
            <h1
              className="text-xl font-bold text-[#111827]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {rep.unavailableTitle}
            </h1>
            <p className="text-sm text-[#4B5563] leading-6">
              {rep.unavailableBody}
            </p>
            <div className="pt-2">
              <Link
                to="/"
                className="inline-flex items-center justify-center px-4 py-2 bg-[#111827] text-white text-xs font-medium"
              >
                {rep.exploreSkema}
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (embedMode && replay.embedAllowed === false) {
    return (
      <div className="h-[100dvh] w-screen bg-[#FAF9F6] flex items-center justify-center p-6 text-center">
        <div className="max-w-sm bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#2563EB]">
            SKEMA EMBED
          </p>
          <h1 className="text-sm font-semibold text-[#111827]">{replay.title}</h1>
          <p className="text-xs leading-5 text-[#4B5563]">
            "Buka tautan penuh di Skema Tech League."
          </p>
          <a
            href={`https://skema-techleague.web.app/r/${shareId}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center px-3.5 py-2 rounded-md bg-[#2563EB] text-white text-xs font-medium"
          >
            {t.embedModal.openInSkema}
          </a>
        </div>
      </div>
    );
  }

  const quizQuestions = replay.includeQuiz ? (replay.quizQuestions ?? []) : [];
  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = quizQuestions.filter(
    (q) => selectedAnswers[q.id] === q.correctIndex
  ).length;
  const revealedCount = Array.from(revealedRecallIds).filter((id) =>
    maskableRecallSet.has(id)
  ).length;
  const replayShareUrl = `https://skema-techleague.web.app/r/${shareId}`;

  return (
    <div
      data-embed-mode={embedMode ? "true" : undefined}
      className="h-[100dvh] w-screen overflow-hidden flex flex-col bg-white text-[#111827]"
    >
      {/* Compact Public Replay Top Bar (minimal chrome in embed mode; custom Org branding when set) */}
      <header className="h-12 sm:h-13 px-3 sm:px-5 bg-white border-b border-[#E5E7EB] flex items-center justify-between gap-2.5 shrink-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          {replay.brandLogoUrl ? (
            <img
              src={replay.brandLogoUrl}
              alt={replay.brandName ?? "Workspace"}
              className="h-5 max-w-[96px] object-contain shrink-0"
            />
          ) : !embedMode ? (
            <Link to="/" aria-label="Skema home" className="shrink-0">
              <SkemaLogo variant="light" height={20} />
            </Link>
          ) : null}
          {!embedMode || replay.brandLogoUrl ? (
            <span className="text-[#D1D5DB]" aria-hidden="true">/</span>
          ) : null}
          <div className="min-w-0">
            <h1
              className="text-xs sm:text-sm font-semibold text-[#111827] truncate"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {replay.title}
            </h1>
            {!embedMode && (replay.brandName || replay.creatorLabel) ? (
              <p className="font-mono text-[10px] text-[#6B7280] truncate">
                {replay.brandName ?? replay.creatorLabel}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          

          {/* Student "Test Yourself" Tap-to-Reveal Active Recall Toggle */}
          {maskableRecallIds.length > 0 ? (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                data-test-yourself-toggle="true"
                aria-pressed={testYourselfMode}
                onClick={() => {
                  setTestYourselfMode((prev) => {
                    const next = !prev;
                    setRevealedRecallIds(new Set());
                    return next;
                  });
                }}
                className={`px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  testYourselfMode
                    ? "border-[#111827] bg-[#111827] text-white"
                    : "border-[#E5E7EB] bg-white text-[#111827] hover:border-[#2563EB]"
                }`}
              >
                {recall.toggleLabel}
                {testYourselfMode
                  ? ` (${revealedCount}/${maskableRecallIds.length})`
                  : ""}
              </button>
              {testYourselfMode && revealedCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setRevealedRecallIds(new Set())}
                  className="px-2 py-1.5 rounded-md border border-[#E5E7EB] bg-white hover:border-[#111827] font-mono text-[10.5px] text-[#4B5563] hover:text-[#111827] cursor-pointer whitespace-nowrap"
                >
                  {recall.resetAll}
                </button>
              ) : null}
            </div>
          ) : null}

          {/* Printable A4 PDF Button (non-embed /r/:shareId toolbar) */}
          {!embedMode ? (
            <button
              type="button"
              data-replay-pdf-btn="true"
              onClick={() => setWorksheetModalOpen(true)}
              className="hidden sm:inline-flex items-center px-2.5 py-1.5 rounded-md border border-[#E5E7EB] hover:border-[#2563EB] bg-white text-xs font-medium text-[#111827] hover:text-[#2563EB] cursor-pointer whitespace-nowrap"
            >
              PDF
            </button>
          ) : null}

          {!embedMode && quizQuestions.length > 0 ? (
            <button
              type="button"
              onClick={() => setQuizOpen((prev) => !prev)}
              className={`px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                quizOpen
                  ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                  : "border-[#E5E7EB] bg-white text-[#111827] hover:border-[#111827]"
              }`}
            >
              {liveQuizActive ? qp.liveQuizBtn : `${rep.quickCheck} (${quizQuestions.length})`}
            </button>
          ) : null}

          <button
            type="button"
            data-replay-fit-btn="true"
            onClick={() => glideCameraTo({ fitAll: true })}
            className="px-2.5 py-1.5 rounded-md border border-[#E5E7EB] hover:border-[#111827] bg-white text-xs font-medium text-[#111827] cursor-pointer whitespace-nowrap"
          >
            {rep.fit}
          </button>

          {embedMode ? (
            <a
              href={replayShareUrl}
              target="_blank"
              rel="noreferrer"
              className="px-2 py-1.5 rounded-md border border-[#E5E7EB] hover:border-[#2563EB] bg-[#FAF9F6] font-mono text-[10.5px] text-[#4B5563] hover:text-[#2563EB] whitespace-nowrap"
            >
              {t.embedModal.openInSkema}
            </a>
          ) : null}
        </div>
      </header>

      {/* Full-Viewport Interactive Canvas + Fixed Bottom Playback Deck + Optional Quick Check */}
      <div className="flex-1 min-h-0 relative flex flex-col lg:flex-row overflow-hidden">
        <div ref={canvasHostRef} className="skema-canvas-host flex-1 min-h-0 relative">
          <Excalidraw
            excalidrawAPI={(api) => setExcalidrawAPI(api)}
            theme="light"
            viewModeEnabled={true}
            zenModeEnabled={true}
            onChange={handleCanvasSelect}
            initialData={{
              appState: {
                viewBackgroundColor: "#FFFFFF",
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

          {/* Calm Retry Image Notice if any visual failed after automatic retry */}
          {failedAssets.length > 0 ? (
            <div
              role="status"
              data-replay-asset-retry="true"
              className="absolute top-3 right-3 z-30 bg-white border border-[#D1D5DB] shadow-[0_6px_20px_rgba(17,24,39,0.08)] px-3 py-2 flex items-center gap-3 text-xs"
            >
              <span className="font-mono text-[11px] text-[#4B5563]">
                {failedAssets.length === 1
                  ? "Satu gambar belum termuat."
                  : `${failedAssets.length} gambar belum termuat.`}
              </span>
              <button
                type="button"
                disabled={retryingAssets}
                onClick={() => {
                  void handleRetryFailedAssets();
                }}
                className="px-2.5 py-1 border border-[#2563EB] bg-[#EFF6FF] hover:bg-[#2563EB] text-[#2563EB] hover:text-white font-mono text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {retryingAssets ? "Memuat ulang..." : "Muat ulang gambar"}
              </button>
            </div>
          ) : null}

          {/* Fixed Bottom Playback Deck + Subtle Growth Footer (height measured cleanly for camera bottomInset) */}
          <div
            ref={bottomDeckRef}
            data-replay-bottom-deck="true"
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
            className="absolute inset-x-0 bottom-0 z-20 bg-[#FAF9F6]/96 backdrop-blur-[6px] border-t border-[#E5E7EB] shadow-[0_-4px_18px_rgba(17,24,39,0.05)]"
          >
            <div className="px-3 sm:px-5 py-2.5 sm:py-3 space-y-2">
              {activeBeat ? (
                <div className="max-w-5xl mx-auto">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#2563EB]">
                      {rep.stepLabel} {activeBeatIdx + 1} {rep.ofLabel} {beats.length}
                    </span>
                    <div className="flex items-center gap-1" role="group" aria-label="Beat scrubber">
                      {beats.map((b) => (
                        <button
                          key={b.index}
                          type="button"
                          onClick={() => handleSelectBeat(b.index)}
                          aria-label={`Jump to step ${b.index + 1}`}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            b.index === activeBeatIdx
                              ? "w-6 bg-[#2563EB]"
                              : b.index < activeBeatIdx
                                ? "w-2.5 bg-[#111827]"
                                : "w-2.5 bg-[#D1D5DB]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm leading-5 sm:leading-6 text-[#111827]">
                    <RichCaption text={activeBeat.text} />
                  </p>
                </div>
              ) : null}

              <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium cursor-pointer"
                  >
                    {isPlaying
                      ? rep.pause
                      : activeBeatIdx >= beats.length - 1
                        ? rep.replayBtn
                        : rep.play}
                  </button>

                  <button
                    type="button"
                    disabled={activeBeatIdx === 0}
                    onClick={() => handleSelectBeat(activeBeatIdx - 1)}
                    aria-label="Previous step"
                    className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:border-[#111827] text-xs font-medium text-[#111827] disabled:opacity-40 cursor-pointer"
                  >
                    {rep.prev}
                  </button>

                  <button
                    type="button"
                    disabled={activeBeatIdx >= beats.length - 1}
                    onClick={() => handleSelectBeat(activeBeatIdx + 1)}
                    aria-label="Next step"
                    className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:border-[#111827] text-xs font-medium text-[#111827] disabled:opacity-40 cursor-pointer"
                  >
                    {rep.next}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setVoiceOn((prev) => {
                        if (prev) ttsRef.current?.stop();
                        return !prev;
                      });
                    }}
                    aria-pressed={voiceOn}
                    className={`px-2.5 py-1.5 rounded-lg border font-mono text-xs transition-colors cursor-pointer ${
                      voiceOn
                        ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                        : "border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827]"
                    }`}
                  >
                    {voiceOn ? rep.voiceOn : rep.voiceOff}
                  </button>

                  <button
                    type="button"
                    onClick={cycleSpeed}
                    aria-label={`Playback speed ${speed}x`}
                    className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:border-[#111827] font-mono text-xs tabular-nums text-[#111827] cursor-pointer"
                  >
                    {speed}x
                  </button>
                </div>
              </div>
            </div>

            {/* Subtle Organic Growth Footer (omitted cleanly in minimal /embed/:shareId iframes) */}
            {!embedMode ? (
              <footer className="px-3 sm:px-5 py-1.5 bg-white border-t border-[#E5E7EB] flex flex-col sm:flex-row items-center justify-between gap-1 text-[11px]">
                <div className="flex items-center gap-2 text-[#4B5563]">
                  <span>{rep.madeWith}</span>
                  <span aria-hidden="true">·</span>
                  <Link
                    to="/masuk"
                    className="font-medium text-[#2563EB] hover:underline"
                  >
                    {rep.createFree}
                  </Link>
                </div>
                <Link
                  to="/#tim"
                  className="font-mono text-[10.5px] text-[#6B7280] hover:text-[#111827]"
                >
                  {rep.eduPromo}
                </Link>
              </footer>
            ) : null}
          </div>
        </div>

        {/* Collapsible 3-Question Active-Recall Quick Check */}
        <AnimatePresence>
          {quizOpen && quizQuestions.length > 0 ? (
            <motion.aside
              data-replay-quiz="true"
              initial={reducedMotion ? false : { opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, x: 24 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-x-0 bottom-0 max-h-[68vh] lg:static lg:max-h-none lg:w-[360px] bg-white border-t lg:border-t-0 lg:border-l border-[#E5E7EB] shadow-xl lg:shadow-none flex flex-col z-30"
            >
              <div className="px-4 py-3 border-b border-[#E5E7EB] bg-[#FAF9F6] flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#2563EB]">
                    {rep.activeRecall}
                  </p>
                  <p className="text-xs font-semibold text-[#111827]">
                    {rep.testUnderstanding} ({correctCount}/{quizQuestions.length})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQuizOpen(false)}
                  aria-label="Close quick check"
                  className="p-1.5 rounded text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Zero-Login Live Class Quiz Pulse Banner */}
                {liveQuizActive && liveQuizSessionId ? (
                  <form
                    onSubmit={handleSubmitLiveQuiz}
                    data-live-quiz-student-form="true"
                    className="rounded-lg border border-[#2563EB]/40 bg-[#EFF6FF] p-3 space-y-2"
                  >
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#2563EB]">
                      {qp.liveBadge}
                    </p>
                    {quizSubmittedResult ? (
                      <p className="text-xs font-medium text-[#111827]">
                        {qp.submittedPrefix} {quizSubmittedResult.score} /{" "}
                        {quizSubmittedResult.questionCount} ({quizSubmittedResult.summary.totalResponses}{" "}
                        {qp.studentsAnswered})
                      </p>
                    ) : (
                      <>
                        <p className="text-[11.5px] leading-5 text-[#1E3A8A]">
                          {qp.studentPrompt}
                        </p>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={30}
                          value={studentNickname}
                          onChange={(e) => setStudentNickname(e.target.value)}
                          placeholder={qp.nicknamePlaceholder}
                          className="w-full rounded-md border border-[#BFDBFE] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#2563EB] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={quizSubmitting}
                          className="w-full py-1.5 px-3 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {quizSubmitting ? qp.submitting : qp.submitCta}
                        </button>
                        {quizSubmitError ? (
                          <p className="text-[11px] text-[#B91C1C]">{quizSubmitError}</p>
                        ) : null}
                      </>
                    )}
                  </form>
                ) : null}

                {quizQuestions.map((q, qIdx) => {
                  const picked = selectedAnswers[q.id];
                  const hasPicked = typeof picked === "number";
                  return (
                    <div
                      key={q.id}
                      className="rounded-lg border border-[#E5E7EB] bg-white p-3.5 space-y-2.5"
                    >
                      <p className="text-xs font-semibold text-[#111827] leading-5">
                        {qIdx + 1}. {q.prompt}
                      </p>
                      <div className="space-y-1.5">
                        {q.options.map((opt, optIdx) => {
                          const isSelected = picked === optIdx;
                          const isCorrect = optIdx === q.correctIndex;
                          let styleClass =
                            "border-[#E5E7EB] bg-white text-[#374151] hover:border-[#2563EB]";
                          if (hasPicked) {
                            if (isCorrect) {
                              styleClass =
                                "border-[#16A34A] bg-[#F0FDF4] text-[#15803D] font-medium";
                            } else if (isSelected) {
                              styleClass =
                                "border-[#111827] bg-[#F3F4F6] text-[#111827]";
                            } else {
                              styleClass = "border-[#E5E7EB] bg-white text-[#9CA3AF]";
                            }
                          }
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              onClick={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                              }
                              className={`w-full text-left px-3 py-2 rounded-md border text-xs leading-5 transition-colors cursor-pointer ${styleClass}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {hasPicked ? (
                        <p className="text-[11.5px] leading-5 text-[#4B5563] pt-1 border-t border-[#E5E7EB]">
                          {q.explanation}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
                {answeredCount === quizQuestions.length ? (
                  <p className="text-center font-mono text-xs text-[#2563EB] py-1">
                    {rep.scorePrefix} {correctCount} / {quizQuestions.length} {rep.scoreComplete}
                  </p>
                ) : null}
              </div>
            </motion.aside>
          ) : null}
        </AnimatePresence>
      </div>

      {!embedMode ? (
        <ExportWorksheetModal
          open={worksheetModalOpen}
          boardTitle={replay.title}
          modeLabel={replay.mode === "deep_plan" ? "Rencana Mendalam" : "Sketsa Cepat"}
          graph={replay.graph}
          preferredDirection={
            WORKSPACE_MODE_SPECS[replay.templateId]?.layoutDirection ?? "DOWN"
          }
          hydratedFiles={hydratedFilesRef.current}
          existingShareUrl={replayShareUrl}
          quizQuestions={quizQuestions}
          
          
          onClose={() => setWorksheetModalOpen(false)}
        />
      ) : null}
    </div>
  );
}
