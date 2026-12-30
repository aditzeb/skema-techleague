import type {
  EmphasizeColor,
  SemanticEmphasisStroke,
  SemanticGraphState,
  SemanticNode,
} from "../../lib/dsl/schema";
import type { LayoutBox, LayoutResult } from "../../lib/layout/elkLayout";
import { measureTextWidth, wrapTextLines } from "../../lib/layout/measure";
import {
  formatReadableMath,
  MATH_CARD_HEADER_HEIGHT,
  sanitizeLatex,
} from "./mathSvg";

export interface ScenePoint {
  readonly x: number;
  readonly y: number;
}

export interface TargetSubRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly isPhraseTargeted: boolean;
}

export interface GeneratedEmphasisStrokePath {
  readonly id: string;
  readonly originX: number;
  readonly originY: number;
  readonly width: number;
  readonly height: number;
  /** Relative points ([dx, dy]) ready for native Excalidraw freedraw elements. */
  readonly relativePoints: ReadonlyArray<readonly [number, number]>;
  /** Absolute scene coordinates ready for live overlay / video compositor drawing. */
  readonly absolutePoints: readonly ScenePoint[];
  readonly strokeColor: string;
  readonly strokeWidth: number;
  readonly totalLength: number;
  readonly targetRect: TargetSubRect;
}

export const EMPHASIS_INK_COLORS: Readonly<Record<EmphasizeColor, string>> = {
  vermilion: "#DC2626",
  cobalt: "#2563EB",
  amber: "#D97706",
};

/** Deterministic string hash -> seeded PRNG so organic hand-sketched wobble stays 100% reproducible. */
function createSeededRandom(seed: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  };
}

/**
 * Locates an exact phrase (`targetText`) inside a rendered node or takeaway card's
 * wrapped text metrics so circles & underlines wrap tightly around those exact words
 * instead of dumping a giant circle over the entire card.
 */
export function computeTargetPhraseRect(
  node: SemanticNode,
  nodeBox: LayoutBox,
  targetText: string
): TargetSubRect | null {
  const needle = targetText.trim().toLowerCase();
  if (!needle) return null;

  const isTakeaway = node.kind === "takeaway";
  const labelFontSize = isTakeaway ? 15.5 : 15;
  const subFontSize = isTakeaway ? 13 : 12;
  const maxInnerWidth = isTakeaway ? 296 : node.kind === "note" ? 276 : 244;

  const labelLines = wrapTextLines(node.label, maxInnerWidth, labelFontSize, false);
  const subLines = node.subtitle
    ? wrapTextLines(node.subtitle, maxInnerWidth, subFontSize, !isTakeaway)
    : [];

  interface TextRow {
    readonly text: string;
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly mono: boolean;
  }

  const rows: TextRow[] = [
    ...labelLines.map((line) => ({
      text: line,
      fontSize: labelFontSize,
      lineHeight: 22,
      mono: false,
    })),
    ...subLines.map((line) => ({
      text: line,
      fontSize: subFontSize,
      lineHeight: isTakeaway ? 20 : 18,
      mono: !isTakeaway,
    })),
  ];

  const totalTextHeight =
    rows.reduce((sum, r) => sum + r.lineHeight, 0) + (subLines.length > 0 ? 6 : 0);
  const startY = nodeBox.y + Math.max(14, (nodeBox.height - totalTextHeight) / 2);

  let cursorY = startY;
  for (let i = 0; i < rows.length; i += 1) {
    if (i === labelLines.length && subLines.length > 0) {
      cursorY += 6;
    }
    const row = rows[i];
    const lowerRow = row.text.toLowerCase();
    let matchIdx = lowerRow.indexOf(needle);
    let matchText = targetText.trim();

    // If multi-word phrase wrapped across lines, match strongest token inside the row
    if (matchIdx === -1 && needle.includes(" ")) {
      const tokens = needle.split(/\s+/).filter((w) => w.length >= 3);
      for (const tok of tokens) {
        const idx = lowerRow.indexOf(tok);
        if (idx !== -1) {
          matchIdx = idx;
          matchText = row.text.slice(idx, idx + tok.length);
          break;
        }
      }
    }

    if (matchIdx !== -1) {
      const fullLineW = measureTextWidth(row.text, row.fontSize, row.mono);
      const beforeW = measureTextWidth(
        row.text.slice(0, matchIdx),
        row.fontSize,
        row.mono
      );
      const phraseW = Math.max(
        34,
        measureTextWidth(matchText, row.fontSize, row.mono)
      );

      // Excalidraw centers node text horizontally (note/takeaway left-aligned inside padding)
      const isLeftAligned = node.kind === "note" || node.kind === "takeaway";
      const lineStartX = isLeftAligned
        ? nodeBox.x + 20
        : nodeBox.x + Math.max(14, (nodeBox.width - fullLineW) / 2);

      const x = Math.max(nodeBox.x + 6, Math.min(nodeBox.x + nodeBox.width - 28, lineStartX + beforeW));
      const maxAvailW = Math.max(28, nodeBox.x + nodeBox.width - 6 - x);
      const width = Math.min(maxAvailW, phraseW);

      return {
        x: Math.round(x - 6),
        y: Math.round(cursorY - 3),
        width: Math.round(width + 12),
        height: Math.round(row.lineHeight + 6),
        isPhraseTargeted: true,
      };
    }

    cursorY += row.lineHeight;
  }

  return null;
}

/**
 * Computes a tight scene bounding rectangle strictly inside a math card's formula
 * body area (strictly BELOW the 26px `MATH · ...` header bar and divider line) so
 * red circles and underlines wrap the rendered equation (`3 × 4 = 12`) cleanly
 * without ever intersecting the header bar.
 */
export function computeMathFormulaBodyRect(
  node: SemanticNode,
  nodeBox: LayoutBox
): TargetSubRect {
  const headerBottom = nodeBox.y + MATH_CARD_HEADER_HEIGHT;
  const bodyTop = headerBottom + 8;
  const bodyBottom = nodeBox.y + nodeBox.height - 6;
  const availH = Math.max(24, bodyBottom - bodyTop);

  const rawExpr = sanitizeLatex(node.latex ?? node.label);
  const readable = formatReadableMath(rawExpr);
  const hasFraction = /\\frac\s*\{/.test(rawExpr);
  const hasBrace = /\\(underbrace|overbrace)\s*\{/.test(rawExpr);

  const fontSize = readable.length > 36 ? 13 : readable.length > 26 ? 14.5 : 16.5;
  const estFormulaWidth = Math.max(
    84,
    Math.min(
      nodeBox.width - 36,
      Math.ceil(readable.length * (fontSize * 0.62) + (hasFraction ? 34 : 24))
    )
  );
  const estFormulaHeight = Math.min(
    availH - 8,
    hasFraction ? 48 : hasBrace ? 44 : 28
  );
  const clampedH = Math.max(22, estFormulaHeight);

  // Align vertical center strictly to the formula baseline inside mathSvg.ts (below header)
  const rawCenterY = hasFraction
    ? nodeBox.y + Math.round(nodeBox.height * 0.62)
    : nodeBox.y + Math.round(nodeBox.height * 0.61);
  const minCenterY = bodyTop + clampedH / 2 + 4;
  const maxCenterY = bodyBottom - clampedH / 2 - 2;
  const centerY = Math.max(minCenterY, Math.min(maxCenterY, rawCenterY));
  const centerX = nodeBox.x + nodeBox.width / 2;

  return {
    x: Math.round(centerX - estFormulaWidth / 2),
    y: Math.round(centerY - clampedH / 2),
    width: Math.round(estFormulaWidth),
    height: Math.round(clampedH),
    isPhraseTargeted: true,
  };
}

/**
 * Resolves the exact scene bounding rectangle targeted by an `emphasize` operation
 * (photo normalized region, math formula body below header, phrase sub-box inside a
 * node/takeaway, pin, or full element).
 */
export function resolveEmphasisTargetRect(
  stroke: SemanticEmphasisStroke,
  graph: SemanticGraphState,
  layout: LayoutResult
): TargetSubRect | null {
  // 1. Photo / painted visual normalized region anchor
  const visLayout = layout.visuals?.[stroke.targetId];
  if (visLayout) {
    const art = visLayout.artworkBox;
    if (stroke.anchor) {
      const cx = art.x + stroke.anchor.x * art.width;
      const cy = art.y + stroke.anchor.y * art.height;
      const w = Math.max(36, stroke.anchor.rx * 2 * art.width);
      const h = Math.max(28, stroke.anchor.ry * 2 * art.height);
      return {
        x: Math.round(cx - w / 2),
        y: Math.round(cy - h / 2),
        width: Math.round(w),
        height: Math.round(h),
        isPhraseTargeted: true,
      };
    }
    return {
      x: art.x,
      y: art.y,
      width: art.width,
      height: art.height,
      isPhraseTargeted: false,
    };
  }

  // 2. Semantic node or takeaway card
  const node = graph.nodes[stroke.targetId];
  const nodeBox = layout.nodes[stroke.targetId];
  if (node && nodeBox) {
    // Math cards: target strictly inside the formula body below the `MATH ·` header divider
    if (node.kind === "math") {
      return computeMathFormulaBodyRect(node, nodeBox);
    }
    if (stroke.targetText) {
      const phraseRect = computeTargetPhraseRect(node, nodeBox, stroke.targetText);
      if (phraseRect) {
        return phraseRect;
      }
    }
    return {
      x: nodeBox.x,
      y: nodeBox.y,
      width: nodeBox.width,
      height: nodeBox.height,
      isPhraseTargeted: false,
    };
  }

  // 3. Visual pin label box
  for (const vl of Object.values(layout.visuals ?? {})) {
    const pinBox = vl.pinBoxes[stroke.targetId];
    if (pinBox) {
      return {
        x: pinBox.x,
        y: pinBox.y,
        width: pinBox.width,
        height: pinBox.height,
        isPhraseTargeted: false,
      };
    }
  }

  // 4. Callout card or group fallback
  const fallbackBox: LayoutBox | undefined =
    layout.callouts?.[stroke.targetId] ?? layout.groups[stroke.targetId];
  if (!fallbackBox) return null;
  return {
    x: fallbackBox.x,
    y: fallbackBox.y,
    width: fallbackBox.width,
    height: fallbackBox.height,
    isPhraseTargeted: false,
  };
}

/**
 * Generates an organic, hand-sketched dry-erase/marker polyline for `circle`, `underline`,
 * `arrow`, or `bracket` strokes.
 * - `circle`: open-ended slightly overlapping 385° hand-drawn ellipse with subtle organic wobble.
 * - `underline`: confident marker sweep with slight upward arc and natural taper.
 * - `arrow`: curved pointing sweep + crisp two-stroke hand-drawn arrowhead.
 * - `bracket`: vertical organic hand-drawn side bracket hugging the left edge.
 */
export function generateOrganicEmphasisPath(
  stroke: SemanticEmphasisStroke,
  targetRect: TargetSubRect
): GeneratedEmphasisStrokePath {
  const rand = createSeededRandom(`${stroke.id}:${stroke.targetId}:${stroke.kind}`);
  const strokeColor =
    stroke.customStrokeColor ??
    EMPHASIS_INK_COLORS[stroke.color] ??
    EMPHASIS_INK_COLORS.vermilion;
  const strokeWidth = stroke.kind === "underline" ? 3.2 : 2.8;

  const dxOffset = stroke.customOffset?.dx ?? 0;
  const dyOffset = stroke.customOffset?.dy ?? 0;

  const rawPoints: ScenePoint[] = [];

  if (stroke.kind === "circle") {
    const padX = targetRect.isPhraseTargeted ? 9 : 14;
    const padY = targetRect.isPhraseTargeted ? 6 : 10;
    const cx = targetRect.x + targetRect.width / 2 + dxOffset;
    const cy = targetRect.y + targetRect.height / 2 + dyOffset;
    const rx = targetRect.width / 2 + padX;
    const ry = targetRect.height / 2 + padY;

    const steps = 44;
    const startAngle = -Math.PI * 0.62 + (rand() - 0.5) * 0.14;
    // 385 degrees (~6.72 rad) so the ellipse overlaps naturally like a real marker circle
    const sweepRad = (385 * Math.PI) / 180;
    const phaseA = rand() * Math.PI * 2;
    const phaseB = rand() * Math.PI * 2;
    const tilt = (rand() - 0.5) * 0.055;
    const cosTilt = Math.cos(tilt);
    const sinTilt = Math.sin(tilt);

    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps;
      const theta = startAngle + u * sweepRad;
      // Slight organic radius drift + natural end-tail lift
      const wobble =
        1 +
        0.032 * Math.sin(theta * 2 + phaseA) +
        0.02 * Math.cos(theta * 3 + phaseB) +
        (u > 0.88 ? (u - 0.88) * 0.32 : 0);
      const lx = Math.cos(theta) * rx * wobble;
      const ly = Math.sin(theta) * ry * wobble;
      rawPoints.push({
        x: cx + lx * cosTilt - ly * sinTilt,
        y: cy + lx * sinTilt + ly * cosTilt,
      });
    }
  } else if (stroke.kind === "underline") {
    const startX = targetRect.x - 4 + dxOffset;
    const endX = targetRect.x + targetRect.width + 6 + dxOffset;
    const baseY = targetRect.y + targetRect.height + 3 + dyOffset;
    const steps = 26;
    const bow = -(2.4 + rand() * 2.2);
    const slope = (rand() - 0.5) * 2.6;
    const phase = rand() * Math.PI * 2;

    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps;
      const x = startX + (endX - startX) * u;
      const arch = Math.sin(u * Math.PI) * bow;
      const jitter = Math.sin(u * Math.PI * 3 + phase) * 0.9;
      const y = baseY + arch + slope * (u - 0.5) + jitter;
      rawPoints.push({ x, y });
    }
  } else if (stroke.kind === "arrow") {
    // Curved pointing arrow sweeping gracefully from upper-left margin toward the target edge
    const tipX = targetRect.x - 6 + dxOffset;
    const tipY = targetRect.y + targetRect.height * 0.48 + dyOffset;
    const startX = tipX - Math.max(46, Math.min(72, targetRect.width * 0.35));
    const startY = tipY - 26 - rand() * 10;
    const ctrlX = (startX + tipX) / 2 - 6;
    const ctrlY = Math.min(startY, tipY) - 14;

    const shaftSteps = 22;
    for (let i = 0; i <= shaftSteps; i += 1) {
      const u = i / shaftSteps;
      const omt = 1 - u;
      const x = omt * omt * startX + 2 * omt * u * ctrlX + u * u * tipX;
      const y = omt * omt * startY + 2 * omt * u * ctrlY + u * u * tipY;
      rawPoints.push({ x, y });
    }

    // Two-stroke hand-drawn arrowhead attached smoothly from the tip
    const prev = rawPoints[rawPoints.length - 2];
    const angle = Math.atan2(tipY - prev.y, tipX - prev.x);
    const headLen = 13;
    const barb1 = {
      x: tipX - headLen * Math.cos(angle - 0.52),
      y: tipY - headLen * Math.sin(angle - 0.52),
    };
    const barb2 = {
      x: tipX - headLen * Math.cos(angle + 0.52),
      y: tipY - headLen * Math.sin(angle + 0.52),
    };
    rawPoints.push(barb1, { x: tipX, y: tipY }, barb2);
  } else {
    // Organic side bracket hugging the left edge of the target
    const bx = targetRect.x - 10 + dxOffset;
    const topY = targetRect.y - 2 + dyOffset;
    const botY = targetRect.y + targetRect.height + 2 + dyOffset;
    const lip = 9;
    const midY = (topY + botY) / 2;

    rawPoints.push(
      { x: bx + lip, y: topY },
      { x: bx + 2, y: topY + 2 },
      { x: bx - 1.5, y: midY - (botY - topY) * 0.18 },
      { x: bx - 3, y: midY },
      { x: bx - 1.5, y: midY + (botY - topY) * 0.18 },
      { x: bx + 2, y: botY - 2 },
      { x: bx + lip, y: botY }
    );
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let totalLength = 0;

  for (let i = 0; i < rawPoints.length; i += 1) {
    const p = rawPoints[i];
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
    if (i > 0) {
      totalLength += Math.hypot(p.x - rawPoints[i - 1].x, p.y - rawPoints[i - 1].y);
    }
  }

  const originX = rawPoints[0]?.x ?? minX;
  const originY = rawPoints[0]?.y ?? minY;
  const relativePoints: Array<readonly [number, number]> = rawPoints.map((p) => [
    Math.round((p.x - originX) * 100) / 100,
    Math.round((p.y - originY) * 100) / 100,
  ]);

  return {
    id: stroke.id,
    originX: Math.round(originX * 100) / 100,
    originY: Math.round(originY * 100) / 100,
    width: Math.max(4, Math.round(maxX - minX)),
    height: Math.max(4, Math.round(maxY - minY)),
    relativePoints,
    absolutePoints: rawPoints,
    strokeColor,
    strokeWidth,
    totalLength: Math.max(1, totalLength),
    targetRect,
  };
}

/**
 * Samples a polyline up to `progress` (0..1) and returns both the drawn prefix
 * and the exact front pen tip coordinates + heading angle so the Skema live cursor
 * tracks the ink stroke seamlessly.
 */
export function samplePolylineProgress(
  points: readonly ScenePoint[],
  progress: number
): {
  readonly drawnPoints: readonly ScenePoint[];
  readonly tip: ScenePoint;
  readonly angle: number;
} {
  if (points.length === 0) {
    return { drawnPoints: [], tip: { x: 0, y: 0 }, angle: 0 };
  }
  if (points.length === 1 || progress <= 0) {
    return { drawnPoints: [points[0]], tip: points[0], angle: 0 };
  }
  if (progress >= 1) {
    const last = points[points.length - 1];
    const prev = points[points.length - 2];
    return {
      drawnPoints: points,
      tip: last,
      angle: Math.atan2(last.y - prev.y, last.x - prev.x),
    };
  }

  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    segLens.push(len);
    totalLen += len;
  }

  const targetLen = totalLen * progress;
  const drawn: ScenePoint[] = [points[0]];
  let walked = 0;
  let tip = points[0];
  let angle = 0;

  for (let i = 0; i < segLens.length; i += 1) {
    const segLen = segLens[i];
    const p0 = points[i];
    const p1 = points[i + 1];
    if (walked + segLen <= targetLen) {
      drawn.push(p1);
      tip = p1;
      angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      walked += segLen;
    } else {
      const rem = Math.max(0, targetLen - walked);
      const frac = segLen > 0 ? rem / segLen : 0;
      tip = {
        x: p0.x + (p1.x - p0.x) * frac,
        y: p0.y + (p1.y - p0.y) * frac,
      };
      angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      drawn.push(tip);
      break;
    }
  }

  return { drawnPoints: drawn, tip, angle };
}

/**
 * Computes a natural curved Bezier arc point between two scene positions using
 * `easeOutCubic`, so the Skema teacher cursor never teleports linearly like a robot.
 */
export function interpolateCurvedArc(
  from: ScenePoint,
  to: ScenePoint,
  rawT: number
): ScenePoint {
  const c = Math.max(0, Math.min(1, rawT));
  const t = 1 - Math.pow(1 - c, 3);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    return { x: from.x + dx * t, y: from.y + dy * t };
  }
  // Subtle perpendicular arc bow (~14% of travel distance, capped cleanly at 68px)
  const bow = Math.min(68, dist * 0.14);
  const nx = -dy / dist;
  const ny = dx / dist;
  const midX = (from.x + to.x) / 2 + nx * bow;
  const midY = (from.y + to.y) / 2 + ny * bow;
  const omt = 1 - t;
  return {
    x: omt * omt * from.x + 2 * omt * t * midX + t * t * to.x,
    y: omt * omt * from.y + 2 * omt * t * midY + t * t * to.y,
  };
}

/**
 * Maps a phrase's character position inside a beat's spoken narration to the exact
 * trigger offset (ms) inside `beatDurationMs`, keeping animation timed to spoken speech.
 */
export function computePhraseTimingOffsetMs(
  narrationText: string | undefined,
  targetText: string | undefined,
  beatDurationMs: number
): number {
  const safeDur = Math.max(900, beatDurationMs);
  if (!narrationText?.trim() || !targetText?.trim()) {
    return Math.round(safeDur * 0.32);
  }
  const cleanNarr = narrationText.replace(/\*\*/g, "").toLowerCase();
  const cleanTarget = targetText.trim().toLowerCase();

  let charIdx = cleanNarr.indexOf(cleanTarget);
  if (charIdx === -1) {
    const words = cleanTarget.split(/\s+/).filter((w) => w.length >= 3);
    for (const w of words) {
      const idx = cleanNarr.indexOf(w);
      if (idx !== -1) {
        charIdx = idx;
        break;
      }
    }
  }

  if (charIdx === -1) {
    return Math.round(safeDur * 0.38);
  }
  const frac = Math.min(0.68, Math.max(0.18, charIdx / Math.max(1, cleanNarr.length)));
  return Math.round(safeDur * frac);
}

/**
 * Resolves a calm scene anchor point for the Skema live cursor when pointing at any
 * semantic target (node, takeaway, visual artwork, pin, callout, or group).
 */
export function resolveCursorTargetPoint(
  targetId: string | undefined,
  layout: LayoutResult | null
): ScenePoint | null {
  if (!targetId || !layout || targetId === "all") return null;

  const nodeBox = layout.nodes[targetId];
  if (nodeBox) {
    return {
      x: nodeBox.x + nodeBox.width - 6,
      y: nodeBox.y + nodeBox.height - 6,
    };
  }

  const vis = layout.visuals?.[targetId];
  if (vis) {
    return {
      x: vis.artworkBox.x + vis.artworkBox.width * 0.52,
      y: vis.artworkBox.y + vis.artworkBox.height * 0.45,
    };
  }

  for (const vl of Object.values(layout.visuals ?? {})) {
    const pinBox = vl.pinBoxes[targetId];
    if (pinBox) {
      return {
        x: pinBox.x + pinBox.width * 0.5,
        y: pinBox.y + pinBox.height * 0.5,
      };
    }
  }

  const callout = layout.callouts?.[targetId];
  if (callout) {
    return {
      x: callout.x + callout.width - 6,
      y: callout.y + callout.height - 6,
    };
  }

  const group = layout.groups[targetId];
  if (group) {
    return {
      x: group.x + Math.min(180, group.width * 0.38),
      y: group.y + 34,
    };
  }

  return null;
}
