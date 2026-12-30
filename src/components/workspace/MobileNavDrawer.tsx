import { useEffect } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { SkemaLogo } from "../shared/SkemaLogo";
import type { CompetitionExampleMeta } from "../../data/competitionExamples";
import type { StoredBoardRecord } from "../../lib/boards/boardStore";

interface MobileNavDrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly boards: readonly StoredBoardRecord[];
  readonly judgeExamples: readonly CompetitionExampleMeta[];
  readonly activeBoardId: string;
  readonly isAuthenticated: boolean;
  readonly userDisplayName?: string | null;
  readonly onSelectBoard: (boardId: string) => void;
  readonly onSelectJudgeExample: (example: CompetitionExampleMeta) => void;
  readonly onCreateBoard: () => void;
  readonly onSignOut: () => void;
}

export function MobileNavDrawer({
  open,
  onClose,
  boards,
  judgeExamples,
  activeBoardId,
  isAuthenticated,
  userDisplayName,
  onSelectBoard,
  onSelectJudgeExample,
  onCreateBoard,
  onSignOut,
}: MobileNavDrawerProps) {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const exampleIds = new Set(judgeExamples.map((e) => e.id));
  const savedBoards = boards.filter((b) => !b.isDraft && !exampleIds.has(b.id));

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 flex">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#111827]/45"
          />

          <motion.aside
            initial={reducedMotion ? false : { x: "-100%" }}
            animate={{ x: 0 }}
            exit={reducedMotion ? undefined : { x: "-100%" }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-[84vw] max-w-[300px] h-full bg-white border-r border-[#E5E7EB] flex flex-col"
          >
            <div className="h-14 px-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <Link to="/" onClick={onClose} aria-label="Beranda Skema">
                <SkemaLogo variant="light" height={21} />
              </Link>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup menu"
                className="w-8 h-8 rounded-md flex items-center justify-center text-[#4B5563]"
              >
                ×
              </button>
            </div>

            <div className="p-3 border-b border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => {
                  onCreateBoard();
                  onClose();
                }}
                className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
              >
                + Buat Papan Baru
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              <div className="space-y-1.5">
                <p className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[#2563EB]">
                  3 PAPAN CONTOH JURI
                </p>
                {judgeExamples.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      onSelectJudgeExample(ex);
                      onClose();
                    }}
                    className={`w-full text-left p-2.5 rounded-lg border ${
                      activeBoardId === ex.id
                        ? "border-[#2563EB] bg-[#EFF6FF]/60"
                        : "border-[#E5E7EB] bg-[#FAF9F6]"
                    }`}
                  >
                    <p className="font-mono text-[9.5px] text-[#2563EB]">{ex.badge}</p>
                    <p className="text-xs font-semibold text-[#111827] mt-0.5">{ex.shortTitle}</p>
                  </button>
                ))}
              </div>

              {savedBoards.length > 0 ? (
                <div className="space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                    PAPAN TERSIMPAN
                  </p>
                  {savedBoards.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        onSelectBoard(b.id);
                        onClose();
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-xs ${
                        activeBoardId === b.id
                          ? "bg-[#EFF6FF] text-[#2563EB] font-semibold"
                          : "text-[#111827]"
                      }`}
                    >
                      {b.title}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="p-3.5 border-t border-[#E5E7EB] bg-[#FAF9F6] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#111827] truncate">
                  {userDisplayName || "Dewan Juri Tech League"}
                </span>
                {isAuthenticated ? (
                  <button type="button" onClick={onSignOut} className="text-[#DC2626] font-medium">
                    Keluar
                  </button>
                ) : (
                  <Link to="/masuk?stay=1" onClick={onClose} className="text-[#2563EB] font-semibold">
                    Masuk Google →
                  </Link>
                )}
              </div>
              <div className="flex items-center gap-4 text-[11px] font-mono text-[#4B5563]">
                <Link to="/" onClick={onClose}>Beranda</Link>
                <Link to="/screen" onClick={onClose}>Smartboard</Link>
                <Link to="/remote" onClick={onClose}>Remote</Link>
              </div>
            </div>
          </motion.aside>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
