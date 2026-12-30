import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLanguage } from "../../lib/i18n";

export type CanvasDockTool =
  | "selection"
  | "hand"
  | "freedraw"
  | "rectangle"
  | "diamond"
  | "ellipse"
  | "arrow"
  | "line"
  | "text"
  | "eraser";

interface CanvasFloatingDockProps {
  readonly activeTool: CanvasDockTool;
  readonly isDrawing: boolean;
  readonly onSelectTool: (tool: CanvasDockTool) => void;
  readonly onStopDrawing: () => void;
}

const EXPANDABLE_TOOLS: ReadonlyArray<{
  readonly id: CanvasDockTool;
  readonly key: "rectangle" | "diamond" | "ellipse" | "arrow" | "line" | "text" | "eraser";
  readonly shortcut: string;
}> = [
  { id: "rectangle", key: "rectangle", shortcut: "R" },
  { id: "diamond", key: "diamond", shortcut: "D" },
  { id: "ellipse", key: "ellipse", shortcut: "O" },
  { id: "arrow", key: "arrow", shortcut: "A" },
  { id: "line", key: "line", shortcut: "L" },
  { id: "text", key: "text", shortcut: "T" },
  { id: "eraser", key: "eraser", shortcut: "E" },
];

function ShapeToolIcon({ tool }: { readonly tool: CanvasDockTool }) {
  switch (tool) {
    case "rectangle":
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="2.5" y="3.25" width="11" height="9.5" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case "diamond":
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M8 2.25L13.75 8L8 13.75L2.25 8L8 2.25Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case "ellipse":
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case "arrow":
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M3 13L13 3M13 3H7.5M13 3V8.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "line":
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M3 12.5L13 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "text":
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M3.5 3.5H12.5M8 3.5V12.5M6 12.5H10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "eraser":
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M9.75 3.25L13.25 6.75L7.5 12.5H4.25L2.75 11L9.75 3.25Z" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" />
          <path d="M6.75 6.25L10.25 9.75M4.25 12.5H13.25" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    default:
      return null;
  }
}

/**
 * Clean bottom-center floating action pill dock replacing the bulky top Excalidraw toolbar:
 * - Warm-amber "Drawing..." lock pill during active AI turn (click stops cleanly)
 * - Select (pointer), Pan (hand), Write (pen)
 * - Shapes ▾ expandable popover revealing Rectangle, Diamond, Ellipse, Arrow, Line, Text, Eraser
 */
export function CanvasFloatingDock({
  activeTool,
  isDrawing,
  onSelectTool,
  onStopDrawing,
}: CanvasFloatingDockProps) {
  const reducedMotion = useReducedMotion();
  const { t } = useLanguage();
  const dock = t.workspace.canvasDock;
  const [shapesOpen, setShapesOpen] = useState(false);
  const shapesRef = useRef<HTMLDivElement | null>(null);

  const isExpandableActive = EXPANDABLE_TOOLS.some((item) => item.id === activeTool);

  useEffect(() => {
    if (!shapesOpen) return;
    const onOutside = (event: MouseEvent) => {
      if (shapesRef.current && !shapesRef.current.contains(event.target as Node)) {
        setShapesOpen(false);
      }
    };
    const onEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShapesOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, [shapesOpen]);

  return (
    <div
      data-skema-floating-dock="true"
      className="pointer-events-none absolute bottom-4 right-4 2xl:right-auto 2xl:left-1/2 2xl:-translate-x-1/2 z-20 flex flex-col items-end 2xl:items-center gap-2 max-w-[calc(100%-220px)]"
    >
      <div
        role="toolbar"
        aria-label="Whiteboard tools"
        className="pointer-events-auto inline-flex items-center rounded-full bg-white border border-[#E5E7EB] shadow-[0_4px_18px_rgba(17,24,39,0.08)] p-1 gap-1"
      >
        {/* Status / Lock Pill during active AI drawing */}
        <AnimatePresence initial={false}>
          {isDrawing ? (
            <motion.button
              key="drawing-lock"
              type="button"
              initial={reducedMotion ? false : { opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: "auto" }}
              exit={reducedMotion ? undefined : { opacity: 0, width: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={onStopDrawing}
              title={dock.drawingStopTitle}
              data-dock-drawing-pill="true"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#F59E0B]/60 text-[#92400E] px-3 h-8 text-xs font-medium whitespace-nowrap overflow-hidden transition-colors cursor-pointer"
            >
              <svg width="12.5" height="12.5" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
                <rect x="3.5" y="7" width="9" height="6.5" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
                <path d="M5.5 7V5.25C5.5 3.87 6.62 2.75 8 2.75C9.38 2.75 10.5 3.87 10.5 5.25V7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <span>{dock.drawing}</span>
            </motion.button>
          ) : null}
        </AnimatePresence>

        {/* Select */}
        <button
          type="button"
          onClick={() => {
            setShapesOpen(false);
            onSelectTool("selection");
          }}
          aria-pressed={activeTool === "selection"}
          title={`${dock.select} (V)`}
          className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            activeTool === "selection"
              ? "bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/35"
              : "text-[#374151] hover:text-[#111827] hover:bg-[#F3F4F6] border border-transparent"
          }`}
        >
          <svg width="13.5" height="13.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3.25 2.5L13 7.8L8.25 9.1L6.25 13.75L3.25 2.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
          <span className="hidden sm:inline">{dock.select}</span>
        </button>

        {/* Pan */}
        <button
          type="button"
          onClick={() => {
            setShapesOpen(false);
            onSelectTool("hand");
          }}
          aria-pressed={activeTool === "hand"}
          title={`${dock.pan} (H)`}
          className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            activeTool === "hand"
              ? "bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/35"
              : "text-[#374151] hover:text-[#111827] hover:bg-[#F3F4F6] border border-transparent"
          }`}
        >
          <svg width="13.5" height="13.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M6.25 8.5V3.75C6.25 3.2 6.7 2.75 7.25 2.75C7.8 2.75 8.25 3.2 8.25 3.75V7.5M8.25 7.5V3.25C8.25 2.7 8.7 2.25 9.25 2.25C9.8 2.25 10.25 2.7 10.25 3.25V7.75M10.25 7.75V4.5C10.25 3.95 10.7 3.5 11.25 3.5C11.8 3.5 12.25 3.95 12.25 4.5V9.5C12.25 11.98 10.45 13.75 8 13.75C5.9 13.75 4.55 12.6 3.55 10.65L2.5 8.65C2.25 8.15 2.45 7.55 2.95 7.3C3.45 7.05 4.05 7.25 4.3 7.75L5.25 9.45" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="hidden sm:inline">{dock.pan}</span>
        </button>

        {/* Write (Freedraw ink so user can circle/sketch to ask anything) */}
        <button
          type="button"
          onClick={() => {
            setShapesOpen(false);
            onSelectTool("freedraw");
          }}
          aria-pressed={activeTool === "freedraw"}
          title={`${dock.write} (P)`}
          className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            activeTool === "freedraw"
              ? "bg-[#FEF2F2] text-[#DC2626] border border-[#DC2626]/35"
              : "text-[#374151] hover:text-[#111827] hover:bg-[#F3F4F6] border border-transparent"
          }`}
        >
          <svg width="13.5" height="13.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M11.25 2.5L13.5 4.75L5.75 12.5L2.75 13.25L3.5 10.25L11.25 2.5Z" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" />
          </svg>
          <span className="hidden sm:inline">{dock.write}</span>
        </button>

        <span className="h-4 w-px bg-[#E5E7EB] mx-0.5" aria-hidden="true" />

        {/* Shapes ▾ Expandable Draw Palette */}
        <div ref={shapesRef} className="relative">
          <button
            type="button"
            onClick={() => setShapesOpen((prev) => !prev)}
            aria-expanded={shapesOpen}
            aria-haspopup="menu"
            data-dock-shapes-trigger="true"
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              isExpandableActive || shapesOpen
                ? "bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/35"
                : "text-[#374151] hover:text-[#111827] hover:bg-[#F3F4F6] border border-transparent"
            }`}
          >
            {isExpandableActive ? (
              <ShapeToolIcon tool={activeTool} />
            ) : (
              <svg width="13.5" height="13.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect x="2.25" y="2.25" width="5" height="5" rx="0.8" stroke="currentColor" strokeWidth="1.45" />
                <circle cx="11.25" cy="4.75" r="2.5" stroke="currentColor" strokeWidth="1.45" />
                <path d="M8 9.25L13.25 13.75H2.75L8 9.25Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
              </svg>
            )}
            <span className="hidden md:inline">{dock.shapes}</span>
            <svg
              width="10"
              height="10"
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden="true"
              className={`transition-transform ${shapesOpen ? "rotate-180" : ""}`}
            >
              <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <AnimatePresence>
            {shapesOpen ? (
              <motion.div
                role="menu"
                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: 6 }}
                transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                className="absolute right-0 bottom-11 w-48 rounded-lg bg-white border border-[#E5E7EB] shadow-[0_10px_28px_rgba(17,24,39,0.12)] p-1.5 z-40 space-y-0.5"
              >
                {EXPANDABLE_TOOLS.map((tool) => {
                  const active = activeTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelectTool(tool.id);
                        setShapesOpen(false);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? "bg-[#EFF6FF] text-[#2563EB] font-medium"
                          : "text-[#374151] hover:bg-[#F8F9FA] hover:text-[#111827]"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <ShapeToolIcon tool={tool.id} />
                        <span>{dock[tool.key]}</span>
                      </span>
                      <kbd className="font-mono text-[10px] text-[#9CA3AF]">
                        {tool.shortcut}
                      </kbd>
                    </button>
                  );
                })}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
