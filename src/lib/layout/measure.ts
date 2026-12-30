import type {
  LocalizedVisualPin,
  SemanticCalloutCard,
  SemanticNode,
  SemanticVisual,
} from "../dsl/schema";
import { formatReadableMath, sanitizeLatex, sanitizePlainTitle } from "../../features/canvas/mathSvg";

export interface MeasuredBox {
  readonly width: number;
  readonly height: number;
  readonly wrappedLines: readonly string[];
  readonly contentWidth: number;
  readonly contentHeight: number;
}

let cachedContext: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (cachedContext !== undefined) {
    return cachedContext;
  }
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    cachedContext = canvas.getContext("2d");
    return cachedContext;
  }
  cachedContext = null;
  return null;
}

/**
 * Calibrated single-line text measurement using Canvas 2D in browser and conservative
 * per-glyph advance metrics in headless/Node environments so labels never clip.
 */
export function measureTextWidth(
  text: string,
  fontSizePx: number,
  mono = false
): number {
  const ctx = getMeasureContext();
  const safetyFactor = 1.1;
  if (ctx) {
    ctx.font = `${mono ? "500" : "600"} ${fontSizePx}px ${
      mono ? '"JetBrains Mono", monospace' : '"Inter", sans-serif'
    }`;
    return Math.ceil(ctx.measureText(text).width * safetyFactor);
  }

  const avgFactor = mono ? 0.65 : 0.61;
  let width = 0;
  for (const ch of text) {
    if (mono) {
      width += fontSizePx * avgFactor;
    } else if ("ilI.,;:'!| ".includes(ch)) {
      width += fontSizePx * 0.35;
    } else if ("mwMW@%#".includes(ch)) {
      width += fontSizePx * 0.86;
    } else if (ch >= "A" && ch <= "Z") {
      width += fontSizePx * 0.7;
    } else {
      width += fontSizePx * avgFactor;
    }
  }
  return Math.ceil(width * safetyFactor);
}

export function wrapTextLines(
  text: string,
  maxWidthPx: number,
  fontSizePx: number,
  mono = false
): string[] {
  const rawParagraphs = text.split("\n");
  const lines: string[] = [];

  for (const paragraph of rawParagraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }

    if (mono) {
      if (measureTextWidth(paragraph, fontSizePx, true) <= maxWidthPx) {
        lines.push(paragraph);
        continue;
      }
    }

    const words = trimmed.split(/\s+/);
    let current = "";

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureTextWidth(candidate, fontSizePx, mono) <= maxWidthPx) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
        }
        current = word;
      }
    }
    if (current) {
      lines.push(current);
    }
  }

  return lines.length > 0 ? lines : [text];
}

export function measureSemanticNode(node: SemanticNode): MeasuredBox {
  if (node.kind === "code") {
    const fontSize = 13;
    const lineHeight = 20;
    const codeText = node.code ?? node.label;
    const rawLines = codeText.split("\n").slice(0, 14);
    const headerWidth = measureTextWidth(
      `${node.label}${node.language ? ` (${node.language})` : ""}`,
      13,
      true
    );
    const longestCodeWidth = rawLines.reduce(
      (max, line) => Math.max(max, measureTextWidth(line, fontSize, true)),
      headerWidth
    );
    const contentWidth = Math.max(228, Math.min(468, longestCodeWidth));
    const contentHeight = rawLines.length * lineHeight + 28;
    return {
      width: Math.ceil(contentWidth + 46),
      height: Math.ceil(contentHeight + 36),
      wrappedLines: rawLines,
      contentWidth,
      contentHeight,
    };
  }

  if (node.kind === "math") {
    const rawExpr = sanitizeLatex(node.latex ?? node.label);
    const readableExpr = formatReadableMath(rawExpr);
    const cleanLabel = sanitizePlainTitle(node.label);
    const titleWidth = measureTextWidth(`MATH · ${cleanLabel}`, 11, true) + 12;
    const fracMatches = rawExpr.match(/\\frac\s*\{/g) ?? [];
    const hasFraction =
      fracMatches.length > 0 || rawExpr.includes("\\sum") || rawExpr.includes("\\int");
    const hasDoubleFraction = fracMatches.length >= 2;
    const hasLabeledArrow = rawExpr.includes("\\xrightarrow") || rawExpr.includes("\\xleftarrow");
    const hasBraceAnnotation =
      rawExpr.includes("\\underbrace") || rawExpr.includes("\\overbrace");

    const baseExprWidth = hasDoubleFraction
      ? Math.max(320, readableExpr.length * 9.5 + 84)
      : Math.max(230, readableExpr.length * 10.5 + 64);
    const exprWidth = Math.min(520, baseExprWidth);
    const contentWidth = Math.max(titleWidth, exprWidth);
    const contentHeight = hasFraction
      ? 78
      : hasBraceAnnotation
        ? 72
        : hasLabeledArrow
          ? 66
          : 54;
    return {
      width: Math.ceil(contentWidth + 48),
      height: Math.ceil(contentHeight + 48),
      wrappedLines: [cleanLabel, readableExpr],
      contentWidth,
      contentHeight,
    };
  }

  const labelFontSize = node.kind === "takeaway" ? 15.5 : 15;
  const subtitleFontSize = node.kind === "takeaway" ? 13 : 12;
  const maxInnerWidth =
    node.kind === "takeaway" ? 296 : node.kind === "note" ? 276 : 244;
  const labelLines = wrapTextLines(node.label, maxInnerWidth, labelFontSize, false);
  const subtitleLines = node.subtitle
    ? wrapTextLines(
        node.subtitle,
        maxInnerWidth,
        subtitleFontSize,
        node.kind !== "takeaway"
      )
    : [];

  const maxLabelLine = labelLines.reduce(
    (max, line) => Math.max(max, measureTextWidth(line, labelFontSize, false)),
    0
  );
  const maxSubLine = subtitleLines.reduce(
    (max, line) =>
      Math.max(max, measureTextWidth(line, subtitleFontSize, node.kind !== "takeaway")),
    0
  );

  const contentWidth = Math.max(maxLabelLine, maxSubLine, 102);
  const labelHeight = labelLines.length * 22;
  const subHeight =
    subtitleLines.length > 0
      ? subtitleLines.length * (node.kind === "takeaway" ? 20 : 18) + 8
      : 0;
  const contentHeight = labelHeight + subHeight;

  let width = contentWidth + 46;
  let height = contentHeight + 34;

  if (node.kind === "pill") {
    width = contentWidth + 58;
    height = Math.max(56, contentHeight + 30);
  } else if (node.kind === "database") {
    width = Math.max(182, contentWidth + 50);
    height = Math.max(84, contentHeight + 46);
  } else if (node.kind === "diamond") {
    // Generous inscribed safe rectangle inside a diamond so decision labels never clip or crowd.
    width = Math.ceil(Math.max(204, (contentWidth + 42) * 1.76));
    height = Math.ceil(Math.max(122, (contentHeight + 34) * 1.78));
  } else if (node.kind === "takeaway") {
    width = Math.max(256, contentWidth + 54);
    height = Math.max(94, contentHeight + 44);
  } else if (node.kind === "note") {
    width = Math.max(216, contentWidth + 46);
    height = Math.max(80, contentHeight + 36);
  } else {
    width = Math.max(174, width);
    height = Math.max(68, height);
  }

  return {
    width: Math.ceil(width),
    height: Math.ceil(height),
    wrappedLines: [...labelLines, ...subtitleLines],
    contentWidth: Math.ceil(contentWidth),
    contentHeight: Math.ceil(contentHeight),
  };
}

export function verifyLabelFitsBox(node: SemanticNode, width: number, height: number): boolean {
  const measured = measureSemanticNode(node);
  if (node.kind === "diamond") {
    // Inscribed rectangle at half-height of diamond is width/2 wide and height/2 tall.
    return width >= measured.contentWidth * 1.55 && height >= measured.contentHeight * 1.55;
  }
  return width >= measured.contentWidth + 24 && height >= measured.contentHeight + 20;
}

export interface MeasuredVisualBox {
  readonly totalWidth: number;
  readonly totalHeight: number;
  readonly artworkWidth: number;
  readonly artworkHeight: number;
  readonly leftGutter: number;
  readonly rightGutter: number;
  readonly headerHeight: number;
  readonly bottomPad: number;
}

export function measureVisualPin(pin: LocalizedVisualPin): {
  readonly width: number;
  readonly height: number;
  readonly wrappedLabel: string;
  readonly wrappedNote?: string;
} {
  const maxInner = 208;
  const labelLines = wrapTextLines(pin.label, maxInner, 13, false);
  const noteLines = pin.note ? wrapTextLines(pin.note, maxInner, 11.5, false).slice(0, 3) : [];

  const widestLabel = labelLines.reduce(
    (max, line) => Math.max(max, measureTextWidth(line, 13, false)),
    0
  );
  const widestNote = noteLines.reduce(
    (max, line) => Math.max(max, measureTextWidth(line, 11.5, false)),
    0
  );

  // Comfortable >= 23px horizontal padding per side so localized labels/notes never clip borders.
  const width = Math.ceil(Math.min(276, Math.max(208, Math.max(widestLabel, widestNote) + 48)));
  const height = Math.ceil(
    Math.max(44, labelLines.length * 19 + (noteLines.length > 0 ? noteLines.length * 16 + 4 : 0) + 20)
  );
  return {
    width,
    height,
    wrappedLabel: labelLines.join("\n"),
    ...(noteLines.length > 0 ? { wrappedNote: noteLines.join("\n") } : {}),
  };
}

export function measureSemanticVisual(visual: SemanticVisual): MeasuredVisualBox {
  let artworkWidth = 480;
  let artworkHeight = 360;

  if (visual.aspectRatio === "16:9") {
    artworkWidth = 560;
    artworkHeight = 315;
  } else if (visual.aspectRatio === "1:1") {
    artworkWidth = 400;
    artworkHeight = 400;
  }

  // Lock exactly to natural aspect ratio once image lands.
  if (
    visual.naturalWidth &&
    visual.naturalHeight &&
    visual.naturalWidth > 0 &&
    visual.naturalHeight > 0
  ) {
    const ratio = visual.naturalHeight / visual.naturalWidth;
    artworkHeight = Math.round(Math.min(480, Math.max(260, artworkWidth * ratio)));
    artworkWidth = Math.round(artworkHeight / ratio);
  }

  const hasLabels = visual.targetLabels.length > 0 || visual.pins.length > 0;
  const leftPins = visual.pins.filter((p) => p.side === "left" && p.revealed !== false);
  const rightPins = visual.pins.filter((p) => p.side === "right" && p.revealed !== false);

  const maxLeftPinW = leftPins.reduce((m, p) => Math.max(m, measureVisualPin(p).width), 212);
  const maxRightPinW = rightPins.reduce((m, p) => Math.max(m, measureVisualPin(p).width), 212);

  const leftGutter = hasLabels ? Math.max(248, maxLeftPinW + 38) : 20;
  const rightGutter = hasLabels ? Math.max(248, maxRightPinW + 38) : 20;
  const headerHeight = 40;
  const bottomPad = 26;

  const estimatedLeftHeight = leftPins.reduce((acc, p) => acc + measureVisualPin(p).height + 16, 0);
  const estimatedRightHeight = rightPins.reduce((acc, p) => acc + measureVisualPin(p).height + 16, 0);
  const bodyHeight = Math.max(artworkHeight, estimatedLeftHeight, estimatedRightHeight);

  return {
    totalWidth: Math.ceil(leftGutter + artworkWidth + rightGutter),
    totalHeight: Math.ceil(headerHeight + bodyHeight + bottomPad),
    artworkWidth: Math.ceil(artworkWidth),
    artworkHeight: Math.ceil(artworkHeight),
    leftGutter,
    rightGutter,
    headerHeight,
    bottomPad,
  };
}

export function measureSemanticCallout(callout: SemanticCalloutCard): {
  readonly width: number;
  readonly height: number;
  readonly wrappedTitle: string;
  readonly wrappedBodyLines: readonly string[];
} {
  // Excalidraw fontFamily 3 (Cascadia Code) renders ~12% wider than JetBrains Mono;
  // wrap against a tighter inner column and add generous horizontal padding so bullet lines
  // like "TRADE-OFF AT THE PORE" never clip on the right edge.
  const maxInner = 276;
  const titleLines = wrapTextLines(callout.title.toUpperCase(), maxInner, 12.5, true);
  const wrappedBodyLines: string[] = [];
  let widest = titleLines.reduce(
    (max, l) => Math.max(max, Math.ceil(measureTextWidth(l, 12.5, true) * 1.12)),
    190
  );

  for (const line of callout.lines) {
    const bulletWrapped = wrapTextLines(`• ${line}`, maxInner, 12.5, true);
    for (const w of bulletWrapped) {
      wrappedBodyLines.push(w);
      widest = Math.max(widest, Math.ceil(measureTextWidth(w, 12.5, true) * 1.12));
    }
  }

  const width = Math.ceil(Math.min(436, Math.max(256, widest + 60)));
  const height = Math.ceil(
    titleLines.length * 20 + 16 + wrappedBodyLines.length * 20 + 40
  );
  return {
    width,
    height,
    wrappedTitle: titleLines.join("\n"),
    wrappedBodyLines,
  };
}

/**
 * Measures inline highlight callout boxes (e.g. "Titik paling rentan: sel rambut
 * tidak beregenerasi setelah rusak.") with wrapped monospace metrics and generous
 * horizontal padding per side so callout notes never clip or truncate at borders.
 */
export function measureHighlightCallout(text: string): {
  readonly width: number;
  readonly height: number;
  readonly wrappedText: string;
  readonly lineCount: number;
} {
  const cleaned = text.trim();
  const maxInner = 272;
  const lines = wrapTextLines(cleaned, maxInner, 12, true);
  const widest = lines.reduce(
    (max, l) => Math.max(max, measureTextWidth(l, 12, true)),
    132
  );
  const width = Math.ceil(Math.min(372, Math.max(188, widest + 52)));
  const height = Math.ceil(Math.max(46, lines.length * 19 + 28));
  return {
    width,
    height,
    wrappedText: lines.join("\n"),
    lineCount: lines.length,
  };
}
