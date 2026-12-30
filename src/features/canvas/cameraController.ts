import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { SemanticGraphState } from "../../lib/dsl/schema";

export interface SafeViewportInsets {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

/**
 * Exact UI safe-zone insets around the interactive Excalidraw canvas:
 * - top: 116px (clears Excalidraw's floating top toolbar cleanly)
 * - bottom: 76px (clears the bottom-left zoom pill cleanly)
 * - left/right: 56px generous breathing room so edges never clip labels
 */
export const SAFE_VIEWPORT_INSETS: SafeViewportInsets = {
  top: 116,
  bottom: 76,
  left: 56,
  right: 56,
};

export interface CameraTargetState {
  readonly scrollX: number;
  readonly scrollY: number;
  readonly zoom: number;
  readonly bounds: {
    readonly minX: number;
    readonly minY: number;
    readonly maxX: number;
    readonly maxY: number;
  };
}

export interface ComputeSafeCameraParams {
  readonly elements: readonly Pick<
    ExcalidrawElement,
    "id" | "x" | "y" | "width" | "height" | "isDeleted"
  >[];
  readonly targetElementIds?: ReadonlySet<string> | null;
  readonly containerWidth: number;
  readonly containerHeight: number;
  readonly insets?: SafeViewportInsets;
  /** Fraction of safe viewport width/height target bbox fills (~0.75 for focus, ~0.90 for explicit Fit). */
  readonly fillRatio?: number;
  readonly minZoom?: number;
  readonly maxZoom?: number;
}

/**
 * Collects all Excalidraw element IDs representing a semantic target so camera
 * framing always keeps the target node, its parent group or child nodes, AND any
 * attached pin/leader/callout label cleanly inside the safe viewport.
 */
export function collectTargetElementIds(
  graph: SemanticGraphState,
  elementIdsBySemanticId: Readonly<Record<string, readonly string[]>>,
  semanticTargetIds: readonly string[]
): Set<string> {
  const result = new Set<string>();

  const addSemantic = (semId: string) => {
    const ids = elementIdsBySemanticId[semId];
    if (!ids) return;
    for (const id of ids) {
      result.add(id);
    }
  };

  for (const rawId of semanticTargetIds) {
    if (!rawId || rawId === "all") continue;
    addSemantic(rawId);

    // If targeting a group, include all nodes belonging to that group
    if (graph.groups[rawId]) {
      for (const node of Object.values(graph.nodes)) {
        if (node.groupId === rawId) {
          addSemantic(node.id);
        }
      }
      for (const vis of Object.values(graph.visuals ?? {})) {
        if (vis.groupId === rawId) {
          addSemantic(vis.id);
        }
      }
    }

    // If targeting a visual, include its revealed pins & callout cards
    const visual = graph.visuals?.[rawId];
    if (visual) {
      for (const pin of visual.pins) {
        if (pin.revealed !== false) {
          addSemantic(pin.id);
        }
      }
      for (const card of Object.values(graph.callouts ?? {})) {
        if (card.visualId === rawId) {
          addSemantic(card.id);
        }
      }
    }

    // If targeting a pin on a visual, ensure both the pin + its margin label stay framed together
    for (const vis of Object.values(graph.visuals ?? {})) {
      const matchedPin = vis.pins.find((p) => p.id === rawId);
      if (matchedPin) {
        addSemantic(matchedPin.id);
      }
    }
  }

  return result;
}

/**
 * Mathematically exact Excalidraw safe-viewport camera framing:
 * Computes the combined bounding box from committed scene elements and maps
 * its center squarely to the center of the safe viewport rectangle with zoom
 * clamped to [minZoom, maxZoom] (default [0.65, 1.0] for readable active focus).
 */
export function computeSafeCameraTarget(
  params: ComputeSafeCameraParams
): CameraTargetState | null {
  const insets = params.insets ?? SAFE_VIEWPORT_INSETS;
  const fillRatio = params.fillRatio ?? 0.75;
  const minZoom = params.minZoom ?? 0.65;
  const maxZoom = params.maxZoom ?? 1.0;

  const liveElements = params.elements.filter((el) => !el.isDeleted);
  if (liveElements.length === 0) {
    return null;
  }

  const matched =
    params.targetElementIds && params.targetElementIds.size > 0
      ? liveElements.filter((el) => params.targetElementIds!.has(el.id))
      : liveElements;

  const targetEls = matched.length > 0 ? matched : liveElements;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const el of targetEls) {
    const x1 = Math.min(el.x, el.x + el.width);
    const y1 = Math.min(el.y, el.y + el.height);
    const x2 = Math.max(el.x, el.x + el.width);
    const y2 = Math.max(el.y, el.y + el.height);
    if (x1 < minX) minX = x1;
    if (y1 < minY) minY = y1;
    if (x2 > maxX) maxX = x2;
    if (y2 > maxY) maxY = y2;
  }

  if (
    !Number.isFinite(minX) ||
    !Number.isFinite(minY) ||
    !Number.isFinite(maxX) ||
    !Number.isFinite(maxY)
  ) {
    return null;
  }

  const bboxW = Math.max(80, maxX - minX);
  const bboxH = Math.max(60, maxY - minY);
  const targetCenterX = minX + bboxW / 2;
  const targetCenterY = minY + bboxH / 2;

  const safeW = Math.max(180, params.containerWidth - insets.left - insets.right);
  const safeH = Math.max(140, params.containerHeight - insets.top - insets.bottom);
  const safeCenterX = insets.left + safeW / 2;
  const safeCenterY = insets.top + safeH / 2;

  const zoomX = (safeW * fillRatio) / bboxW;
  const zoomY = (safeH * fillRatio) / bboxH;
  const idealZoom = Math.min(zoomX, zoomY);
  const zoom = Math.min(maxZoom, Math.max(minZoom, Number(idealZoom.toFixed(3))));

  // Exact Excalidraw scene-to-viewport coordinate inversion:
  // screenX = (sceneX + scrollX) * zoom => scrollX = safeCenterX / zoom - targetCenterX
  let scrollX = safeCenterX / zoom - targetCenterX;
  let scrollY = safeCenterY / zoom - targetCenterY;

  // Hard guard: if target bbox is taller than safeH at minZoom, align top edge cleanly below topInset
  const renderedTop = (minY + scrollY) * zoom;
  if (renderedTop < insets.top) {
    scrollY = insets.top / zoom - minY;
  }

  return {
    scrollX: Number(scrollX.toFixed(2)),
    scrollY: Number(scrollY.toFixed(2)),
    zoom,
    bounds: { minX, minY, maxX, maxY },
  };
}
