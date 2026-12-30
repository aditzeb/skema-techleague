import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLanguage } from "../../lib/i18n";
import { sanitizePlainTitle } from "../../lib/latexSanitizer";
import type { MobileSheetSnap } from "../../hooks/useMobileViewport";

interface MobileWorkspaceHeaderProps {
  readonly boardTitle: string;
  readonly isActiveBoard: boolean;
  readonly sheetSnap: MobileSheetSnap;
  readonly exportFeedback: string | null;
  readonly onOpenDrawer: () => void;
  readonly onSelectSheetSnap: (snap: MobileSheetSnap) => void;
  readonly onRenameTitle: (nextTitle: string) => void;
  readonly onOpenShareQr: () => void;
  readonly onExportVideo: () => void;
  readonly onExportWorksheet?: () => void;
  readonly onOpenExportSuite: () => void;
  readonly onOpenPreferences: () => void;
}

/**
 * Minimal 3-Slot Mobile Workspace Header (< 768px, 52px height, safe-area-inset-top aware):
 * - Left: Compact rounded Board Pill (`≡ Board Title ▾`) opening the slide-over drawer
 * - Center (active boards only): Compact `Board | Chat` segmented toggle
 * - Right: Single overflow action button (`⋯`) opening a crisp bottom action sheet
 */
export function MobileWorkspaceHeader({
  boardTitle,
  isActiveBoard,
  sheetSnap,
  exportFeedback,
  onOpenDrawer,
  onSelectSheetSnap,
  onRenameTitle,
  onOpenShareQr,
  onExportVideo,
  onExportWorksheet,
  onOpenExportSuite,
  onOpenPreferences,
}: MobileWorkspaceHeaderProps) {
  const reducedMotion = useReducedMotion();
  const { t } = useLanguage();
  const mob = t.workspace.mobile;
  const [actionSheetOpen, setActionSheetOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [titleDraft, setTitleDraft] = useState(boardTitle);

  useEffect(() => {
    if (!renaming) {
      setTitleDraft(boardTitle);
    }
  }, [boardTitle, renaming]);

  useEffect(() => {
    if (!actionSheetOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActionSheetOpen(false);
    };
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, [actionSheetOpen]);

  const commitRename = () => {
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== boardTitle) {
      onRenameTitle(trimmed);
    } else {
      setTitleDraft(boardTitle);
    }
    setRenaming(false);
  };

  const isChatFocused = sheetSnap === "full";

  return (
    <>
      <header
        data-mobile-workspace-header="true"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
        className="w-full bg-white border-b border-[#E5E7EB] shrink-0 z-30"
      >
        <div className="h-[52px] px-3 flex items-center justify-between gap-2">
          {/* Left Slot: Compact Board Pill (`≡ Board Title ▾`) */}
          {renaming ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitRename();
              }}
              className="flex-1 min-w-0 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                autoFocus
                aria-label={mob.renameBoard}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setTitleDraft(boardTitle);
                    setRenaming(false);
                  }
                }}
                className="w-full h-9 rounded-full bg-[#F8F9FA] border border-[#2563EB] px-3 text-[13px] font-semibold text-[#111827] focus:outline-none"
                style={{ fontFamily: "var(--font-display)" }}
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={onOpenDrawer}
              aria-label={mob.openDrawer}
              data-mobile-drawer-trigger="true"
              className={`h-9 rounded-full border border-[#E5E7EB] bg-[#FAF9F6] active:bg-[#F3F4F6] px-2.5 flex items-center gap-1.5 min-w-0 transition-colors cursor-pointer ${
                isActiveBoard ? "flex-1 max-w-[52%]" : "max-w-[78%]"
              }`}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                className="text-[#111827] shrink-0"
              >
                <path
                  d="M2.5 4.25H13.5M2.5 8H13.5M2.5 11.75H13.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <span
                className="text-[13px] font-semibold text-[#111827] truncate"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {sanitizePlainTitle(boardTitle) || boardTitle}
              </span>
              <svg
                width="11"
                height="11"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
                className="text-[#6B7280] shrink-0"
              >
                <path
                  d="M3 4.75L6 7.75L9 4.75"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}

          {/* Center Slot: Compact Board | Chat Segmented Pill (Active Boards Only) */}
          {isActiveBoard && !renaming ? (
            <div
              role="tablist"
              aria-label="Workspace view"
              data-mobile-view-toggle="true"
              className="inline-flex items-center rounded-full bg-[#F3F4F6] border border-[#E5E7EB] p-0.5 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!isChatFocused}
                onClick={() => onSelectSheetSnap("collapsed")}
                className={`h-7 px-2.5 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  !isChatFocused
                    ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]"
                    : "text-[#6B7280]"
                }`}
              >
                {mob.boardTab}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isChatFocused}
                onClick={() => onSelectSheetSnap("full")}
                className={`h-7 px-2.5 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isChatFocused
                    ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]"
                    : "text-[#6B7280]"
                }`}
              >
                {mob.chatTab}
              </button>
            </div>
          ) : null}

          {/* Right Slot: Single Overflow Action Button (`⋯`) */}
          <button
            type="button"
            onClick={() => setActionSheetOpen(true)}
            aria-label={mob.moreActions}
            aria-expanded={actionSheetOpen}
            aria-haspopup="dialog"
            data-mobile-overflow-trigger="true"
            className="w-9 h-9 rounded-full border border-[#E5E7EB] bg-white active:bg-[#F3F4F6] text-[#111827] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="3.5" cy="8" r="1.2" fill="currentColor" />
              <circle cx="8" cy="8" r="1.2" fill="currentColor" />
              <circle cx="12.5" cy="8" r="1.2" fill="currentColor" />
            </svg>
          </button>
        </div>

        {exportFeedback ? (
          <div className="px-3 py-1 bg-[#EFF6FF] border-t border-[#2563EB]/20 text-[11px] font-medium text-[#2563EB] text-center">
            {exportFeedback}
          </div>
        ) : null}
      </header>

      {/* Native-Feeling Bottom Action Sheet for Overflow Actions */}
      <AnimatePresence>
        {actionSheetOpen ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={mob.actionsTitle}
            data-mobile-action-sheet="true"
            className="fixed inset-0 z-50 flex flex-col justify-end"
          >
            <motion.button
              type="button"
              aria-label={mob.closeMenu}
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reducedMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setActionSheetOpen(false)}
              className="absolute inset-0 bg-[#111827]/35"
            />

            <motion.div
              initial={reducedMotion ? false : { y: "100%" }}
              animate={{ y: 0 }}
              exit={reducedMotion ? undefined : { y: "100%" }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              style={{
                paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)",
              }}
              className="relative z-10 w-full rounded-t-2xl bg-white border-t border-[#E5E7EB] shadow-[0_-12px_32px_rgba(17,24,39,0.14)] overflow-hidden"
            >
              <div className="pt-2.5 pb-2 flex justify-center">
                <span className="w-9 h-1 rounded-full bg-[#D1D5DB]" aria-hidden="true" />
              </div>

              <div className="px-4 pb-2.5 border-b border-[#E5E7EB] flex items-center justify-between">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                    {mob.actionsTitle}
                  </p>
                  <p className="text-sm font-semibold text-[#111827] truncate mt-0.5">
                    {boardTitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActionSheetOpen(false)}
                  aria-label={mob.closeMenu}
                  className="w-8 h-8 rounded-full bg-[#F3F4F6] text-[#4B5563] flex items-center justify-center cursor-pointer"
                >
                  <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path
                      d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>

              <div className="p-2 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setActionSheetOpen(false);
                    onOpenShareQr();
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl active:bg-[#EFF6FF] flex items-center justify-between gap-3 text-left text-[13.5px] font-medium text-[#111827] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-3">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="text-[#2563EB]">
                      <rect x="2" y="2" width="4.5" height="4.5" stroke="currentColor" strokeWidth="1.4" />
                      <rect x="9.5" y="2" width="4.5" height="4.5" stroke="currentColor" strokeWidth="1.4" />
                      <rect x="2" y="9.5" width="4.5" height="4.5" stroke="currentColor" strokeWidth="1.4" />
                      <path d="M9.5 9.5H11.5V11.5M13.5 9.5V13.5H9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" />
                    </svg>
                    <span>{t.workspace.shareQr}</span>
                  </span>
                  <span className="font-mono text-[10.5px] text-[#6B7280]">QR</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActionSheetOpen(false);
                    onExportVideo();
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl active:bg-[#EFF6FF] flex items-center justify-between gap-3 text-left text-[13.5px] font-medium text-[#111827] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-3">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="text-[#2563EB]">
                      <rect x="2" y="3.25" width="9.5" height="9.5" rx="1.5" stroke="currentColor" strokeWidth="1.45" />
                      <path d="M11.5 6.5L14.25 4.75V11.25L11.5 9.5" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" />
                    </svg>
                    <span>{t.workspace.exportVideoMp4}</span>
                  </span>
                  <span className="font-mono text-[10.5px] text-[#2563EB]">16:9 / 9:16</span>
                </button>

                {onExportWorksheet ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActionSheetOpen(false);
                      onExportWorksheet();
                    }}
                    className="w-full min-h-[48px] px-3 rounded-xl active:bg-[#EFF6FF] flex items-center justify-between gap-3 text-left text-[13.5px] font-medium text-[#111827] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-3">
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="text-[#2563EB]">
                        <path d="M4 2.5H9.5L12.5 5.5V13.5H4V2.5Z" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" />
                        <path d="M9.5 2.5V5.5H12.5M6 8.5H10.5M6 11H9" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
                      </svg>
                      <span>{t.worksheetPdf.menuLabel}</span>
                    </span>
                    <span className="font-mono text-[10.5px] text-[#2563EB]">A4 PDF</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => {
                    setActionSheetOpen(false);
                    onOpenExportSuite();
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl active:bg-[#F8F9FA] flex items-center justify-between gap-3 text-left text-[13.5px] font-medium text-[#111827] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-3">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="text-[#4B5563]">
                      <path
                        d="M8 2.5V10M8 10L5.25 7.25M8 10L10.75 7.25M3 11.5V12.5C3 13.05 3.45 13.5 4 13.5H12C12.55 13.5 13 13.05 13 12.5V11.5"
                        stroke="currentColor"
                        strokeWidth="1.45"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>{mob.exportPngSvgMd}</span>
                  </span>
                  <span className="font-mono text-[10.5px] text-[#6B7280]">PNG / SVG / MD</span>
                </button>

                <Link
                  to="/remote"
                  onClick={() => setActionSheetOpen(false)}
                  className="w-full min-h-[48px] px-3 rounded-xl active:bg-[#F8F9FA] flex items-center justify-between gap-3 text-left text-[13.5px] font-medium text-[#111827]"
                >
                  <span className="inline-flex items-center gap-3">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="text-[#4B5563]">
                      <rect x="1.75" y="2.5" width="12.5" height="8.5" rx="1.2" stroke="currentColor" strokeWidth="1.45" />
                      <path d="M5.5 13.5H10.5M8 11V13.5" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
                    </svg>
                    <span>{mob.pairSmartboard}</span>
                  </span>
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="text-[#9CA3AF]">
                    <path d="M6 4L10 8L6 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>

                <div className="my-1 border-t border-[#E5E7EB]" />

                <button
                  type="button"
                  onClick={() => {
                    setActionSheetOpen(false);
                    setTitleDraft(boardTitle);
                    setRenaming(true);
                  }}
                  className="w-full min-h-[46px] px-3 rounded-xl active:bg-[#F8F9FA] flex items-center gap-3 text-left text-[13.5px] text-[#374151] cursor-pointer"
                >
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="text-[#6B7280]">
                    <path
                      d="M11 2.5L13.5 5L5.5 13H3V10.5L11 2.5Z"
                      stroke="currentColor"
                      strokeWidth="1.45"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>{mob.renameBoard}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActionSheetOpen(false);
                    onOpenPreferences();
                  }}
                  className="w-full min-h-[46px] px-3 rounded-xl active:bg-[#F8F9FA] flex items-center gap-3 text-left text-[13.5px] text-[#374151] cursor-pointer"
                >
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="text-[#6B7280]">
                    <circle cx="8" cy="8" r="2.25" stroke="currentColor" strokeWidth="1.45" />
                    <path
                      d="M8 1.75V3.25M8 12.75V14.25M1.75 8H3.25M12.75 8H14.25"
                      stroke="currentColor"
                      strokeWidth="1.45"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>{mob.boardSettings}</span>
                </button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
