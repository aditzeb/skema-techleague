import { exportToCanvas } from "@excalidraw/excalidraw";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { SemanticGraphState } from "../../lib/dsl/schema";
import {
  computeDeterministicLayout,
  type LayoutBox,
  type LayoutResult,
} from "../../lib/layout/elkLayout";
import {
  buildExcalidrawScene,
  getSemanticIdFromElement,
  type SkemaElementCustomData,
} from "../canvas/excalidrawAdapter";
import {
  computePhraseTimingOffsetMs,
  generateOrganicEmphasisPath,
  interpolateCurvedArc,
  resolveCursorTargetPoint,
  resolveEmphasisTargetRect,
  samplePolylineProgress,
  type GeneratedEmphasisStrokePath,
  type ScenePoint,
} from "../canvas/emphasisStrokes";
import {
  cleanNarrationForSpeech,
  estimateSpeechDurationMs,
  type SkemaTtsEngine,
  type SpeechSpeed,
  type VoiceStyle,
} from "../../lib/audio/ttsEngine";
import {
  buildVideoBeatPlan,
  computeCaptionPages,
  computeDirectorCameraForBeat,
  computeIntroItemTimings,
  expandWithBoundElements,
  pickSupportedVideoMimeType,
  resolveFocusBoundsFromLayout,
  resolvePinGeometry,
  resolveVideoDimensions,
  splitElementsForTwoPass,
  type CaptionPageSpec,
  type CaptionWordTiming,
  type DirectorCameraState,
  type ResolvedPinGeometry,
  type VideoAspectRatio,
  type VideoBeatSpec,
  type VideoLandscapeResolution,
} from "./cameraDirector";
import {
  drawProgressivePolyline,
  drawSkemaCursorBadge,
  drawSurgicalAnchorRing,
  drawSurgicalRoundedOutline,
  easeOutCubic,
  layoutCaptionLines,
  lerpCaptionWordColor,
} from "./frameRenderer";

export {
  buildVideoBeatPlan,
  computeCaptionPages,
  computeDirectorCameraForBeat,
  computeIntroItemTimings,
  expandWithBoundElements,
  pickSupportedVideoMimeType,
  resolveFocusBoundsFromLayout,
  resolvePinGeometry,
  resolveVideoDimensions,
  splitElementsForTwoPass,
  type CaptionPageSpec,
  type CaptionWordTiming,
  type DirectorCameraState,
  type ResolvedPinGeometry,
  type VideoAspectRatio,
  type VideoBeatSpec,
  type VideoLandscapeResolution,
};

export interface VideoExportOptions {
  readonly title: string;
  readonly graph: SemanticGraphState;
  readonly preferredDirection: "RIGHT" | "DOWN";
  readonly userElements?: readonly ExcalidrawElement[];
  readonly hydratedFiles: BinaryFiles;
  readonly aspectRatio: VideoAspectRatio;
  readonly landscapeResolution: VideoLandscapeResolution;
  readonly includeVoice: boolean;
  readonly includeCaptions: boolean;
  readonly showCornerMark: boolean;
  readonly cornerMarkText?: string;
  readonly brandLogoUrl?: string | null;
  readonly brandName?: string | null;
  readonly isAuthenticated: boolean;
  readonly speed: SpeechSpeed;
  readonly voiceStyle: VoiceStyle;
  readonly ttsEngine?: SkemaTtsEngine;
  readonly signal?: AbortSignal;
  readonly onProgress?: (progress: {
    readonly phase: "preparing" | "audio" | "rendering" | "finalizing";
    readonly message: string;
    readonly percent: number;
    readonly currentBeat?: number;
    readonly totalBeats?: number;
  }) => void;
}

export interface VideoExportResult {
  readonly blob: Blob;
  readonly mimeType: string;
  readonly extension: "mp4" | "webm";
  readonly durationMs: number;
  readonly width: number;
  readonly height: number;
  readonly beatCount: number;
}

interface RasterLayer {
  readonly canvas: HTMLCanvasElement;
  readonly originX: number;
  readonly originY: number;
  readonly rasterScale: number;
  readonly sceneWidth: number;
  readonly sceneHeight: number;
}

/**
 * Strict two-pass raster split:
 * - pass1: background groups, images/photos, container fills & strokes, lines, arrows
 * - pass2: all text elements (including bound containerId labels, pill headers, card text) + foreground freedraw strokes
 */
interface TwoPassRaster {
  readonly pass1: RasterLayer | null;
  readonly pass2: RasterLayer | null;
}

type AnimatedLayerKind = "visual" | "box" | "arrow" | "pin_dot" | "emphasis";

interface AnimatedIntroItem {
  readonly semanticId: string;
  readonly kind: AnimatedLayerKind;
  readonly order: number;
  readonly box: LayoutBox;
  /** Pass 1 container / image geometry */
  readonly containerRaster?: RasterLayer | null;
  /** Pass 2 bound text / pill header / title text (painted strictly above Pass 1 with identical timing!) */
  readonly textRaster?: RasterLayer | null;
  /** Target semantic ID if this item is an attached section_pill header */
  readonly attachedTargetId?: string;
  /** Polyline in scene coordinates for true progressive 0 -> 1 stroke draw-in */
  readonly arrowPoints?: readonly { readonly x: number; readonly y: number }[];
  readonly arrowStrokeColor?: string;
  readonly arrowStrokeWidth?: number;
  readonly arrowDashed?: boolean;
  readonly arrowHasHead?: boolean;
  readonly arrowLabel?: string;
  /** Organic self-drawing emphasis stroke (circle / underline / arrow / bracket) */
  readonly emphasisPath?: GeneratedEmphasisStrokePath;
  readonly emphasisTargetId?: string;
  readonly emphasisTargetText?: string;
}

interface SurgicalPinHighlight {
  readonly kind: "pin";
  readonly pinGeom: ResolvedPinGeometry;
  readonly isRefocus: boolean;
}

interface SurgicalBoxHighlight {
  readonly kind: "box";
  readonly box: LayoutBox;
  readonly cornerRadius: number;
}

type SurgicalHighlightSpec = SurgicalPinHighlight | SurgicalBoxHighlight;

interface PreparedBeatVisuals {
  /** Earlier-beat base excluding sibling pins when an activePinId is focused */
  readonly baseMain: TwoPassRaster;
  /** Earlier-beat sibling pins dimmed gently to 55% opacity during active pin beats */
  readonly baseSiblingPins: TwoPassRaster;
  /** Newly introduced animated items for THIS beat */
  readonly introItems: readonly AnimatedIntroItem[];
  /** Active refocused elements (expanded with bound text) rendered crisp in Pass 1 -> Pass 2 order */
  readonly activeFocus: TwoPassRaster;
  /** Element-level surgical highlight rings / anchor dot pulses (ZERO giant union boxes!) */
  readonly surgicalHighlights: readonly SurgicalHighlightSpec[];
  readonly focusBox: LayoutBox;
  /** Resolved pin geometry when this beat focuses a single visual callout pin */
  readonly activePinGeom: ResolvedPinGeometry | null;
  /** Primary cursor target anchor at beat start */
  readonly cursorAnchor: ScenePoint;
  /** Cursor resting coordinate at beat end (seeds smooth arc into next beat) */
  readonly cursorEndPoint: ScenePoint;
}

const EXPORT_PADDING = 24;
const BOOKEND_DURATION_MS = 1200;
const WORD_COLOR_TRANSITION_MS = 120;

function computeLayoutBounds(layout: LayoutResult): {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
} {
  const boxes: LayoutBox[] = [
    ...Object.values(layout.groups),
    ...Object.values(layout.nodes),
    ...Object.values(layout.callouts),
    ...Object.values(layout.visuals),
  ];
  if (boxes.length === 0) {
    return { minX: 0, minY: 0, maxX: 800, maxY: 600 };
  }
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
  return { minX: minX - 40, minY: minY - 40, maxX: maxX + 40, maxY: maxY + 40 };
}

function buildBeatSubsetGraph(
  fullGraph: SemanticGraphState,
  visible: {
    readonly visibleNodeIds: ReadonlySet<string>;
    readonly visibleGroupIds: ReadonlySet<string>;
    readonly visibleVisualIds: ReadonlySet<string>;
    readonly visiblePinIds: ReadonlySet<string>;
    readonly visibleCalloutIds: ReadonlySet<string>;
    readonly visibleEdgeIds: ReadonlySet<string>;
    readonly visibleEmphasisIds?: ReadonlySet<string>;
    readonly visibleSectionPillIds?: ReadonlySet<string>;
  }
): SemanticGraphState {
  const nodes: SemanticGraphState["nodes"] = {};
  for (const id of visible.visibleNodeIds) {
    if (fullGraph.nodes[id]) nodes[id] = fullGraph.nodes[id];
  }

  const groups: SemanticGraphState["groups"] = {};
  for (const id of visible.visibleGroupIds) {
    if (fullGraph.groups[id]) groups[id] = fullGraph.groups[id];
  }

  const edges: SemanticGraphState["edges"] = {};
  for (const id of visible.visibleEdgeIds) {
    if (fullGraph.edges[id]) edges[id] = fullGraph.edges[id];
  }

  const visuals: SemanticGraphState["visuals"] = {};
  for (const vid of visible.visibleVisualIds) {
    const vis = fullGraph.visuals?.[vid];
    if (!vis || vis.status !== "ready") continue;
    visuals[vid] = {
      ...vis,
      pins: vis.pins.map((pin) => ({
        ...pin,
        revealed: visible.visiblePinIds.has(pin.id),
      })),
    };
  }

  const callouts: SemanticGraphState["callouts"] = {};
  for (const id of visible.visibleCalloutIds) {
    if (fullGraph.callouts?.[id]) callouts[id] = fullGraph.callouts[id];
  }

  const emphases: NonNullable<SemanticGraphState["emphases"]> = {};
  for (const id of visible.visibleEmphasisIds ?? []) {
    const emp = fullGraph.emphases?.[id];
    if (emp && !emp.userDeleted) emphases[id] = emp;
  }

  const sectionPills: NonNullable<SemanticGraphState["sectionPills"]> = {};
  for (const id of visible.visibleSectionPillIds ?? []) {
    const sp = fullGraph.sectionPills?.[id];
    if (sp) sectionPills[id] = sp;
  }

  return {
    ...fullGraph,
    nodes,
    groups,
    edges,
    visuals,
    callouts,
    emphases,
    sectionPills,
    // Keep highlights clean; director handles animated cobalt focus rings directly
    highlights: {},
  };
}

async function rasterizeElements(
  elements: readonly ExcalidrawElement[],
  files: BinaryFiles,
  maxDim = 2400
): Promise<RasterLayer | null> {
  const active = elements.filter((el) => !el.isDeleted);
  if (active.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of active) {
    if ("points" in el && Array.isArray(el.points) && el.points.length > 0) {
      for (const pt of el.points as ReadonlyArray<readonly [number, number]>) {
        const px = el.x + pt[0];
        const py = el.y + pt[1];
        minX = Math.min(minX, px);
        minY = Math.min(minY, py);
        maxX = Math.max(maxX, px);
        maxY = Math.max(maxY, py);
      }
    } else {
      const x1 = Math.min(el.x, el.x + (el.width ?? 0));
      const y1 = Math.min(el.y, el.y + (el.height ?? 0));
      const x2 = Math.max(el.x, el.x + (el.width ?? 0));
      const y2 = Math.max(el.y, el.y + (el.height ?? 0));
      minX = Math.min(minX, x1);
      minY = Math.min(minY, y1);
      maxX = Math.max(maxX, x2);
      maxY = Math.max(maxY, y2);
    }
  }
  if (!Number.isFinite(minX)) return null;

  const canvas = await exportToCanvas({
    elements: active,
    appState: {
      exportBackground: false,
      viewBackgroundColor: "transparent",
      exportWithDarkMode: false,
    },
    files,
    exportPadding: EXPORT_PADDING,
    maxWidthOrHeight: maxDim,
  });

  const sceneWidth = Math.max(1, maxX - minX + EXPORT_PADDING * 2);
  const sceneHeight = Math.max(1, maxY - minY + EXPORT_PADDING * 2);
  const rasterScale = canvas.width / sceneWidth;

  return {
    canvas,
    originX: minX - EXPORT_PADDING,
    originY: minY - EXPORT_PADDING,
    rasterScale,
    sceneWidth,
    sceneHeight,
  };
}

async function rasterizeTwoPass(
  elements: readonly ExcalidrawElement[],
  files: BinaryFiles,
  maxDim = 2400
): Promise<TwoPassRaster> {
  const { pass1Elements, pass2Elements } = splitElementsForTwoPass(elements);
  const [pass1, pass2] = await Promise.all([
    pass1Elements.length > 0 ? rasterizeElements(pass1Elements, files, maxDim) : Promise.resolve(null),
    pass2Elements.length > 0 ? rasterizeElements(pass2Elements, files, maxDim) : Promise.resolve(null),
  ]);
  return { pass1, pass2 };
}

function isPinRole(role: SkemaElementCustomData["skemaRole"] | null): boolean {
  return (
    role === "visual-pin-dot" ||
    role === "visual-pin-leader" ||
    role === "visual-pin-label"
  );
}

function getElementRole(el: ExcalidrawElement): SkemaElementCustomData["skemaRole"] | null {
  const custom = el.customData as Partial<SkemaElementCustomData> | undefined;
  return custom?.skemaRole ?? null;
}

/**
 * Animated Video Director Compositor:
 * Renders a complete Skema board walkthrough into a 30 FPS animated MP4 (or VP9/Opus WebM)
 * with exact beat-to-element ownership, smooth easeOutCubic camera glides, staggered
 * element draw-in (visual scale settle, box border + upward settle, progressive arrow strokes),
 * refocus dimming + cobalt focus ring, director-grade 9:16/16:9 framing, word-highlighted
 * Swiss dark-slate captions, and a 1.2s overview bookend—100% client-side.
 */
export async function renderBoardVideoExport(
  options: VideoExportOptions
): Promise<VideoExportResult> {
  const { width, height } = resolveVideoDimensions(
    options.aspectRatio,
    options.landscapeResolution
  );
  const isVertical = options.aspectRatio === "9:16";
  const signal = options.signal;

  const assertNotAborted = () => {
    if (signal?.aborted) {
      throw new Error("Video export cancelled.");
    }
  };

  options.onProgress?.({
    phase: "preparing",
    message: "Computing deterministic board layout...",
    percent: 4,
  });

  // Strip non-ready visuals before laying out so no blank dashed placeholders ever appear in video
  const cleanGraph: SemanticGraphState = {
    ...options.graph,
    visuals: Object.fromEntries(
      Object.entries(options.graph.visuals ?? {}).filter(([, v]) => v.status === "ready")
    ),
  };

  const fullLayout = await computeDeterministicLayout(
    cleanGraph,
    options.preferredDirection
  );
  assertNotAborted();

  const beats = buildVideoBeatPlan(cleanGraph);
  const totalBeats = beats.length;
  const fullBounds = computeLayoutBounds(fullLayout);

  // Stage geometry: top header + visible white stage + dark slate Swiss caption deck
  const headerH = isVertical ? 96 : 56;
  const captionH = options.includeCaptions
    ? isVertical
      ? Math.round(height * 0.29)
      : Math.round(height * 0.19)
    : isVertical
      ? 72
      : 44;
  const stageTop = headerH;
  const stageHeight = height - headerH - captionH;
  const stageWidth = width;

  // Optionally preload custom Org branding logo (CORS-safe same-origin /api/org-logo/:orgId)
  let loadedBrandLogo: HTMLImageElement | null = null;
  if (options.brandLogoUrl) {
    loadedBrandLogo = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = options.brandLogoUrl!;
    });
  }

  // Build full scene once so every element's exact Excalidraw geometry & file mapping matches
  const fullBuilt = buildExcalidrawScene(
    cleanGraph,
    fullLayout,
    options.userElements ?? [],
    options.hydratedFiles,
    null
  );
  const allFiles: BinaryFiles = { ...options.hydratedFiles, ...fullBuilt.files };
  const liveFullElements = fullBuilt.elements.filter((el) => !el.isDeleted);
  const fullElementById = new Map<string, ExcalidrawElement>();
  for (const el of liveFullElements) {
    fullElementById.set(el.id, el);
  }

  // Group elements by semanticId AND expand every semantic entry with expandWithBoundElements
  // so every container shape is atomically coupled with its bound containerId text & boundElements[]!
  const rawIdsBySemantic = new Map<string, Set<string>>();
  for (const el of liveFullElements) {
    const semId = getSemanticIdFromElement(el);
    if (!semId) continue;
    const set = rawIdsBySemantic.get(semId) ?? new Set<string>();
    set.add(el.id);
    rawIdsBySemantic.set(semId, set);
  }

  const elementsBySemantic = new Map<string, ExcalidrawElement[]>();
  for (const [semId, seedIds] of rawIdsBySemantic.entries()) {
    const coupledIds = expandWithBoundElements(seedIds, liveFullElements);
    const list: ExcalidrawElement[] = [];
    for (const id of coupledIds) {
      const el = fullElementById.get(id);
      if (el) list.push(el);
    }
    elementsBySemantic.set(semId, list);
  }

  const allVisualPinIds = new Set<string>();
  for (const vis of Object.values(cleanGraph.visuals ?? {})) {
    for (const pin of vis.pins) allVisualPinIds.add(pin.id);
  }

  // Prepare strict two-pass bitmaps, surgical highlights & progressive animation items per beat
  const preparedBeats: PreparedBeatVisuals[] = [];
  let prevBeat: VideoBeatSpec | null = null;

  for (let i = 0; i < totalBeats; i += 1) {
    assertNotAborted();
    options.onProgress?.({
      phase: "preparing",
      message: `Preparing animated layers for beat ${i + 1} of ${totalBeats}...`,
      percent: 6 + Math.round(((i + 1) / totalBeats) * 24),
      currentBeat: i + 1,
      totalBeats,
    });

    const beat = beats[i];
    const activePinGeom = beat.activePinId
      ? resolvePinGeometry(beat.activePinId, fullLayout, cleanGraph)
      : null;

    // 1. Base two-pass bitmaps containing ONLY elements already revealed in earlier beats.
    // When focusing a specific pin, split out non-focused sibling pins so they dim cleanly to 55%
    // while artwork stays 100% crisp and the active pin stays 100% crisp!
    let baseMain: TwoPassRaster = { pass1: null, pass2: null };
    let baseSiblingPins: TwoPassRaster = { pass1: null, pass2: null };

    if (prevBeat) {
      const prevSubset = buildBeatSubsetGraph(cleanGraph, prevBeat);
      const prevBuilt = buildExcalidrawScene(
        prevSubset,
        fullLayout,
        [],
        options.hydratedFiles,
        null
      );
      const prevFiles = { ...allFiles, ...prevBuilt.files };
      const prevLive = prevBuilt.elements.filter((el) => !el.isDeleted);

      if (activePinGeom) {
        const activePinId = activePinGeom.pinId;
        const activePinSeed = prevLive
          .filter((el) => getSemanticIdFromElement(el) === activePinId)
          .map((el) => el.id);
        const activePinIdSet = expandWithBoundElements(activePinSeed, prevLive);

        const siblingSeed = prevLive
          .filter((el) => {
            if (activePinIdSet.has(el.id)) return false;
            const role = getElementRole(el);
            const semId = getSemanticIdFromElement(el);
            return isPinRole(role) || (semId !== null && allVisualPinIds.has(semId));
          })
          .map((el) => el.id);
        const siblingPinIdSet = expandWithBoundElements(siblingSeed, prevLive);

        const mainEls = prevLive.filter(
          (el) => !siblingPinIdSet.has(el.id) && !activePinIdSet.has(el.id)
        );
        const siblingEls = prevLive.filter((el) => siblingPinIdSet.has(el.id));

        [baseMain, baseSiblingPins] = await Promise.all([
          rasterizeTwoPass(mainEls, prevFiles, 2400),
          rasterizeTwoPass(siblingEls, prevFiles, 2000),
        ]);
      } else if (beat.isRefocusOnly && beat.focusTargetIds.length > 0) {
        const focusSemSet = new Set(beat.focusTargetIds);
        const focusSeed = prevLive
          .filter((el) => {
            const semId = getSemanticIdFromElement(el);
            return semId !== null && focusSemSet.has(semId);
          })
          .map((el) => el.id);
        const focusIdSet = expandWithBoundElements(focusSeed, prevLive, {
          includeAttachedSectionPills: true,
        });
        const nonFocusedPrevEls = prevLive.filter((el) => !focusIdSet.has(el.id));
        baseMain = await rasterizeTwoPass(nonFocusedPrevEls, prevFiles, 2400);
      } else {
        baseMain = await rasterizeTwoPass(prevLive, prevFiles, 2400);
      }
    }

    // 2. Build strict two-pass animated layers for every newly introduced element in THIS beat
    const introItems: AnimatedIntroItem[] = [];
    for (const semId of beat.introducedElementIds) {
      const semEls = elementsBySemantic.get(semId) ?? [];
      if (semEls.length === 0) continue;

      if (cleanGraph.visuals?.[semId]) {
        const visBox = fullLayout.visuals[semId]?.artworkBox;
        if (!visBox) continue;
        // Artwork image (Pass 1) + FIG title header (Pass 2); pins animate separately!
        const artEls = semEls.filter((el) => {
          const role = getElementRole(el);
          return role === "visual-image" || role === "visual-title";
        });
        const twoPass = await rasterizeTwoPass(artEls, allFiles, 1800);
        if (twoPass.pass1 || twoPass.pass2) {
          introItems.push({
            semanticId: semId,
            kind: "visual",
            order: 1,
            box: visBox,
            containerRaster: twoPass.pass1,
            textRaster: twoPass.pass2,
          });
        }
      } else if (cleanGraph.edges[semId]) {
        const route = fullLayout.edges[semId];
        const edge = cleanGraph.edges[semId];
        if (!route || route.points.length < 2) continue;
        const isPinBridge = Object.values(cleanGraph.visuals ?? {}).some((v) =>
          v.pins.some((p) => p.id === edge.from)
        );
        introItems.push({
          semanticId: semId,
          kind: "arrow",
          order: 4,
          box: {
            id: semId,
            x: route.points[0].x,
            y: route.points[0].y,
            width: 10,
            height: 10,
          },
          arrowPoints: route.points,
          arrowStrokeColor:
            edge.style === "highlight" || isPinBridge ? "#2563EB" : "#111827",
          arrowStrokeWidth: isPinBridge ? 2 : edge.style === "highlight" ? 2 : 1.6,
          arrowDashed: edge.style === "dashed" || isPinBridge,
          arrowHasHead: true,
          arrowLabel: edge.label,
        });
      } else {
        // Check if it's a visual pin (split into dot -> leader arrow -> label box with bound text!)
        const pinGeom = resolvePinGeometry(semId, fullLayout, cleanGraph);
        if (pinGeom) {
          const dotEl = semEls.find((el) => getElementRole(el) === "visual-pin-dot");
          const leaderEl = semEls.find((el) => getElementRole(el) === "visual-pin-leader");
          const labelSeedIds = semEls
            .filter((el) => getElementRole(el) === "visual-pin-label")
            .map((el) => el.id);
          // Atomically include every bound text element attached to visual-pin-label!
          const labelCoupledIds = expandWithBoundElements(labelSeedIds, semEls);
          const labelEls = semEls.filter((el) => labelCoupledIds.has(el.id));

          if (dotEl) {
            introItems.push({
              semanticId: `${semId}::dot`,
              kind: "pin_dot",
              order: 3,
              box: {
                id: `${semId}::dot`,
                x: dotEl.x,
                y: dotEl.y,
                width: dotEl.width || 10,
                height: dotEl.height || 10,
              },
            });
          }

          const leaderPts =
            leaderEl && "points" in leaderEl && Array.isArray(leaderEl.points)
              ? (leaderEl.points as ReadonlyArray<readonly [number, number]>).map(
                  ([px, py]) => ({ x: leaderEl.x + px, y: leaderEl.y + py })
                )
              : pinGeom.leaderPoints;

          if (leaderPts.length >= 2) {
            introItems.push({
              semanticId: `${semId}::leader`,
              kind: "arrow",
              order: 3.5,
              box: pinGeom.pinBox,
              arrowPoints: leaderPts,
              arrowStrokeColor: "#2563EB",
              arrowStrokeWidth: 2.2,
              arrowDashed: false,
              arrowHasHead: false,
            });
          }

          const lblTwoPass = await rasterizeTwoPass(labelEls, allFiles, 1200);
          if (lblTwoPass.pass1 || lblTwoPass.pass2) {
            introItems.push({
              semanticId: semId,
              kind: "box",
              order: 4.2,
              box: pinGeom.pinBox,
              containerRaster: lblTwoPass.pass1,
              textRaster: lblTwoPass.pass2,
            });
          }
          continue;
        }

        // Check if it's an organic emphasis stroke (circle / underline / arrow / bracket)
        const empStroke = cleanGraph.emphases?.[semId];
        if (empStroke && !empStroke.userDeleted) {
          const targetRect = resolveEmphasisTargetRect(empStroke, cleanGraph, fullLayout);
          if (targetRect) {
            const emphasisPath = generateOrganicEmphasisPath(empStroke, targetRect);
            introItems.push({
              semanticId: semId,
              kind: "emphasis",
              order: 6,
              box: {
                id: semId,
                x: targetRect.x,
                y: targetRect.y,
                width: targetRect.width,
                height: targetRect.height,
              },
              emphasisPath,
              emphasisTargetId: empStroke.targetId,
              emphasisTargetText: empStroke.targetText,
            });
          }
          continue;
        }

        // Check if it's a floating section_pill header (e.g. "Why this matters")
        const secPill = cleanGraph.sectionPills?.[semId];
        if (secPill) {
          const pillTargetBox: LayoutBox | undefined =
            fullLayout.nodes[secPill.targetId] ??
            fullLayout.groups[secPill.targetId] ??
            fullLayout.visuals?.[secPill.targetId]?.artworkBox ??
            fullLayout.callouts?.[secPill.targetId];
          if (pillTargetBox) {
            const twoPass = await rasterizeTwoPass(semEls, allFiles, 1000);
            if (twoPass.pass1 || twoPass.pass2) {
              introItems.push({
                semanticId: semId,
                kind: "box",
                order: 2.8,
                box: pillTargetBox,
                containerRaster: twoPass.pass1,
                textRaster: twoPass.pass2,
                attachedTargetId: secPill.targetId,
              });
            }
          }
          continue;
        }

        // Group, Node (box/pill/diamond/database/note/takeaway/math/code), or Callout card
        const box: LayoutBox | undefined =
          fullLayout.groups[semId] ??
          fullLayout.nodes[semId] ??
          fullLayout.callouts[semId];
        if (!box) continue;
        const isGroup = Boolean(fullLayout.groups[semId]);
        const twoPass = await rasterizeTwoPass(semEls, allFiles, 1400);
        if (twoPass.pass1 || twoPass.pass2) {
          introItems.push({
            semanticId: semId,
            kind: "box",
            order: isGroup ? 0 : 2.4,
            box,
            containerRaster: twoPass.pass1,
            textRaster: twoPass.pass2,
          });
        }
      }
    }

    introItems.sort((a, b) => a.order - b.order);

    // 3. Focus bounds & active crisp layer (strictly two-pass with expandWithBoundElements!)
    const focusBox = resolveFocusBoundsFromLayout(
      fullLayout,
      fullBounds,
      beat.focusTargetIds,
      cleanGraph
    );

    let activeFocus: TwoPassRaster = { pass1: null, pass2: null };
    const activePinAlreadyCommitted = Boolean(
      activePinGeom && !beat.introducedElementIds.includes(activePinGeom.pinId)
    );

    if (activePinGeom && activePinAlreadyCommitted) {
      // Refocused pin (e.g., Step 09 Xylem answer-reveal): render its complete label box + bound text
      // cleanly in strict Pass 1 -> Pass 2 order so text is NEVER blanked by opaque fills!
      const pinEls = elementsBySemantic.get(activePinGeom.pinId) ?? [];
      const labelSeedIds = pinEls
        .filter((el) => getElementRole(el) === "visual-pin-label")
        .map((el) => el.id);
      const coupledLabelIds = expandWithBoundElements(labelSeedIds, pinEls);
      const labelOnlyEls = pinEls.filter((el) => coupledLabelIds.has(el.id));
      activeFocus = await rasterizeTwoPass(labelOnlyEls, allFiles, 1400);
    } else if (beat.isRefocusOnly && beat.focusTargetIds.length > 0) {
      const seedIds: string[] = [];
      for (const fid of beat.focusTargetIds) {
        for (const el of elementsBySemantic.get(fid) ?? []) {
          seedIds.push(el.id);
        }
      }
      const coupledIds = expandWithBoundElements(seedIds, liveFullElements, {
        includeAttachedSectionPills: true,
      });
      const focusEls: ExcalidrawElement[] = [];
      for (const id of coupledIds) {
        const el = fullElementById.get(id);
        if (el) focusEls.push(el);
      }
      if (focusEls.length > 0) {
        activeFocus = await rasterizeTwoPass(focusEls, allFiles, 1600);
      }
    }

    // 4. Surgical Per-Element Highlights (ZERO giant union boxes spanning distant elements!)
    const surgicalHighlights: SurgicalHighlightSpec[] = [];
    if (activePinGeom) {
      surgicalHighlights.push({
        kind: "pin",
        pinGeom: activePinGeom,
        isRefocus: activePinAlreadyCommitted,
      });
    } else if (beat.isRefocusOnly) {
      for (const fid of beat.focusTargetIds) {
        const nodeBox = fullLayout.nodes[fid];
        if (nodeBox) {
          const node = cleanGraph.nodes[fid];
          surgicalHighlights.push({
            kind: "box",
            box: nodeBox,
            cornerRadius:
              node?.kind === "takeaway"
                ? 12
                : node?.kind === "pill"
                  ? Math.round(nodeBox.height / 2)
                  : 6,
          });
          continue;
        }
        const calloutBox = fullLayout.callouts[fid];
        if (calloutBox) {
          surgicalHighlights.push({
            kind: "box",
            box: calloutBox,
            cornerRadius: 4,
          });
        }
      }
    }

    // 5. Exact Skema Teacher Cursor anchor & resting point (pin beats lock directly to anchorDot -> leader -> label!)
    let cursorAnchor: ScenePoint;
    let cursorEndPoint: ScenePoint;
    if (activePinGeom) {
      cursorAnchor = activePinGeom.anchorPoint;
      cursorEndPoint = activePinGeom.settlePoint;
    } else {
      cursorAnchor =
        resolveCursorTargetPoint(beat.targetId ?? beat.focusTargetIds[0], fullLayout) ?? {
          x: focusBox.x + focusBox.width * 0.72,
          y: focusBox.y + focusBox.height * 0.36,
        };
      cursorEndPoint = cursorAnchor;
    }

    preparedBeats.push({
      baseMain,
      baseSiblingPins,
      introItems,
      activeFocus,
      surgicalHighlights,
      focusBox,
      activePinGeom,
      cursorAnchor,
      cursorEndPoint,
    });
    prevBeat = beat;
  }

  // Full completed scene bitmaps (strict two-pass) for final 1.2s overview bookend pull-back
  const finalCompletedTwoPass = await rasterizeTwoPass(liveFullElements, allFiles, 2400);

  // Measure exact decoded AudioBuffer durations BEFORE scheduling video frames
  const AudioCtxCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtxCtor();
  const audioDest = audioCtx.createMediaStreamDestination();

  const decodedAudios: Array<AudioBuffer | null> = [];
  const speechDurationsMs: number[] = [];
  const beatDurationsMs: number[] = [];

  for (let i = 0; i < totalBeats; i += 1) {
    assertNotAborted();
    const beat = beats[i];
    const spokenText = cleanNarrationForSpeech(beat.caption, beat.lang);
    let decoded: AudioBuffer | null = null;
    let speechMs = Math.max(
      2400,
      Math.min(8000, estimateSpeechDurationMs(spokenText || beat.caption, options.speed, beat.lang))
    );

    if (options.includeVoice && options.ttsEngine && spokenText) {
      options.onProgress?.({
        phase: "audio",
        message: `Preparing narration audio (${i + 1}/${totalBeats})...`,
        percent: 32 + Math.round(((i + 1) / totalBeats) * 16),
        currentBeat: i + 1,
        totalBeats,
      });
      try {
        const fetched = await options.ttsEngine.resolveAudioBufferForExport(beat.caption, {
          isAuthenticated: options.isAuthenticated,
          speed: options.speed,
          voiceStyle: options.voiceStyle,
          lang: beat.lang,
        });
        if (fetched) {
          decoded = await audioCtx.decodeAudioData(fetched.arrayBuffer.slice(0));
          // Exact AudioBuffer.duration in ms!
          speechMs = Math.max(1200, Math.round(decoded.duration * 1000));
        }
      } catch {
        decoded = null;
      }
    }

    decodedAudios.push(decoded);
    speechDurationsMs.push(speechMs);
    // Exact speech completion + clean 300ms visual hold
    beatDurationsMs.push(speechMs + 300);
  }

  assertNotAborted();

  // Compute director camera target for every beat + final overview bookend camera
  const beatCameras: DirectorCameraState[] = beats.map((b, idx) =>
    computeDirectorCameraForBeat({
      focusBox: preparedBeats[idx].focusBox,
      fullBounds,
      stageWidth,
      stageHeight,
      isVertical,
      isOverview: b.isOverviewBeat,
      isRefocusOnly: b.isRefocusOnly,
      isPinFocus: Boolean(b.activePinId),
    })
  );

  const overviewBookendCamera = computeDirectorCameraForBeat({
    focusBox: {
      id: "overview",
      x: fullBounds.minX,
      y: fullBounds.minY,
      width: Math.max(320, fullBounds.maxX - fullBounds.minX),
      height: Math.max(240, fullBounds.maxY - fullBounds.minY),
    },
    fullBounds,
    stageWidth,
    stageHeight,
    isVertical,
    isOverview: true,
  });

  // Precompute word-highlighted caption pages per beat synced to exact speechDurationsMs
  const beatCaptionPages: Array<readonly CaptionPageSpec[]> = beats.map((b, idx) => {
    const cleanCap = cleanNarrationForSpeech(b.caption, b.lang) || b.caption;
    return computeCaptionPages(cleanCap, speechDurationsMs[idx], isVertical);
  });

  // Initialize offscreen 30 FPS compositor canvas & MediaRecorder
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    await audioCtx.close().catch(() => {});
    throw new Error("Could not initialize offscreen video canvas.");
  }

  const { mimeType, extension } = pickSupportedVideoMimeType();
  const videoStream = canvas.captureStream(30);
  const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
  if (options.includeVoice && decodedAudios.some((a) => a !== null)) {
    combinedTracks.push(...audioDest.stream.getAudioTracks());
  }
  const combinedStream = new MediaStream(combinedTracks);

  const chunks: Blob[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond:
      isVertical || options.landscapeResolution === "1080p" ? 6_000_000 : 3_600_000,
    audioBitsPerSecond: 128_000,
  });

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  const recordingStopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error("Video encoder encountered an error."));
  });

  const activeSources: AudioBufferSourceNode[] = [];
  const cleanup = () => {
    for (const src of activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already stopped sources
      }
    }
    for (const track of combinedStream.getTracks()) {
      try {
        track.stop();
      } catch {
        // Ignore track stop errors
      }
    }
    void audioCtx.close().catch(() => {});
  };

  const drawRaster = (
    layer: RasterLayer | null,
    cam: DirectorCameraState,
    alpha = 1,
    extraTranslateY = 0,
    extraScale = 1
  ) => {
    if (!layer || alpha <= 0.005) return;
    const baseW = (layer.canvas.width / layer.rasterScale) * cam.scale;
    const baseH = (layer.canvas.height / layer.rasterScale) * cam.scale;
    const drawW = baseW * extraScale;
    const drawH = baseH * extraScale;

    const baseX = stageWidth / 2 + (layer.originX - cam.centerX) * cam.scale;
    const baseY = stageTop + stageHeight / 2 + (layer.originY - cam.centerY) * cam.scale;
    const drawX = baseX - (drawW - baseW) / 2;
    const drawY = baseY - (drawH - baseH) / 2 + extraTranslateY;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(layer.canvas, drawX, drawY, drawW, drawH);
    ctx.restore();
  };

  const drawBackdropAndHeader = (
    stepLabel: string,
    overallProgress: number
  ) => {
    // Paper-white studio canvas + subtle drafting grid
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(17, 24, 39, 0.04)";
    ctx.lineWidth = 1;
    const gridStep = isVertical ? 48 : 36;
    ctx.beginPath();
    for (let x = 0; x <= width; x += gridStep) {
      ctx.moveTo(x, stageTop);
      ctx.lineTo(x, stageTop + stageHeight);
    }
    for (let y = stageTop; y <= stageTop + stageHeight; y += gridStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Clean Swiss Top Header Bar
    ctx.fillStyle = "#FAF9F6";
    ctx.fillRect(0, 0, width, headerH);
    ctx.strokeStyle = "#E5E7EB";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, headerH);
    ctx.lineTo(width, headerH);
    ctx.stroke();

    const padX = isVertical ? 44 : 36;
    ctx.fillStyle = "#111827";
    ctx.font = `600 ${isVertical ? 28 : 20}px "Plus Jakarta Sans", Inter, system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    const clippedTitle =
      options.title.length > 52 ? `${options.title.slice(0, 51)}…` : options.title;
    ctx.fillText(clippedTitle, padX, headerH / 2);

    ctx.fillStyle = "#2563EB";
    ctx.font = `500 ${isVertical ? 20 : 14}px "JetBrains Mono", monospace`;
    const badgeW = ctx.measureText(stepLabel).width;
    ctx.fillText(stepLabel, width - padX - badgeW, headerH / 2);

    // Dark Slate Minimalist Swiss Caption Deck (#0B1220) + Cobalt Progress Hairline
    const capTop = stageTop + stageHeight;
    ctx.fillStyle = "#0B1220";
    ctx.fillRect(0, capTop, width, captionH);

    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, capTop);
    ctx.lineTo(width, capTop);
    ctx.stroke();

    ctx.fillStyle = "#2563EB";
    ctx.fillRect(0, capTop, Math.round(width * overallProgress), isVertical ? 5 : 3);

    // Understated Monochrome Corner Mark (or Custom Org Logo / Pro school/creator branding)
    if (options.showCornerMark || loadedBrandLogo) {
      if (loadedBrandLogo) {
        const targetH = isVertical ? 34 : 22;
        const aspect =
          loadedBrandLogo.naturalWidth > 0 && loadedBrandLogo.naturalHeight > 0
            ? loadedBrandLogo.naturalWidth / loadedBrandLogo.naturalHeight
            : 2.5;
        const targetW = Math.min(isVertical ? 180 : 120, Math.round(targetH * aspect));
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.drawImage(
          loadedBrandLogo,
          width - padX - targetW,
          height - (isVertical ? 26 : 12) - targetH,
          targetW,
          targetH
        );
        ctx.restore();
      } else {
        const markText =
          options.cornerMarkText && options.cornerMarkText.trim().length > 0
            ? options.cornerMarkText.trim().slice(0, 48)
            : options.brandName && options.brandName.trim().length > 0
              ? options.brandName.trim().slice(0, 48)
              : "Skema · skema-techleague.web.app";
        const markSize = isVertical ? 20 : 13.5;
        ctx.font = `500 ${markSize}px "JetBrains Mono", monospace`;
        ctx.fillStyle = "rgba(148, 163, 184, 0.78)";
        ctx.textBaseline = "bottom";
        const markW = ctx.measureText(markText).width;
        ctx.fillText(markText, width - padX - markW, height - (isVertical ? 28 : 14));
      }
    }
  };

  const drawWordHighlightedCaptions = (
    pages: readonly CaptionPageSpec[],
    beatElapsedMs: number
  ) => {
    if (!options.includeCaptions || pages.length === 0) return;

    const capTop = stageTop + stageHeight;
    const padX = isVertical ? 48 : 40;
    const activePage =
      pages.find((p) => beatElapsedMs >= p.startMs && beatElapsedMs < p.endMs) ??
      pages[pages.length - 1];

    const capFontSize = isVertical
      ? 38
      : options.landscapeResolution === "1080p"
        ? 27
        : 19;
    const lineHeight = Math.round(capFontSize * 1.44);
    const maxLines = isVertical ? 4 : 2;
    const maxTextW = width - padX * 2;

    ctx.save();
    ctx.font = `500 ${capFontSize}px "Plus Jakarta Sans", Inter, system-ui, sans-serif`;
    ctx.textBaseline = "top";

    const lines = layoutCaptionLines(ctx, activePage.words, maxTextW, maxLines);
    const totalTextH = lines.length * lineHeight;
    const bottomReserve = options.showCornerMark ? (isVertical ? 56 : 32) : 18;
    const usableCapH = Math.max(lineHeight, captionH - bottomReserve);
    const startY = capTop + Math.max(isVertical ? 44 : 18, Math.round((usableCapH - totalTextH) / 2));
    const spaceW = ctx.measureText(" ").width;

    for (let lIdx = 0; lIdx < lines.length; lIdx += 1) {
      const lineWords = lines[lIdx];
      let cursorX = padX;
      const y = startY + lIdx * lineHeight;

      for (let wIdx = 0; wIdx < lineWords.length; wIdx += 1) {
        const w = lineWords[wIdx];
        const colorProgress =
          beatElapsedMs < w.startMs
            ? 0
            : Math.min(1, (beatElapsedMs - w.startMs) / WORD_COLOR_TRANSITION_MS);
        ctx.fillStyle = lerpCaptionWordColor(colorProgress);
        ctx.fillText(w.word, cursorX, y);
        cursorX += ctx.measureText(w.word).width + spaceW;
      }
    }

    // Subtle page indicator on paginated 9:16 beats
    if (pages.length > 1) {
      ctx.font = `500 ${isVertical ? 16 : 12}px "JetBrains Mono", monospace`;
      ctx.fillStyle = "#64748B";
      ctx.textBaseline = "bottom";
      ctx.fillText(
        `${activePage.pageIndex + 1} / ${pages.length}`,
        padX,
        height - (isVertical ? 28 : 14)
      );
    }

    ctx.restore();
  };

  const drawBeatFrame = (
    beatIdx: number,
    beatElapsedMs: number,
    beatDurationMs: number,
    overallProgress: number
  ) => {
    const beat = beats[beatIdx];
    const prep = preparedBeats[beatIdx];

    // 1. Smooth Camera Glide across 0% -> 18% of beat duration (min 360ms, max 760ms)
    const prevCam = beatIdx > 0 ? beatCameras[beatIdx - 1] : beatCameras[0];
    const targetCam = beatCameras[beatIdx];
    const glideDur = Math.max(360, Math.min(760, beatDurationMs * 0.18));
    const glideT = beatIdx === 0 ? 1 : easeOutCubic(beatElapsedMs / glideDur);
    const cam: DirectorCameraState = {
      centerX: prevCam.centerX + (targetCam.centerX - prevCam.centerX) * glideT,
      centerY: prevCam.centerY + (targetCam.centerY - prevCam.centerY) * glideT,
      scale: prevCam.scale + (targetCam.scale - prevCam.scale) * glideT,
    };

    const stepBadge = `STEP ${String(beatIdx + 1).padStart(2, "0")} / ${String(totalBeats).padStart(2, "0")}`;
    drawBackdropAndHeader(stepBadge, overallProgress);

    // 2. Clipped White Stage Canvas Area
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, stageTop, stageWidth, stageHeight);
    ctx.clip();

    const prevCursorPt =
      beatIdx > 0
        ? preparedBeats[beatIdx - 1].cursorEndPoint
        : { x: prep.cursorAnchor.x - 110, y: prep.cursorAnchor.y + 60 };
    let activeCursorScenePt: ScenePoint = interpolateCurvedArc(
      prevCursorPt,
      prep.cursorAnchor,
      Math.min(1, beatElapsedMs / 380)
    );

    const nonEmphasisItems = prep.introItems.filter((it) => it.kind !== "emphasis");
    const emphasisItems = prep.introItems.filter((it) => it.kind === "emphasis");
    const itemTimings = computeIntroItemTimings(
      nonEmphasisItems,
      beatDurationMs,
      emphasisItems.length > 0
    );

    // Compute per-item synchronized progress once so Pass 1 (container) and Pass 2 (bound text)
    // share the EXACT same start time, duration, opacity, and translateY!
    const introProgress: Array<{
      readonly item: AnimatedIntroItem;
      readonly startMs: number;
      readonly finishMs: number;
      readonly t: number;
      readonly dy: number;
      readonly scale: number;
    }> = [];
    const finishMsBySemantic = new Map<string, number>();
    const maxFinishMsByAttachedTarget = new Map<string, number>();

    for (let k = 0; k < nonEmphasisItems.length; k += 1) {
      const item = nonEmphasisItems[k];
      const slot = itemTimings[k];
      if (!slot) continue;
      finishMsBySemantic.set(item.semanticId, slot.finishMs);
      if (item.attachedTargetId) {
        const prevMax = maxFinishMsByAttachedTarget.get(item.attachedTargetId) ?? 0;
        maxFinishMsByAttachedTarget.set(
          item.attachedTargetId,
          Math.max(prevMax, slot.finishMs)
        );
      }

      const localElapsed = beatElapsedMs - slot.startMs;
      if (localElapsed <= 0) continue;
      const t = easeOutCubic(Math.min(1, localElapsed / slot.animDurMs));
      const dy = item.kind === "box" ? (1 - t) * 8 : 0;
      const scale = item.kind === "visual" ? 0.97 + 0.03 * t : 1;
      introProgress.push({
        item,
        startMs: slot.startMs,
        finishMs: slot.finishMs,
        t,
        dy,
        scale,
      });
    }

    const dimT = easeOutCubic(Math.min(1, beatElapsedMs / 340));
    const hasActivePin = Boolean(prep.activePinGeom);
    // On active pin beats: artwork stays 100% crisp while ONLY non-focused sibling pins dim to 55%!
    // On non-pin refocus beats: dim background gently to 60% while focused card stays 100% crisp!
    const baseMainAlpha =
      !hasActivePin && beat.isRefocusOnly ? 1 - 0.4 * dimT : 1;
    const siblingPinsAlpha = hasActivePin ? 1 - 0.45 * dimT : 1;

    // =========================================================================
    // PASS 1: Background groups, images/photos, container fills/strokes, arrows
    // =========================================================================
    drawRaster(prep.baseMain.pass1, cam, baseMainAlpha);
    drawRaster(prep.baseSiblingPins.pass1, cam, siblingPinsAlpha);

    // Draw Pass 1 of newly introduced items (artwork, container boxes, pin dots, arrows)
    for (const active of introProgress) {
      const { item, t, dy, scale } = active;
      if (item.kind === "visual" && item.containerRaster) {
        drawRaster(item.containerRaster, cam, t, 0, scale);
      } else if (item.kind === "pin_dot") {
        const cx =
          stageWidth / 2 +
          (item.box.x + item.box.width / 2 - cam.centerX) * cam.scale;
        const cy =
          stageTop +
          stageHeight / 2 +
          (item.box.y + item.box.height / 2 - cam.centerY) * cam.scale;
        const r = Math.max(4, 5.5 * cam.scale) * (0.4 + 0.6 * t);
        ctx.save();
        ctx.globalAlpha = t;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = "#2563EB";
        ctx.fill();
        ctx.lineWidth = Math.max(1.4, 1.8 * cam.scale);
        ctx.strokeStyle = "#FFFFFF";
        ctx.stroke();
        ctx.restore();
      } else if (item.kind === "arrow" && item.arrowPoints) {
        drawProgressivePolyline(ctx, item.arrowPoints, t, {
          strokeColor: item.arrowStrokeColor ?? "#111827",
          strokeWidth: item.arrowStrokeWidth ?? 1.6,
          dashed: Boolean(item.arrowDashed),
          hasArrowhead: Boolean(item.arrowHasHead),
          label: item.arrowLabel,
          cam,
          stageW: stageWidth,
          stageTop,
          stageH: stageHeight,
        });
      } else if (item.kind === "box" && item.containerRaster) {
        drawRaster(item.containerRaster, cam, t, dy, 1);
      }
    }

    // Active refocused container fill (Pass 1) — strictly BEFORE Pass 2 text!
    if (prep.activeFocus.pass1) {
      drawRaster(prep.activeFocus.pass1, cam, 1);
    }

    // Boost active leader arrow stroke (#2563EB) on refocused pin beats (Pass 1)
    for (const hl of prep.surgicalHighlights) {
      if (hl.kind === "pin" && hl.isRefocus) {
        const leaderProg = easeOutCubic(Math.min(1, Math.max(0, (beatElapsedMs - 100) / 360)));
        drawProgressivePolyline(ctx, hl.pinGeom.leaderPoints, Math.max(0.2, leaderProg), {
          strokeColor: "#2563EB",
          strokeWidth: 2.35,
          dashed: false,
          hasArrowhead: false,
          cam,
          stageW: stageWidth,
          stageTop,
          stageH: stageHeight,
        });
      }
    }

    // =========================================================================
    // PASS 2: ALL text elements (bound containerId labels, pill headers, card text)
    //         + foreground freedraw emphasis strokes painted STRICTLY ABOVE Pass 1
    // =========================================================================
    drawRaster(prep.baseMain.pass2, cam, baseMainAlpha);
    drawRaster(prep.baseSiblingPins.pass2, cam, siblingPinsAlpha);

    // Draw Pass 2 bound text for every newly introduced box/pill/visual with IDENTICAL (t, dy, scale)!
    for (const active of introProgress) {
      const { item, t, dy, scale } = active;
      if ((item.kind === "box" || item.kind === "visual") && item.textRaster) {
        drawRaster(item.textRaster, cam, t, dy, scale);
      }
    }

    // Active refocused bound text (Pass 2) — strictly ABOVE activeFocus.pass1 so text NEVER blanks!
    if (prep.activeFocus.pass2) {
      drawRaster(prep.activeFocus.pass2, cam, 1);
    }

    // Pin cursor choreography: lock directly to active pin's (anchorX, anchorY) dot on the artwork,
    // trace smoothly along its leader arrow toward the pin label box, and settle calmly beside the pin.
    if (prep.activePinGeom) {
      const pg = prep.activePinGeom;
      const leaderIntro = introProgress.find(
        (entry) => entry.item.semanticId === `${pg.pinId}::leader`
      );
      if (leaderIntro) {
        const sampled = samplePolylineProgress(pg.leaderPoints, leaderIntro.t);
        if (leaderIntro.t < 0.995) {
          activeCursorScenePt = sampled.tip;
        } else {
          const settleT = Math.min(1, (beatElapsedMs - leaderIntro.finishMs) / 240);
          activeCursorScenePt = interpolateCurvedArc(
            sampled.tip,
            pg.settlePoint,
            settleT
          );
        }
      } else if (!beat.introducedElementIds.includes(pg.pinId)) {
        // Refocus / answer-reveal pin beat (e.g., Step 09 Xylem):
        // 0..380ms glide to anchor dot -> 380..620ms hold on vessel -> 620..1120ms trace leader -> settle
        if (beatElapsedMs >= 620 && beatElapsedMs < 1120) {
          const traceT = easeOutCubic((beatElapsedMs - 620) / 500);
          activeCursorScenePt = samplePolylineProgress(pg.leaderPoints, traceT).tip;
        } else if (beatElapsedMs >= 1120) {
          const settleT = Math.min(1, (beatElapsedMs - 1120) / 240);
          const endOfLeader = pg.leaderPoints[pg.leaderPoints.length - 1] ?? pg.settlePoint;
          activeCursorScenePt = interpolateCurvedArc(endOfLeader, pg.settlePoint, settleT);
        }
      }
    }

    // 2b. Self-Drawing Organic Circles / Underlines / Arrows (Pass 2 foreground).
    // Strictly waits until targeting takeaway card + attached section_pill reach 100% opacity!
    const speechMs = speechDurationsMs[beatIdx] ?? beatDurationMs;
    const anyBoxFinishMs = nonEmphasisItems.reduce((acc, it, idx) => {
      if (it.kind === "box") return Math.max(acc, itemTimings[idx]?.finishMs ?? 0);
      return acc;
    }, 0);

    for (let eIdx = 0; eIdx < emphasisItems.length; eIdx += 1) {
      const emp = emphasisItems[eIdx];
      if (!emp.emphasisPath) continue;

      const directTargetFinish = emp.emphasisTargetId
        ? (finishMsBySemantic.get(emp.emphasisTargetId) ?? 0)
        : 0;
      const attachedPillFinish = emp.emphasisTargetId
        ? (maxFinishMsByAttachedTarget.get(emp.emphasisTargetId) ?? 0)
        : 0;
      const requiredTargetFinish = Math.max(
        directTargetFinish,
        attachedPillFinish,
        directTargetFinish === 0 && attachedPillFinish === 0 ? anyBoxFinishMs : 0
      );

      const earliestAfterTarget =
        requiredTargetFinish > 0
          ? requiredTargetFinish + 140
          : Math.round(beatDurationMs * 0.16);
      const phraseOffset = computePhraseTimingOffsetMs(
        beat.caption,
        emp.emphasisTargetText,
        speechMs
      );
      const empTriggerMs = Math.max(earliestAfterTarget, phraseOffset) + eIdx * 420;
      const glideStartMs = Math.max(requiredTargetFinish, empTriggerMs - 260);
      const empDrawDurMs = 520;
      const firstPt = emp.emphasisPath.absolutePoints[0];

      if (beatElapsedMs >= glideStartMs && beatElapsedMs < empTriggerMs && firstPt) {
        activeCursorScenePt = interpolateCurvedArc(
          activeCursorScenePt,
          firstPt,
          (beatElapsedMs - glideStartMs) / Math.max(1, empTriggerMs - glideStartMs)
        );
        continue;
      }

      if (beatElapsedMs >= empTriggerMs) {
        const rawProg = Math.min(1, (beatElapsedMs - empTriggerMs) / empDrawDurMs);
        const easedProg =
          rawProg < 0.5
            ? 2 * rawProg * rawProg
            : 1 - Math.pow(-2 * rawProg + 2, 2) / 2;
        const sampled = samplePolylineProgress(
          emp.emphasisPath.absolutePoints,
          easedProg
        );
        if (sampled.drawnPoints.length >= 2) {
          ctx.save();
          ctx.strokeStyle = emp.emphasisPath.strokeColor;
          ctx.lineWidth = Math.max(2, emp.emphasisPath.strokeWidth * cam.scale);
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          for (let pi = 0; pi < sampled.drawnPoints.length; pi += 1) {
            const sx =
              stageWidth / 2 + (sampled.drawnPoints[pi].x - cam.centerX) * cam.scale;
            const sy =
              stageTop +
              stageHeight / 2 +
              (sampled.drawnPoints[pi].y - cam.centerY) * cam.scale;
            if (pi === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
          ctx.restore();
        }
        // Lock Skema cursor tip directly to the moving pen tip while sketching!
        activeCursorScenePt = sampled.tip;
      }
    }

    // =========================================================================
    // PASS 3: Surgical Per-Element Cobalt Highlights & Live Teacher Cursor
    // =========================================================================
    for (const hl of prep.surgicalHighlights) {
      if (hl.kind === "pin") {
        // Anchor dot concentric ring directly on the artwork spot
        const dotIntro = introProgress.find(
          (entry) => entry.item.semanticId === `${hl.pinGeom.pinId}::dot`
        );
        const dotAlpha = hl.isRefocus
          ? easeOutCubic(Math.min(1, beatElapsedMs / 240))
          : (dotIntro?.t ?? 0);
        if (dotAlpha > 0.05) {
          drawSurgicalAnchorRing(
            ctx,
            hl.pinGeom.anchorPoint,
            cam,
            stageWidth,
            stageTop,
            stageHeight,
            beatElapsedMs,
            dotAlpha
          );
        }

        // Tight 2.5px cobalt rounded outline ring strictly around ONLY the active pin label box
        const lblIntro = introProgress.find(
          (entry) => entry.item.semanticId === hl.pinGeom.pinId
        );
        const ringAlpha = hl.isRefocus
          ? easeOutCubic(Math.min(1, Math.max(0, (beatElapsedMs - 140) / 280)))
          : lblIntro
            ? easeOutCubic(Math.max(0, (lblIntro.t - 0.55) / 0.45))
            : 0;
        if (ringAlpha > 0.02) {
          drawSurgicalRoundedOutline(
            ctx,
            hl.pinGeom.pinBox,
            cam,
            stageWidth,
            stageTop,
            stageHeight,
            {
              alpha: ringAlpha,
              cornerRadius: 4,
              strokeColor: "#2563EB",
              strokeWidthScene: 2.5,
              outerOffsetScene: 4,
            }
          );
        }
      } else {
        const ringAlpha = easeOutCubic(
          Math.min(1, Math.max(0, (beatElapsedMs - 140) / 280))
        );
        drawSurgicalRoundedOutline(
          ctx,
          hl.box,
          cam,
          stageWidth,
          stageTop,
          stageHeight,
          {
            alpha: ringAlpha,
            cornerRadius: hl.cornerRadius,
            strokeColor: "#2563EB",
            strokeWidthScene: 2.5,
            outerOffsetScene: 4,
          }
        );
      }
    }

    // 3c. Render live Skema Teacher Cursor Badge over the stage
    const cursorScreenX =
      stageWidth / 2 + (activeCursorScenePt.x - cam.centerX) * cam.scale;
    const cursorScreenY =
      stageTop + stageHeight / 2 + (activeCursorScenePt.y - cam.centerY) * cam.scale;
    const cursorFadeIn = Math.min(1, beatElapsedMs / 180);
    drawSkemaCursorBadge(ctx, cursorScreenX, cursorScreenY, cursorFadeIn, isVertical);

    ctx.restore();

    // 4. Progressive Word-Highlighted Swiss Captions
    drawWordHighlightedCaptions(beatCaptionPages[beatIdx], beatElapsedMs);
  };

  const drawBookendFrame = (bookendElapsedMs: number) => {
    const lastCam = beatCameras[beatCameras.length - 1] ?? overviewBookendCamera;
    const t = easeOutCubic(Math.min(1, bookendElapsedMs / BOOKEND_DURATION_MS));
    const cam: DirectorCameraState = {
      centerX: lastCam.centerX + (overviewBookendCamera.centerX - lastCam.centerX) * t,
      centerY: lastCam.centerY + (overviewBookendCamera.centerY - lastCam.centerY) * t,
      scale: lastCam.scale + (overviewBookendCamera.scale - lastCam.scale) * t,
    };

    const stepBadge = `OVERVIEW · ${String(totalBeats).padStart(2, "0")} / ${String(totalBeats).padStart(2, "0")}`;
    drawBackdropAndHeader(stepBadge, 1);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, stageTop, stageWidth, stageHeight);
    ctx.clip();
    drawRaster(finalCompletedTwoPass.pass1, cam, 1);
    drawRaster(finalCompletedTwoPass.pass2, cam, 1);
    ctx.restore();

    // Keep final beat caption cleanly visible in pure white during calm pull-back
    const lastPages = beatCaptionPages[beatCaptionPages.length - 1] ?? [];
    const lastSpeechMs = speechDurationsMs[speechDurationsMs.length - 1] ?? 1000;
    drawWordHighlightedCaptions(lastPages, lastSpeechMs + 500);
  };

  try {
    if (audioCtx.state === "suspended") {
      await audioCtx.resume();
    }

    // Draw initial frame before starting MediaRecorder
    drawBeatFrame(0, 0, beatDurationsMs[0], 0);
    recorder.start(250);

    const beatsTotalMs = beatDurationsMs.reduce((acc, ms) => acc + ms, 0);
    const totalDurationMs = beatsTotalMs + BOOKEND_DURATION_MS;
    let elapsedTotal = 0;

    for (let i = 0; i < totalBeats; i += 1) {
      assertNotAborted();
      const durMs = beatDurationsMs[i];
      const audioBuf = decodedAudios[i];

      options.onProgress?.({
        phase: "rendering",
        message: `Rendering animated beat ${i + 1} of ${totalBeats}...`,
        percent: 50 + Math.round((i / totalBeats) * 44),
        currentBeat: i + 1,
        totalBeats,
      });

      if (audioBuf && options.includeVoice) {
        const src = audioCtx.createBufferSource();
        src.buffer = audioBuf;
        src.connect(audioDest);
        src.start(audioCtx.currentTime + 0.03);
        activeSources.push(src);
      }

      const beatStart = performance.now();
      while (true) {
        assertNotAborted();
        const now = performance.now();
        const beatElapsed = now - beatStart;
        const overallProgress = Math.min(
          1,
          (elapsedTotal + beatElapsed) / Math.max(1, totalDurationMs)
        );
        drawBeatFrame(i, beatElapsed, durMs, overallProgress);

        if (beatElapsed >= durMs) {
          break;
        }
        await new Promise((r) => window.setTimeout(r, 33));
      }

      elapsedTotal += durMs;
    }

    // Final 1.2s calm Overview Bookend pull-back glide
    const bookendStart = performance.now();
    while (true) {
      assertNotAborted();
      const bookendElapsed = performance.now() - bookendStart;
      drawBookendFrame(bookendElapsed);
      if (bookendElapsed >= BOOKEND_DURATION_MS) {
        break;
      }
      await new Promise((r) => window.setTimeout(r, 33));
    }

    options.onProgress?.({
      phase: "finalizing",
      message: "Finalizing downloadable video file...",
      percent: 98,
      currentBeat: totalBeats,
      totalBeats,
    });

    if (recorder.state !== "inactive") {
      recorder.stop();
    }
    await recordingStopped;

    const blob = new Blob(chunks, { type: mimeType });
    return {
      blob,
      mimeType,
      extension,
      durationMs: totalDurationMs,
      width,
      height,
      beatCount: totalBeats,
    };
  } catch (err) {
    if (recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // Ignore recorder stop on abort
      }
    }
    throw err;
  } finally {
    cleanup();
  }
}
