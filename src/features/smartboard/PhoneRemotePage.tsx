import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { doc, onSnapshot } from "firebase/firestore";
import { SkemaLogo } from "../../components/shared/SkemaLogo";

import { LiveQuizPulseBar } from "./LiveQuizPulseBar";
import { getSkemaServices } from "../../lib/firebase";
import { useAuth } from "../../lib/auth";
import { useLanguage } from "../../lib/i18n";
import {
  listBoardsForUser,
  saveBoardRemote,
  type StoredBoardRecord,
} from "../../lib/boards/boardStore";
import {
  claimDisplaySessionRemote,
  endDisplaySessionRemote,
  manageQuizSessionRemote,
  publishBoardReplayRemote,
  sendDisplayCommandRemote,
  streamBoardTurnRemote,
  transcribeVoicePromptRemote,
  type DisplayBoardPayload,
  type QuizPulseResponseRecord,
  type QuizPulseSessionState,
} from "../../lib/skemaApi";
import {
  SkemaVoiceRecorder,
  VOICE_LEVEL_BAR_COUNT,
  type RecordedVoiceClip,
} from "../../lib/audio/voiceRecorder";
import {
  prepareLocalPhotoForComposer,
  uploadBoardPhotoAsset,
} from "../canvas/photoUpload";
import {
  applyCanvasOp,
  createEmptySemanticGraph,
  markAllPlanStepsDone,
  startBoardTurn,
  type SemanticVisual,
} from "../../lib/dsl/schema";
import { NdjsonStreamBuffer } from "../../lib/dsl/ndjsonBuffer";
import { serializeVisibleBoardDiff } from "../canvas/stateSerializer";

export function PhoneRemotePage() {
  const { sessionId: routeSessionId } = useParams<{ sessionId?: string }>();
  const { user, loading: authLoading } = useAuth();
  const { language, t } = useLanguage();
  const rem = t.classroom.remote;

  const [codeInput, setCodeInput] = useState("");
  const [pairedSessionId, setPairedSessionId] = useState<string | null>(null);
  const [pairedCode, setPairedCode] = useState<string>("");
  const [pairing, setPairing] = useState<boolean>(false);

  const [boards, setBoards] = useState<StoredBoardRecord[]>([]);
  const [activeBoard, setActiveBoard] = useState<StoredBoardRecord | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [beatIndex, setBeatIndex] = useState<number>(0);
  const [maskEnabled, setMaskEnabled] = useState<boolean>(false);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [qrShownOnScreen, setQrShownOnScreen] = useState<boolean>(false);
  const [activeShareId, setActiveShareId] = useState<string | null>(null);
  const [liveQuizSession, setLiveQuizSession] = useState<QuizPulseSessionState | null>(null);
  const [liveQuizResponses, setLiveQuizResponses] = useState<readonly QuizPulseResponseRecord[]>([]);
  const [quizPulseBusy, setQuizPulseBusy] = useState<boolean>(false);

  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [voiceLevels, setVoiceLevels] = useState<readonly number[]>(() =>
    Array.from({ length: VOICE_LEVEL_BAR_COUNT }, () => 0.16)
  );
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [lastBeamedPhoto, setLastBeamedPhoto] = useState<{
    readonly visualId: string;
    readonly title: string;
    readonly width: number;
    readonly height: number;
    readonly visionDataUrl: string;
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<SkemaVoiceRecorder | null>(null);
  if (!recorderRef.current) {
    recorderRef.current = new SkemaVoiceRecorder();
  }

  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
    };
  }, []);

  // Load teacher's saved Skema boards once authenticated
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void listBoardsForUser(user.uid).then((list) => {
      if (cancelled) return;
      setBoards(list);
      if (!activeBoard && list[0]) {
        setActiveBoard(list[0]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const toDisplayPayload = (board: StoredBoardRecord): DisplayBoardPayload => ({
    boardId: board.id,
    title: board.title,
    mode: board.mode,
    templateId: board.templateId,
    graph: board.graph,
  });

  // Subscribe live to active quiz pulse summary & refresh private student roster on new answers
  useEffect(() => {
    if (!liveQuizSession?.sessionId || !liveQuizSession.active) return;
    const services = getSkemaServices();
    if (!services) return;
    const unsub = onSnapshot(
      doc(services.db, "quizSessions", liveQuizSession.sessionId),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        setLiveQuizSession((prev) =>
          prev
            ? {
                ...prev,
                active: d.active === true,
                hideNamesOnScreen: d.hideNamesOnScreen !== false,
                summary: (d.summary as QuizPulseSessionState["summary"]) ?? prev.summary,
              }
            : null
        );
        void manageQuizSessionRemote({
          action: "get_status",
          sessionId: liveQuizSession.sessionId,
        })
          .then((res) => {
            if (res.responses) setLiveQuizResponses(res.responses);
          })
          .catch(() => undefined);
      }
    );
    return () => unsub();
  }, [liveQuizSession?.sessionId, liveQuizSession?.active]);

  const handleToggleLiveQuizPulse = async () => {
    if (!pairedSessionId || !activeBoard || quizPulseBusy) return;
    setQuizPulseBusy(true);
    setErrorMessage(null);
    try {
      if (liveQuizSession?.active) {
        const res = await manageQuizSessionRemote({
          action: "stop",
          sessionId: liveQuizSession.sessionId,
        });
        setLiveQuizSession(res.session);
        setLiveQuizResponses([]);
        if (qrShownOnScreen && activeShareId) {
          await sendDisplayCommandRemote({
            sessionId: pairedSessionId,
            type: "show_qr",
            qr: {
              shareId: activeShareId,
              shareUrl: `${window.location.origin}/r/${activeShareId}`,
              title: activeBoard.title,
              quizSessionId: null,
            },
          });
        }
        setStatusMessage(t.quizPulse.endedNotice);
      } else {
        let shareId = activeShareId;
        if (!shareId) {
          const pub = await publishBoardReplayRemote({
            action: "publish",
            boardId: activeBoard.id,
            includeQuiz: true,
            title: activeBoard.title,
            mode: activeBoard.mode,
            templateId: activeBoard.templateId,
            graph: activeBoard.graph,
          });
          shareId = pub.shareId ?? null;
          setActiveShareId(shareId);
        }
        if (!shareId) throw new Error("Could not publish replay for Live Class Quiz.");
        const started = await manageQuizSessionRemote({ action: "start", shareId });
        setLiveQuizSession(started.session);
        setLiveQuizResponses([]);
        await sendDisplayCommandRemote({
          sessionId: pairedSessionId,
          type: "show_qr",
          qr: {
            shareId,
            shareUrl: `${window.location.origin}/r/${shareId}`,
            title: activeBoard.title,
            quizSessionId: started.session?.sessionId ?? null,
          },
        });
        setQrShownOnScreen(true);
        setStatusMessage(t.quizPulse.startedNotice);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t.quizPulse.toggleError);
    } finally {
      setQuizPulseBusy(false);
    }
  };

  const handlePair = useCallback(
    async (params: { readonly sessionId?: string; readonly code?: string }) => {
      if (!user) return;
      setPairing(true);
      setErrorMessage(null);
      setStatusMessage(null);
      try {
        const res = await claimDisplaySessionRemote({
          sessionId: params.sessionId,
          code: params.code,
          board: activeBoard ? toDisplayPayload(activeBoard) : undefined,
        });
        setPairedSessionId(res.sessionId);
        setPairedCode(res.code);
        setStatusMessage(`Terhubung ke Papan Pintar (${res.code}).`);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Could not pair with smartboard."
        );
      } finally {
        setPairing(false);
      }
    },
    [activeBoard, user]
  );

  // Auto-pair immediately when arriving via scanned /remote/:sessionId QR link
  useEffect(() => {
    if (!authLoading && user && routeSessionId && !pairedSessionId && !pairing) {
      void handlePair({ sessionId: routeSessionId });
    }
  }, [authLoading, user, routeSessionId, pairedSessionId, pairing, handlePair]);

  const handleCodeSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!codeInput.trim()) return;
    void handlePair({ code: codeInput.trim() });
  };

  const handleSwitchBoard = async (board: StoredBoardRecord) => {
    if (!pairedSessionId) return;
    setActiveBoard(board);
    setBeatIndex(0);
    setIsPlaying(false);
    setMaskEnabled(false);
    setRevealedIds(new Set());
    setQrShownOnScreen(false);
    setLastBeamedPhoto(null);
    setErrorMessage(null);

    try {
      await sendDisplayCommandRemote({
        sessionId: pairedSessionId,
        type: "load_board",
        board: toDisplayPayload(board),
        beatIndex: 0,
      });
      setStatusMessage(`Beamed "${board.title}" to smartboard.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not load board.");
    }
  };

  const handleBlankBoard = async () => {
    if (!pairedSessionId || !user) return;
    const blank: StoredBoardRecord = {
      id: `brd_live_${Date.now()}`,
      ownerId: user.uid,
      title: "Papan Kelas Langsung",
      mode: "fast_draw",
      templateId: "study_math",
      graph: createEmptySemanticGraph("Papan Kelas Langsung"),
      sources: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await handleSwitchBoard(blank);
  };

  const runLiveBoardTurnToScreen = useCallback(
    async (
      prompt: string,
      attachedPhoto?: {
        readonly visualId: string;
        readonly title: string;
        readonly width: number;
        readonly height: number;
        readonly dataUrl: string;
      }
    ) => {
      if (!pairedSessionId || !user) return;
      const baseBoard: StoredBoardRecord = activeBoard ?? {
        id: `brd_live_${Date.now()}`,
        ownerId: user.uid,
        title: attachedPhoto?.title ?? "Papan Kelas Langsung",
        mode: "fast_draw",
        templateId: "study_math",
        graph: createEmptySemanticGraph(attachedPhoto?.title ?? "Papan Kelas Langsung"),
        sources: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setBusyLabel(
        attachedPhoto
          ? "Pinning photo labels to smartboard..."
          : "Drawing answer on smartboard..."
      );
      setErrorMessage(null);

      try {
        let nextGraph = startBoardTurn(baseBoard.graph, {
          prompt,
          mode: "fast_draw",
          inputSource: attachedPhoto ? "text" : "voice",
        });

        const diff = serializeVisibleBoardDiff(nextGraph, [], {}, []);
        const ctrl = new AbortController();
        const ndjsonBuf = new NdjsonStreamBuffer();

        const res = await streamBoardTurnRemote(
          {
            boardId: baseBoard.id,
            prompt,
            mode: "fast_draw",
            templateId: baseBoard.templateId,
            uiLanguage: language,
            turnNumber: Object.keys(nextGraph.nodes).length === 0 ? 1 : 2,
            boardDiff: diff,
            ...(attachedPhoto ? { attachedPhoto } : {}),
          },
          {
            signal: ctrl.signal,
            onChunk: (chunk) => {
              if (chunk.type === "ndjson" && chunk.delta) {
                for (const op of ndjsonBuf.push(chunk.delta)) {
                  nextGraph = applyCanvasOp(nextGraph, op);
                }
              }
            },
          }
        );

        for (const op of ndjsonBuf.flush()) {
          nextGraph = applyCanvasOp(nextGraph, op);
        }
        nextGraph = markAllPlanStepsDone(nextGraph);

        const updatedBoard: StoredBoardRecord = {
          ...baseBoard,
          title: res.title || nextGraph.title || baseBoard.title,
          graph: nextGraph,
          updatedAt: new Date().toISOString(),
        };

        setActiveBoard(updatedBoard);
        void saveBoardRemote(updatedBoard, user.uid);

        const nextBeatIdx = Math.max(0, nextGraph.narrations.length - 1);
        setBeatIndex(nextBeatIdx);

        await sendDisplayCommandRemote({
          sessionId: pairedSessionId,
          type: "load_board",
          board: toDisplayPayload(updatedBoard),
          beatIndex: nextBeatIdx,
        });
        setStatusMessage("Updated 75\" smartboard cleanly.");
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Could not draw that update on the board."
        );
      } finally {
        setBusyLabel(null);
      }
    },
    [activeBoard, language, pairedSessionId, user]
  );

  // Voice Barge-In from Teacher's Phone -> Transcribe -> Draw live on Smartboard
  const handleTranscribeAndSend = useCallback(
    async (clip: RecordedVoiceClip) => {
      setBusyLabel("Transcribing voice prompt...");
      setErrorMessage(null);
      try {
        const res = await transcribeVoicePromptRemote({
          audioBase64: clip.base64,
          mimeType: clip.mimeType,
        });
        const text = res.text.trim();
        if (!text) {
          setErrorMessage("Couldn't catch that—try speaking a bit closer to your phone.");
          setBusyLabel(null);
          return;
        }
        setStatusMessage(`Heard: "${text}"`);
        await runLiveBoardTurnToScreen(text);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Could not transcribe voice prompt."
        );
        setBusyLabel(null);
      }
    },
    [runLiveBoardTurnToScreen]
  );

  const handleToggleVoiceRecord = () => {
    if (isRecording) {
      const clip = recorderRef.current?.stopAndEncode();
      setIsRecording(false);
      if (clip) {
        void handleTranscribeAndSend(clip);
      }
      return;
    }

    setErrorMessage(null);
    setIsRecording(true);
    void recorderRef.current?.start({
      onLevels: (bars) => setVoiceLevels(bars),
      onElapsedSec: () => {},
      onAutoStop: (clip) => {
        setIsRecording(false);
        void handleTranscribeAndSend(clip);
      },
      onError: (msg) => {
        setIsRecording(false);
        setErrorMessage(msg);
      },
    });
  };

  // Snap Photo from Phone Camera -> Upload to Storage -> Beam live to Smartboard
  const handleCameraPhoto = async (file: File) => {
    if (!pairedSessionId || !user) return;
    setBusyLabel("Beaming photo to smartboard...");
    setErrorMessage(null);

    try {
      const prepared = await prepareLocalPhotoForComposer(file);
      const targetBoardId = activeBoard?.id ?? `brd_live_${Date.now()}`;
      const uploaded = await uploadBoardPhotoAsset({
        prepared,
        uid: user.uid,
        boardId: targetBoardId,
      });

      const cmdRes = await sendDisplayCommandRemote({
        sessionId: pairedSessionId,
        type: "beam_photo",
        photo: {
          visualId: uploaded.visualId,
          uploadId: uploaded.uploadId,
          fileId: uploaded.fileId,
          title: uploaded.title,
          storagePath: uploaded.storagePath ?? "",
          downloadUrl: uploaded.downloadUrl,
          mimeType: uploaded.mimeType,
          width: uploaded.width,
          height: uploaded.height,
          aspectRatio: uploaded.aspectRatio,
        },
      });

      const beamedVisual: SemanticVisual = {
        id: uploaded.visualId,
        title: uploaded.title,
        visualPrompt: "Uploaded classroom photo",
        aspectRatio: uploaded.aspectRatio,
        targetLabels: [],
        source: "uploaded",
        status: "ready",
        imageId: uploaded.uploadId,
        fileId: uploaded.fileId,
        storagePath: uploaded.storagePath,
        downloadUrl: cmdRes.resolvedDownloadUrl ?? uploaded.downloadUrl,
        mimeType: uploaded.mimeType,
        naturalWidth: uploaded.width,
        naturalHeight: uploaded.height,
        pins: [],
      };

      const base: StoredBoardRecord = activeBoard ?? {
        id: targetBoardId,
        ownerId: user.uid,
        title: uploaded.title,
        mode: "fast_draw",
        templateId: "study_math",
        graph: createEmptySemanticGraph(uploaded.title),
        sources: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setActiveBoard({
        ...base,
        title: base.title === "Untitled Board" ? uploaded.title : base.title,
        graph: {
          ...base.graph,
          visuals: {
            ...(base.graph.visuals ?? {}),
            [beamedVisual.id]: beamedVisual,
          },
        },
      });
      setLastBeamedPhoto({
        visualId: uploaded.visualId,
        title: uploaded.title,
        width: uploaded.width,
        height: uploaded.height,
        visionDataUrl: uploaded.visionDataUrl,
      });
      setStatusMessage(`Photo "${uploaded.title}" beamed to smartboard. Tap Explain & Pin below.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not beam classroom photo."
      );
    } finally {
      setBusyLabel(null);
    }
  };

  // Show Full-Screen Student QR on the Smartboard in 1 Tap
  const handleToggleStudentQr = async () => {
    if (!pairedSessionId || !activeBoard) return;
    setErrorMessage(null);

    if (qrShownOnScreen) {
      await sendDisplayCommandRemote({
        sessionId: pairedSessionId,
        type: "hide_qr",
      });
      setQrShownOnScreen(false);
      setStatusMessage("QR Siswa ditutup dari Papan Pintar.");
      return;
    }

    setBusyLabel("Menerbitkan QR Siswa ke Papan Pintar...");
    try {
      const pub = await publishBoardReplayRemote({
        action: "publish",
        boardId: activeBoard.id,
        includeQuiz: true,
        title: activeBoard.title,
        mode: activeBoard.mode,
        templateId: activeBoard.templateId,
        graph: activeBoard.graph,
      });
      if (!pub.shareId || !pub.shareUrl) {
        throw new Error("Tidak dapat membuat tautan QR putar ulang.");
      }
      setActiveShareId(pub.shareId);
      await sendDisplayCommandRemote({
        sessionId: pairedSessionId,
        type: "show_qr",
        qr: {
          shareId: pub.shareId,
          shareUrl: `${window.location.origin}/r/${pub.shareId}`,
          title: activeBoard.title,
          quizSessionId: liveQuizSession?.active ? liveQuizSession.sessionId : null,
        },
      });
      setQrShownOnScreen(true);
      setStatusMessage("Handout QR Siswa ditampilkan layar penuh pada Papan Pintar.");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Gagal menampilkan QR Siswa.");
    } finally {
      setBusyLabel(null);
    }
  };

  const handleEndClass = async () => {
    if (!pairedSessionId) return;
    await endDisplaySessionRemote({ sessionId: pairedSessionId });
    setPairedSessionId(null);
    setPairedCode("");
    setQrShownOnScreen(false);
    setStatusMessage("Kelas selesai — layar Papan Pintar dibersihkan kembali ke kode QR.");
  };

  const maskableItems = useMemo(() => {
    if (!activeBoard) return [];
    const items: Array<{ readonly id: string; readonly label: string }> = [];
    for (const vis of Object.values(activeBoard.graph.visuals ?? {})) {
      for (const pin of vis.pins) {
        items.push({ id: pin.id, label: pin.label });
      }
    }
    if (items.length === 0) {
      for (const node of Object.values(activeBoard.graph.nodes)) {
        items.push({ id: node.id, label: node.label });
      }
    }
    return items.slice(0, 10);
  }, [activeBoard]);

  const totalBeats = activeBoard?.graph.narrations.length ?? 0;

  if (false) {
    return <Navigate to="/masuk?stay=1" replace />;
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111827] flex flex-col">
      <header className="h-14 px-4 bg-white border-b border-[#E5E7EB] flex items-center justify-between gap-2 sticky top-0 z-20">
        <Link to="/" className="inline-flex items-center gap-2 min-w-0" aria-label="Skema home">
          <SkemaLogo variant="light" height={22} />
          <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#2563EB] truncate">
            {rem.badge}
          </span>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          
          {pairedSessionId ? (
            <button
              type="button"
              onClick={() => {
                void handleEndClass();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#111827] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              {t.classroom.endClass}
            </button>
          ) : (
            <Link
              to="/app"
              className="text-xs font-medium text-[#4B5563] hover:text-[#111827] whitespace-nowrap"
            >
              Buka Ruang Kerja
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto p-4 sm:p-5 space-y-4">
        {authLoading ? (
          <div className="py-16 text-center font-mono text-xs text-[#6B7280]">
            Memeriksa sesi...
          </div>
        ) : !user ? (
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4 text-center">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#2563EB]">
              REMOTE PONSEL PAPAN PINTAR
            </p>
            <h1
              className="text-xl font-bold text-[#111827]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Masuk di ponsel untuk mengendalikan Papan Pintar.
            </h1>
            <p className="text-sm text-[#4B5563] leading-6">
              Akun Anda tetap aman di ponsel, tanpa mengetik sandi di layar kelas bersama.
            </p>
            <Link
              to="/masuk?stay=1"
              className="w-full inline-flex items-center justify-center rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium py-3 px-4"
            >
              Masuk untuk menghubungkan →
            </Link>
          </div>
        ) : !pairedSessionId ? (
          /* Quick 6-Digit Pairing Entry */
          <form
            onSubmit={handleCodeSubmit}
            className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-5"
          >
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#2563EB]">
                {rem.eyebrow}
              </p>
              <h1
                className="mt-1.5 text-xl font-bold text-[#111827]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {rem.enterCodeTitle}
              </h1>
              <p className="mt-1 text-xs leading-5 text-[#4B5563]">
                Buka <span className="font-mono text-[#111827]">skema-techleague.web.app/screen</span>{" "}
                di layar kelas atau proyektor lalu masukkan kode 6 karakter yang tampil.
              </p>
            </div>

            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="K7M-492"
              maxLength={7}
              aria-label="6-digit pairing code"
              className="w-full rounded-xl border border-[#D1D5DB] focus:border-[#2563EB] bg-[#FAF9F6] px-4 py-4 text-center font-mono text-2xl font-bold tracking-[0.2em] uppercase text-[#111827] focus:outline-none"
            />

            <button
              type="submit"
              disabled={pairing || codeInput.replace(/[^A-Z0-9]/g, "").length < 6}
              className="w-full rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold py-3.5 disabled:opacity-45 cursor-pointer"
            >
              {pairing ? rem.pairing : rem.pairButton}
            </button>

            {errorMessage ? (
              <div role="alert" className="rounded-lg border border-[#111827]/25 bg-[#F8F9FA] p-3 text-xs text-[#111827]">
                {errorMessage}
              </div>
            ) : null}
          </form>
        ) : (
          /* Paired Mobile Classroom Control Deck */
          <>
            <div className="bg-white border border-[#E5E7EB] rounded-xl px-4 py-3 flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#2563EB]">
                  TERHUBUNG · {pairedCode}
                </p>
                <p className="text-sm font-semibold text-[#111827] truncate max-w-[230px]">
                  {activeBoard?.title ?? "Pilih papan"}
                </p>
              </div>
              <span className="font-mono text-[11px] text-[#6B7280]">
                {totalBeats > 0 ? `Langkah ${beatIndex + 1}/${totalBeats}` : "Siap"}
              </span>
            </div>

            {/* 1. Large Central Voice Barge-In ("Speak to Board") */}
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 space-y-3">
              <button
                type="button"
                disabled={Boolean(busyLabel)}
                onClick={handleToggleVoiceRecord}
                className={`w-full rounded-xl py-4 px-4 flex items-center justify-center gap-3 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                  isRecording
                    ? "bg-[#111827] text-white"
                    : "bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                }`}
              >
                <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <rect x="5.75" y="2" width="4.5" height="7.5" rx="2.25" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M3.5 7.75C3.5 10.24 5.51 12.25 8 12.25C10.49 12.25 12.5 10.24 12.5 7.75M8 12.25V14.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <span>
                  {isRecording ? rem.tapToSend : rem.speakToBoard}
                </span>
              </button>

              {isRecording ? (
                <div className="flex items-center justify-center gap-1 h-5">
                  {voiceLevels.map((lvl, idx) => (
                    <span
                      key={idx}
                      className="w-[2.5px] rounded-full bg-[#2563EB]"
                      style={{ height: `${Math.round(4 + lvl * 16)}px` }}
                    />
                  ))}
                </div>
              ) : null}

              {/* Live Camera Photo Beam */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void handleCameraPhoto(f);
                }}
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={Boolean(busyLabel)}
                  onClick={() => cameraInputRef.current?.click()}
                  className="py-3 px-3 rounded-xl border border-[#E5E7EB] hover:border-[#2563EB] bg-[#FAF9F6] text-xs font-semibold text-[#111827] cursor-pointer disabled:opacity-50"
                >
                  {rem.snapPhoto}
                </button>

                <button
                  type="button"
                  disabled={Boolean(busyLabel) || !activeBoard}
                  onClick={() => {
                    void handleToggleStudentQr();
                  }}
                  className={`py-3 px-3 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                    qrShownOnScreen
                      ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                      : "border-[#E5E7EB] hover:border-[#111827] bg-white text-[#111827]"
                  }`}
                >
                  {qrShownOnScreen ? rem.hideQr : rem.showQr}
                </button>
              </div>

              {lastBeamedPhoto ? (
                <button
                  type="button"
                  disabled={Boolean(busyLabel)}
                  onClick={() => {
                    void runLiveBoardTurnToScreen(
                      `Beri pin penanda dan jelaskan struktur penting pada "${lastBeamedPhoto.title}" langkah demi langkah untuk kelas.`,
                      {
                        visualId: lastBeamedPhoto.visualId,
                        title: lastBeamedPhoto.title,
                        width: lastBeamedPhoto.width,
                        height: lastBeamedPhoto.height,
                        dataUrl: lastBeamedPhoto.visionDataUrl,
                      }
                    );
                  }}
                  className="w-full py-2.5 px-3 rounded-lg border border-[#2563EB] bg-[#EFF6FF] text-xs font-semibold text-[#2563EB] cursor-pointer disabled:opacity-50"
                >
                  Jelaskan &amp; Pasang Pin &ldquo;{lastBeamedPhoto.title}&rdquo; →
                </button>
              ) : null}
            </div>

            {/* 2. Thumb-Friendly Playback & Mask Controls */}
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 space-y-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                {rem.playbackControls}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !isPlaying;
                    setIsPlaying(next);
                    void sendDisplayCommandRemote({
                      sessionId: pairedSessionId,
                      type: next ? "play" : "pause",
                    });
                  }}
                  className="py-3 rounded-xl bg-[#111827] text-white text-xs font-semibold cursor-pointer"
                >
                  {isPlaying ? t.classroom.dock.pause : t.classroom.dock.play}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void sendDisplayCommandRemote({
                      sessionId: pairedSessionId,
                      type: "fit_board",
                    });
                  }}
                  className="py-3 rounded-xl border border-[#E5E7EB] bg-white text-xs font-semibold text-[#111827] cursor-pointer"
                >
                  {rem.fitBoard}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = Math.max(0, beatIndex - 1);
                    setBeatIndex(nextIdx);
                    void sendDisplayCommandRemote({
                      sessionId: pairedSessionId,
                      type: "prev_beat",
                      beatIndex: nextIdx,
                    });
                  }}
                  className="py-3 rounded-xl border border-[#E5E7EB] bg-white text-xs font-semibold text-[#111827] cursor-pointer"
                >
                  {rem.prevBeat}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = Math.min(Math.max(0, totalBeats - 1), beatIndex + 1);
                    setBeatIndex(nextIdx);
                    void sendDisplayCommandRemote({
                      sessionId: pairedSessionId,
                      type: "next_beat",
                      beatIndex: nextIdx,
                    });
                  }}
                  className="py-3 rounded-xl border border-[#E5E7EB] bg-white text-xs font-semibold text-[#111827] cursor-pointer"
                >
                  {rem.nextBeat}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const nextMask = !maskEnabled;
                  setMaskEnabled(nextMask);
                  if (nextMask) setRevealedIds(new Set());
                  void sendDisplayCommandRemote({
                    sessionId: pairedSessionId,
                    type: "toggle_mask",
                    masked: nextMask,
                  });
                }}
                className={`w-full py-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  maskEnabled
                    ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                    : "border-[#E5E7EB] bg-[#FAF9F6] text-[#111827]"
                }`}
              >
                {maskEnabled ? rem.maskOnHint : rem.maskForQuiz}
              </button>

              {maskEnabled && maskableItems.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {maskableItems.map((item) => {
                    const revealed = revealedIds.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setRevealedIds((prev) => {
                            const next = new Set(prev);
                            next.add(item.id);
                            return next;
                          });
                          void sendDisplayCommandRemote({
                            sessionId: pairedSessionId,
                            type: "reveal_item",
                            targetId: item.id,
                          });
                        }}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                          revealed
                            ? "border-[#16A34A]/40 bg-[#F0FDF4] text-[#15803D]"
                            : "border-[#E5E7EB] bg-white text-[#111827] hover:border-[#2563EB]"
                        }`}
                      >
                        {revealed ? `✓ ${item.label}` : `Buka: ${item.label}`}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {/* Live Class Quiz Pulse Controller */}
              <div className="pt-2 border-t border-[#E5E7EB] space-y-2.5">
                <button
                  type="button"
                  disabled={quizPulseBusy || !activeBoard}
                  onClick={() => {
                    void handleToggleLiveQuizPulse();
                  }}
                  className={`w-full py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                    liveQuizSession?.active
                      ? "border-[#DC2626]/40 bg-[#FEF2F2] text-[#DC2626]"
                      : "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                  }`}
                >
                  {quizPulseBusy
                    ? t.quizPulse.updating
                    : liveQuizSession?.active
                      ? t.quizPulse.endLiveQuiz
                      : t.quizPulse.startLiveQuiz}
                </button>

                {liveQuizSession?.active ? (
                  <LiveQuizPulseBar
                    summary={liveQuizSession.summary}
                    hideNamesOnScreen={liveQuizSession.hideNamesOnScreen}
                    responses={liveQuizResponses}
                    canManage
                    compact
                    onToggleHideNames={() => {
                      void manageQuizSessionRemote({
                        action: "toggle_privacy",
                        sessionId: liveQuizSession.sessionId,
                        hideNamesOnScreen: !liveQuizSession.hideNamesOnScreen,
                      }).then((res) => {
                        if (res.session) setLiveQuizSession(res.session);
                      });
                    }}
                    onEndQuiz={() => {
                      void handleToggleLiveQuizPulse();
                    }}
                  />
                ) : null}
              </div>
            </div>

            {/* 3. Board Switcher */}
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                  {rem.yourBoards} ({boards.length})
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void handleBlankBoard();
                  }}
                  className="font-mono text-[11px] text-[#2563EB] hover:underline cursor-pointer"
                >
                  {rem.blankBoard}
                </button>
              </div>

              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {boards.map((board) => {
                  const selected = activeBoard?.id === board.id;
                  return (
                    <button
                      key={board.id}
                      type="button"
                      onClick={() => {
                        void handleSwitchBoard(board);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                        selected
                          ? "border-[#2563EB] bg-[#EFF6FF] font-semibold text-[#111827]"
                          : "border-[#E5E7EB] bg-white text-[#374151] hover:border-[#D1D5DB]"
                      }`}
                    >
                      {board.title}
                    </button>
                  );
                })}
              </div>
            </div>

            {busyLabel ? (
              <div className="rounded-lg border border-[#2563EB]/30 bg-[#EFF6FF] px-3.5 py-2.5 font-mono text-xs text-[#2563EB]">
                {busyLabel}
              </div>
            ) : null}

            {statusMessage ? (
              <div role="status" className="rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs text-[#374151]">
                {statusMessage}
              </div>
            ) : null}

            {errorMessage ? (
              <div role="alert" className="rounded-lg border border-[#111827]/25 bg-[#F8F9FA] px-3.5 py-2.5 text-xs text-[#111827]">
                {errorMessage}
              </div>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
