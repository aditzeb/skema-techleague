import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { SemanticGraphState } from "../../lib/dsl/schema";
import type { SkemaTtsEngine, SpeechSpeed, VoiceStyle } from "../../lib/audio/ttsEngine";
import {
  renderBoardVideoExport,
  type VideoAspectRatio,
  type VideoLandscapeResolution,
} from "./videoExporter";
import { useLanguage } from "../../lib/i18n";

interface ExportVideoModalProps {
  readonly open: boolean;
  readonly boardTitle: string;
  readonly graph: SemanticGraphState;
  readonly preferredDirection: "RIGHT" | "DOWN";
  readonly getUserElements: () => readonly ExcalidrawElement[];
  readonly hydratedFiles: BinaryFiles;
  readonly isAuthenticated: boolean;
  readonly playbackSpeed: SpeechSpeed;
  readonly voiceStyle: VoiceStyle;
  readonly ttsEngine?: SkemaTtsEngine;
  readonly onClose: () => void;
}

function slugifyVideoName(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "skema-penjelasan"
  );
}

export function ExportVideoModal({
  open,
  boardTitle,
  graph,
  preferredDirection,
  getUserElements,
  hydratedFiles,
  isAuthenticated,
  playbackSpeed,
  voiceStyle,
  ttsEngine,
  onClose,
}: ExportVideoModalProps) {
  const reducedMotion = useReducedMotion();
  const { t } = useLanguage();
  const vm = t.workspace.exportVideoModal;

  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>("9:16");
  const [landscapeResolution, setLandscapeResolution] =
    useState<VideoLandscapeResolution>("720p");
  const [includeVoice, setIncludeVoice] = useState<boolean>(
    () => graph.narrations.length > 0
  );
  const [includeCaptions, setIncludeCaptions] = useState<boolean>(true);
  const [showCornerMark, setShowCornerMark] = useState<boolean>(true);
  const [customCornerLabel, setCustomCornerLabel] = useState<string>(
    "Skema · Tech League GDGoC IPB"
  );

  const [rendering, setRendering] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressLabel, setProgressLabel] = useState<string>("");
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [completedFileName, setCompletedFileName] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setCompletedFileName(null);
    setIncludeVoice(graph.narrations.length > 0);
  }, [open, graph.narrations.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !rendering) {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, rendering, onClose]);

  useEffect(() => {
    if (!rendering) {
      setElapsedSec(0);
      return;
    }
    const start = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [rendering]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleCancelRender = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRendering(false);
    setProgressLabel("Ekspor video dibatalkan.");
  };

  const handleStartExport = async () => {
    setErrorMessage(null);
    setCompletedFileName(null);

    const hasContent =
      Object.keys(graph.nodes).length > 0 ||
      Object.keys(graph.groups).length > 0 ||
      Object.values(graph.visuals ?? {}).some((v) => v.status === "ready");
    if (!hasContent) {
      setErrorMessage("Gambar atau muat minimal satu tahap di papan sebelum mengekspor video.");
      return;
    }

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setRendering(true);
    setProgressPercent(2);
    setProgressLabel("Menyiapkan kompositor video 2-pass...");

    try {
      const result = await renderBoardVideoExport({
        title: boardTitle,
        graph,
        preferredDirection,
        userElements: getUserElements(),
        hydratedFiles,
        aspectRatio,
        landscapeResolution,
        includeVoice,
        includeCaptions,
        showCornerMark,
        cornerMarkText: customCornerLabel.trim() || undefined,
        isAuthenticated,
        speed: playbackSpeed,
        voiceStyle,
        ttsEngine,
        signal: ctrl.signal,
        onProgress: (p) => {
          setProgressPercent(p.percent);
          const idMsg = p.message
            .replace("Computing deterministic board layout...", "Menghitung tata letak deterministik papan...")
            .replace("Preparing animated layers for beat", "Menyiapkan lapisan 2-pass tahap")
            .replace("Synthesizing audio", "Menyintesis narasi suara Indonesia")
            .replace("Rendering video frames", "Merender bingkai video 30 FPS")
            .replace("Finalizing video", "Menyelesaikan berkas video...");
          setProgressLabel(idMsg);
        },
      });

      const aspectSlug = aspectRatio === "16:9" ? "16x9" : "9x16";
      const fileName = `skema-${slugifyVideoName(boardTitle)}-${aspectSlug}.${result.extension}`;
      const url = URL.createObjectURL(result.blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);

      setProgressPercent(100);
      setCompletedFileName(fileName);
      setProgressLabel(`Berhasil mengunduh ${fileName}`);
    } catch (err) {
      if (!ctrl.signal.aborted) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Tidak dapat merender video pada peramban ini. Gunakan Chrome, Edge, atau Safari."
        );
      }
    } finally {
      if (abortRef.current === ctrl) {
        abortRef.current = null;
      }
      setRendering(false);
    }
  };

  const beatCount = Math.max(
    1,
    graph.narrations.length || Object.keys(graph.groups).length || Object.keys(graph.nodes).length
  );

  return (
    <AnimatePresence>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-video-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!rendering) onClose();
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
                  {vm.eyebrow}
                </p>
                <h2
                  id="export-video-title"
                  className="mt-1 text-base font-semibold text-[#111827]"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {vm.title}
                </h2>
              </div>
              <button
                type="button"
                disabled={rendering}
                onClick={onClose}
                aria-label="Tutup dialog ekspor video"
                className="w-7 h-7 rounded-md flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-white border border-transparent hover:border-[#E5E7EB] disabled:opacity-40 cursor-pointer"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="p-5 space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#6B7280]">
                    {vm.aspectRatio}
                  </span>
                  <span className="font-mono text-[10.5px] text-[#6B7280]">
                    {beatCount} tahap · 30 FPS
                  </span>
                </div>

                <div role="radiogroup" aria-label="Rasio aspek video" className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    role="radio"
                    disabled={rendering}
                    aria-checked={aspectRatio === "9:16"}
                    onClick={() => setAspectRatio("9:16")}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer disabled:opacity-60 ${
                      aspectRatio === "9:16"
                        ? "border-[#2563EB] bg-[#EFF6FF]/60"
                        : "border-[#E5E7EB] bg-white hover:border-[#D1D5DB]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#111827]">{vm.vertical}</span>
                      <span className="w-3.5 h-6 border border-current rounded-[2px] text-[#4B5563]" aria-hidden="true" />
                    </div>
                    <p className="mt-1 text-[11px] leading-4 text-[#4B5563]">{vm.verticalDesc}</p>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    disabled={rendering}
                    aria-checked={aspectRatio === "16:9"}
                    onClick={() => setAspectRatio("16:9")}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer disabled:opacity-60 ${
                      aspectRatio === "16:9"
                        ? "border-[#2563EB] bg-[#EFF6FF]/60"
                        : "border-[#E5E7EB] bg-white hover:border-[#D1D5DB]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#111827]">{vm.landscape}</span>
                      <span className="w-6 h-3.5 border border-current rounded-[2px] text-[#4B5563]" aria-hidden="true" />
                    </div>
                    <p className="mt-1 text-[11px] leading-4 text-[#4B5563]">{vm.landscapeDesc}</p>
                  </button>
                </div>

                {aspectRatio === "16:9" ? (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-[#4B5563]">{vm.resolution}</span>
                    <div className="inline-flex rounded-md border border-[#E5E7EB] bg-[#F8F9FA] overflow-hidden">
                      {(["720p", "1080p"] as const).map((res) => (
                        <button
                          key={res}
                          type="button"
                          disabled={rendering}
                          onClick={() => setLandscapeResolution(res)}
                          className={`px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                            landscapeResolution === res
                              ? "bg-[#111827] text-white"
                              : "text-[#4B5563] hover:text-[#111827]"
                          }`}
                        >
                          {res === "720p" ? "1280×720" : "1920×1080"}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="font-mono text-[10.5px] text-[#6B7280] pt-0.5">
                    1080×1920 · Zoom ketat per-pin dengan sorotan cincin kobalt &amp; teks terikat 2-pass.
                  </p>
                )}
              </div>

              <div className="border-t border-[#E5E7EB] pt-4 space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <p className="text-xs font-medium text-[#111827]">{vm.includeVoice}</p>
                    <p className="text-[11px] text-[#6B7280]">{vm.includeVoiceDesc}</p>
                  </div>
                  <input
                    type="checkbox"
                    disabled={rendering}
                    checked={includeVoice}
                    onChange={(e) => setIncludeVoice(e.target.checked)}
                    className="h-4 w-4 accent-[#2563EB] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <p className="text-xs font-medium text-[#111827]">{vm.includeCaptions}</p>
                    <p className="text-[11px] text-[#6B7280]">{vm.includeCaptionsDesc}</p>
                  </div>
                  <input
                    type="checkbox"
                    disabled={rendering}
                    checked={includeCaptions}
                    onChange={(e) => setIncludeCaptions(e.target.checked)}
                    className="h-4 w-4 accent-[#2563EB] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <p className="text-xs font-medium text-[#111827]">{vm.cornerMark}</p>
                    <p className="text-[11px] text-[#6B7280]">
                      Label kaki halus pada pojok kanan bawah video
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    disabled={rendering}
                    checked={showCornerMark}
                    onChange={(e) => setShowCornerMark(e.target.checked)}
                    className="h-4 w-4 accent-[#2563EB] cursor-pointer"
                  />
                </label>

                {showCornerMark ? (
                  <input
                    type="text"
                    maxLength={48}
                    disabled={rendering}
                    value={customCornerLabel}
                    onChange={(e) => setCustomCornerLabel(e.target.value)}
                    placeholder="mis. Skema · UKIT · Biologi Kelas 10"
                    className="w-full h-8 rounded-md border border-[#E5E7EB] focus:border-[#2563EB] px-2.5 text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                  />
                ) : null}
              </div>

              {rendering || completedFileName ? (
                <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#111827] truncate">{progressLabel}</span>
                    <span className="font-mono text-[11px] text-[#4B5563] tabular-nums shrink-0">
                      {rendering ? `${progressPercent}% · ${elapsedSec}d` : "Selesai"}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-[#E5E7EB] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#2563EB] transition-[width] duration-200"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              ) : null}

              {errorMessage ? (
                <div role="alert" className="rounded-lg border border-[#DC2626]/35 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                  {errorMessage}
                </div>
              ) : null}

              <div className="pt-1 flex items-center justify-end gap-2">
                {rendering ? (
                  <button
                    type="button"
                    onClick={handleCancelRender}
                    className="rounded-lg border border-[#111827] bg-white hover:bg-[#F8F9FA] text-[#111827] text-xs font-medium px-4 py-2 cursor-pointer"
                  >
                    {vm.cancelExport}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onClose}
                      className="rounded-lg border border-[#E5E7EB] hover:border-[#111827] bg-white text-[#4B5563] hover:text-[#111827] text-xs font-medium px-4 py-2 cursor-pointer"
                    >
                      {vm.close}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleStartExport();
                      }}
                      className="rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium px-4 py-2 transition-colors cursor-pointer"
                    >
                      {completedFileName ? vm.exportAgain : vm.renderDownload}
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
