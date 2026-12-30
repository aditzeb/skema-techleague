import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLanguage } from "../../lib/i18n";
import type { SemanticGraphState } from "../../lib/dsl/schema";
import type { LayoutResult } from "../../lib/layout/elkLayout";

interface BoardMapSectionItem {
  readonly id: string;
  readonly title: string;
  readonly kind: "group" | "visual" | "takeaway";
}

interface CanvasFloatingBarProps {
  readonly zoomPercent: number;
  readonly graph?: SemanticGraphState;
  readonly layout?: LayoutResult | null;
  readonly onFocusSection?: (targetId: string) => void;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onZoomReset: () => void;
  readonly onFitBoard: () => void;
}

/**
 * Bottom-left compact viewport cluster:
 * - "Map ^" quick-jump button opening a crisp board outline popover + mini visual map
 * - Zoom (− / % / +) | Fit | ? Shortcuts pill
 */
export function CanvasFloatingBar({
  zoomPercent,
  graph,
  layout,
  onFocusSection,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onFitBoard,
}: CanvasFloatingBarProps) {
  const reducedMotion = useReducedMotion();
  const { t } = useLanguage();
  const nav = t.workspace.canvasNav;
  const dock = t.workspace.canvasDock;
  const [mapOpen, setMapOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!helpOpen && !mapOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setHelpOpen(false);
        setMapOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setHelpOpen(false);
        setMapOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [helpOpen, mapOpen]);

  const sections = useMemo<readonly BoardMapSectionItem[]>(() => {
    if (!graph) return [];
    const items: BoardMapSectionItem[] = [];
    for (const grp of Object.values(graph.groups)) {
      items.push({ id: grp.id, title: grp.title, kind: "group" });
    }
    for (const vis of Object.values(graph.visuals ?? {})) {
      if (vis.status === "ready") {
        items.push({ id: vis.id, title: vis.title, kind: "visual" });
      }
    }
    for (const node of Object.values(graph.nodes)) {
      if (node.kind === "takeaway") {
        items.push({ id: node.id, title: node.label, kind: "takeaway" });
      }
    }
    return items;
  }, [graph]);

  // Mini visual SVG preview geometry normalized cleanly to 216x96
  const miniMap = useMemo(() => {
    if (!layout) return null;
    const boxes: Array<{
      readonly id: string;
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly tone: "group" | "visual" | "takeaway" | "node";
    }> = [];

    for (const g of Object.values(layout.groups)) {
      boxes.push({ ...g, tone: "group" });
    }
    for (const v of Object.values(layout.visuals ?? {})) {
      boxes.push({ ...v.artworkBox, id: v.id, tone: "visual" });
    }
    for (const n of Object.values(layout.nodes)) {
      const node = graph?.nodes[n.id];
      boxes.push({
        ...n,
        tone: node?.kind === "takeaway" ? "takeaway" : "node",
      });
    }
    if (boxes.length === 0) return null;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const b of boxes) {
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
    }
    const spanW = Math.max(1, maxX - minX);
    const spanH = Math.max(1, maxY - minY);
    const viewW = 216;
    const viewH = 84;
    const pad = 8;
    const scale = Math.min((viewW - pad * 2) / spanW, (viewH - pad * 2) / spanH);
    const offsetX = (viewW - spanW * scale) / 2;
    const offsetY = (viewH - spanH * scale) / 2;

    return {
      viewW,
      viewH,
      rects: boxes.map((b) => ({
        id: b.id,
        tone: b.tone,
        x: offsetX + (b.x - minX) * scale,
        y: offsetY + (b.y - minY) * scale,
        w: Math.max(4, b.width * scale),
        h: Math.max(3, b.height * scale),
      })),
    };
  }, [graph?.nodes, layout]);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute left-4 bottom-4 z-20 flex flex-col items-start gap-2"
    >
      {/* Map Quick-Jump Popover */}
      <AnimatePresence>
        {mapOpen ? (
          <motion.div
            data-skema-map-popover="true"
            initial={reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto w-64 rounded-lg bg-white border border-[#E5E7EB] shadow-[0_10px_28px_rgba(17,24,39,0.12)] overflow-hidden"
          >
            <div className="px-3 py-2 border-b border-[#E5E7EB] bg-[#FAF9F6] flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                {dock.mapTitle}
              </span>
              <span className="font-mono text-[10px] text-[#9CA3AF]">
                {sections.length}
              </span>
            </div>

            {/* Mini Visual Outline Preview */}
            {miniMap ? (
              <div className="px-3 pt-2.5 pb-1.5 border-b border-[#E5E7EB] bg-white">
                <svg
                  viewBox={`0 0 ${miniMap.viewW} ${miniMap.viewH}`}
                  className="w-full h-[84px] rounded border border-[#E5E7EB] bg-[#FAF9F6] block"
                  aria-label={dock.mapTitle}
                >
                  {miniMap.rects.map((r, idx) => (
                    <rect
                      key={`${r.id}-${idx}`}
                      x={r.x}
                      y={r.y}
                      width={r.w}
                      height={r.h}
                      rx={1.5}
                      fill={
                        r.tone === "takeaway"
                          ? "#FEF3C7"
                          : r.tone === "visual"
                            ? "#DBEAFE"
                            : r.tone === "group"
                              ? "#FFFFFF"
                              : "#E5E7EB"
                      }
                      stroke={
                        r.tone === "takeaway"
                          ? "#D97706"
                          : r.tone === "visual"
                            ? "#2563EB"
                            : r.tone === "group"
                              ? "#9CA3AF"
                              : "#6B7280"
                      }
                      strokeWidth={r.tone === "group" ? 0.8 : 1}
                      strokeDasharray={r.tone === "group" ? "2 1.5" : undefined}
                      className="cursor-pointer hover:opacity-80"
                      onClick={() => {
                        onFocusSection?.(r.id);
                        setMapOpen(false);
                      }}
                    />
                  ))}
                </svg>
              </div>
            ) : null}

            {/* Named Section / Photo / Takeaway Jump List */}
            <div className="max-h-52 overflow-y-auto p-1.5 space-y-0.5">
              {sections.length === 0 ? (
                <p className="px-2 py-3 text-[11.5px] text-[#6B7280] leading-5">
                  {dock.noSectionsYet}
                </p>
              ) : (
                sections.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onFocusSection?.(item.id);
                      setMapOpen(false);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-md hover:bg-[#EFF6FF] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer group"
                  >
                    <span className="text-xs text-[#111827] group-hover:text-[#2563EB] font-medium truncate">
                      {item.title}
                    </span>
                    <span
                      className={`font-mono text-[9.5px] px-1.5 py-0.5 rounded shrink-0 ${
                        item.kind === "takeaway"
                          ? "bg-[#FEF3C7] text-[#92400E]"
                          : item.kind === "visual"
                            ? "bg-[#EFF6FF] text-[#2563EB]"
                            : "bg-[#F3F4F6] text-[#6B7280]"
                      }`}
                    >
                      {item.kind === "takeaway"
                        ? dock.sectionTakeaway
                        : item.kind === "visual"
                          ? dock.sectionVisual
                          : dock.sectionGroup}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="p-1.5 border-t border-[#E5E7EB] bg-[#FAF9F6]">
              <button
                type="button"
                onClick={() => {
                  onFitBoard();
                  setMapOpen(false);
                }}
                className="w-full px-2.5 py-1.5 rounded-md border border-[#E5E7EB] hover:border-[#2563EB] bg-white text-xs font-medium text-[#111827] hover:text-[#2563EB] transition-colors cursor-pointer"
              >
                {dock.fitEntireBoard}
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Shortcuts Help Popover */}
      <AnimatePresence>
        {helpOpen ? (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto w-60 rounded-lg bg-white border border-[#E5E7EB] shadow-[0_6px_20px_rgba(17,24,39,0.08)] p-3 space-y-2"
          >
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
              {nav.navTitle}
            </p>
            <dl className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4B5563]">{nav.panCanvas}</dt>
                <dd className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-[#F3F4F6] text-[#111827]">
                  {nav.panKey}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4B5563]">{nav.zoomViewport}</dt>
                <dd className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-[#F3F4F6] text-[#111827]">
                  {nav.zoomKey}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4B5563]">{nav.stopDrawing}</dt>
                <dd className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-[#F3F4F6] text-[#111827]">
                  Esc
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4B5563]">{nav.askAboutNode}</dt>
                <dd className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-[#F3F4F6] text-[#111827]">
                  {nav.clickToSelect}
                </dd>
              </div>
            </dl>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Map ^ Quick-Jump Pill directly above Zoom Bar */}
      {onFocusSection ? (
        <button
          type="button"
          onClick={() => {
            setHelpOpen(false);
            setMapOpen((prev) => !prev);
          }}
          aria-expanded={mapOpen}
          data-skema-map-trigger="true"
          className={`pointer-events-auto inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border text-xs font-medium shadow-[0_2px_10px_rgba(17,24,39,0.06)] transition-colors cursor-pointer ${
            mapOpen
              ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
              : "border-[#E5E7EB] bg-white text-[#111827] hover:border-[#D1D5DB] hover:bg-[#FAF9F6]"
          }`}
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M2 3.75L6 2.25L10 3.75L14 2.25V12.25L10 13.75L6 12.25L2 13.75V3.75Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M6 2.25V12.25M10 3.75V13.75" stroke="currentColor" strokeWidth="1.3" />
          </svg>
          <span>{dock.map}</span>
          <svg
            width="10"
            height="10"
            viewBox="0 0 12 12"
            fill="none"
            aria-hidden="true"
            className={`text-[#6B7280] transition-transform ${mapOpen ? "rotate-180" : ""}`}
          >
            <path d="M3 7.5L6 4.5L9 7.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : null}

      {/* Compact Zoom Pill */}
      <div
        role="toolbar"
        aria-label={nav.navTitle}
        className="pointer-events-auto inline-flex items-center rounded-lg bg-white border border-[#E5E7EB] shadow-[0_2px_10px_rgba(17,24,39,0.06)] p-1 gap-0.5"
      >
        <button
          type="button"
          onClick={onZoomOut}
          aria-label={nav.zoomOut}
          title={nav.zoomOut}
          className="w-7 h-7 rounded-md flex items-center justify-center text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3.5 8H12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>

        <button
          type="button"
          onClick={onZoomReset}
          title={nav.zoomReset}
          className="px-2 h-7 rounded-md font-mono text-[11.5px] tabular-nums text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer min-w-[48px]"
        >
          {zoomPercent}%
        </button>

        <button
          type="button"
          onClick={onZoomIn}
          aria-label={nav.zoomIn}
          title={nav.zoomIn}
          className="w-7 h-7 rounded-md flex items-center justify-center text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 3.5V12.5M3.5 8H12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>

        <span className="h-4 w-px bg-[#E5E7EB] mx-0.5" aria-hidden="true" />

        <button
          type="button"
          onClick={onFitBoard}
          title={nav.fitTitle}
          className="px-2.5 h-7 rounded-md font-mono text-[11px] text-[#4B5563] hover:text-[#2563EB] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
        >
          {nav.fit}
        </button>

        <span className="h-4 w-px bg-[#E5E7EB] mx-0.5" aria-hidden="true" />

        <button
          type="button"
          onClick={() => {
            setMapOpen(false);
            setHelpOpen((prev) => !prev);
          }}
          aria-label={nav.shortcuts}
          aria-expanded={helpOpen}
          title={nav.shortcuts}
          className={`w-7 h-7 rounded-md font-mono text-xs flex items-center justify-center transition-colors cursor-pointer ${
            helpOpen
              ? "bg-[#111827] text-white"
              : "text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6]"
          }`}
        >
          ?
        </button>
      </div>
    </div>
  );
}
