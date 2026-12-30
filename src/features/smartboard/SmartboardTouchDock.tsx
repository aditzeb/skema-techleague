import { useLanguage } from "../../lib/i18n";

export type SmartboardTool = "selection" | "freedraw" | "laser" | "eraser";

interface SmartboardTouchDockProps {
  readonly activeTool: SmartboardTool;
  readonly maskEnabled: boolean;
  readonly isPlaying?: boolean;
  readonly showPlayback?: boolean;
  readonly onSelectTool: (tool: SmartboardTool) => void;
  readonly onToggleMask: () => void;
  readonly onTogglePlay?: () => void;
  readonly onFitBoard: () => void;
  readonly onOpenClassQr: () => void;
  readonly onExitTouchMode?: () => void;
}

/**
 * Bottom-edge reachable Smartboard Touch Dock (52px–56px touch targets) so teachers
 * on 65"–86" Interactive Flat Panels never have to stretch to the top of the wall display.
 */
export function SmartboardTouchDock({
  activeTool,
  maskEnabled,
  isPlaying = false,
  showPlayback = true,
  onSelectTool,
  onToggleMask,
  onTogglePlay,
  onFitBoard,
  onOpenClassQr,
  onExitTouchMode,
}: SmartboardTouchDockProps) {
  const { t } = useLanguage();
  const d = t.classroom.dock;
  const btnBase =
    "min-w-[54px] h-[54px] px-3 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors cursor-pointer select-none whitespace-nowrap";
  const activeStyle = "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]";
  const idleStyle = "border-transparent bg-transparent text-[#374151] hover:bg-[#F3F4F6] hover:text-[#111827]";

  return (
    <nav
      data-smartboard-dock="true"
      aria-label="Smartboard touch controls"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[96vw] overflow-x-auto bg-white/95 border border-[#D1D5DB] rounded-2xl shadow-[0_10px_30px_rgba(17,24,39,0.12)] px-2.5 py-2 flex items-center gap-1"
    >
      {/* Select */}
      <button
        type="button"
        onClick={() => onSelectTool("selection")}
        aria-pressed={activeTool === "selection"}
        className={`${btnBase} ${activeTool === "selection" ? activeStyle : idleStyle}`}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path
            d="M4 3L14.5 9.2L9.5 10.6L7.6 15.2L4 3Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
        <span>{d.select}</span>
      </button>

      {/* Pen */}
      <button
        type="button"
        onClick={() => onSelectTool("freedraw")}
        aria-pressed={activeTool === "freedraw"}
        className={`${btnBase} ${activeTool === "freedraw" ? activeStyle : idleStyle}`}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path
            d="M12.5 3L15 5.5L6.5 14H4V11.5L12.5 3Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
        <span>{d.pen}</span>
      </button>

      {/* Local Vanishing Laser Pointer */}
      <button
        type="button"
        onClick={() => onSelectTool("laser")}
        aria-pressed={activeTool === "laser"}
        className={`${btnBase} ${
          activeTool === "laser"
            ? "border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]"
            : idleStyle
        }`}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="3" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M9 2.5V4.5M9 13.5V15.5M2.5 9H4.5M13.5 9H15.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
        <span>{d.laser}</span>
      </button>

      {/* Classroom Reveal Mask / Curtain */}
      <button
        type="button"
        onClick={onToggleMask}
        aria-pressed={maskEnabled}
        className={`${btnBase} ${maskEnabled ? activeStyle : idleStyle}`}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect
            x="2.5"
            y="4"
            width="13"
            height="10"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M5.5 9H12.5M9 6.5V11.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
        <span>{maskEnabled ? d.unmask : d.mask}</span>
      </button>

      {/* Eraser */}
      <button
        type="button"
        onClick={() => onSelectTool("eraser")}
        aria-pressed={activeTool === "eraser"}
        className={`${btnBase} ${activeTool === "eraser" ? activeStyle : idleStyle}`}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path
            d="M7.5 14.5H14.5M3.5 11.2L10.3 4.4C10.9 3.8 11.9 3.8 12.5 4.4L14.6 6.5C15.2 7.1 15.2 8.1 14.6 8.7L8.8 14.5H6L3.5 12C2.9 11.4 2.9 11.8 3.5 11.2Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>{d.eraser}</span>
      </button>

      <div className="w-px h-9 bg-[#E5E7EB] mx-1 shrink-0" aria-hidden="true" />

      {/* Play / Pause */}
      {showPlayback && onTogglePlay ? (
        <button
          type="button"
          onClick={onTogglePlay}
          className={`${btnBase} ${
            isPlaying ? "border-[#111827] bg-[#111827] text-white" : idleStyle
          }`}
        >
          {isPlaying ? (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="3.5" y="3" width="3" height="10" rx="0.6" fill="currentColor" />
              <rect x="9.5" y="3" width="3" height="10" rx="0.6" fill="currentColor" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M4.5 3L13 8L4.5 13V3Z" fill="currentColor" />
            </svg>
          )}
          <span>{isPlaying ? d.pause : d.play}</span>
        </button>
      ) : null}

      {/* Fit */}
      <button type="button" onClick={onFitBoard} className={`${btnBase} ${idleStyle}`}>
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path
            d="M3 6.5V3H6.5M11.5 3H15V6.5M15 11.5V15H11.5M6.5 15H3V11.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>{d.fit}</span>
      </button>

      {/* Class QR */}
      <button
        type="button"
        onClick={onOpenClassQr}
        className={`${btnBase} border-[#2563EB] bg-[#2563EB] hover:bg-[#1D4ED8] text-white`}
      >
        <svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="2.5" y="2.5" width="5" height="5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="10.5" y="2.5" width="5" height="5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="2.5" y="10.5" width="5" height="5" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M10.5 10.5H12.5V12.5M14.5 10.5V14.5H10.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="square"
          />
        </svg>
        <span>{d.classQr}</span>
      </button>

      {onExitTouchMode ? (
        <button
          type="button"
          onClick={onExitTouchMode}
          title={d.exit}
          className={`${btnBase} ${idleStyle}`}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M4 4L12 12M12 4L4 12"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <span>{d.exit}</span>
        </button>
      ) : null}
    </nav>
  );
}
