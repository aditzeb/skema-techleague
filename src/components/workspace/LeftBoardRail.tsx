import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SkemaLogo } from "../shared/SkemaLogo";
import { ModeIcon } from "../shared/ModeIcon";
import { TEAM_UNIVERSITIES } from "../../data/team";
import type { CompetitionExampleMeta } from "../../data/competitionExamples";
import { useLanguage } from "../../lib/i18n";
import { isBoardEmpty, type StoredBoardRecord } from "../../lib/boards/boardStore";
import { SKEMA_TEMPLATES, type SkemaTemplateId } from "../../types/skema";

function formatRelativeTimeId(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return "Baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} hari lalu`;
  return new Date(ms).toLocaleDateString("id-ID", { month: "short", day: "numeric" });
}

interface LeftBoardRailProps {
  readonly collapsed: boolean;
  readonly onToggleCollapse: () => void;
  readonly onExpandDrawer: () => void;
  readonly boards: readonly StoredBoardRecord[];
  readonly judgeExamples: readonly CompetitionExampleMeta[];
  readonly activeBoardId: string;
  readonly activeBoardIsDraft: boolean;
  readonly activeTemplateId: SkemaTemplateId;
  readonly userDisplayName?: string | null;
  readonly userEmail?: string | null;
  readonly isAuthenticated: boolean;
  readonly isJudgeMode: boolean;
  readonly onSelectBoard: (boardId: string) => void;
  readonly onSelectJudgeExample: (example: CompetitionExampleMeta) => void;
  readonly onCreateBoard: () => void;
  readonly onTogglePinBoard: (boardId: string) => void;
  readonly onRenameBoard: (boardId: string, nextTitle: string) => void;
  readonly onDuplicateBoard: (boardId: string) => void;
  readonly onDeleteBoard: (boardId: string) => void;
  readonly onSelectTemplate: (templateId: SkemaTemplateId) => void;
  readonly onSignOut: () => void;
}

function SkemaMarkIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 56 56" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="48" height="48" rx="10" fill="#111827" />
      <path
        d="M38 16 H20 C17.79 16 16 17.79 16 20 V24 C16 26.21 17.79 28 20 28 H36 C38.21 28 40 29.79 40 32 V36 C40 38.21 38.21 40 36 40 H18"
        stroke="#F9FAFB"
        strokeWidth="3.2"
        strokeLinecap="square"
        strokeLinejoin="round"
      />
      <rect x="35" y="13" width="6" height="6" rx="1.5" fill="#2563EB" />
      <rect x="25" y="25" width="6" height="6" rx="1.5" fill="#F9FAFB" />
      <rect x="15" y="37" width="6" height="6" rx="1.5" fill="#F9FAFB" />
    </svg>
  );
}

export function LeftBoardRail({
  collapsed,
  onToggleCollapse,
  onExpandDrawer,
  boards,
  judgeExamples,
  activeBoardId,
  activeBoardIsDraft,
  activeTemplateId,
  userDisplayName,
  userEmail,
  isAuthenticated,
  isJudgeMode,
  onSelectBoard,
  onSelectJudgeExample,
  onCreateBoard,
  onTogglePinBoard,
  onRenameBoard,
  onDuplicateBoard,
  onDeleteBoard,
  onSelectTemplate,
  onSignOut,
}: LeftBoardRailProps) {
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const exampleIds = useMemo(() => new Set(judgeExamples.map((e) => e.id)), [judgeExamples]);

  const userBoards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return boards
      .filter((b) => !b.isDraft && !exampleIds.has(b.id) && !isBoardEmpty(b))
      .filter((b) => (!q ? true : b.title.toLowerCase().includes(q)));
  }, [boards, exampleIds, searchQuery]);

  if (collapsed) {
    return (
      <aside
        aria-label="Navigasi ruang kerja"
        className="skema-left-rail relative shrink-0 w-14 bg-[#F8F9FA] border-r border-[#E5E7EB] flex flex-col items-center py-3 gap-1.5 h-full z-40"
      >
        <Link to="/" title="Beranda Skema" aria-label="Beranda Skema" className="w-9 h-9 flex items-center justify-center rounded-md hover:bg-white">
          <SkemaMarkIcon />
        </Link>

        <button
          type="button"
          onClick={onToggleCollapse}
          title="Perluas bilah sisi"
          aria-label="Perluas bilah sisi"
          className="mt-1 w-9 h-9 rounded-md flex items-center justify-center text-[#4B5563] hover:text-[#111827] hover:bg-white border border-transparent hover:border-[#E5E7EB] cursor-pointer"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2" y="2.5" width="12" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M6 2.5V13.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M8.75 6.25L10.5 8L8.75 9.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <div className="w-6 h-px bg-[#E5E7EB] my-1" aria-hidden="true" />

        <button
          type="button"
          onClick={onCreateBoard}
          title={t.workspace.newBoard}
          aria-label={t.workspace.newBoard}
          className="w-9 h-9 rounded-md flex items-center justify-center text-[#111827] hover:text-white bg-white hover:bg-[#2563EB] border border-[#E5E7EB] hover:border-[#2563EB] cursor-pointer"
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 3.25V12.75M3.25 8H12.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>

        <button
          type="button"
          onClick={onExpandDrawer}
          title="3 Papan Contoh Juri"
          aria-label="Buka daftar papan contoh juri"
          className="w-9 h-9 rounded-md flex items-center justify-center text-[#2563EB] bg-[#EFF6FF] border border-[#2563EB]/30 cursor-pointer font-mono text-[10px] font-bold"
        >
          3×
        </button>

        <div className="mt-auto flex flex-col items-center gap-2 pt-2">
          {TEAM_UNIVERSITIES.map((uni) => (
            <img
              key={uni.id}
              src={uni.logoUrl}
              alt={`Logo Resmi ${uni.name}`}
              title={uni.name}
              className="w-6 h-6 object-contain"
            />
          ))}
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Navigasi ruang kerja"
      className="skema-left-rail relative shrink-0 w-[264px] bg-[#F8F9FA] border-r border-[#E5E7EB] flex flex-col h-full z-40"
    >
      {/* Header */}
      <div className="h-13 px-3.5 bg-white border-b border-[#E5E7EB] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Link to="/" aria-label="Beranda Skema" className="inline-flex items-center">
            <SkemaLogo variant="light" height={20} />
          </Link>
          <span className="font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.5 border border-[#2563EB]/35 bg-[#EFF6FF] text-[#2563EB]">
            Lomba
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          title="Ciutkan bilah sisi"
          aria-label="Ciutkan bilah sisi"
          className="w-7 h-7 rounded-md flex items-center justify-center text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2" y="2.5" width="12" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M6 2.5V13.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10.5 6.25L8.75 8L10.5 9.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {/* Tombol Papan Baru & Pencarian */}
      <div className="p-2.5 border-b border-[#E5E7EB] space-y-2 shrink-0">
        <button
          type="button"
          onClick={onCreateBoard}
          className="w-full h-8 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium px-3 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 3.25V12.75M3.25 8H12.75" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <span>{t.workspace.newBoard}</span>
        </button>

        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t.workspace.searchBoards}
          aria-label={t.workspace.searchBoards}
          className="w-full h-8 rounded-md bg-white border border-[#E5E7EB] focus:border-[#2563EB] px-2.5 text-xs text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
        />
      </div>

      {/* Daftar Papan: 3 Papan Contoh Juri + Papan Tersimpan */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2.5 space-y-4">
        {activeBoardIsDraft ? (
          <div className="px-2.5 py-2 rounded-md bg-white border border-[#2563EB]/60 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#111827] truncate">{t.workspace.newDraft}</span>
            <span className="font-mono text-[9.5px] uppercase text-[#6B7280] bg-[#F3F4F6] px-1.5 py-0.5 rounded">
              {t.workspace.unsaved}
            </span>
          </div>
        ) : null}

        {/* Seksi Khusus 3 Papan Contoh Siap Uji Juri */}
        <div className="space-y-1.5">
          <p className="px-2 font-mono text-[10px] uppercase tracking-wider font-semibold text-[#2563EB]">
            {t.workspace.judgeExamplesSection}
          </p>
          {judgeExamples.map((example) => {
            const isActive = !activeBoardIsDraft && activeBoardId === example.id;
            return (
              <button
                key={example.id}
                type="button"
                onClick={() => onSelectJudgeExample(example)}
                className={`w-full text-left px-2.5 py-2 rounded-md border transition-colors cursor-pointer ${
                  isActive
                    ? "bg-white border-[#2563EB]"
                    : "bg-white/60 border-[#E5E7EB] hover:bg-white hover:border-[#2563EB]/50"
                }`}
              >
                <p className="font-mono text-[9.5px] text-[#2563EB]">{example.badge}</p>
                <p className="mt-0.5 text-xs font-semibold text-[#111827] truncate">
                  {example.shortTitle}
                </p>
                <p className="mt-0.5 text-[10.5px] leading-4 text-[#4B5563] line-clamp-2">
                  {example.rubricHighlight}
                </p>
              </button>
            );
          })}
        </div>

        {/* Papan Buatan Pengguna */}
        {userBoards.length > 0 ? (
          <div className="space-y-1">
            <p className="px-2 font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
              {t.workspace.recentSection} ({userBoards.length})
            </p>
            {userBoards.map((board) => {
              const isActive = !activeBoardIsDraft && board.id === activeBoardId;
              const isRenaming = renamingId === board.id;
              return (
                <div
                  key={board.id}
                  className={`group rounded-md border transition-colors ${
                    isActive
                      ? "bg-white border-[#2563EB]/70"
                      : "border-transparent hover:bg-white hover:border-[#E5E7EB]"
                  }`}
                >
                  {isRenaming ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (renameDraft.trim()) onRenameBoard(board.id, renameDraft.trim());
                        setRenamingId(null);
                      }}
                      className="p-1.5"
                    >
                      <input
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        autoFocus
                        onBlur={() => {
                          if (renameDraft.trim()) onRenameBoard(board.id, renameDraft.trim());
                          setRenamingId(null);
                        }}
                        className="w-full rounded border border-[#2563EB] px-2 py-1 text-xs text-[#111827] bg-white focus:outline-none"
                      />
                    </form>
                  ) : (
                    <div className="px-2.5 py-2 flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectBoard(board.id)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <p className="text-xs font-medium text-[#111827] truncate">{board.title}</p>
                        <p className="mt-0.5 text-[10px] text-[#6B7280] flex items-center gap-1">
                          <ModeIcon mode={board.templateId} size={10} />
                          <span>
                            {formatRelativeTimeId(board.updatedAt)} ·{" "}
                            {Object.keys(board.graph.nodes).length} elemen
                          </span>
                        </p>
                      </button>

                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        <button
                          type="button"
                          title={board.pinned ? t.workspace.unpinBoard : t.workspace.pinBoard}
                          onClick={() => onTogglePinBoard(board.id)}
                          className="p-1 rounded text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer text-[10px]"
                        >
                          ★
                        </button>
                        <button
                          type="button"
                          title="Ganti nama"
                          onClick={() => {
                            setRenamingId(board.id);
                            setRenameDraft(board.title);
                          }}
                          className="p-1 rounded text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer text-[10px]"
                        >
                          ✎
                        </button>
                        <button
                          type="button"
                          title="Duplikasi"
                          onClick={() => onDuplicateBoard(board.id)}
                          className="p-1 rounded text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer text-[10px]"
                        >
                          ⧉
                        </button>
                        <button
                          type="button"
                          title="Hapus"
                          onClick={() => onDeleteBoard(board.id)}
                          className="p-1 rounded text-[#6B7280] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer text-[10px]"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : null}

        {/* Pemilih Mode Ruang Kerja Ringkas */}
        <div className="pt-2 border-t border-[#E5E7EB]">
          <button
            type="button"
            onClick={() => setModeMenuOpen((prev) => !prev)}
            className="w-full px-2.5 py-2 rounded-md bg-white border border-[#E5E7EB] hover:border-[#2563EB] flex items-center justify-between text-xs font-medium text-[#111827] cursor-pointer"
          >
            <span className="flex items-center gap-1.5 truncate">
              <ModeIcon mode={activeTemplateId} size={13} className="text-[#2563EB] shrink-0" />
              <span className="truncate">
                {SKEMA_TEMPLATES.find((tpl) => tpl.id === activeTemplateId)?.label}
              </span>
            </span>
            <span className="font-mono text-[10px] text-[#6B7280]">
              {modeMenuOpen ? "▲" : "▼"}
            </span>
          </button>

          {modeMenuOpen ? (
            <div className="mt-1.5 bg-white border border-[#E5E7EB] rounded-md p-1 space-y-0.5">
              {SKEMA_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    onSelectTemplate(tpl.id);
                    setModeMenuOpen(false);
                  }}
                  className={`w-full text-left px-2 py-1.5 rounded text-[11.5px] flex items-center gap-1.5 cursor-pointer ${
                    tpl.id === activeTemplateId
                      ? "bg-[#EFF6FF] text-[#2563EB] font-semibold"
                      : "text-[#374151] hover:bg-[#F8F9FA]"
                  }`}
                >
                  <ModeIcon mode={tpl.id} size={12} />
                  <span className="truncate">{tpl.label}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Footer Akun & Identitas Lomba */}
      <div className="p-3 bg-white border-t border-[#E5E7EB] space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#111827] truncate">
              {userDisplayName || (isJudgeMode ? "Dewan Juri Tech League" : "Pengguna Skema")}
            </p>
            <p className="font-mono text-[10px] text-[#6B7280] truncate">
              {isAuthenticated
                ? isJudgeMode
                  ? "Akun Juri Terverifikasi"
                  : userEmail || "Tersambung server"
                : "Belum masuk"}
            </p>
          </div>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={onSignOut}
              className="font-mono text-[10.5px] text-[#6B7280] hover:text-[#DC2626] cursor-pointer shrink-0"
            >
              Keluar
            </button>
          ) : (
            <Link
              to="/masuk?stay=1"
              className="font-mono text-[10.5px] font-semibold text-[#2563EB] hover:underline shrink-0"
            >
              Google →
            </Link>
          )}
        </div>

        <div className="pt-2 border-t border-[#F3F4F6] flex items-center justify-between text-[10.5px] font-mono text-[#6B7280]">
          <Link to="/" className="hover:text-[#111827]">Beranda</Link>
          <Link to="/screen" className="hover:text-[#111827]">Smartboard</Link>
          <Link to="/remote" className="hover:text-[#111827]">Remote</Link>
        </div>
      </div>
    </aside>
  );
}
