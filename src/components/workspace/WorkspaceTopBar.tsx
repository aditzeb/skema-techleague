import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ModeIcon } from "../shared/ModeIcon";
import { useLanguage } from "../../lib/i18n";
import { sanitizePlainTitle } from "../../lib/latexSanitizer";
import type { SkemaTemplateId } from "../../types/skema";

interface WorkspaceTopBarProps {
  readonly boardId: string;
  readonly boardTitle: string;
  readonly templateId?: SkemaTemplateId;
  readonly modeLabel: string;
  readonly isAuthenticated: boolean;
  readonly isJudgeMode?: boolean;
  readonly isDraft: boolean;
  readonly saveState: "saved" | "dirty" | "saving" | "error";
  readonly rightPanelOpen: boolean;
  readonly smartboardTouchMode: boolean;
  readonly exportFeedback: string | null;
  readonly onRenameTitle: (nextTitle: string) => void;
  readonly onExportVideo: () => void;
  readonly onExportWorksheet?: () => void;
  readonly onExportPng: () => void;
  readonly onExportSvg: () => void;
  readonly onCopyMermaid: () => void;
  readonly onExportMarkdown: () => void;
  readonly onOpenExportSuite: () => void;
  readonly onOpenShareQr: () => void;
  readonly onSendToSmartboard: () => void;
  readonly onToggleSmartboardTouchMode: () => void;
  readonly onToggleRightPanel: () => void;
}

export function WorkspaceTopBar({
  boardId: _boardId,
  boardTitle,
  templateId,
  modeLabel,
  isAuthenticated,
  isJudgeMode,
  isDraft,
  saveState,
  rightPanelOpen,
  smartboardTouchMode,
  exportFeedback,
  onRenameTitle,
  onExportVideo,
  onExportWorksheet,
  onExportPng,
  onExportSvg,
  onCopyMermaid,
  onExportMarkdown,
  onOpenExportSuite,
  onOpenShareQr,
  onSendToSmartboard,
  onToggleSmartboardTouchMode,
  onToggleRightPanel,
}: WorkspaceTopBarProps) {
  const reducedMotion = useReducedMotion();
  const { t } = useLanguage();
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(boardTitle);
  const [exportOpen, setExportOpen] = useState(false);

  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!editingTitle) {
      setTitleDraft(boardTitle);
    }
  }, [boardTitle, editingTitle]);

  useEffect(() => {
    if (!exportOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setExportOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExportOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [exportOpen]);

  const displayTitle = sanitizePlainTitle(boardTitle) || boardTitle;

  const commitRename = () => {
    const trimmed = sanitizePlainTitle(titleDraft);
    if (trimmed && trimmed !== boardTitle) {
      onRenameTitle(trimmed);
    } else {
      setTitleDraft(displayTitle);
    }
    setEditingTitle(false);
  };

  return (
    <header className="h-13 px-4 bg-white border-b border-[#E5E7EB] flex items-center justify-between gap-3 shrink-0 z-20">
      <div className="flex items-center gap-2.5 min-w-0">
        {editingTitle ? (
          <input
            type="text"
            value={titleDraft}
            onChange={(event) => setTitleDraft(event.target.value)}
            autoFocus
            aria-label="Judul papan"
            onBlur={commitRename}
            onKeyDown={(event) => {
              if (event.key === "Enter") commitRename();
              else if (event.key === "Escape") {
                setTitleDraft(boardTitle);
                setEditingTitle(false);
              }
            }}
            className="text-sm font-semibold text-[#111827] bg-[#F8F9FA] border border-[#2563EB] rounded-md px-2 py-0.5 focus:outline-none min-w-[160px] max-w-[320px]"
            style={{ fontFamily: "var(--font-display)" }}
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setTitleDraft(boardTitle);
              setEditingTitle(true);
            }}
            title="Klik untuk mengganti judul papan"
            className="group inline-flex items-center gap-1.5 min-w-0 rounded-md px-1.5 py-1 -ml-1.5 hover:bg-[#F8F9FA] transition-colors cursor-pointer"
          >
            <h1
              className="text-sm font-semibold text-[#111827] truncate max-w-[220px] sm:max-w-[320px]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {displayTitle}
            </h1>
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="text-[#9CA3AF] opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
            >
              <path d="M11 2.5L13.5 5L5.5 13H3V10.5L11 2.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
          </button>
        )}

        <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#F3F4F6] text-[11px] font-medium text-[#4B5563] shrink-0">
          {templateId ? <ModeIcon mode={templateId} size={12} className="text-[#2563EB] shrink-0" /> : null}
          <span>{modeLabel}</span>
        </span>

        {isJudgeMode ? (
          <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded-md border border-[#2563EB]/30 bg-[#EFF6FF] font-mono text-[10px] font-semibold text-[#2563EB] shrink-0">
            MODE JURI
          </span>
        ) : null}

        <div className="hidden md:flex items-center shrink-0">
          {!isAuthenticated ? (
            <Link
              to="/masuk?stay=1"
              className="inline-flex items-center gap-1 text-[11.5px] text-[#6B7280] hover:text-[#2563EB] transition-colors"
            >
              <span>{t.workspace.signInToSave}</span>
            </Link>
          ) : isDraft ? (
            <span className="text-[11.5px] text-[#9CA3AF]">{t.workspace.draft}</span>
          ) : saveState === "saving" ? (
            <span className="text-[11.5px] text-[#6B7280]">{t.workspace.saving}</span>
          ) : saveState === "dirty" ? (
            <span className="text-[11.5px] text-[#6B7280]">{t.workspace.unsaved}</span>
          ) : (
            <span className="text-[11.5px] text-[#9CA3AF]">{t.workspace.saved}</span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {exportFeedback ? (
          <span className="hidden lg:inline text-[11.5px] font-medium text-[#2563EB] mr-1">
            {exportFeedback}
          </span>
        ) : null}

        <button
          type="button"
          onClick={onToggleSmartboardTouchMode}
          aria-pressed={smartboardTouchMode}
          title="Aktifkan Mode Sentuh Papan Pintar (dok bawah, laser, penutup label)"
          className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
            smartboardTouchMode
              ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
              : "border-[#E5E7EB] hover:border-[#D1D5DB] bg-white hover:bg-[#F8F9FA] text-[#4B5563] hover:text-[#111827]"
          }`}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="1.75" y="2.5" width="12.5" height="8.5" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
            <path d="M5.5 13.5H10.5M8 11V13.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <span className="whitespace-nowrap">{t.workspace.touchMode}</span>
        </button>

        <button
          type="button"
          onClick={onSendToSmartboard}
          title="Kirim papan ke layar Smartboard (/screen) melalui Gerbang Otorisasi HITL #2"
          className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] hover:border-[#111827] bg-white text-xs font-medium text-[#111827] transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>{t.workspace.sendSmartboard}</span>
        </button>

        <div ref={exportMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setExportOpen((prev) => !prev)}
            aria-expanded={exportOpen}
            aria-haspopup="menu"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] hover:border-[#D1D5DB] bg-white hover:bg-[#F8F9FA] text-xs font-medium text-[#111827] transition-colors cursor-pointer whitespace-nowrap"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M8 2.5V10M8 10L5.25 7.25M8 10L10.75 7.25M3 11.5V12.5C3 13.05 3.45 13.5 4 13.5H12C12.55 13.5 13 13.05 13 12.5V11.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>{t.workspace.exportBtn}</span>
          </button>

          <AnimatePresence>
            {exportOpen ? (
              <motion.div
                role="menu"
                initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: 4 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 mt-1.5 w-64 rounded-lg bg-white border border-[#E5E7EB] shadow-[0_8px_24px_rgba(17,24,39,0.08)] py-1.5 z-40"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportOpen(false);
                    onExportVideo();
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-[#111827] hover:bg-[#EFF6FF] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span>{t.workspace.exportVideoMp4}</span>
                  <span className="font-mono text-[10px] text-[#2563EB] shrink-0">9:16 / 16:9</span>
                </button>
                {onExportWorksheet ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportOpen(false);
                      onExportWorksheet();
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-medium text-[#111827] hover:bg-[#EFF6FF] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span>{t.worksheetPdf.menuLabel}</span>
                    <span className="font-mono text-[10px] text-[#2563EB] shrink-0">A4 PDF</span>
                  </button>
                ) : null}
                <div className="my-1 border-t border-[#E5E7EB]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportOpen(false);
                    onExportPng();
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#111827] hover:bg-[#F8F9FA] flex items-center justify-between cursor-pointer"
                >
                  <span>{t.workspace.downloadPng}</span>
                  <span className="font-mono text-[10px] text-[#6B7280]">2x</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportOpen(false);
                    onExportSvg();
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#111827] hover:bg-[#F8F9FA] flex items-center justify-between cursor-pointer"
                >
                  <span>{t.workspace.downloadSvg}</span>
                  <span className="font-mono text-[10px] text-[#6B7280]">Vektor</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportOpen(false);
                    onCopyMermaid();
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#111827] hover:bg-[#F8F9FA] flex items-center justify-between cursor-pointer"
                >
                  <span>{t.workspace.copyMermaid}</span>
                  <span className="font-mono text-[10px] text-[#6B7280]">.mmd</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportOpen(false);
                    onExportMarkdown();
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#111827] hover:bg-[#F8F9FA] flex items-center justify-between cursor-pointer"
                >
                  <span>{t.workspace.downloadMarkdown}</span>
                  <span className="font-mono text-[10px] text-[#6B7280]">.md</span>
                </button>
                <div className="my-1 border-t border-[#E5E7EB]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportOpen(false);
                    onOpenExportSuite();
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-[#2563EB] hover:bg-[#F8F9FA] cursor-pointer"
                >
                  {t.workspace.exportSuite}
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <button
          type="button"
          onClick={() => {
            setExportOpen(false);
            onOpenShareQr();
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] hover:border-[#2563EB] bg-white hover:bg-[#EFF6FF] text-xs font-medium text-[#111827] hover:text-[#2563EB] transition-colors cursor-pointer whitespace-nowrap"
        >
          <svg width="13.5" height="13.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="4.5" height="4.5" stroke="currentColor" strokeWidth="1.4" />
            <rect x="9.5" y="2" width="4.5" height="4.5" stroke="currentColor" strokeWidth="1.4" />
            <rect x="2" y="9.5" width="4.5" height="4.5" stroke="currentColor" strokeWidth="1.4" />
            <path d="M9.5 9.5H11.5V11.5M13.5 9.5V13.5H9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" />
          </svg>
          <span>{t.workspace.shareQr}</span>
        </button>

        <button
          type="button"
          onClick={onToggleRightPanel}
          title={rightPanelOpen ? "Sembunyikan panel agen" : "Tampilkan panel agen"}
          aria-label={rightPanelOpen ? "Sembunyikan panel agen" : "Tampilkan panel agen"}
          aria-pressed={rightPanelOpen}
          className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
            rightPanelOpen
              ? "border-[#E5E7EB] bg-[#F8F9FA] text-[#111827] hover:border-[#D1D5DB]"
              : "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
          }`}
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2" y="2.5" width="12" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10.25 2.5V13.5" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>
      </div>
    </header>
  );
}
