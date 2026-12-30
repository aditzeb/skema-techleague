import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { SemanticGraphState } from "../../lib/dsl/schema";
import type { ReplayQuizQuestion } from "../../lib/skemaApi";
import { generateA4WorksheetPdf, type WorksheetMode } from "./a4WorksheetPdf";
import { useLanguage } from "../../lib/i18n";

interface ExportWorksheetModalProps {
  readonly open: boolean;
  readonly boardTitle: string;
  readonly modeLabel: string;
  readonly graph: SemanticGraphState;
  readonly preferredDirection: "RIGHT" | "DOWN";
  readonly getUserElements?: () => readonly ExcalidrawElement[];
  readonly hydratedFiles?: BinaryFiles;
  readonly existingShareUrl?: string | null;
  readonly quizQuestions?: readonly ReplayQuizQuestion[];
  readonly onEnsureShareUrl?: () => Promise<{
    readonly shareUrl: string;
    readonly quizQuestions?: readonly ReplayQuizQuestion[];
  } | null>;
  readonly onClose: () => void;
}

function slugifyFile(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "skema-lembar-kerja"
  );
}

export function ExportWorksheetModal({
  open,
  boardTitle,
  modeLabel,
  graph,
  preferredDirection,
  getUserElements,
  hydratedFiles,
  existingShareUrl,
  quizQuestions,
  onEnsureShareUrl,
  onClose,
}: ExportWorksheetModalProps) {
  const reducedMotion = useReducedMotion();
  const { t } = useLanguage();
  const ws = t.worksheetPdf;

  const pinCount = Object.values(graph.visuals ?? {}).reduce(
    (sum, v) => sum + v.pins.length,
    0
  );

  const [worksheetMode, setWorksheetMode] = useState<WorksheetMode>(() =>
    pinCount > 0 ? "blank_label_quiz" : "study_handout"
  );
  const [includeHeaderFields, setIncludeHeaderFields] = useState(true);
  const [includeQrReplay, setIncludeQrReplay] = useState(true);
  const [includeAnswerKey, setIncludeAnswerKey] = useState(true);
  const [includeSelfCheck, setIncludeSelfCheck] = useState(
    () => (quizQuestions?.length ?? 0) > 0
  );
  const [generating, setGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [doneFileName, setDoneFileName] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setDoneFileName(null);
    setIncludeSelfCheck((quizQuestions?.length ?? 0) > 0);
  }, [open, quizQuestions?.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !generating) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, generating, onClose]);

  const handleGenerate = async () => {
    setGenerating(true);
    setErrorMessage(null);
    setDoneFileName(null);
    try {
      let resolvedShareUrl =
        existingShareUrl ??
        (typeof window !== "undefined"
          ? `${window.location.origin}/app?juri=1`
          : "https://skema-techleague.web.app");
      let resolvedQuiz = quizQuestions ?? [];

      if (includeQrReplay && !existingShareUrl && onEnsureShareUrl) {
        try {
          const ensured = await onEnsureShareUrl();
          if (ensured) {
            resolvedShareUrl = ensured.shareUrl;
            if (ensured.quizQuestions && ensured.quizQuestions.length > 0) {
              resolvedQuiz = ensured.quizQuestions;
            }
          }
        } catch {
          // Tetap lanjutkan menyematkan QR halaman aplikasi jika mode offline/lokal
        }
      }

      const result = await generateA4WorksheetPdf({
        title: boardTitle,
        modeLabel,
        graph,
        preferredDirection,
        userElements: getUserElements?.() ?? [],
        hydratedFiles,
        worksheetMode,
        includeHeaderFields,
        includeQrReplay,
        includeAnswerKey: worksheetMode === "blank_label_quiz" && includeAnswerKey,
        includeSelfCheck: includeSelfCheck && resolvedQuiz.length > 0,
        shareUrl: resolvedShareUrl,
        quizQuestions: resolvedQuiz,
        brandName: "Skema · Edisi Tech League GDGoC IPB",
        lang: "id",
      });

      const suffix = worksheetMode === "blank_label_quiz" ? "kuis-isian-a4" : "ringkasan-a4";
      const fileName = `skema-${slugifyFile(boardTitle)}-${suffix}.pdf`;
      const pdfBlobBytes = new Uint8Array(result.pdfBytes.byteLength);
      pdfBlobBytes.set(result.pdfBytes);
      const blob = new Blob([pdfBlobBytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);

      setDoneFileName(fileName);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : ws.exportError);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-worksheet-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!generating) onClose();
            }}
            className="absolute inset-0 bg-[#111827]/35"
          />

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 6, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-lg rounded-xl bg-white border border-[#E5E7EB] shadow-[0_16px_48px_rgba(17,24,39,0.14)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#E5E7EB] bg-[#FAF9F6] flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#2563EB]">
                  {ws.eyebrow}
                </p>
                <h2
                  id="export-worksheet-title"
                  className="mt-1 text-base font-semibold text-[#111827]"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {ws.modalTitle}
                </h2>
              </div>
              <button
                type="button"
                disabled={generating}
                onClick={onClose}
                aria-label="Tutup dialog lembar kerja A4"
                className="w-7 h-7 rounded-md flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-white border border-transparent hover:border-[#E5E7EB] cursor-pointer"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] p-3.5 flex items-center gap-4">
                <div
                  aria-hidden="true"
                  className="w-[64px] h-[90px] bg-white border border-[#D1D5DB] shadow-[0_2px_6px_rgba(17,24,39,0.06)] p-1.5 flex flex-col justify-between shrink-0"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="w-5 h-1 bg-[#111827]" />
                      <span className="w-4 h-1 bg-[#2563EB]" />
                    </div>
                    {includeHeaderFields ? <div className="h-[1px] w-full bg-[#D1D5DB]" /> : null}
                    <div className="h-9 border border-[#E5E7EB] bg-[#F8F9FA] flex items-center justify-center">
                      <span className="font-mono text-[6px] text-[#6B7280]">
                        {worksheetMode === "blank_label_quiz" ? "1. ___" : "A4"}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <div className="h-3 bg-[#F3F4F6]" />
                    <div className="h-3 bg-[#F3F4F6]" />
                  </div>
                  <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-1">
                    <span className="w-7 h-1 bg-[#9CA3AF]" />
                    {includeQrReplay ? (
                      <span className="w-2.5 h-2.5 border border-[#111827] bg-[#111827]/15" />
                    ) : null}
                  </div>
                </div>

                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-semibold text-[#111827] truncate">{boardTitle}</p>
                  <p className="font-mono text-[10.5px] text-[#6B7280]">
                    ISO A4 (210×297 mm) · {ws.inkFriendlyTag}
                  </p>
                  <p className="text-[11px] text-[#4B5563]">
                    {worksheetMode === "blank_label_quiz"
                      ? pinCount > 0
                        ? `${pinCount} ${ws.blankPinsDetected}`
                        : ws.blankQuizFallbackDesc
                      : ws.studyHandoutDesc}
                  </p>
                </div>
              </div>

              <div role="radiogroup" aria-label={ws.modeLabel} className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  role="radio"
                  disabled={generating}
                  aria-checked={worksheetMode === "study_handout"}
                  onClick={() => setWorksheetMode("study_handout")}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    worksheetMode === "study_handout"
                      ? "border-[#2563EB] bg-[#EFF6FF]/60"
                      : "border-[#E5E7EB] bg-white hover:border-[#D1D5DB]"
                  }`}
                >
                  <p className="text-xs font-semibold text-[#111827]">{ws.studyHandoutTitle}</p>
                  <p className="mt-1 text-[11px] leading-4 text-[#4B5563]">{ws.studyHandoutSub}</p>
                </button>

                <button
                  type="button"
                  role="radio"
                  disabled={generating}
                  aria-checked={worksheetMode === "blank_label_quiz"}
                  onClick={() => setWorksheetMode("blank_label_quiz")}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    worksheetMode === "blank_label_quiz"
                      ? "border-[#2563EB] bg-[#EFF6FF]/60"
                      : "border-[#E5E7EB] bg-white hover:border-[#D1D5DB]"
                  }`}
                >
                  <p className="text-xs font-semibold text-[#111827]">{ws.blankQuizTitle}</p>
                  <p className="mt-1 text-[11px] leading-4 text-[#4B5563]">{ws.blankQuizSub}</p>
                </button>
              </div>

              <div className="border-t border-[#E5E7EB] pt-3.5 space-y-2.5">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <p className="text-xs font-medium text-[#111827]">{ws.headerFieldsLabel}</p>
                    <p className="text-[11px] text-[#6B7280]">{ws.headerFieldsSub}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={includeHeaderFields}
                    onChange={(e) => setIncludeHeaderFields(e.target.checked)}
                    className="h-4 w-4 accent-[#2563EB] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <p className="text-xs font-medium text-[#111827]">{ws.qrReplayLabel}</p>
                    <p className="text-[11px] text-[#6B7280]">{ws.qrReplaySub}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={includeQrReplay}
                    onChange={(e) => setIncludeQrReplay(e.target.checked)}
                    className="h-4 w-4 accent-[#2563EB] cursor-pointer"
                  />
                </label>

                {worksheetMode === "blank_label_quiz" ? (
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div>
                      <p className="text-xs font-medium text-[#111827]">{ws.answerKeyLabel}</p>
                      <p className="text-[11px] text-[#6B7280]">{ws.answerKeySub}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={includeAnswerKey}
                      onChange={(e) => setIncludeAnswerKey(e.target.checked)}
                      className="h-4 w-4 accent-[#2563EB] cursor-pointer"
                    />
                  </label>
                ) : null}

                {(quizQuestions?.length ?? 0) > 0 ? (
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div>
                      <p className="text-xs font-medium text-[#111827]">{ws.selfCheckLabel}</p>
                      <p className="text-[11px] text-[#6B7280]">{ws.selfCheckSub}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={includeSelfCheck}
                      onChange={(e) => setIncludeSelfCheck(e.target.checked)}
                      className="h-4 w-4 accent-[#2563EB] cursor-pointer"
                    />
                  </label>
                ) : null}
              </div>

              {doneFileName ? (
                <div role="status" className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs text-[#1E3A8A]">
                  {ws.downloadedPrefix}: {doneFileName}
                </div>
              ) : null}

              {errorMessage ? (
                <div role="alert" className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]">
                  {errorMessage}
                </div>
              ) : null}

              <div className="pt-2 border-t border-[#E5E7EB] flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={generating}
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg border border-[#E5E7EB] hover:border-[#111827] bg-white text-xs font-medium text-[#4B5563] hover:text-[#111827] cursor-pointer"
                >
                  {ws.close}
                </button>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => {
                    void handleGenerate();
                  }}
                  className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                >
                  {generating ? ws.generating : ws.downloadCta}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
