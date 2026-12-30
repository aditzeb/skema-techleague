import { convertToExcalidrawElements } from "@excalidraw/excalidraw";
import type { BinaryFiles, BinaryFileData } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type {
  LocalizedVisualPin,
  SemanticCalloutCard,
  SemanticEdge,
  SemanticEmphasisStroke,
  SemanticGraphState,
  SemanticGroup,
  SemanticGroupTint,
  SemanticNode,
  SemanticSectionPill,
  SemanticVisual,
} from "../../lib/dsl/schema";
import type { LayoutBox, LayoutResult, VisualLayoutBox } from "../../lib/layout/elkLayout";
import {
  measureHighlightCallout,
  measureSemanticCallout,
  measureTextWidth,
  measureVisualPin,
} from "../../lib/layout/measure";
import {
  generateOrganicEmphasisPath,
  resolveEmphasisTargetRect,
} from "./emphasisStrokes";
import { buildMathNodeSvg } from "./mathSvg";
import { expandWithBoundElements } from "../compositor/videoPlan";

export interface SkemaElementCustomData {
  readonly skemaManaged: true;
  readonly skemaRole:
    | "group"
    | "group-label"
    | "node"
    | "node-decor"
    | "bound-text"
    | "edge"
    | "highlight"
    | "highlight-callout"
    | "section-pill"
    | "emphasis-stroke"
    | "visual-placeholder"
    | "visual-image"
    | "visual-title"
    | "visual-pin-dot"
    | "visual-pin-leader"
    | "visual-pin-label"
    | "callout-card";
  readonly semanticId: string;
  readonly parentVisualId?: string;
  readonly targetSemanticId?: string;
  readonly baseOriginX?: number;
  readonly baseOriginY?: number;
}

export interface CanvasSceneBuildResult {
  readonly elements: readonly ExcalidrawElement[];
  readonly files: BinaryFiles;
  readonly elementIdsBySemanticId: Record<string, string[]>;
}

const GROUP_TINT_STYLES: Record<
  SemanticGroupTint,
  { readonly bg: string; readonly stroke: string }
> = {
  neutral: { bg: "#F8F9FA", stroke: "#9CA3AF" },
  cobalt: { bg: "#EFF6FF", stroke: "#2563EB" },
  slate: { bg: "#F1F5F9", stroke: "#64748B" },
  warm: { bg: "#FAFAF9", stroke: "#78716C" },
};

function getNodeColors(
  node: SemanticNode,
  isHighlighted: boolean
): { readonly stroke: string; readonly bg: string; readonly strokeWidth: number } {
  if (isHighlighted || node.emphasis === "accent") {
    return {
      stroke: "#2563EB",
      bg: node.emphasis === "accent" ? "#EFF6FF" : "#FFFFFF",
      strokeWidth: 2,
    };
  }
  if (node.emphasis === "primary") {
    return {
      stroke: "#111827",
      bg: "#FFFFFF",
      strokeWidth: 2,
    };
  }
  if (node.emphasis === "muted") {
    return {
      stroke: "#6B7280",
      bg: "#F8F9FA",
      strokeWidth: 1,
    };
  }
  if (node.kind === "note" || node.kind === "code") {
    return {
      stroke: "#4B5563",
      bg: "#F8F9FA",
      strokeWidth: 1.5,
    };
  }
  return {
    stroke: "#111827",
    bg: "#FFFFFF",
    strokeWidth: 1.5,
  };
}

function buildGroupSkeletons(
  group: SemanticGroup,
  box: LayoutBox
): Record<string, unknown>[] {
  const palette = GROUP_TINT_STYLES[group.tint] ?? GROUP_TINT_STYLES.neutral;
  const customData: SkemaElementCustomData = {
    skemaManaged: true,
    skemaRole: "group",
    semanticId: group.id,
  };

  return [
    {
      id: `skema-group-${group.id}`,
      type: "rectangle",
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      strokeColor: palette.stroke,
      backgroundColor: palette.bg,
      fillStyle: "solid",
      strokeStyle: "dashed",
      strokeWidth: 1.25,
      roughness: 0,
      roundness: { type: 3, value: 6 },
      opacity: 92,
      customData,
    },
    {
      id: `skema-group-title-${group.id}`,
      type: "text",
      x: box.x + 14,
      y: box.y + 12,
      text: group.title.toUpperCase(),
      fontSize: 12,
      fontFamily: 3,
      strokeColor: group.tint === "cobalt" ? "#2563EB" : "#4B5563",
      customData: {
        skemaManaged: true,
        skemaRole: "group-label",
        semanticId: group.id,
      } satisfies SkemaElementCustomData,
    },
  ];
}

export interface CanvasMaskConfig {
  readonly enabled: boolean;
  readonly revealedIds: ReadonlySet<string>;
}

function isTargetMasked(
  semanticId: string,
  maskConfig: CanvasMaskConfig | null | undefined
): boolean {
  if (!maskConfig?.enabled) return false;
  return !maskConfig.revealedIds.has(semanticId);
}

function buildNodeSkeletons(
  node: SemanticNode,
  box: LayoutBox,
  isHighlighted: boolean,
  files: BinaryFiles,
  masked = false
): Record<string, unknown>[] {
  const colors = getNodeColors(node, isHighlighted);
  const baseCustomData: SkemaElementCustomData = {
    skemaManaged: true,
    skemaRole: "node",
    semanticId: node.id,
  };

  if (masked) {
    return [
      {
        id: `skema-node-${node.id}`,
        type: "rectangle",
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        strokeColor: "#2563EB",
        backgroundColor: "#111827",
        fillStyle: "solid",
        strokeStyle: "dashed",
        strokeWidth: 2,
        roughness: 0,
        roundness: { type: 3, value: 6 },
        label: {
          text: "TAP TO REVEAL",
          fontSize: 12.5,
          fontFamily: 3,
          strokeColor: "#F9FAFB",
          textAlign: "center",
          verticalAlign: "middle",
        },
        customData: baseCustomData,
      },
    ];
  }

  if (node.kind === "math") {
    const latex = node.latex ?? node.label;
    const svg = buildMathNodeSvg(node.label, latex, box.width, box.height, node.emphasis);
    const fileId = `skema-math-file-${node.id}` as BinaryFileData["id"];
    files[fileId] = {
      id: fileId,
      dataURL: svg.dataURL as BinaryFileData["dataURL"],
      mimeType: "image/svg+xml",
      created: Date.now(),
      lastRetrieved: Date.now(),
    };

    return [
      {
        id: `skema-node-${node.id}`,
        type: "image",
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        fileId,
        status: "saved",
        customData: baseCustomData,
      },
    ];
  }

  if (node.kind === "code") {
    const header = `${node.label}${node.language ? ` [${node.language}]` : ""}`;
    const bodyText = `${header}\n${"─".repeat(Math.min(34, Math.max(12, header.length)))}\n${
      node.code ?? ""
    }`.trim();

    return [
      {
        id: `skema-node-${node.id}`,
        type: "rectangle",
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        strokeColor: colors.stroke,
        backgroundColor: "#F8F9FA",
        fillStyle: "solid",
        strokeWidth: colors.strokeWidth,
        roughness: 0,
        roundness: { type: 3, value: 4 },
        label: {
          text: bodyText,
          fontSize: 13,
          fontFamily: 3,
          strokeColor: "#111827",
          textAlign: "left",
          verticalAlign: "middle",
        },
        customData: baseCustomData,
      },
    ];
  }

  const labelText = node.subtitle ? `${node.label}\n${node.subtitle}` : node.label;

  if (node.kind === "diamond") {
    return [
      {
        id: `skema-node-${node.id}`,
        type: "diamond",
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        strokeColor: colors.stroke,
        backgroundColor: colors.bg,
        fillStyle: "solid",
        strokeWidth: colors.strokeWidth,
        roughness: 0,
        label: {
          text: labelText,
          fontSize: 14,
          fontFamily: 2,
          strokeColor: "#111827",
          textAlign: "center",
          verticalAlign: "middle",
        },
        customData: baseCustomData,
      },
    ];
  }

  if (node.kind === "database") {
    const capHeight = 16;
    return [
      {
        id: `skema-node-${node.id}`,
        type: "rectangle",
        x: box.x,
        y: box.y + capHeight / 2,
        width: box.width,
        height: box.height - capHeight / 2,
        strokeColor: colors.stroke,
        backgroundColor: colors.bg,
        fillStyle: "solid",
        strokeWidth: colors.strokeWidth,
        roughness: 0,
        roundness: { type: 3, value: 6 },
        label: {
          text: labelText,
          fontSize: 14,
          fontFamily: 2,
          strokeColor: "#111827",
          textAlign: "center",
          verticalAlign: "middle",
        },
        customData: baseCustomData,
      },
      {
        id: `skema-node-dbcap-${node.id}`,
        type: "ellipse",
        x: box.x,
        y: box.y,
        width: box.width,
        height: capHeight,
        strokeColor: colors.stroke,
        backgroundColor: "#F8F9FA",
        fillStyle: "solid",
        strokeWidth: colors.strokeWidth,
        roughness: 0,
        customData: {
          skemaManaged: true,
          skemaRole: "node-decor",
          semanticId: node.id,
        } satisfies SkemaElementCustomData,
      },
    ];
  }

  if (node.kind === "takeaway") {
    const isCobalt = node.takeawayTone === "cobalt";
    const bg = isCobalt ? "#EFF6FF" : "#FEF3C7";
    const border = isCobalt ? "#2563EB" : "#D97706";
    const textColor = isCobalt ? "#1E3A8A" : "#78350F";

    return [
      {
        id: `skema-node-${node.id}`,
        type: "rectangle",
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        strokeColor: border,
        backgroundColor: bg,
        fillStyle: "solid",
        strokeStyle: "solid",
        strokeWidth: 1.75,
        roughness: 0,
        roundness: { type: 3, value: 12 },
        label: {
          text: labelText,
          fontSize: 14,
          fontFamily: 2,
          strokeColor: textColor,
          textAlign: "left",
          verticalAlign: "middle",
        },
        customData: baseCustomData,
      },
    ];
  }

  const isPill = node.kind === "pill";
  const isNote = node.kind === "note";

  return [
    {
      id: `skema-node-${node.id}`,
      type: "rectangle",
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      strokeColor: colors.stroke,
      backgroundColor: colors.bg,
      fillStyle: "solid",
      strokeStyle: isNote ? "dashed" : "solid",
      strokeWidth: colors.strokeWidth,
      roughness: 0,
      roundness: isPill
        ? { type: 3, value: Math.round(box.height / 2) }
        : { type: 3, value: 6 },
      label: {
        text: labelText,
        fontSize: isNote ? 13 : 14,
        fontFamily: 2,
        strokeColor: "#111827",
        textAlign: "center",
        verticalAlign: "middle",
      },
      customData: baseCustomData,
    },
  ];
}

function buildEdgeSkeleton(
  edge: SemanticEdge,
  points: readonly { readonly x: number; readonly y: number }[],
  isPinBridge = false
): Record<string, unknown> | null {
  if (points.length < 2) {
    return null;
  }

  const origin = points[0];
  const relativePoints = points.map((pt) => [
    Math.round(pt.x - origin.x),
    Math.round(pt.y - origin.y),
  ]);

  const isHighlight = edge.style === "highlight" || isPinBridge;
  const isDashed = edge.style === "dashed" || isPinBridge;

  return {
    id: `skema-edge-${edge.id}`,
    type: "arrow",
    x: Math.round(origin.x),
    y: Math.round(origin.y),
    points: relativePoints,
    strokeColor: isHighlight ? "#2563EB" : "#111827",
    strokeWidth: isPinBridge ? 1.85 : isHighlight ? 2 : 1.5,
    strokeStyle: isDashed ? "dashed" : "solid",
    roughness: 0,
    endArrowhead: "arrow",
    ...(edge.label
      ? {
          label: {
            text: edge.label,
            fontSize: 12,
            fontFamily: 3,
            strokeColor: isHighlight ? "#2563EB" : "#4B5563",
          },
        }
      : {}),
    customData: {
      skemaManaged: true,
      skemaRole: "edge",
      semanticId: edge.id,
    } satisfies SkemaElementCustomData,
  };
}

function buildHighlightSkeletons(
  targetId: string,
  box: LayoutBox,
  callout?: string,
  calloutBox?: LayoutBox
): Record<string, unknown>[] {
  const skeletons: Record<string, unknown>[] = [
    {
      id: `skema-highlight-${targetId}`,
      type: "rectangle",
      x: box.x - 8,
      y: box.y - 8,
      width: box.width + 16,
      height: box.height + 16,
      strokeColor: "#2563EB",
      backgroundColor: "transparent",
      strokeStyle: "dashed",
      strokeWidth: 2,
      roughness: 0,
      roundness: { type: 3, value: 8 },
      customData: {
        skemaManaged: true,
        skemaRole: "highlight",
        semanticId: targetId,
      } satisfies SkemaElementCustomData,
    },
  ];

  if (callout && callout.trim()) {
    const measured = measureHighlightCallout(callout);
    const placed: LayoutBox = calloutBox ?? {
      id: `hl_callout_${targetId}`,
      x: Math.round(box.x + box.width + 24),
      y: Math.round(box.y + (box.height - measured.height) / 2),
      width: measured.width,
      height: measured.height,
    };

    // Connect target side edge to side callout box cleanly (outside vertical arrow lanes)
    const calloutOnLeft = placed.x + placed.width / 2 < box.x + box.width / 2;
    const startX = calloutOnLeft ? box.x - 8 : box.x + box.width + 8;
    const startY = Math.round(box.y + box.height / 2);
    const endX = calloutOnLeft ? placed.x + placed.width : placed.x;
    const endY = Math.round(placed.y + placed.height / 2);

    skeletons.push({
      id: `skema-callout-link-${targetId}`,
      type: "arrow",
      x: startX,
      y: startY,
      points: [
        [0, 0],
        [Math.round(endX - startX), Math.round(endY - startY)],
      ],
      strokeColor: "#2563EB",
      strokeWidth: 1.25,
      strokeStyle: "dashed",
      roughness: 0,
      startArrowhead: null,
      endArrowhead: null,
      customData: {
        skemaManaged: true,
        skemaRole: "highlight-callout",
        semanticId: targetId,
      } satisfies SkemaElementCustomData,
    });

    skeletons.push({
      id: `skema-callout-${targetId}`,
      type: "rectangle",
      x: placed.x,
      y: placed.y,
      width: placed.width,
      height: placed.height,
      strokeColor: "#2563EB",
      backgroundColor: "#EFF6FF",
      fillStyle: "solid",
      strokeWidth: 1.25,
      roughness: 0,
      roundness: { type: 3, value: 4 },
      label: {
        text: measured.wrappedText,
        fontSize: 12,
        fontFamily: 3,
        strokeColor: "#111827",
        textAlign: "left",
        verticalAlign: "middle",
      },
      customData: {
        skemaManaged: true,
        skemaRole: "highlight-callout",
        semanticId: targetId,
      } satisfies SkemaElementCustomData,
    });
  }

  return skeletons;
}

export function isSkemaManagedElement(el: ExcalidrawElement): boolean {
  const custom = el.customData as Partial<SkemaElementCustomData> | undefined;
  if (custom?.skemaManaged) {
    return true;
  }
  if (typeof el.id === "string" && el.id.startsWith("skema-")) {
    return true;
  }
  if (
    el.type === "text" &&
    typeof el.containerId === "string" &&
    el.containerId.startsWith("skema-")
  ) {
    return true;
  }
  return false;
}

export function getSemanticIdFromElement(el: ExcalidrawElement): string | null {
  const custom = el.customData as Partial<SkemaElementCustomData> | undefined;
  if (typeof custom?.semanticId === "string" && custom.semanticId.length > 0) {
    return custom.semanticId;
  }
  return null;
}

function buildVisualPinSkeletons(
  visual: SemanticVisual,
  artworkBox: LayoutBox,
  pin: LocalizedVisualPin,
  pinBox: LayoutBox,
  isHighlighted: boolean,
  masked = false
): Record<string, unknown>[] {
  const anchorX = Math.round(artworkBox.x + pin.anchorX * artworkBox.width);
  const anchorY = Math.round(artworkBox.y + pin.anchorY * artworkBox.height);
  const pinCenterX = pinBox.x + pinBox.width / 2;
  const pinCenterY = Math.round(pinBox.y + pinBox.height / 2);
  const onLeftSide = pinCenterX < anchorX;

  const boxEdgeX = onLeftSide ? pinBox.x + pinBox.width : pinBox.x;
  // Elbow point lies just outside the artwork frame so leader lines never cross artwork edges awkwardly.
  const elbowX = onLeftSide
    ? Math.round(Math.min(artworkBox.x - 14, boxEdgeX + 22))
    : Math.round(Math.max(artworkBox.x + artworkBox.width + 14, boxEdgeX - 22));

  const leaderPoints = [
    [0, 0],
    [elbowX - anchorX, pinCenterY - anchorY],
    [boxEdgeX - anchorX, pinCenterY - anchorY],
  ];

  const measuredPin = measureVisualPin(pin);
  const labelText = masked
    ? "KETUK UNTUK BUKA"
    : measuredPin.wrappedNote
      ? `${measuredPin.wrappedLabel}\n${measuredPin.wrappedNote}`
      : measuredPin.wrappedLabel;

  return [
    {
      id: `skema-vpin-leader-${pin.id}`,
      type: "arrow",
      x: anchorX,
      y: anchorY,
      points: leaderPoints,
      strokeColor: "#2563EB",
      strokeWidth: isHighlighted ? 2 : 1.5,
      strokeStyle: "solid",
      roughness: 0,
      startArrowhead: null,
      endArrowhead: null,
      customData: {
        skemaManaged: true,
        skemaRole: "visual-pin-leader",
        semanticId: pin.id,
        parentVisualId: visual.id,
      } satisfies SkemaElementCustomData,
    },
    {
      id: `skema-vpin-dot-${pin.id}`,
      type: "ellipse",
      x: anchorX - 5,
      y: anchorY - 5,
      width: 10,
      height: 10,
      strokeColor: "#FFFFFF",
      backgroundColor: "#2563EB",
      fillStyle: "solid",
      strokeWidth: 1.5,
      roughness: 0,
      customData: {
        skemaManaged: true,
        skemaRole: "visual-pin-dot",
        semanticId: pin.id,
        parentVisualId: visual.id,
      } satisfies SkemaElementCustomData,
    },
    {
      id: `skema-vpin-label-${pin.id}`,
      type: "rectangle",
      x: pinBox.x,
      y: pinBox.y,
      width: pinBox.width,
      height: pinBox.height,
      strokeColor: masked ? "#2563EB" : isHighlighted ? "#2563EB" : "#111827",
      backgroundColor: masked ? "#111827" : isHighlighted ? "#EFF6FF" : "#FFFFFF",
      fillStyle: "solid",
      strokeStyle: masked ? "dashed" : "solid",
      strokeWidth: masked || isHighlighted ? 2 : 1.5,
      roughness: 0,
      roundness: { type: 3, value: 4 },
      label: {
        text: labelText,
        fontSize: masked ? 11.5 : 12.5,
        fontFamily: masked ? 3 : 2,
        strokeColor: masked ? "#F9FAFB" : "#111827",
        textAlign: masked ? "center" : "left",
        verticalAlign: "middle",
      },
      customData: {
        skemaManaged: true,
        skemaRole: "visual-pin-label",
        semanticId: pin.id,
        parentVisualId: visual.id,
      } satisfies SkemaElementCustomData,
    },
  ];
}

function buildVisualSkeletons(
  visual: SemanticVisual,
  visLayout: VisualLayoutBox,
  highlights: SemanticGraphState["highlights"],
  files: BinaryFiles,
  hydratedVisualFiles: BinaryFiles,
  maskConfig?: CanvasMaskConfig | null
): Record<string, unknown>[] {
  const { artworkBox, pinBoxes } = visLayout;
  const skeletons: Record<string, unknown>[] = [];

  // Minimal Swiss architectural title header above the illustration frame (wide enough so never truncated)
  const visualTitleText = `GAMBAR · ${visual.title.toUpperCase()}`;
  const visualTitleWidth = Math.max(
    artworkBox.width,
    Math.ceil(measureTextWidth(visualTitleText, 12, true) + 56)
  );
  skeletons.push({
    id: `skema-visual-title-${visual.id}`,
    type: "text",
    x: artworkBox.x,
    y: artworkBox.y - 28,
    width: visualTitleWidth,
    text: visualTitleText,
    fontSize: 11.5,
    fontFamily: 3,
    strokeColor: "#4B5563",
    autoResize: true,
    customData: {
      skemaManaged: true,
      skemaRole: "visual-title",
      semanticId: visual.id,
    } satisfies SkemaElementCustomData,
  });

  const hydratedFile =
    visual.status === "ready" && visual.fileId
      ? hydratedVisualFiles[visual.fileId]
      : undefined;

  if (visual.status === "ready" && visual.fileId && hydratedFile) {
    files[visual.fileId] = hydratedFile;

    // Subtle hairline white backing frame so illustration blends onto paper-white canvas cleanly
    skeletons.push({
      id: `skema-visual-img-${visual.id}`,
      type: "image",
      x: artworkBox.x,
      y: artworkBox.y,
      width: artworkBox.width,
      height: artworkBox.height,
      fileId: visual.fileId,
      status: "saved",
      customData: {
        skemaManaged: true,
        skemaRole: "visual-image",
        semanticId: visual.id,
      } satisfies SkemaElementCustomData,
    });

    // Render revealed callout pins (anchor dot + non-crossing angled leader + editable label box)
    for (const pin of visual.pins) {
      if (pin.revealed === false) continue;
      const pinBox = pinBoxes[pin.id];
      if (!pinBox) continue;
      skeletons.push(
        ...buildVisualPinSkeletons(
          visual,
          artworkBox,
          pin,
          pinBox,
          Boolean(highlights[pin.id]),
          isTargetMasked(pin.id, maskConfig)
        )
      );
    }
  } else {
    // Calm architectural hairline placeholder while painting, anchoring, hydrating, or error
    const statusLabel =
      visual.status === "error"
        ? visual.errorMessage || "Visual unavailable — diagram mode active"
        : visual.status === "anchoring"
          ? `Anchoring labels...\n${visual.title}`
          : visual.status === "ready"
            ? `Loading illustration...\n${visual.title}`
            : `Painting visual...\n${visual.title}`;

    skeletons.push({
      id: `skema-visual-ph-${visual.id}`,
      type: "rectangle",
      x: artworkBox.x,
      y: artworkBox.y,
      width: artworkBox.width,
      height: artworkBox.height,
      strokeColor: visual.status === "error" ? "#111827" : "#D1D5DB",
      backgroundColor: "#F8F9FA",
      fillStyle: "solid",
      strokeStyle: visual.status === "error" ? "solid" : "dashed",
      strokeWidth: 1.25,
      roughness: 0,
      roundness: { type: 3, value: 4 },
      label: {
        text: statusLabel,
        fontSize: 13,
        fontFamily: 3,
        strokeColor: visual.status === "error" ? "#111827" : "#4B5563",
        textAlign: "center",
        verticalAlign: "middle",
      },
      customData: {
        skemaManaged: true,
        skemaRole: "visual-placeholder",
        semanticId: visual.id,
      } satisfies SkemaElementCustomData,
    });
  }

  return skeletons;
}

function buildCalloutCardSkeleton(
  card: SemanticCalloutCard,
  box: LayoutBox
): Record<string, unknown> {
  const isAccent = card.emphasis === "accent";
  const measured = measureSemanticCallout(card);
  const divider = "─".repeat(Math.min(28, Math.max(10, card.title.length)));
  const body = measured.wrappedBodyLines.join("\n");

  return {
    id: `skema-callout-card-${card.id}`,
    type: "rectangle",
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    strokeColor: isAccent ? "#2563EB" : "#111827",
    backgroundColor: isAccent ? "#EFF6FF" : "#F8F9FA",
    fillStyle: "solid",
    strokeWidth: isAccent ? 1.75 : 1.25,
    roughness: 0,
    roundness: { type: 3, value: 4 },
    label: {
      text: `${measured.wrappedTitle}\n${divider}\n${body}`,
      fontSize: 12.5,
      fontFamily: 3,
      strokeColor: "#111827",
      textAlign: "left",
      verticalAlign: "middle",
    },
    customData: {
      skemaManaged: true,
      skemaRole: "callout-card",
      semanticId: card.id,
      parentVisualId: card.visualId,
    } satisfies SkemaElementCustomData,
  };
}

function buildSectionPillSkeleton(
  pill: SemanticSectionPill,
  targetBox: LayoutBox
): Record<string, unknown> {
  const isCobalt = pill.tone === "cobalt";
  const fill = isCobalt ? "#2563EB" : "#EF4444";
  const stroke = isCobalt ? "#1D4ED8" : "#DC2626";
  const textW = measureTextWidth(pill.title, 12, false);
  const pillW = Math.max(92, Math.min(260, textW + 26));
  const pillH = 26;

  return {
    id: `skema-section-pill-${pill.id}`,
    type: "rectangle",
    x: Math.round(targetBox.x + 12),
    y: Math.round(targetBox.y - pillH - 10),
    width: pillW,
    height: pillH,
    strokeColor: stroke,
    backgroundColor: fill,
    fillStyle: "solid",
    strokeWidth: 1.25,
    roughness: 0,
    roundness: { type: 3, value: 13 },
    label: {
      text: pill.title,
      fontSize: 12,
      fontFamily: 2,
      strokeColor: "#FFFFFF",
      textAlign: "center",
      verticalAlign: "middle",
    },
    customData: {
      skemaManaged: true,
      skemaRole: "section-pill",
      semanticId: pill.id,
      targetSemanticId: pill.targetId,
    } satisfies SkemaElementCustomData,
  };
}

function stableSeed(key: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return Math.max(1, h & 0x7fffffff);
}

function buildEmphasisFreeDrawElement(
  stroke: SemanticEmphasisStroke,
  graph: SemanticGraphState,
  layout: LayoutResult
): ExcalidrawElement | null {
  if (stroke.userDeleted) return null;
  const targetRect = resolveEmphasisTargetRect(stroke, graph, layout);
  if (!targetRect) return null;

  const basePath = generateOrganicEmphasisPath(
    { ...stroke, customOffset: undefined },
    targetRect
  );
  const finalPath = stroke.customOffset
    ? generateOrganicEmphasisPath(stroke, targetRect)
    : basePath;

  const pts = finalPath.relativePoints.map(([x, y]) => [x, y] as const);
  if (pts.length < 2) return null;

  const lastPt = pts[pts.length - 1];
  const seed = stableSeed(`emp:${stroke.id}`);

  return {
    id: `skema-emphasis-${stroke.id}`,
    type: "freedraw",
    x: finalPath.originX,
    y: finalPath.originY,
    width: finalPath.width,
    height: finalPath.height,
    angle: 0,
    strokeColor: finalPath.strokeColor,
    backgroundColor: "transparent",
    fillStyle: "solid",
    strokeWidth: Math.max(0.95, Math.min(1.4, Number((finalPath.strokeWidth * 0.4).toFixed(2)))),
    strokeStyle: "solid",
    roughness: 1,
    opacity: 96,
    groupIds: [],
    frameId: null,
    index: null,
    roundness: null,
    seed,
    version: 1,
    versionNonce: seed ^ 0x5bf03635,
    isDeleted: false,
    boundElements: null,
    updated: Date.now(),
    link: null,
    locked: false,
    points: pts,
    pressures: [],
    simulatePressure: true,
    lastCommittedPoint: lastPt,
    customData: {
      skemaManaged: true,
      skemaRole: "emphasis-stroke",
      semanticId: stroke.id,
      baseOriginX: basePath.originX,
      baseOriginY: basePath.originY,
    } satisfies SkemaElementCustomData,
  } as unknown as ExcalidrawElement;
}

export interface EphemeralCanvasFocus {
  readonly targetId: string;
  readonly mode: "preview" | "pulse";
}

/**
 * Builds deterministic Excalidraw elements from SemanticGraphState + LayoutResult,
 * while preserving user-created elements (such as freehand ink strokes and manual notes).
 */
export function buildExcalidrawScene(
  graph: SemanticGraphState,
  layout: LayoutResult,
  existingElements: readonly ExcalidrawElement[] = [],
  hydratedVisualFiles: BinaryFiles = {},
  ephemeralFocus: EphemeralCanvasFocus | null = null,
  maskConfig: CanvasMaskConfig | null = null,
  animatingEmphasisIds?: ReadonlySet<string>
): CanvasSceneBuildResult {
  const skeletons: Record<string, unknown>[] = [];
  const files: BinaryFiles = {};

  // 1. Groups first (z-order background layer)
  for (const group of Object.values(graph.groups)) {
    const box = layout.groups[group.id];
    if (!box) continue;
    skeletons.push(...buildGroupSkeletons(group, box));
  }

  // 2. Painted visuals & their anchored callout pins
  for (const visual of Object.values(graph.visuals ?? {})) {
    const visLayout = layout.visuals?.[visual.id];
    if (!visLayout) continue;
    skeletons.push(
      ...buildVisualSkeletons(
        visual,
        visLayout,
        graph.highlights,
        files,
        hydratedVisualFiles,
        maskConfig
      )
    );
  }

  // 3. Architectural side-note / scale_note callout cards
  for (const card of Object.values(graph.callouts ?? {})) {
    const box = layout.callouts?.[card.id];
    if (!box) continue;
    skeletons.push(buildCalloutCardSkeleton(card, box));
  }

  // 4. Edges behind nodes (dashed cobalt bridge arrows when branching from a visual callout pin)
  const pinIdSet = new Set<string>();
  for (const vis of Object.values(graph.visuals ?? {})) {
    for (const pin of vis.pins) {
      pinIdSet.add(pin.id);
    }
  }
  for (const edge of Object.values(graph.edges)) {
    const route = layout.edges[edge.id];
    if (!route) continue;
    const isPinBridge = pinIdSet.has(edge.from);
    const edgeSkel = buildEdgeSkeleton(edge, route.points, isPinBridge);
    if (edgeSkel) {
      skeletons.push(edgeSkel);
    }
  }

  // 5. Semantic nodes (mask answer/quiz/note or non-pin board nodes when maskConfig.enabled)
  const hasPins = Object.values(graph.visuals ?? {}).some(
    (vis) => vis.status === "ready" && vis.pins.length > 0
  );
  for (const node of Object.values(graph.nodes)) {
    const box = layout.nodes[node.id];
    if (!box) continue;
    const isHighlighted = Boolean(graph.highlights[node.id]);
    const shouldMaskNode =
      isTargetMasked(node.id, maskConfig) &&
      (node.kind === "note" ||
        node.emphasis === "accent" ||
        !hasPins);
    skeletons.push(...buildNodeSkeletons(node, box, isHighlighted, files, shouldMaskNode));
  }

  // 6. Floating section pills above key groups or takeaway blocks
  for (const pill of Object.values(graph.sectionPills ?? {})) {
    const targetBox: LayoutBox | undefined =
      layout.nodes[pill.targetId] ??
      layout.groups[pill.targetId] ??
      layout.visuals?.[pill.targetId]?.artworkBox ??
      layout.callouts?.[pill.targetId];
    if (!targetBox) continue;
    skeletons.push(buildSectionPillSkeleton(pill, targetBox));
  }

  // 7. Highlights & callout annotations (top layer)
  for (const hl of Object.values(graph.highlights)) {
    let targetBox: LayoutBox | undefined =
      layout.nodes[hl.targetId] ??
      layout.groups[hl.targetId] ??
      layout.visuals?.[hl.targetId]?.artworkBox ??
      layout.callouts?.[hl.targetId];

    if (!targetBox) {
      for (const visLayout of Object.values(layout.visuals ?? {})) {
        if (visLayout.pinBoxes[hl.targetId]) {
          targetBox = visLayout.pinBoxes[hl.targetId];
          break;
        }
      }
    }

    if (!targetBox) continue;
    skeletons.push(
      ...buildHighlightSkeletons(
        hl.targetId,
        targetBox,
        hl.callout,
        layout.highlightCallouts?.[hl.targetId]
      )
    );
  }

  // 7. Ephemeral hover preview / 600ms click focus pulse ring (never persisted)
  if (ephemeralFocus) {
    let focusBox: LayoutBox | undefined =
      layout.nodes[ephemeralFocus.targetId] ??
      layout.groups[ephemeralFocus.targetId] ??
      layout.visuals?.[ephemeralFocus.targetId]?.artworkBox ??
      layout.callouts?.[ephemeralFocus.targetId];

    if (!focusBox) {
      for (const visLayout of Object.values(layout.visuals ?? {})) {
        if (visLayout.pinBoxes[ephemeralFocus.targetId]) {
          focusBox = visLayout.pinBoxes[ephemeralFocus.targetId];
          break;
        }
      }
    }

    if (focusBox) {
      const isPulse = ephemeralFocus.mode === "pulse";
      const pad = isPulse ? 10 : 7;
      skeletons.push({
        id: `skema-ephemeral-focus-${ephemeralFocus.targetId}`,
        type: "rectangle",
        x: focusBox.x - pad,
        y: focusBox.y - pad,
        width: focusBox.width + pad * 2,
        height: focusBox.height + pad * 2,
        strokeColor: "#2563EB",
        backgroundColor: isPulse ? "#EFF6FF" : "transparent",
        fillStyle: "solid",
        strokeStyle: isPulse ? "solid" : "dashed",
        strokeWidth: isPulse ? 2.5 : 1.5,
        opacity: isPulse ? 42 : 70,
        roughness: 0,
        roundness: { type: 3, value: 8 },
        customData: {
          skemaManaged: true,
          skemaRole: "highlight",
          semanticId: ephemeralFocus.targetId,
        } satisfies SkemaElementCustomData,
      });
    }
  }

  const rawGenerated = convertToExcalidrawElements(
    skeletons as unknown as Parameters<typeof convertToExcalidrawElements>[0],
    { regenerateIds: false }
  );

  // Stamp customData onto bound child text elements created by convertToExcalidrawElements
  // so every bound containerId label always inherits its container's semanticId and parentVisualId.
  // NOTE: Do NOT guard with !isSkemaManagedElement(el) because isSkemaManagedElement returns true
  // for text elements whose containerId starts with "skema-" even before customData is stamped!
  const containerCustomById = new Map<string, Partial<SkemaElementCustomData>>();
  for (const el of rawGenerated) {
    const custom = el.customData as Partial<SkemaElementCustomData> | undefined;
    if (custom?.semanticId) {
      containerCustomById.set(el.id, custom);
    }
  }

  const generated = rawGenerated.map((el) => {
    if (el.type === "text" && el.containerId && !getSemanticIdFromElement(el)) {
      const parentCustom = containerCustomById.get(el.containerId);
      if (parentCustom?.semanticId) {
        return {
          ...el,
          customData: {
            skemaManaged: true,
            skemaRole: "bound-text",
            semanticId: parentCustom.semanticId,
            ...(parentCustom.parentVisualId
              ? { parentVisualId: parentCustom.parentVisualId }
              : {}),
            ...(parentCustom.targetSemanticId
              ? { targetSemanticId: parentCustom.targetSemanticId }
              : {}),
          } satisfies SkemaElementCustomData,
        } as ExcalidrawElement;
      }
    }
    return el;
  });

  // 8. Genuine editable Excalidraw freedraw elements for committed emphasis strokes
  const emphasisElements: ExcalidrawElement[] = [];
  for (const stroke of Object.values(graph.emphases ?? {})) {
    if (stroke.userDeleted) continue;
    if (animatingEmphasisIds?.has(stroke.id)) continue;
    const el = buildEmphasisFreeDrawElement(stroke, graph, layout);
    if (el) {
      emphasisElements.push(el);
    }
  }

  // Preserve ONLY non-Skema user elements (freedraw ink, manual shapes, manual text).
  const userElements = existingElements.filter(
    (el) => !el.isDeleted && !isSkemaManagedElement(el)
  );

  const allElements = [...generated, ...emphasisElements, ...userElements];

  const elementIdsBySemanticId: Record<string, string[]> = {};
  for (const el of [...generated, ...emphasisElements]) {
    const semanticId = getSemanticIdFromElement(el);
    if (!semanticId) continue;
    if (!elementIdsBySemanticId[semanticId]) {
      elementIdsBySemanticId[semanticId] = [];
    }
    elementIdsBySemanticId[semanticId].push(el.id);
  }

  // Atomically couple every container with its bound containerId text and boundElements[]
  for (const [semId, rawIds] of Object.entries(elementIdsBySemanticId)) {
    elementIdsBySemanticId[semId] = Array.from(
      expandWithBoundElements(rawIds, allElements)
    );
  }

  return {
    elements: allElements,
    files,
    elementIdsBySemanticId,
  };
}

/**
 * Detects manual user drags or text edits on Skema-managed nodes and marks those
 * nodes as pinned so subsequent ELK layout passes never overwrite user work.
 */
export function syncManualEditsFromCanvas(
  graph: SemanticGraphState,
  lastLayout: LayoutResult | null,
  canvasElements: readonly ExcalidrawElement[]
): { readonly graph: SemanticGraphState; readonly changed: boolean } {
  if (!lastLayout) {
    return { graph, changed: false };
  }

  let changed = false;
  const nextNodes = { ...graph.nodes };
  const nextVisuals = { ...(graph.visuals ?? {}) };
  const nextCallouts = { ...(graph.callouts ?? {}) };
  const nextEmphases = { ...(graph.emphases ?? {}) };
  const seenEmphasisIds = new Set<string>();

  // Build text lookup for bound text elements.
  const boundTextByContainerId = new Map<string, string>();
  for (const el of canvasElements) {
    if (el.isDeleted) continue;
    if (el.type === "text" && el.containerId) {
      boundTextByContainerId.set(el.containerId, el.text);
    }
  }

  for (const el of canvasElements) {
    if (el.isDeleted) continue;
    const custom = el.customData as Partial<SkemaElementCustomData> | undefined;
    if (!custom?.skemaManaged || !custom.semanticId) {
      continue;
    }

    if (custom.skemaRole === "node") {
      const nodeId = custom.semanticId;
      const node = nextNodes[nodeId];
      const layoutBox = lastLayout.nodes[nodeId];
      if (!node || !layoutBox) continue;

      const expectedY = node.kind === "database" ? layoutBox.y + 8 : layoutBox.y;
      const dx = Math.abs(el.x - layoutBox.x);
      const dy = Math.abs(el.y - expectedY);

      let updatedNode = node;
      if (dx > 5 || dy > 5) {
        const targetPos = {
          x: Math.round(el.x),
          y: Math.round(node.kind === "database" ? el.y - 8 : el.y),
        };
        if (
          !node.pinned ||
          node.pinnedPosition?.x !== targetPos.x ||
          node.pinnedPosition?.y !== targetPos.y
        ) {
          updatedNode = {
            ...updatedNode,
            pinned: true,
            pinnedPosition: targetPos,
          };
          changed = true;
        }
      }

      const boundText = boundTextByContainerId.get(el.id);
      if (boundText && node.kind !== "code" && node.kind !== "math") {
        const firstLine = boundText.split("\n")[0]?.trim();
        if (firstLine && firstLine !== updatedNode.label) {
          updatedNode = {
            ...updatedNode,
            label: firstLine,
            userEdited: true,
          };
          changed = true;
        }
      }

      nextNodes[nodeId] = updatedNode;
    } else if (custom.skemaRole === "visual-pin-label" && custom.parentVisualId) {
      const vis = nextVisuals[custom.parentVisualId];
      const visLayout = lastLayout.visuals?.[custom.parentVisualId];
      const pinBox = visLayout?.pinBoxes[custom.semanticId];
      if (!vis || !pinBox) continue;

      const pinIdx = vis.pins.findIndex((p) => p.id === custom.semanticId);
      if (pinIdx === -1) continue;
      let pin = vis.pins[pinIdx];
      let pinChanged = false;

      if (Math.abs(el.x - pinBox.x) > 5 || Math.abs(el.y - pinBox.y) > 5) {
        const targetPos = { x: Math.round(el.x), y: Math.round(el.y) };
        if (
          !pin.pinned ||
          pin.pinnedPosition?.x !== targetPos.x ||
          pin.pinnedPosition?.y !== targetPos.y
        ) {
          pin = { ...pin, pinned: true, pinnedPosition: targetPos };
          pinChanged = true;
        }
      }

      const boundText = boundTextByContainerId.get(el.id);
      if (boundText) {
        const lines = boundText.split("\n");
        const nextLabel = lines[0]?.trim();
        const nextNote = lines.slice(1).join(" ").trim() || undefined;
        if (nextLabel && (nextLabel !== pin.label || nextNote !== pin.note)) {
          pin = {
            ...pin,
            label: nextLabel,
            ...(nextNote ? { note: nextNote } : {}),
            userEdited: true,
          };
          pinChanged = true;
        }
      }

      if (pinChanged) {
        const nextPins = vis.pins.map((item, idx) => (idx === pinIdx ? pin : item));
        nextVisuals[vis.id] = { ...vis, pins: nextPins };
        changed = true;
      }
    } else if (custom.skemaRole === "visual-image") {
      const vis = nextVisuals[custom.semanticId];
      const visLayout = lastLayout.visuals?.[custom.semanticId];
      if (!vis || !visLayout) continue;
      const dx = el.x - visLayout.artworkBox.x;
      const dy = el.y - visLayout.artworkBox.y;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
        const targetPos = {
          x: Math.round(visLayout.x + dx),
          y: Math.round(visLayout.y + dy),
        };
        if (
          !vis.pinned ||
          vis.pinnedPosition?.x !== targetPos.x ||
          vis.pinnedPosition?.y !== targetPos.y
        ) {
          nextVisuals[vis.id] = {
            ...vis,
            pinned: true,
            pinnedPosition: targetPos,
          };
          changed = true;
        }
      }
    } else if (custom.skemaRole === "callout-card") {
      const card = nextCallouts[custom.semanticId];
      const cardBox = lastLayout.callouts?.[custom.semanticId];
      if (!card || !cardBox) continue;
      if (Math.abs(el.x - cardBox.x) > 5 || Math.abs(el.y - cardBox.y) > 5) {
        const targetPos = { x: Math.round(el.x), y: Math.round(el.y) };
        if (
          !card.pinned ||
          card.pinnedPosition?.x !== targetPos.x ||
          card.pinnedPosition?.y !== targetPos.y
        ) {
          nextCallouts[card.id] = {
            ...card,
            pinned: true,
            pinnedPosition: targetPos,
          };
          changed = true;
        }
      }
    } else if (custom.skemaRole === "emphasis-stroke") {
      const empId = custom.semanticId;
      seenEmphasisIds.add(empId);
      const stroke = nextEmphases[empId];
      if (!stroke || stroke.userDeleted) continue;

      let updatedStroke = stroke;
      if (
        typeof custom.baseOriginX === "number" &&
        typeof custom.baseOriginY === "number"
      ) {
        const dx = Math.round(el.x - custom.baseOriginX);
        const dy = Math.round(el.y - custom.baseOriginY);
        const prevDx = stroke.customOffset?.dx ?? 0;
        const prevDy = stroke.customOffset?.dy ?? 0;
        if (Math.abs(dx - prevDx) > 4 || Math.abs(dy - prevDy) > 4) {
          updatedStroke = {
            ...updatedStroke,
            customOffset: { dx, dy },
          };
          changed = true;
        }
      }
      if (el.strokeColor && el.strokeColor !== stroke.customStrokeColor) {
        const defaultColors: Record<string, string> = {
          vermilion: "#DC2626",
          cobalt: "#2563EB",
          amber: "#D97706",
        };
        const expected = stroke.customStrokeColor ?? defaultColors[stroke.color];
        if (el.strokeColor !== expected) {
          updatedStroke = {
            ...updatedStroke,
            customStrokeColor: el.strokeColor,
          };
          changed = true;
        }
      }
      nextEmphases[empId] = updatedStroke;
    }
  }

  // Detect user erasing a committed Skema emphasis freedraw stroke so it stays erased
  for (const el of canvasElements) {
    if (!el.isDeleted) continue;
    const custom = el.customData as Partial<SkemaElementCustomData> | undefined;
    if (custom?.skemaRole === "emphasis-stroke" && custom.semanticId) {
      const stroke = nextEmphases[custom.semanticId];
      if (stroke && !stroke.userDeleted && !seenEmphasisIds.has(custom.semanticId)) {
        nextEmphases[custom.semanticId] = {
          ...stroke,
          userDeleted: true,
        };
        changed = true;
      }
    }
  }

  if (!changed) {
    return { graph, changed: false };
  }

  return {
    graph: {
      ...graph,
      nodes: nextNodes,
      visuals: nextVisuals,
      callouts: nextCallouts,
      emphases: nextEmphases,
    },
    changed: true,
  };
}
