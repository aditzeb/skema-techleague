import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import {
  interpolateCurvedArc,
  samplePolylineProgress,
  type GeneratedEmphasisStrokePath,
  type ScenePoint,
} from "./emphasisStrokes";

export interface SkemaLiveCursorHandle {
  /** Smoothly glides the Skema cursor along a subtle curved arc (380ms easeOutCubic). */
  readonly glideToScenePoint: (target: ScenePoint, durationMs?: number) => Promise<void>;
  /**
   * Glides to the stroke start and progressively sketches the organic circle/underline/arrow
   * from 0% -> 100% while locking the Skema cursor tip directly to the moving pen tip.
   * Resolves the exact millisecond the stroke completes so caller can commit the real Excalidraw freedraw element.
   */
  readonly animateEmphasisStroke: (
    strokePath: GeneratedEmphasisStrokePath,
    durationMs?: number
  ) => Promise<boolean>;
  /** Gently fades the Skema cursor out after idle delay (default 1200ms). */
  readonly scheduleIdleFade: (delayMs?: number) => void;
  /** Cancels any lingering glide, hover fade, or stroke animation without hiding the cursor. */
  readonly cancelActiveMotion: () => void;
  /** Instantly cancels any active glide or stroke draw and hides the cursor (zero lag). */
  readonly cancelImmediately: () => void;
}

interface SkemaLiveCursorOverlayProps {
  readonly excalidrawAPI: ExcalidrawImperativeAPI | null;
  readonly reducedMotion?: boolean;
  readonly label?: string;
}

interface ActiveGlide {
  readonly from: ScenePoint;
  readonly to: ScenePoint;
  readonly startedAt: number;
  readonly durationMs: number;
  readonly resolve: () => void;
}

interface ActiveStrokeAnim {
  readonly strokePath: GeneratedEmphasisStrokePath;
  readonly startedAt: number;
  readonly durationMs: number;
  readonly resolve: (completed: boolean) => void;
}

/**
 * Non-blocking `pointer-events: none` Live Skema Teacher Cursor & Progressive Ink Overlay.
 * Converts Excalidraw scene coordinates `(sceneX, sceneY)` cleanly to viewport screen coordinates
 * `((sceneX + scrollX) * zoom, (sceneY + scrollY) * zoom)` at 60fps so viewers watch Skema look,
 * point, and sketch organic circles/underlines/arrows in real time without ever blocking clicks.
 */
export const SkemaLiveCursorOverlay = forwardRef<
  SkemaLiveCursorHandle,
  SkemaLiveCursorOverlayProps
>(function SkemaLiveCursorOverlay(
  { excalidrawAPI, reducedMotion = false, label = "Skema" },
  ref
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cursorNodeRef = useRef<HTMLDivElement | null>(null);

  const apiRef = useRef<ExcalidrawImperativeAPI | null>(excalidrawAPI);
  apiRef.current = excalidrawAPI;
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const scenePosRef = useRef<ScenePoint | null>(null);
  const visibleRef = useRef<boolean>(false);
  const opacityRef = useRef<number>(0);
  const fadeTargetRef = useRef<number>(0);
  const idleTimerRef = useRef<number | null>(null);

  const activeGlideRef = useRef<ActiveGlide | null>(null);
  const activeStrokeRef = useRef<ActiveStrokeAnim | null>(null);
  const rafRef = useRef<number | null>(null);

  const clearIdleTimer = () => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  };

  const getViewportTransform = () => {
    const api = apiRef.current;
    if (!api) return { scrollX: 0, scrollY: 0, zoom: 1 };
    const appState = api.getAppState();
    return {
      scrollX: appState.scrollX ?? 0,
      scrollY: appState.scrollY ?? 0,
      zoom: appState.zoom?.value ?? 1,
    };
  };

  const renderFrame = useCallback(() => {
    const now = performance.now();
    const host = hostRef.current;
    const canvas = canvasRef.current;
    const cursorEl = cursorNodeRef.current;

    // 1. Advance active curved-arc cursor glide
    if (activeGlideRef.current) {
      const g = activeGlideRef.current;
      const elapsed = now - g.startedAt;
      const t = g.durationMs <= 0 ? 1 : Math.min(1, elapsed / g.durationMs);
      scenePosRef.current = interpolateCurvedArc(g.from, g.to, t);
      if (t >= 1) {
        activeGlideRef.current = null;
        g.resolve();
      }
    }

    // 2. Advance active progressive emphasis stroke animation & lock cursor tip to ink front
    let drawnStrokePts: readonly ScenePoint[] | null = null;
    let strokeColor = "#DC2626";
    let strokeWidth = 2.8;

    if (activeStrokeRef.current) {
      const s = activeStrokeRef.current;
      const elapsed = now - s.startedAt;
      const rawT = s.durationMs <= 0 ? 1 : Math.min(1, elapsed / s.durationMs);
      // Smooth slight ease-in-out marker stroke velocity
      const progress =
        rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
      const sampled = samplePolylineProgress(s.strokePath.absolutePoints, progress);
      drawnStrokePts = sampled.drawnPoints;
      strokeColor = s.strokePath.strokeColor;
      strokeWidth = s.strokePath.strokeWidth;
      scenePosRef.current = sampled.tip;

      if (rawT >= 1) {
        activeStrokeRef.current = null;
        s.resolve(true);
      }
    }

    // 3. Smooth opacity fade-in / fade-out
    const targetOp = fadeTargetRef.current;
    const diff = targetOp - opacityRef.current;
    if (Math.abs(diff) < 0.02) {
      opacityRef.current = targetOp;
      if (targetOp === 0) {
        visibleRef.current = false;
      }
    } else {
      opacityRef.current += diff * (targetOp > opacityRef.current ? 0.25 : 0.14);
    }

    const { scrollX, scrollY, zoom } = getViewportTransform();

    // 4. Draw in-flight progressive ink stroke on DPR-scaled transparent overlay canvas
    if (canvas && host) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(host.clientWidth));
      const h = Math.max(1, Math.round(host.clientHeight));
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        if (drawnStrokePts && drawnStrokePts.length >= 2) {
          ctx.save();
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = Math.max(1.8, strokeWidth * zoom);
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          for (let i = 0; i < drawnStrokePts.length; i += 1) {
            const sx = (drawnStrokePts[i].x + scrollX) * zoom;
            const sy = (drawnStrokePts[i].y + scrollY) * zoom;
            if (i === 0) {
              ctx.moveTo(sx, sy);
            } else {
              ctx.lineTo(sx, sy);
            }
          }
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 5. Position Skema cursor element directly via GPU translate3d
    if (cursorEl) {
      const pos = scenePosRef.current;
      if (pos && opacityRef.current > 0.01) {
        const screenX = (pos.x + scrollX) * zoom;
        const screenY = (pos.y + scrollY) * zoom;
        cursorEl.style.transform = `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0)`;
        cursorEl.style.opacity = opacityRef.current.toFixed(3);
      } else {
        cursorEl.style.opacity = "0";
      }
    }

    // Keep animating while visible, gliding, drawing, or fading
    const keepRunning =
      visibleRef.current ||
      opacityRef.current > 0.01 ||
      activeGlideRef.current !== null ||
      activeStrokeRef.current !== null;

    if (keepRunning) {
      rafRef.current = window.requestAnimationFrame(renderFrame);
    } else {
      rafRef.current = null;
    }
  }, []);

  const ensureLoopRunning = useCallback(() => {
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(renderFrame);
    }
  }, [renderFrame]);

  const cancelActiveMotion = useCallback(() => {
    clearIdleTimer();
    if (activeGlideRef.current) {
      const g = activeGlideRef.current;
      activeGlideRef.current = null;
      g.resolve();
    }
    if (activeStrokeRef.current) {
      const s = activeStrokeRef.current;
      activeStrokeRef.current = null;
      s.resolve(false);
    }
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  }, []);

  const cancelImmediately = useCallback(() => {
    cancelActiveMotion();
    visibleRef.current = false;
    opacityRef.current = 0;
    fadeTargetRef.current = 0;
    if (cursorNodeRef.current) {
      cursorNodeRef.current.style.opacity = "0";
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, [cancelActiveMotion]);

  const glideToScenePoint = useCallback(
    (target: ScenePoint, durationMs = 380): Promise<void> => {
      cancelActiveMotion();
      visibleRef.current = true;
      fadeTargetRef.current = 1;

      if (reducedMotionRef.current || durationMs <= 0) {
        scenePosRef.current = target;
        opacityRef.current = 1;
        ensureLoopRunning();
        return Promise.resolve();
      }

      const startPos = scenePosRef.current ?? {
        x: target.x - 110,
        y: target.y + 65,
      };
      scenePosRef.current = startPos;

      return new Promise<void>((resolve) => {
        activeGlideRef.current = {
          from: startPos,
          to: target,
          startedAt: performance.now(),
          durationMs,
          resolve,
        };
        ensureLoopRunning();
      });
    },
    [cancelActiveMotion, ensureLoopRunning]
  );

  const animateEmphasisStroke = useCallback(
    async (
      strokePath: GeneratedEmphasisStrokePath,
      durationMs = 520
    ): Promise<boolean> => {
      clearIdleTimer();
      const firstPt = strokePath.absolutePoints[0];
      if (!firstPt || strokePath.absolutePoints.length < 2) {
        return true;
      }

      if (reducedMotionRef.current) {
        scenePosRef.current =
          strokePath.absolutePoints[strokePath.absolutePoints.length - 1];
        visibleRef.current = true;
        fadeTargetRef.current = 1;
        ensureLoopRunning();
        return true;
      }

      // First smoothly glide Skema's cursor tip to the start of the organic marker stroke
      await glideToScenePoint(firstPt, 300);
      if (!visibleRef.current) {
        return false;
      }

      if (activeStrokeRef.current) {
        const prev = activeStrokeRef.current;
        activeStrokeRef.current = null;
        prev.resolve(false);
      }

      return new Promise<boolean>((resolve) => {
        activeStrokeRef.current = {
          strokePath,
          startedAt: performance.now(),
          durationMs: Math.max(360, Math.min(700, durationMs)),
          resolve,
        };
        ensureLoopRunning();
      });
    },
    [ensureLoopRunning, glideToScenePoint]
  );

  const scheduleIdleFade = useCallback(
    (delayMs = 1200) => {
      clearIdleTimer();
      if (!visibleRef.current) return;
      idleTimerRef.current = window.setTimeout(() => {
        idleTimerRef.current = null;
        fadeTargetRef.current = 0;
        ensureLoopRunning();
      }, delayMs);
    },
    [ensureLoopRunning]
  );

  useImperativeHandle(
    ref,
    () => ({
      glideToScenePoint,
      animateEmphasisStroke,
      scheduleIdleFade,
      cancelActiveMotion,
      cancelImmediately,
    }),
    [glideToScenePoint, animateEmphasisStroke, scheduleIdleFade, cancelActiveMotion, cancelImmediately]
  );

  useEffect(() => {
    return () => {
      cancelImmediately();
    };
  }, [cancelImmediately]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-skema-live-cursor-layer="true"
      className="pointer-events-none absolute inset-0 z-25 overflow-hidden"
    >
      {/* Progressive dry-erase / marker ink layer */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full"
      />

      {/* Crisp Directional Cobalt Cursor Arrow + Compact Skema Pill Badge */}
      <div
        ref={cursorNodeRef}
        data-skema-live-cursor="true"
        style={{
          opacity: 0,
          transform: "translate3d(-999px, -999px, 0)",
          willChange: "transform, opacity",
        }}
        className="pointer-events-none absolute top-0 left-0 select-none"
      >
        <div className="skema-live-cursor-badge flex items-start">
          <svg
            width="20"
            height="22"
            viewBox="0 0 20 22"
            fill="none"
            className="shrink-0 drop-shadow-[0_1px_2px_rgba(17,24,39,0.22)]"
          >
            <path
              d="M2.2 1.8L17.4 10.6L10.3 12.1L7.3 19.2L2.2 1.8Z"
              fill="#2563EB"
              stroke="#FFFFFF"
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
          </svg>
          <span className="-ml-1 mt-3.5 px-2 py-0.5 rounded-full bg-[#2563EB] text-white text-[10.5px] font-medium tracking-tight leading-tight shadow-[0_2px_8px_rgba(37,99,235,0.28)] whitespace-nowrap">
            {label}
          </span>
        </div>
      </div>
    </div>
  );
});
