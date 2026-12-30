import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { doc, onSnapshot } from "firebase/firestore";
import { QrCodeSvg } from "../../components/shared/QrCodeSvg";
import { LiveQuizPulseBar } from "../smartboard/LiveQuizPulseBar";
import { getShareOrigin, getSkemaServices, SKEMA_PUBLIC_ORIGIN } from "../../lib/firebase";
import {
  manageQuizSessionRemote,
  publishBoardReplayRemote,
  type InlineReplayAssetPayload,
  type QuizPulseSessionState,
} from "../../lib/skemaApi";
import { useLanguage } from "../../lib/i18n";
import type { StoredBoardRecord } from "../../lib/boards/boardStore";
import type { CompressedFrozenReplayScene } from "../../lib/boards/sceneCompression";
import type { ReplayBeatRecord } from "./replayScene";

export interface FrozenReplayCapturePayload {
  readonly frozenScene?: CompressedFrozenReplayScene;
  readonly inlineAssets?: Record<string, InlineReplayAssetPayload>;
  readonly beats?: readonly ReplayBeatRecord[];
}

interface ShareQrModalProps {
  readonly open: boolean;
  readonly board: StoredBoardRecord | null;
  readonly isAuthenticated: boolean;
  readonly userDisplayName?: string | null;
  readonly onClose: () => void;
  readonly onEnsureBoardSaved?: () => Promise<StoredBoardRecord | null>;
  readonly onCaptureFrozenReplayPayload?: () => FrozenReplayCapturePayload | null;
  readonly onRequestExternalAuth?: (params: {
    readonly toolName: "publikasi_tautan_qr" | "mulai_kuis_kelas";
    readonly title: string;
    readonly destinationLabel: string;
    readonly publicDataSummary: readonly string[];
    readonly confirmLabel: string;
    readonly action: () => Promise<void>;
  }) => void;
}

type ShareTab = "handout" | "embed" | "settings";

export function ShareQrModal({
  open,
  board,
  isAuthenticated,
  userDisplayName,
  onClose,
  onEnsureBoardSaved,
  onCaptureFrozenReplayPayload,
  onRequestExternalAuth,
}: ShareQrModalProps) {
  const reducedMotion = useReducedMotion();
  const { t } = useLanguage();
  const sm = t.workspace.shareQrModal;
  const qp = t.quizPulse;
  const em = t.embedModal;

  const [activeTab, setActiveTab] = useState<ShareTab>("handout");
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [shareId, setShareId] = useState<string | null>(null);
  const [includeQuiz, setIncludeQuiz] = useState<boolean>(true);
  const [showCreatorLabel, setShowCreatorLabel] = useState<boolean>(false);
  const [creatorLabel, setCreatorLabel] = useState<string>(userDisplayName ?? "");
  const [quizCount, setQuizCount] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [fullScreenQr, setFullScreenQr] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [liveQuizSession, setLiveQuizSession] = useState<QuizPulseSessionState | null>(null);
  const [quizBusy, setQuizBusy] = useState(false);

  const shareOrigin = getShareOrigin();
  const qrTargetUrl = shareId ? `${shareOrigin}/r/${shareId}` : "";
  const displayShortUrl = shareId
    ? `${shareOrigin.replace(/^https?:\/\//, "")}/r/${shareId}`
    : "";

  const publishSnapshotNow = useCallback(
    async (opts?: {
      readonly regenerate?: boolean;
      readonly nextIncludeQuiz?: boolean;
      readonly nextShowCreator?: boolean;
    }) => {
      if (!board || !isAuthenticated) return;
      setErrorMessage(null);
      setStatusMessage(null);
      setBusyAction(opts?.regenerate ? sm.regenerating : sm.publishing);

      try {
        const preparedBoard = (await onEnsureBoardSaved?.()) ?? board;
        const captured = onCaptureFrozenReplayPayload?.() ?? null;
        const result = await publishBoardReplayRemote({
          action: "publish",
          boardId: preparedBoard.id,
          regenerate: opts?.regenerate,
          includeQuiz: opts?.nextIncludeQuiz ?? includeQuiz,
          showCreatorLabel: opts?.nextShowCreator ?? showCreatorLabel,
          creatorLabel: creatorLabel.trim() || userDisplayName || undefined,
          lang: "id",
          title: preparedBoard.title,
          mode: preparedBoard.mode,
          templateId: preparedBoard.templateId,
          graph: preparedBoard.graph,
          sceneSnapshot: preparedBoard.sceneSnapshot,
          ...(captured?.frozenScene ? { frozenScene: captured.frozenScene } : {}),
          ...(captured?.inlineAssets && Object.keys(captured.inlineAssets).length > 0
            ? { inlineAssets: captured.inlineAssets }
            : {}),
          ...(captured?.beats && captured.beats.length > 0
            ? { beats: captured.beats }
            : {}),
        });
        if (result.shareId) {
          setShareId(result.shareId);
          setQuizCount(result.quizCount ?? 0);
          setStatusMessage(opts?.regenerate ? sm.regeneratedNotice : sm.updatedNotice);
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : sm.publishError);
      } finally {
        setBusyAction(null);
        setLoading(false);
      }
    },
    [
      board,
      creatorLabel,
      includeQuiz,
      isAuthenticated,
      onCaptureFrozenReplayPayload,
      onEnsureBoardSaved,
      showCreatorLabel,
      sm,
      userDisplayName,
    ]
  );

  // Membaca tautan existing (read-only) saat modal dibuka — penerbitan baru TETAP melewati Gerbang HITL #2!
  useEffect(() => {
    if (!open) {
      setFullScreenQr(false);
      return;
    }
    setActiveTab("handout");
    setErrorMessage(null);
    setStatusMessage(null);

    if (!isAuthenticated || !board || board.isDraft) {
      setShareId(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const existing = await publishBoardReplayRemote({
          action: "list_mine",
          boardId: board.id,
        });
        if (cancelled) return;
        const match = existing.replays?.[0];
        if (match) {
          setShareId(match.shareId);
          setIncludeQuiz(match.includeQuiz);
        } else {
          setShareId(null);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(err instanceof Error ? err.message : sm.prepareError);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, board?.id, board?.isDraft, isAuthenticated, sm.prepareError]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (fullScreenQr) setFullScreenQr(false);
        else onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, fullScreenQr, onClose]);

  const requestPublishWithHitl = (opts?: { readonly regenerate?: boolean }) => {
    if (onRequestExternalAuth) {
      onRequestExternalAuth({
        toolName: "publikasi_tautan_qr",
        title: opts?.regenerate
          ? "Otorisasi Pembuatan Tautan QR Baru"
          : "Otorisasi Publikasi Tautan QR Publik",
        destinationLabel: `${SKEMA_PUBLIC_ORIGIN.replace(/^https?:\/\//, "")}/r/:shareId`,
        publicDataSummary: [
          `Cuplikan kanvas baca-saja untuk papan "${board?.title ?? "Papan"}"`,
          "Aset gambar & pin foto disalin ke penyimpanan publik terisolasi",
          includeQuiz ? "Termasuk 3 pertanyaan kuis pemahaman mandiri" : "Tanpa kuis pemahaman",
        ],
        confirmLabel: "Konfirmasi & Publikasikan",
        action: () => publishSnapshotNow(opts),
      });
    } else {
      void publishSnapshotNow(opts);
    }
  };

  const handleToggleLiveQuiz = () => {
    if (!shareId || quizBusy) return;
    if (liveQuizSession?.active) {
      setQuizBusy(true);
      void manageQuizSessionRemote({
        action: "stop",
        sessionId: liveQuizSession.sessionId,
      })
        .then((res) => setLiveQuizSession(res.session))
        .catch((err) => setErrorMessage(err instanceof Error ? err.message : qp.toggleError))
        .finally(() => setQuizBusy(false));
      return;
    }

    const startQuizNow = async () => {
      setQuizBusy(true);
      setErrorMessage(null);
      try {
        const res = await manageQuizSessionRemote({ action: "start", shareId });
        setLiveQuizSession(res.session);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : qp.toggleError);
      } finally {
        setQuizBusy(false);
      }
    };

    if (onRequestExternalAuth) {
      onRequestExternalAuth({
        toolName: "mulai_kuis_kelas",
        title: "Otorisasi Sesi Kuis Kelas Live",
        destinationLabel: `Kuis Live · /r/${shareId}`,
        publicDataSummary: [
          "Membuka formulir jawaban siswa tanpa login selama maksimal 4 jam",
          "Skor agregat ditampilkan secara langsung tanpa nama siswa di layar Smartboard",
        ],
        confirmLabel: "Konfirmasi & Mulai Kuis Live",
        action: startQuizNow,
      });
    } else {
      void startQuizNow();
    }
  };

  useEffect(() => {
    if (!open || !shareId || !isAuthenticated) {
      setLiveQuizSession(null);
      return;
    }
    let cancelled = false;
    void manageQuizSessionRemote({ action: "get_status", shareId })
      .then((res) => {
        if (!cancelled && res.session?.active) setLiveQuizSession(res.session);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, shareId, isAuthenticated]);

  useEffect(() => {
    if (!open || !liveQuizSession?.sessionId || !liveQuizSession.active) return;
    const services = getSkemaServices();
    if (!services) return;
    const unsub = onSnapshot(doc(services.db, "quizSessions", liveQuizSession.sessionId), (snap) => {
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
    });
    return () => unsub();
  }, [open, liveQuizSession?.sessionId, liveQuizSession?.active]);

  const handleCopyLink = async () => {
    if (!qrTargetUrl) return;
    try {
      await navigator.clipboard.writeText(qrTargetUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMessage(sm.copyError);
    }
  };

  const handleRevoke = async () => {
    if (!shareId) return;
    setBusyAction(sm.revoking);
    setErrorMessage(null);
    try {
      await publishBoardReplayRemote({ action: "revoke", shareId });
      setShareId(null);
      setStatusMessage(sm.revokedNotice);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : sm.revokeError);
    } finally {
      setBusyAction(null);
    }
  };

  const embedSnippet = shareId
    ? `<iframe src="${SKEMA_PUBLIC_ORIGIN}/embed/${shareId}" width="100%" height="540" style="border:1px solid #E5E7EB;border-radius:10px;" allowfullscreen></iframe>`
    : "";

  return (
    <AnimatePresence>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-qr-title"
          className="fixed inset-0 z-45 flex items-center justify-center p-4"
        >
          <motion.div
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (fullScreenQr) setFullScreenQr(false);
              else onClose();
            }}
            className="absolute inset-0 bg-[#111827]/45"
          />

          {fullScreenQr && shareId ? (
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="relative z-10 w-full h-full max-w-4xl max-h-[92vh] rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl p-8 sm:p-12 flex flex-col items-center justify-between text-center"
            >
              <div className="w-full flex items-center justify-between gap-4">
                <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#2563EB]">
                  {sm.fullscreenBanner}
                </span>
                <button
                  type="button"
                  onClick={() => setFullScreenQr(false)}
                  className="px-3.5 py-2 rounded-lg border border-[#E5E7EB] hover:border-[#111827] text-xs font-medium text-[#111827] cursor-pointer"
                >
                  {sm.exitFullScreen}
                </button>
              </div>

              <div className="my-auto py-4 flex flex-col items-center gap-6">
                <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#111827] max-w-2xl" style={{ fontFamily: "var(--font-display)" }}>
                  {board?.title ?? sm.title}
                </h2>
                <QrCodeSvg value={qrTargetUrl} size={320} label="Kode QR putar ulang proyektor" className="border-2 border-[#111827] p-3" />
                <div className="space-y-1.5">
                  <p className="font-mono text-lg sm:text-2xl font-semibold text-[#111827] tracking-tight">
                    {displayShortUrl}
                  </p>
                  <p className="text-sm text-[#4B5563]">
                    {sm.fullscreenHintPrefix}
                    {includeQuiz ? sm.fullscreenHintQuiz : ""}.
                  </p>
                </div>
              </div>

              <div className="font-mono text-xs text-[#6B7280]">{sm.fullscreenFooter}</div>
            </motion.div>
          ) : (
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 8, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: 6, scale: 0.985 }}
              transition={{ duration: 0.18 }}
              className="relative z-10 w-full max-w-lg rounded-xl bg-white border border-[#E5E7EB] shadow-[0_16px_48px_rgba(17,24,39,0.14)] overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#E5E7EB] bg-[#FAF9F6] flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#2563EB]">
                    {sm.eyebrow}
                  </p>
                  <h2 id="share-qr-title" className="mt-1 text-base font-semibold text-[#111827]" style={{ fontFamily: "var(--font-display)" }}>
                    {sm.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup dialog bagikan QR"
                  className="w-7 h-7 rounded-md flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-white border border-transparent hover:border-[#E5E7EB] cursor-pointer"
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </button>
              </div>

              <div role="tablist" aria-label="Opsi berbagi" className="grid grid-cols-3 border-b border-[#E5E7EB] bg-[#F8F9FA]">
                {([
                  { id: "handout", label: sm.tabHandout },
                  { id: "embed", label: em.tabLabel },
                  { id: "settings", label: sm.tabSettings },
                ] as const).map((tabItem) => (
                  <button
                    key={tabItem.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tabItem.id}
                    onClick={() => setActiveTab(tabItem.id)}
                    className={`py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                      activeTab === tabItem.id
                        ? "bg-white text-[#111827] border-b-2 border-b-[#2563EB]"
                        : "text-[#4B5563] hover:text-[#111827]"
                    }`}
                  >
                    {tabItem.label}
                  </button>
                ))}
              </div>

              <div className="p-5 space-y-4">
                {!isAuthenticated ? (
                  <div className="space-y-4 py-2">
                    <p className="text-sm text-[#4B5563] leading-6">{sm.signInPrompt}</p>
                    <Link
                      to="/masuk?stay=1"
                      onClick={onClose}
                      className="w-full inline-flex items-center justify-center rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium py-2.5 px-4"
                    >
                      {sm.signInCta}
                    </Link>
                  </div>
                ) : !board || board.isDraft ? (
                  <p className="text-sm text-[#4B5563] leading-6 py-2">{sm.draftPrompt}</p>
                ) : loading ? (
                  <div className="py-10 text-center font-mono text-xs text-[#6B7280]">{sm.preparing}</div>
                ) : activeTab === "handout" ? (
                  shareId ? (
                    <div className="space-y-4">
                      <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-lg border border-[#E5E7EB] bg-[#FAF9F6]">
                        <QrCodeSvg value={qrTargetUrl} size={160} label="Kode QR Handout Siswa" className="shrink-0" />
                        <div className="flex-1 min-w-0 space-y-2.5 text-center sm:text-left">
                          <div>
                            <p className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">{sm.shortLinkLabel}</p>
                            <p className="mt-0.5 font-mono text-xs font-semibold text-[#111827] break-all">{displayShortUrl}</p>
                          </div>
                          <p className="text-xs leading-5 text-[#4B5563]">{sm.handoutDesc}</p>
                          <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                void handleCopyLink();
                              }}
                              className="px-3 py-1.5 rounded-md bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-medium cursor-pointer"
                            >
                              {copied ? sm.linkCopied : sm.copyLink}
                            </button>
                            <button
                              type="button"
                              onClick={() => setFullScreenQr(true)}
                              className="px-3 py-1.5 rounded-md border border-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#2563EB] text-xs font-medium cursor-pointer"
                            >
                              {sm.fullScreenQr}
                            </button>
                            <a
                              href={`/r/${shareId}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1.5 rounded-md border border-[#E5E7EB] hover:border-[#111827] bg-white text-[#111827] text-xs font-medium"
                            >
                              {sm.preview}
                            </a>
                          </div>
                        </div>
                      </div>

                      {includeQuiz ? (
                        <div className="rounded-lg border border-[#E5E7EB] bg-white p-3 space-y-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-xs font-semibold text-[#111827]">{qp.toggleTitle}</p>
                              <p className="text-[11px] text-[#6B7280]">{qp.toggleSub}</p>
                            </div>
                            <button
                              type="button"
                              disabled={quizBusy}
                              onClick={handleToggleLiveQuiz}
                              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer shrink-0 disabled:opacity-50 ${
                                liveQuizSession?.active
                                  ? "border border-[#DC2626]/40 bg-[#FEF2F2] text-[#DC2626]"
                                  : "bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                              }`}
                            >
                              {quizBusy
                                ? qp.updating
                                : liveQuizSession?.active
                                  ? qp.endLiveQuiz
                                  : qp.startLiveQuiz}
                            </button>
                          </div>

                          {liveQuizSession?.active ? (
                            <LiveQuizPulseBar
                              summary={liveQuizSession.summary}
                              hideNamesOnScreen={liveQuizSession.hideNamesOnScreen}
                              compact
                            />
                          ) : null}
                        </div>
                      ) : null}

                      <div className="flex items-center justify-between text-[11px] font-mono text-[#6B7280]">
                        <span>
                          {includeQuiz
                            ? `${sm.includesQuizPrefix} ${Math.max(1, quizCount)} ${sm.includesQuizSuffix}`
                            : sm.selfCheckDisabled}
                        </span>
                        <button
                          type="button"
                          disabled={Boolean(busyAction)}
                          onClick={() => requestPublishWithHitl()}
                          className="text-[#2563EB] hover:underline cursor-pointer"
                        >
                          {busyAction ?? "Perbarui cuplikan"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4 py-2">
                      <p className="text-sm text-[#4B5563] leading-6">{sm.noActiveLink}</p>
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => requestPublishWithHitl()}
                        className="w-full rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium py-2.5 px-4 disabled:opacity-50 cursor-pointer"
                      >
                        {busyAction ?? `${sm.publishCta} (Gerbang HITL #2)`}
                      </button>
                    </div>
                  )
                ) : activeTab === "embed" ? (
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-semibold text-[#111827]">{em.heading}</p>
                      <p className="mt-1 text-xs leading-5 text-[#4B5563]">{em.subtitle}</p>
                    </div>
                    {!shareId ? (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => requestPublishWithHitl()}
                        className="w-full rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium py-2.5 px-4 disabled:opacity-50 cursor-pointer"
                      >
                        {busyAction ?? sm.publishCta}
                      </button>
                    ) : (
                      <div className="space-y-3">
                        <textarea
                          readOnly
                          rows={4}
                          value={embedSnippet}
                          onFocus={(e) => e.currentTarget.select()}
                          className="w-full rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] p-3 font-mono text-[11px] leading-5 text-[#111827] focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await navigator.clipboard.writeText(embedSnippet);
                              setCopiedEmbed(true);
                              window.setTimeout(() => setCopiedEmbed(false), 2000);
                            }}
                            className="px-3.5 py-1.5 rounded-md bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-medium cursor-pointer"
                          >
                            {copiedEmbed ? em.copiedSnippet : em.copySnippet}
                          </button>
                          <a
                            href={`/embed/${shareId}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3.5 py-1.5 rounded-md border border-[#E5E7EB] hover:border-[#111827] bg-white text-[#111827] text-xs font-medium"
                          >
                            {em.previewEmbed}
                          </a>
                        </div>
                        <p className="font-mono text-[10.5px] text-[#6B7280]">{em.lmsNote}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <div>
                        <p className="text-xs font-medium text-[#111827]">{sm.includeQuiz}</p>
                        <p className="text-[11px] text-[#6B7280]">{sm.quizDesc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={includeQuiz}
                        onChange={(e) => setIncludeQuiz(e.target.checked)}
                        className="h-4 w-4 accent-[#2563EB] cursor-pointer"
                      />
                    </label>

                    <div className="space-y-2 pt-2 border-t border-[#E5E7EB]">
                      <label className="flex items-center justify-between gap-3 cursor-pointer">
                        <div>
                          <p className="text-xs font-medium text-[#111827]">{sm.showCreator}</p>
                          <p className="text-[11px] text-[#6B7280]">{sm.creatorDesc}</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={showCreatorLabel}
                          onChange={(e) => setShowCreatorLabel(e.target.checked)}
                          className="h-4 w-4 accent-[#2563EB] cursor-pointer"
                        />
                      </label>
                      {showCreatorLabel ? (
                        <input
                          type="text"
                          value={creatorLabel}
                          onChange={(e) => setCreatorLabel(e.target.value)}
                          placeholder={sm.creatorPlaceholder}
                          maxLength={64}
                          className="w-full rounded-lg border border-[#E5E7EB] focus:border-[#2563EB] px-3 py-1.5 text-xs text-[#111827] focus:outline-none"
                        />
                      ) : null}
                    </div>

                    <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => requestPublishWithHitl()}
                        className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
                      >
                        {busyAction ?? sm.saveSync}
                      </button>

                      {shareId ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => requestPublishWithHitl({ regenerate: true })}
                            className="px-3 py-2 rounded-lg border border-[#E5E7EB] hover:border-[#111827] text-xs font-medium text-[#111827] cursor-pointer"
                          >
                            {sm.regenerateLink}
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => {
                              void handleRevoke();
                            }}
                            className="px-3 py-2 rounded-lg border border-[#E5E7EB] hover:border-[#DC2626] hover:text-[#DC2626] text-xs font-medium text-[#4B5563] cursor-pointer"
                          >
                            {sm.revoke}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                )}

                {statusMessage ? (
                  <div role="status" className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs text-[#1E3A8A]">
                    {statusMessage}
                  </div>
                ) : null}
                {errorMessage ? (
                  <div role="alert" className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                    {errorMessage}
                  </div>
                ) : null}
              </div>
            </motion.div>
          )}
        </div>
      ) : null}
    </AnimatePresence>
  );
}
