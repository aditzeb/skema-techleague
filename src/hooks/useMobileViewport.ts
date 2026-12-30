import { useEffect, useState } from "react";
import type { SafeViewportInsets } from "../features/canvas/cameraController";

export type MobileSheetSnap = "collapsed" | "peek" | "full";

export const MOBILE_BREAKPOINT_PX = 768;

export interface MobileViewportMetrics {
  readonly isMobile: boolean;
  /** Exact visible viewport height from visualViewport (adjusts smoothly when virtual keyboard opens). */
  readonly visualHeight: number | null;
  readonly keyboardInset: number;
  readonly keyboardOpen: boolean;
}

/**
 * Pure deterministic mobile camera safe-zone insets for < 768px viewports:
 * - Canvas Focus (`collapsed`): clears 52px header + 16px margin (68px top) and live subtitle + 44px dock (148px bottom)
 * - Split Peek (`peek`): keeps active node/pin centered cleanly in upper 55% above the ~45% bottom sheet (+ 24px breathing room)
 * - Full Walkthrough (`full`): retains Canvas Focus bounds so snapping down frames seamlessly
 */
export function computeMobileCameraInsets(
  sheetSnap: MobileSheetSnap,
  containerHeight: number
): SafeViewportInsets {
  const safeContainerH = Math.max(360, containerHeight);
  const top = 68;
  const horizontal = 20;
  if (sheetSnap === "peek") {
    const sheetPx = Math.round(safeContainerH * 0.5);
    return {
      top,
      bottom: Math.min(Math.round(safeContainerH * 0.64), sheetPx + 20),
      left: horizontal,
      right: horizontal,
    };
  }
  return {
    top,
    bottom: 148,
    left: horizontal,
    right: horizontal,
  };
}

/**
 * Reactive mobile breakpoint (< 768px) + visualViewport virtual-keyboard tracker.
 * Prevents iOS Safari / Android Chrome virtual keyboards from pushing the top header off-screen
 * or causing rubber-band scroll jank inside the workspace.
 */
export function useMobileViewport(): MobileViewportMetrics {
  const [metrics, setMetrics] = useState<MobileViewportMetrics>(() => {
    if (typeof window === "undefined") {
      return {
        isMobile: false,
        visualHeight: null,
        keyboardInset: 0,
        keyboardOpen: false,
      };
    }
    const isMobile = window.innerWidth < MOBILE_BREAKPOINT_PX;
    const vv = window.visualViewport;
    const visualHeight = isMobile && vv ? Math.round(vv.height) : null;
    const rawInset =
      isMobile && vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
    return {
      isMobile,
      visualHeight,
      keyboardInset: rawInset,
      keyboardOpen: rawInset > 120,
    };
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const update = () => {
      const isMobile = window.innerWidth < MOBILE_BREAKPOINT_PX;
      if (!isMobile) {
        setMetrics((prev) =>
          !prev.isMobile && prev.visualHeight === null
            ? prev
            : {
                isMobile: false,
                visualHeight: null,
                keyboardInset: 0,
                keyboardOpen: false,
              }
        );
        return;
      }

      const vv = window.visualViewport;
      const visualHeight = vv ? Math.round(vv.height) : window.innerHeight;
      const keyboardInset = vv
        ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
        : 0;
      const keyboardOpen = keyboardInset > 120;

      // Prevent iOS Safari from rubber-banding the outer window when keyboard lifts input
      if (keyboardOpen && window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }

      setMetrics((prev) =>
        prev.isMobile === isMobile &&
        prev.visualHeight === visualHeight &&
        prev.keyboardInset === keyboardInset &&
        prev.keyboardOpen === keyboardOpen
          ? prev
          : { isMobile, visualHeight, keyboardInset, keyboardOpen }
      );
    };

    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX - 1}px)`);
    window.addEventListener("resize", update, { passive: true });
    mql.addEventListener?.("change", update);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);

    update();

    return () => {
      window.removeEventListener("resize", update);
      mql.removeEventListener?.("change", update);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, []);

  return metrics;
}
