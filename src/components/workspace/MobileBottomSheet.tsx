import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "framer-motion";
import type { NarrationEntry } from "../../lib/dsl/schema";
import type { CanvasDockTool } from "./CanvasFloatingDock";
import type { SelectedCanvasTarget } from "./RightNarrationPanel";
import type { MobileSheetSnap } from "../../hooks/useMobileViewport";
import { useLanguage } from "../../lib/i18n";
import { recoverBrokenLatexEscapes } from "../../lib/latexSanitizer";
import { formatReadableMath } from "../../features/canvas/mathSvg";

interface MobileBottomSheetProps {
  readonly snap: MobileSheetSnap;
  readonly onChangeSnap: (next: MobileSheetSnap) => void;
  readonly activeTool: CanvasDockTool;
  readonly isBusyDrawing: boolean;
  readonly isPaused: boolean;
  readonly speakingNarrationId: string | null;
  readonly activeNarration: NarrationEntry | null;
  readonly selectedTargets: readonly SelectedCanvasTarget[];
  readonly freehandStrokeCount: number;
  readonly turnCount: number;
  readonly onSelectTool: (tool: CanvasDockTool) => void;
  readonly onFitBoard: () => void;
  readonly onStopDrawing: () => void;
  readonly onPauseResume: () => void;
  readonly onOpenAskComposer: () => void;
  readonly onStartVoicePrompt: () => void;
  readonly onClearSelection: () => void;
  readonly onQuickSelectionAction: (kind: "explain" | "analogy") => void;
  readonly threadAndComposer: ReactNode;
}

function stripRichSyntax(raw: string): string {
  const recovered = recoverBrokenLatexEscapes(raw);
  return recovered
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\$([^$]+)\$/g, (_m, inner: string) => formatReadableMath(inner))
    .replace(/\\\(([\s\S]+?)\\\)/g, (_m, inner: string) => formatReadableMath(inner))
    .replace(/\\(?:times|frac|cdot|div)/g, (tok) => formatReadableMath(tok))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Full-Bleed Mobile Canvas Overlay + 3-Snap Draggable Bottom Sheet (< 768px only):
 * - State A (`collapsed` — Canvas Focus): Live frosted-white 2-line subtitle strip,
 *   docked one-thumb Selection Action Bar (when node/pin tapped), 44px touch bottom dock
 *   (Select | Pan | Write | Fit + Stop/Pause or Ask/Mic), and bottom 36x4px swipe-up handle.
 * - State B (`peek` — ~45% height): Top 55% live interactive whiteboard stays visible while
 *   bottom 45% shows scrollable thread + anchor pills + composer.
 * - State C (`full` — ~92% height): Full conversational walkthrough reading & asking view.
 */
export function MobileBottomSheet({
  snap,
  onChangeSnap,
  activeTool,
  isBusyDrawing,
  isPaused,
  speakingNarrationId,
  activeNarration,
  selectedTargets,
  freehandStrokeCount,
  turnCount,
  onSelectTool,
  onFitBoard,
  onStopDrawing,
  onPauseResume,
  onOpenAskComposer,
  onStartVoicePrompt,
  onClearSelection,
  onQuickSelectionAction,
  threadAndComposer,
}: MobileBottomSheetProps) {
  const reducedMotion = useReducedMotion();
  const { t } = useLanguage();
  const dock = t.workspace.canvasDock;
  const mob = t.workspace.mobile;
  const qc = t.workspace.quickChips;

  const isActiveSpeakingOrDrawing = isBusyDrawing || Boolean(speakingNarrationId);
  const hasSelection = selectedTargets.length > 0 || freehandStrokeCount > 0;

  const selectionLabel = useMemo(() => {
    if (selectedTargets.length === 1) return selectedTargets[0].label;
    if (selectedTargets.length > 1) return `${selectedTargets.length} dipilih`;
    if (freehandStrokeCount > 0) return `Coretan (${freehandStrokeCount})`;
    return "";
  }, [selectedTargets, freehandStrokeCount]);

  // Subtle progressive word-highlight ticker while active narration is speaking in Canvas Focus
  const subtitleWords = useMemo(() => {
    if (!activeNarration?.text) return [];
    return stripRichSyntax(activeNarration.text).split(/\s+/).filter(Boolean);
  }, [activeNarration?.text]);

  const [highlightWordIdx, setHighlightWordIdx] = useState<number>(-1);
  useEffect(() => {
    if (!speakingNarrationId || isPaused || subtitleWords.length === 0) {
      setHighlightWordIdx(-1);
      return;
    }
    setHighlightWordIdx(0);
    const msPerWord = Math.max(220, Math.min(420, Math.round(60000 / 160)));
    const timer = window.setInterval(() => {
      setHighlightWordIdx((prev) =>
        prev < subtitleWords.length - 1 ? prev + 1 : prev
      );
    }, msPerWord);
    return () => window.clearInterval(timer);
  }, [speakingNarrationId, isPaused, activeNarration?.id, subtitleWords.length]);

  // Touch swipe-up tracking on the collapsed bottom pull handle
  const pullTouchStartYRef = useRef<number | null>(null);

  const handleSheetDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    const dy = info.offset.y;
    const vy = info.velocity.y;
    if (snap === "peek") {
      if (dy < -55 || vy < -320) {
        onChangeSnap("full");
      } else if (dy > 55 || vy > 320) {
        onChangeSnap("collapsed");
      }
    } else if (snap === "full") {
      if (dy > 160 || vy > 650) {
        onChangeSnap("collapsed");
      } else if (dy > 55 || vy > 260) {
        onChangeSnap("peek");
      }
    }
  };

  const showSubtitleStrip =
    snap === "collapsed" &&
    !hasSelection &&
    subtitleWords.length > 0 &&
    (isActiveSpeakingOrDrawing || Boolean(activeNarration));

  return (
    <>
      {/* STATE A: CANVAS FOCUS (Sheet Collapsed) */}
      {snap === "collapsed" ? (
        <div
          data-mobile-canvas-focus="true"
          style={{
            paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 6px)",
          }}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-25 flex flex-col items-center gap-2 px-3"
        >
          {/* Docked One-Thumb Selection Action Bar (when user taps a node/pin or circles photo) */}
          <AnimatePresence>
            {hasSelection ? (
              <motion.div
                key="mobile-selection-bar"
                data-mobile-selection-bar="true"
                initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: 10 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto w-full max-w-md rounded-2xl bg-white/95 backdrop-blur-[10px] border border-[#2563EB]/35 shadow-[0_8px_24px_rgba(17,24,39,0.12)] p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#2563EB] shrink-0">
                      {t.workspace.selectedLabel}:
                    </span>
                    <span className="text-xs font-semibold text-[#111827] truncate">
                      {selectionLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onClearSelection}
                    aria-label="Clear selection"
                    className="w-7 h-7 rounded-full bg-[#F3F4F6] text-[#4B5563] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                      <path
                        d="M3 3L9 9M9 3L3 9"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onQuickSelectionAction("explain")}
                    className="h-8 px-2.5 rounded-full bg-[#2563EB] active:bg-[#1D4ED8] text-white text-[11.5px] font-medium whitespace-nowrap cursor-pointer"
                  >
                    {qc.explainThis}
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickSelectionAction("analogy")}
                    className="h-8 px-2.5 rounded-full border border-[#E5E7EB] bg-white active:bg-[#EFF6FF] text-[#111827] text-[11.5px] font-medium whitespace-nowrap cursor-pointer"
                  >
                    {qc.analogy}
                  </button>
                  <button
                    type="button"
                    onClick={onStartVoicePrompt}
                    className="h-8 px-2.5 rounded-full border border-[#2563EB]/40 bg-[#EFF6FF] active:bg-[#DBEAFE] text-[#2563EB] text-[11.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <rect x="5.75" y="2" width="4.5" height="7.5" rx="2.25" stroke="currentColor" strokeWidth="1.5" />
                      <path d="M3.5 7.75C3.5 10.24 5.51 12.25 8 12.25C10.49 12.25 12.5 10.24 12.5 7.75M8 12.25V14.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                    <span>{mob.askViaMic}</span>
                  </button>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Floating Frosted-White Live Subtitle Strip (2 lines, subtle word-highlight progress) */}
          <AnimatePresence>
            {showSubtitleStrip ? (
              <motion.button
                key="mobile-live-subtitle"
                type="button"
                data-mobile-subtitle-strip="true"
                onClick={() => onChangeSnap("peek")}
                aria-label={mob.tapSubtitleToPeek}
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto w-full max-w-md text-left rounded-2xl bg-white/88 backdrop-blur-[10px] border border-[#E5E7EB] shadow-[0_4px_16px_rgba(17,24,39,0.08)] px-3.5 py-2.5 flex items-start gap-2.5 cursor-pointer"
              >
                {speakingNarrationId && !isPaused ? (
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 14 14"
                    fill="none"
                    aria-hidden="true"
                    className="text-[#2563EB] shrink-0 mt-0.5"
                  >
                    <rect x="2" y="4" width="2" height="8" rx="1" fill="currentColor" className="skema-speaking-bar" style={{ animationDelay: "0ms" }} />
                    <rect x="6" y="2" width="2" height="10" rx="1" fill="currentColor" className="skema-speaking-bar" style={{ animationDelay: "180ms" }} />
                    <rect x="10" y="4.5" width="2" height="7.5" rx="1" fill="currentColor" className="skema-speaking-bar" style={{ animationDelay: "340ms" }} />
                  </svg>
                ) : null}
                <p className="text-[12.5px] leading-[1.45] text-[#374151] line-clamp-2 flex-1">
                  {subtitleWords.map((word, idx) => {
                    const activeWord =
                      highlightWordIdx >= 0 && idx <= highlightWordIdx;
                    return (
                      <span
                        key={`${idx}_${word}`}
                        className={
                          activeWord
                            ? "text-[#111827] font-medium transition-colors"
                            : "text-[#4B5563]"
                        }
                      >
                        {word}
                        {idx < subtitleWords.length - 1 ? " " : ""}
                      </span>
                    );
                  })}
                </p>
              </motion.button>
            ) : null}
          </AnimatePresence>

          {/* Compact 44px Touch Bottom Dock + Right Action (Stop/Pause or Ask/Mic) */}
          <div className="pointer-events-auto w-full max-w-md flex items-center justify-center gap-2">
            <div
              role="toolbar"
              aria-label="Mobile whiteboard tools"
              data-mobile-bottom-dock="true"
              className="inline-flex items-center rounded-full bg-white border border-[#E5E7EB] shadow-[0_4px_18px_rgba(17,24,39,0.10)] p-1 gap-0.5"
            >
              {/* Select (44px touch target) */}
              <button
                type="button"
                onClick={() => onSelectTool("selection")}
                aria-pressed={activeTool === "selection"}
                aria-label={dock.select}
                title={dock.select}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  activeTool === "selection"
                    ? "bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/35"
                    : "text-[#374151] active:bg-[#F3F4F6] border border-transparent"
                }`}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M3.25 2.5L13 7.8L8.25 9.1L6.25 13.75L3.25 2.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                </svg>
              </button>

              {/* Pan (44px touch target) */}
              <button
                type="button"
                onClick={() => onSelectTool("hand")}
                aria-pressed={activeTool === "hand"}
                aria-label={dock.pan}
                title={dock.pan}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  activeTool === "hand"
                    ? "bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/35"
                    : "text-[#374151] active:bg-[#F3F4F6] border border-transparent"
                }`}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M6.25 8.5V3.75C6.25 3.2 6.7 2.75 7.25 2.75C7.8 2.75 8.25 3.2 8.25 3.75V7.5M8.25 7.5V3.25C8.25 2.7 8.7 2.25 9.25 2.25C9.8 2.25 10.25 2.7 10.25 3.25V7.75M10.25 7.75V4.5C10.25 3.95 10.7 3.5 11.25 3.5C11.8 3.5 12.25 3.95 12.25 4.5V9.5C12.25 11.98 10.45 13.75 8 13.75C5.9 13.75 4.55 12.6 3.55 10.65L2.5 8.65C2.25 8.15 2.45 7.55 2.95 7.3C3.45 7.05 4.05 7.25 4.3 7.75L5.25 9.45" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              {/* Write / Circle to ask (44px touch target) */}
              <button
                type="button"
                onClick={() => onSelectTool("freedraw")}
                aria-pressed={activeTool === "freedraw"}
                aria-label={dock.write}
                title={dock.write}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  activeTool === "freedraw"
                    ? "bg-[#FEF2F2] text-[#DC2626] border border-[#DC2626]/35"
                    : "text-[#374151] active:bg-[#F3F4F6] border border-transparent"
                }`}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M11.25 2.5L13.5 4.75L5.75 12.5L2.75 13.25L3.5 10.25L11.25 2.5Z" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" />
                </svg>
              </button>

              <span className="h-5 w-px bg-[#E5E7EB] mx-0.5" aria-hidden="true" />

              {/* Fit (replaces wide - 100% + | Fit | ? bar on mobile) */}
              <button
                type="button"
                onClick={onFitBoard}
                aria-label={mob.fitBtn}
                title={mob.fitBtn}
                className="h-11 px-3 rounded-full text-xs font-medium text-[#374151] active:bg-[#F3F4F6] transition-colors cursor-pointer whitespace-nowrap"
              >
                {mob.fitBtn}
              </button>
            </div>

            {/* Right Action Cluster: Stop + Pause while active, Ask + Mic while idle */}
            {isActiveSpeakingOrDrawing ? (
              <div className="inline-flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onPauseResume}
                  aria-label={isPaused ? "Resume" : "Pause"}
                  className={`w-11 h-11 rounded-full border shadow-[0_4px_14px_rgba(17,24,39,0.10)] flex items-center justify-center transition-colors cursor-pointer ${
                    isPaused
                      ? "bg-[#EFF6FF] border-[#2563EB] text-[#2563EB]"
                      : "bg-white border-[#E5E7EB] text-[#111827]"
                  }`}
                >
                  {isPaused ? (
                    <svg width="13" height="13" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                      <path d="M3 2L10 6L3 10V2Z" fill="currentColor" />
                    </svg>
                  ) : (
                    <svg width="13" height="13" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                      <rect x="2.25" y="2" width="2.5" height="8" rx="0.6" fill="currentColor" />
                      <rect x="7.25" y="2" width="2.5" height="8" rx="0.6" fill="currentColor" />
                    </svg>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onStopDrawing}
                  aria-label="Stop drawing"
                  data-mobile-stop-btn="true"
                  className="w-11 h-11 rounded-full bg-[#111827] active:bg-[#1F2937] text-white shadow-[0_4px_14px_rgba(17,24,39,0.18)] flex items-center justify-center cursor-pointer"
                >
                  <svg width="13" height="13" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <rect x="2" y="2" width="8" height="8" rx="1.2" fill="currentColor" />
                  </svg>
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center rounded-full bg-[#2563EB] text-white shadow-[0_4px_16px_rgba(37,99,235,0.28)] overflow-hidden shrink-0">
                <button
                  type="button"
                  onClick={onOpenAskComposer}
                  data-mobile-ask-btn="true"
                  className="h-11 pl-3.5 pr-2.5 text-xs font-semibold active:bg-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {mob.askBtn}
                </button>
                <span className="h-5 w-px bg-white/25" aria-hidden="true" />
                <button
                  type="button"
                  onClick={onStartVoicePrompt}
                  aria-label={t.workspace.speakPrompt}
                  data-mobile-dock-mic-btn="true"
                  className="w-10 h-11 flex items-center justify-center active:bg-[#1D4ED8] transition-colors cursor-pointer"
                >
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <rect x="5.75" y="2" width="4.5" height="7.5" rx="2.25" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M3.5 7.75C3.5 10.24 5.51 12.25 8 12.25C10.49 12.25 12.5 10.24 12.5 7.75M8 12.25V14.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            )}
          </div>

          {/* Subtle 36px × 4px Bottom Swipe-Up Pull Handle */}
          <button
            type="button"
            data-mobile-pull-handle="true"
            aria-label={mob.swipeUpHint}
            onClick={() => onChangeSnap("peek")}
            onTouchStart={(e) => {
              pullTouchStartYRef.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={(e) => {
              const startY = pullTouchStartYRef.current;
              const endY = e.changedTouches[0]?.clientY ?? null;
              pullTouchStartYRef.current = null;
              if (startY !== null && endY !== null && startY - endY > 24) {
                onChangeSnap(startY - endY > 140 ? "full" : "peek");
              }
            }}
            className="pointer-events-auto w-28 h-5 flex items-center justify-center cursor-pointer"
          >
            <span className="w-9 h-1 rounded-full bg-[#94A3B8]/80" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* STATE B (Split Peek ~45%) & STATE C (Full Walkthrough ~92%) */}
      <AnimatePresence>
        {snap !== "collapsed" ? (
          <motion.section
            key="mobile-draggable-sheet"
            aria-label={t.workspace.walkthrough}
            data-mobile-sheet-snap={snap}
            initial={reducedMotion ? false : { y: "100%" }}
            animate={{
              y: 0,
              height: snap === "full" ? "92%" : "50%",
            }}
            exit={reducedMotion ? undefined : { y: "100%" }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 bottom-0 z-30 flex flex-col rounded-t-2xl bg-white border-t border-[#E5E7EB] shadow-[0_-10px_30px_rgba(17,24,39,0.12)] overflow-hidden"
          >
            {/* Draggable Top Handle Bar (drag up/down to snap across 3 states) */}
            <motion.div
              drag="y"
              dragDirectionLock
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={0.18}
              onDragEnd={handleSheetDragEnd}
              className="shrink-0 bg-white border-b border-[#E5E7EB] px-4 pt-2 pb-2 select-none touch-none"
            >
              <div className="flex justify-center pb-1.5">
                <button
                  type="button"
                  onClick={() => onChangeSnap(snap === "peek" ? "full" : "peek")}
                  aria-label={snap === "peek" ? mob.swipeUpHint : mob.swipeDownHint}
                  className="w-16 h-3 flex items-center justify-center cursor-pointer"
                >
                  <span className="w-9 h-1 rounded-full bg-[#CBD5E1]" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="text-xs font-semibold text-[#111827] truncate"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    {t.workspace.walkthrough}
                  </span>
                  {turnCount > 0 ? (
                    <span className="font-mono text-[10px] text-[#6B7280]">
                      · {turnCount}{" "}
                      {turnCount === 1 ? t.workspace.turnSingular : t.workspace.turnPlural}
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onChangeSnap(snap === "full" ? "peek" : "full")}
                    aria-label={snap === "full" ? mob.swipeDownHint : mob.swipeUpHint}
                    className="w-7 h-7 rounded-md text-[#6B7280] active:bg-[#F3F4F6] flex items-center justify-center cursor-pointer"
                  >
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      {snap === "full" ? (
                        <path d="M3.75 6.25L8 10.5L12.25 6.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      ) : (
                        <path d="M3.75 9.75L8 5.5L12.25 9.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      )}
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeSnap("collapsed")}
                    aria-label={mob.boardTab}
                    className="w-7 h-7 rounded-md text-[#6B7280] active:bg-[#F3F4F6] flex items-center justify-center cursor-pointer"
                  >
                    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                      <path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>
              </div>
            </motion.div>

            {/* Scrollable Walkthrough Thread + Docked Mobile Composer */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {threadAndComposer}
            </div>
          </motion.section>
        ) : null}
      </AnimatePresence>
    </>
  );
}
