import { getBoardTurns, type NarrationEntry, type SemanticGraphState } from "../../lib/dsl/schema";
import type { LayoutBox, LayoutResult } from "../../lib/layout/elkLayout";

export type VideoAspectRatio = "16:9" | "9:16";
export type VideoLandscapeResolution = "720p" | "1080p";

export interface BoundElementRefLike {
  readonly id: string;
  readonly type?: string;
}

export interface ExcalidrawBoundLike {
  readonly id: string;
  readonly type: string;
  readonly isDeleted?: boolean;
  readonly containerId?: string | null;
  readonly boundElements?: readonly BoundElementRefLike[] | null;
  readonly customData?: unknown;
}

const CONTAINER_ELEMENT_TYPES = new Set([
  "rectangle",
  "diamond",
  "ellipse",
  "arrow",
  "line",
]);

/**
 * Atomically couples every container shape (rectangle, diamond, ellipse, arrow, line)
 * with its bound text elements (`el.containerId === container.id`), every element listed
 * in `container.boundElements[]`, and optionally any attached `section_pill` header whose
 * `targetSemanticId` matches that container's semantic entity — and vice versa, expands
 * any referenced text element to include its parent `containerId` shape.
 */
export function expandWithBoundElements<T extends ExcalidrawBoundLike>(
  elementIds: Iterable<string>,
  allElements: readonly T[],
  options?: { readonly includeAttachedSectionPills?: boolean }
): Set<string> {
  const expanded = new Set<string>(elementIds);
  if (expanded.size === 0 || allElements.length === 0) {
    return expanded;
  }

  const byId = new Map<string, T>();
  const childrenByContainerId = new Map<string, string[]>();
  const sectionPillsByTargetSemantic = new Map<string, string[]>();

  for (const el of allElements) {
    if (el.isDeleted) continue;
    byId.set(el.id, el);
    if (el.containerId) {
      const list = childrenByContainerId.get(el.containerId) ?? [];
      list.push(el.id);
      childrenByContainerId.set(el.containerId, list);
    }
    if (options?.includeAttachedSectionPills) {
      const custom = el.customData as
        | { readonly skemaRole?: string; readonly targetSemanticId?: string }
        | undefined;
      if (custom?.skemaRole === "section-pill" && custom.targetSemanticId) {
        const list = sectionPillsByTargetSemantic.get(custom.targetSemanticId) ?? [];
        list.push(el.id);
        sectionPillsByTargetSemantic.set(custom.targetSemanticId, list);
      }
    }
  }

  const queue = Array.from(expanded);
  const enqueue = (id?: string | null) => {
    if (!id || expanded.has(id) || !byId.has(id)) return;
    expanded.add(id);
    queue.push(id);
  };

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const el = byId.get(currentId);
    if (!el) continue;

    // Text -> parent container
    if (el.containerId) {
      enqueue(el.containerId);
    }

    // Container -> every bound text element (el.containerId === container.id) + container.boundElements[]
    if (CONTAINER_ELEMENT_TYPES.has(el.type)) {
      const boundChildren = childrenByContainerId.get(el.id);
      if (boundChildren) {
        for (const childId of boundChildren) enqueue(childId);
      }
      if (Array.isArray(el.boundElements)) {
        for (const ref of el.boundElements) {
          if (ref && typeof ref.id === "string") {
            enqueue(ref.id);
          }
        }
      }
    }

    if (options?.includeAttachedSectionPills) {
      const custom = el.customData as { readonly semanticId?: string } | undefined;
      if (custom?.semanticId) {
        const pillIds = sectionPillsByTargetSemantic.get(custom.semanticId);
        if (pillIds) {
          for (const pid of pillIds) enqueue(pid);
        }
      }
    }
  }

  return expanded;
}

/**
 * Splits a set of Excalidraw elements strictly into:
 * - pass1Elements: background groups, images/photos, container fills/strokes (rectangle, diamond, ellipse, arrow, line)
 * - pass2Elements: ALL text elements (including bound containerId labels, pill headers, card text) + foreground freedraw strokes
 *
 * Guarantees no container fill or animated focus redraw can ever paint opaque white over text.
 */
export function splitElementsForTwoPass<T extends ExcalidrawBoundLike>(
  elements: readonly T[]
): {
  readonly pass1Elements: T[];
  readonly pass2Elements: T[];
} {
  const pass1Elements: T[] = [];
  const pass2Elements: T[] = [];

  for (const el of elements) {
    if (el.isDeleted) continue;
    if (el.type === "text") {
      pass2Elements.push(
        el.containerId ? ({ ...el, containerId: null } as unknown as T) : el
      );
    } else if (el.type === "freedraw") {
      pass2Elements.push(el);
    } else {
      const hasBound = Array.isArray(el.boundElements) && el.boundElements.length > 0;
      pass1Elements.push(
        hasBound ? ({ ...el, boundElements: null } as unknown as T) : el
      );
    }
  }

  return { pass1Elements, pass2Elements };
}

export interface ResolvedPinGeometry {
  readonly pinId: string;
  readonly visualId: string;
  readonly pinBox: LayoutBox;
  readonly artworkBox: LayoutBox;
  readonly anchorPoint: { readonly x: number; readonly y: number };
  readonly leaderPoints: readonly { readonly x: number; readonly y: number }[];
  readonly localAnchorPatch: LayoutBox;
  readonly onLeftSide: boolean;
  readonly settlePoint: { readonly x: number; readonly y: number };
}

/**
 * Resolves exact scene coordinates for a visual pin: anchor dot on the artwork,
 * non-crossing leader polyline, tight local visual crop patch (~21% x 22% of artwork
 * centered on (anchorX, anchorY)), and calm cursor settle point beside the label box.
 */
export function resolvePinGeometry(
  pinId: string,
  layout: LayoutResult,
  graph?: SemanticGraphState
): ResolvedPinGeometry | null {
  for (const [visId, visLayout] of Object.entries(layout.visuals ?? {})) {
    const pinBox = visLayout.pinBoxes[pinId];
    if (!pinBox) continue;

    const art = visLayout.artworkBox;
    const pinDef = graph?.visuals?.[visId]?.pins.find((p) => p.id === pinId);
    const pinCenterX = pinBox.x + pinBox.width / 2;
    const pinCenterY = Math.round(pinBox.y + pinBox.height / 2);

    const anchorX = pinDef
      ? Math.round(art.x + pinDef.anchorX * art.width)
      : Math.round(
          pinCenterX < art.x + art.width / 2
            ? art.x + art.width * 0.28
            : art.x + art.width * 0.72
        );
    const anchorY = pinDef
      ? Math.round(art.y + pinDef.anchorY * art.height)
      : Math.round(
          Math.max(art.y + art.height * 0.14, Math.min(art.y + art.height * 0.86, pinCenterY))
        );

    const onLeftSide = pinCenterX < anchorX;
    const boxEdgeX = onLeftSide ? pinBox.x + pinBox.width : pinBox.x;
    const elbowX = onLeftSide
      ? Math.round(Math.min(art.x - 14, boxEdgeX + 22))
      : Math.round(Math.max(art.x + art.width + 14, boxEdgeX - 22));

    const leaderPoints = [
      { x: anchorX, y: anchorY },
      { x: elbowX, y: pinCenterY },
      { x: boxEdgeX, y: pinCenterY },
    ];

    // Tight local visual crop radius around (anchorX, anchorY): ~21% width x ~22% height of artwork
    const patchW = Math.max(76, Math.round(art.width * 0.21));
    const patchH = Math.max(68, Math.round(art.height * 0.22));
    const patchX = Math.max(art.x, Math.min(art.x + art.width - patchW, Math.round(anchorX - patchW / 2)));
    const patchY = Math.max(art.y, Math.min(art.y + art.height - patchH, Math.round(anchorY - patchH / 2)));

    const settlePoint = {
      x: onLeftSide ? pinBox.x + pinBox.width + 8 : pinBox.x - 8,
      y: Math.round(pinBox.y + pinBox.height * 0.52),
    };

    return {
      pinId,
      visualId: visId,
      pinBox,
      artworkBox: art,
      anchorPoint: { x: anchorX, y: anchorY },
      leaderPoints,
      localAnchorPatch: {
        id: `${pinId}_anchor_patch`,
        x: patchX,
        y: patchY,
        width: patchW,
        height: patchH,
      },
      onLeftSide,
      settlePoint,
    };
  }
  return null;
}

export interface IntroItemScheduleInput {
  readonly semanticId: string;
  readonly kind: "visual" | "box" | "arrow" | "pin_dot" | "emphasis";
  readonly attachedTargetId?: string;
}

export interface IntroItemTimingSlot {
  readonly startMs: number;
  readonly animDurMs: number;
  readonly finishMs: number;
}

/**
 * Deterministic draw-in timing scheduler shared by the video compositor and unit tests.
 * Guarantees every box + attached `section_pill` reaches 100% opacity strictly BEFORE
 * any targeting `emphasis` circle/underline starts sketching.
 */
export function computeIntroItemTimings(
  nonEmphasisItems: readonly IntroItemScheduleInput[],
  beatDurationMs: number,
  hasEmphasisItems: boolean
): readonly IntroItemTimingSlot[] {
  const count = nonEmphasisItems.length;
  if (count === 0) return [];

  // Tight, responsive cascade for single-pin beats (pin_dot -> leader -> pin label box):
  // Finish all 3 parts cleanly within the first ~760ms so the viewer reads the full labeled
  // pin card throughout the entire voiceover instead of waiting past mid-beat!
  const isSinglePinCascade =
    count === 3 &&
    nonEmphasisItems[0].kind === "pin_dot" &&
    nonEmphasisItems[1].kind === "arrow" &&
    nonEmphasisItems[2].kind === "box";

  if (isSinglePinCascade) {
    const baseStart = Math.min(240, Math.round(beatDurationMs * 0.08));
    return [
      { startMs: baseStart, animDurMs: 180, finishMs: baseStart + 180 },
      { startMs: baseStart + 110, animDurMs: 300, finishMs: baseStart + 410 },
      { startMs: baseStart + 300, animDurMs: 260, finishMs: baseStart + 560 },
    ];
  }

  const windowStart = Math.round(beatDurationMs * (hasEmphasisItems ? 0.08 : 0.12));
  // When emphasis strokes exist in the same beat, finish card/pill draw-ins promptly so
  // the takeaway card & red section_pill reach 100% opacity well before the red circle begins.
  const windowEnd = hasEmphasisItems
    ? Math.max(windowStart + 340, Math.min(Math.round(beatDurationMs * 0.4), 920))
    : Math.min(Math.round(beatDurationMs * 0.56), 1600);
  const span = Math.max(260, windowEnd - windowStart);

  return nonEmphasisItems.map((item, k) => {
    const animDurMs =
      item.kind === "visual"
        ? 400
        : item.kind === "arrow"
          ? 320
          : item.kind === "pin_dot"
            ? 200
            : 260;

    const maxStartOffset = Math.max(0, span - animDurMs);
    const startMs =
      count <= 1
        ? windowStart
        : windowStart + Math.round((k / (count - 1)) * maxStartOffset);

    return {
      startMs,
      animDurMs,
      finishMs: startMs + animDurMs,
    };
  });
}

export interface VideoBeatSpec {
  readonly index: number;
  readonly turnIndex: number;
  readonly caption: string;
  readonly targetId?: string;
  readonly lang?: string;
  /** Exact semantic element IDs newly introduced during THIS beat (drives staggered draw-in). */
  readonly introducedElementIds: readonly string[];
  /** Exact semantic element IDs framed and highlighted during THIS beat. */
  readonly focusTargetIds: readonly string[];
  /** True when this beat re-explains already-drawn elements (e.g. analogy/answer beat) -> closer zoom + surgical highlight. */
  readonly isRefocusOnly: boolean;
  /** True strictly for Beat 0 full-artwork/board overview framing. */
  readonly isOverviewBeat: boolean;
  /** Set when this beat focuses strictly on a single visual callout pin (tight per-pin zoom + pin cursor + surgical ring). */
  readonly activePinId?: string;
  readonly visibleNodeIds: ReadonlySet<string>;
  readonly visibleGroupIds: ReadonlySet<string>;
  readonly visibleVisualIds: ReadonlySet<string>;
  readonly visiblePinIds: ReadonlySet<string>;
  readonly visibleCalloutIds: ReadonlySet<string>;
  readonly visibleEdgeIds: ReadonlySet<string>;
  readonly visibleEmphasisIds: ReadonlySet<string>;
  readonly visibleSectionPillIds: ReadonlySet<string>;
}

export interface DirectorCameraState {
  readonly centerX: number;
  readonly centerY: number;
  readonly scale: number;
}

export interface CaptionWordTiming {
  readonly word: string;
  readonly startMs: number;
  readonly endMs: number;
}

export interface CaptionPageSpec {
  readonly pageIndex: number;
  readonly words: readonly CaptionWordTiming[];
  readonly startMs: number;
  readonly endMs: number;
}

/**
 * Selects native H.264/AAC MP4 when supported by MediaRecorder, falling back
 * cleanly to VP9/Opus WebM with matching file extension.
 */
export function pickSupportedVideoMimeType(
  isTypeSupported?: (mime: string) => boolean
): { readonly mimeType: string; readonly extension: "mp4" | "webm" } {
  const check =
    isTypeSupported ??
    ((mime: string) =>
      typeof MediaRecorder !== "undefined" &&
      typeof MediaRecorder.isTypeSupported === "function" &&
      MediaRecorder.isTypeSupported(mime));

  const mp4Candidates = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4;codecs=avc1,mp4a.40.2",
    "video/mp4",
  ];
  for (const mime of mp4Candidates) {
    if (check(mime)) {
      return { mimeType: mime, extension: "mp4" };
    }
  }

  const webmCandidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  for (const mime of webmCandidates) {
    if (check(mime)) {
      return { mimeType: mime, extension: "webm" };
    }
  }

  return { mimeType: "video/webm", extension: "webm" };
}

export function resolveVideoDimensions(
  aspectRatio: VideoAspectRatio,
  landscapeResolution: VideoLandscapeResolution
): { readonly width: number; readonly height: number } {
  if (aspectRatio === "9:16") {
    return { width: 1080, height: 1920 };
  }
  return landscapeResolution === "1080p"
    ? { width: 1920, height: 1080 }
    : { width: 1280, height: 720 };
}

/**
 * Resolves strict causal Beat-to-Element ownership across single-turn and multi-turn boards.
 * - NEVER slices Excalidraw elements by raw array index.
 * - Strictly enforces Turn 1 completes BEFORE Turn 2 elements ever appear (opacity: 0 until introduced).
 * - Filters out non-ready visuals so empty dashed placeholders never leak into exported video.
 */
export function buildVideoBeatPlan(graph: SemanticGraphState): VideoBeatSpec[] {
  const readyVisuals = Object.values(graph.visuals ?? {}).filter((v) => v.status === "ready");
  const readyVisualIdSet = new Set(readyVisuals.map((v) => v.id));

  const pinToVisualId = new Map<string, string>();
  const allPinIds: string[] = [];
  for (const vis of readyVisuals) {
    for (const pin of vis.pins) {
      pinToVisualId.set(pin.id, vis.id);
      allPinIds.push(pin.id);
    }
  }

  const allNodeIds = Object.keys(graph.nodes);
  const allGroupIds = Object.keys(graph.groups);
  const allCalloutIds = Object.keys(graph.callouts ?? {});
  const allEdgeIds = Object.keys(graph.edges);
  const allEmphasisIds = Object.values(graph.emphases ?? {})
    .filter((e) => !e.userDeleted)
    .map((e) => e.id);
  const allSectionPillIds = Object.keys(graph.sectionPills ?? {});

  const turns = getBoardTurns(graph);

  // Build ordered beat descriptors preserving exact turnIndex ownership
  interface RawBeat {
    readonly turnIndex: number;
    readonly turnId?: string;
    readonly entry?: NarrationEntry;
    readonly caption: string;
    readonly targetId?: string;
    readonly lang?: string;
  }

  const rawBeats: RawBeat[] = [];
  if (turns.length > 0 && turns.some((t) => t.narrations.length > 0)) {
    turns.forEach((turn, tIdx) => {
      for (const narr of turn.narrations) {
        rawBeats.push({
          turnIndex: tIdx,
          turnId: turn.id,
          entry: narr,
          caption: narr.text,
          targetId: narr.targetId,
          lang: narr.lang,
        });
      }
    });
  } else if (graph.narrations.length > 0) {
    for (const narr of graph.narrations) {
      rawBeats.push({
        turnIndex: 0,
        turnId: narr.turnId,
        entry: narr,
        caption: narr.text,
        targetId: narr.targetId,
        lang: narr.lang,
      });
    }
  } else if (readyVisuals.length > 0 && allPinIds.length > 0) {
    rawBeats.push({
      turnIndex: 0,
      caption: graph.title || readyVisuals[0].title,
      targetId: readyVisuals[0].id,
    });
    for (const vis of readyVisuals) {
      for (const pin of vis.pins) {
        rawBeats.push({
          turnIndex: 0,
          caption: pin.note ? `${pin.label}: ${pin.note}` : pin.label,
          targetId: pin.id,
        });
      }
    }
  } else if (allGroupIds.length > 0) {
    for (const gid of allGroupIds) {
      rawBeats.push({
        turnIndex: 0,
        caption: graph.groups[gid].title,
        targetId: gid,
      });
    }
  } else if (allNodeIds.length > 0) {
    for (const nid of allNodeIds.slice(0, 8)) {
      const node = graph.nodes[nid];
      rawBeats.push({
        turnIndex: 0,
        caption: node.subtitle ? `${node.label} — ${node.subtitle}` : node.label,
        targetId: nid,
      });
    }
  } else {
    rawBeats.push({
      turnIndex: 0,
      caption: graph.title || "Skema Visual Walkthrough",
    });
  }

  // Determine exact turn ownership for every semantic ID so Turn 2+ elements NEVER leak onto Turn 1!
  const turnIdToIndex = new Map<string, number>();
  turns.forEach((t, idx) => turnIdToIndex.set(t.id, idx));

  const semanticTurnIndex = new Map<string, number>();
  const registerTurnOwner = (id: string, explicitTurnId?: string) => {
    if (explicitTurnId && turnIdToIndex.has(explicitTurnId)) {
      semanticTurnIndex.set(id, turnIdToIndex.get(explicitTurnId)!);
    }
  };

  for (const g of Object.values(graph.groups)) registerTurnOwner(g.id, g.turnId);
  for (const n of Object.values(graph.nodes)) registerTurnOwner(n.id, n.turnId);
  for (const v of readyVisuals) {
    registerTurnOwner(v.id, v.turnId);
    for (const p of v.pins) registerTurnOwner(p.id, p.turnId ?? v.turnId);
  }
  for (const c of Object.values(graph.callouts ?? {})) registerTurnOwner(c.id, c.turnId);
  for (const e of Object.values(graph.edges)) registerTurnOwner(e.id, e.turnId);
  for (const emp of Object.values(graph.emphases ?? {})) registerTurnOwner(emp.id, emp.turnId);
  for (const sp of Object.values(graph.sectionPills ?? {})) registerTurnOwner(sp.id, sp.turnId);

  // Also infer turn index from beat references for legacy boards without explicit `turnId`
  for (const rb of rawBeats) {
    const refs = [
      ...(rb.entry?.introducedElementIds ?? []),
      ...(rb.entry?.focusTargetIds ?? []),
      ...(rb.targetId ? [rb.targetId] : []),
    ];
    for (const refId of refs) {
      if (!semanticTurnIndex.has(refId)) {
        semanticTurnIndex.set(refId, rb.turnIndex);
      }
      const node = graph.nodes[refId];
      if (node?.groupId && !semanticTurnIndex.has(node.groupId)) {
        semanticTurnIndex.set(node.groupId, rb.turnIndex);
      }
    }
  }

  // For legacy 2-turn boards where Turn 1 has a visual and Turn 2 has nodes/branches without turnId:
  if (turns.length > 1 && readyVisuals.length > 0) {
    const turn1HasOnlyVisualRefs = rawBeats
      .filter((b) => b.turnIndex === 0)
      .every(
        (b) =>
          !b.targetId ||
          readyVisualIdSet.has(b.targetId) ||
          pinToVisualId.has(b.targetId) ||
          Boolean(graph.callouts?.[b.targetId])
      );
    if (turn1HasOnlyVisualRefs) {
      for (const nid of allNodeIds) {
        if (!semanticTurnIndex.has(nid)) {
          semanticTurnIndex.set(nid, 1);
        }
      }
      for (const gid of allGroupIds) {
        if (!semanticTurnIndex.has(gid)) {
          semanticTurnIndex.set(gid, 1);
        }
      }
    }
  }

  // Fallback for any remaining unassigned semantic IDs -> Turn 0 (or last turn if only referenced later)
  const getOwnerTurn = (id: string): number => semanticTurnIndex.get(id) ?? 0;

  // Assign each semantic entity to the exact beat index that introduces it
  const beatIntroSets: Array<Set<string>> = rawBeats.map(() => new Set<string>());
  const assignedBeat = new Map<string, number>();

  const assignEntityToBeat = (id: string, beatIdx: number) => {
    if (assignedBeat.has(id)) return;
    // Never assign a Turn k+1 element to a Turn k beat!
    const ownerTurn = getOwnerTurn(id);
    if (rawBeats[beatIdx].turnIndex < ownerTurn) return;

    assignedBeat.set(id, beatIdx);
    beatIntroSets[beatIdx].add(id);

    // Ensure parent group or parent visual is introduced on or before its child
    const node = graph.nodes[id];
    if (node?.groupId && graph.groups[node.groupId] && !assignedBeat.has(node.groupId)) {
      assignEntityToBeat(node.groupId, beatIdx);
    }
    const parentVis = pinToVisualId.get(id);
    if (parentVis && readyVisualIdSet.has(parentVis) && !assignedBeat.has(parentVis)) {
      assignEntityToBeat(parentVis, beatIdx);
    }
    const callout = graph.callouts?.[id];
    if (callout?.visualId && readyVisualIdSet.has(callout.visualId) && !assignedBeat.has(callout.visualId)) {
      assignEntityToBeat(callout.visualId, beatIdx);
    }
  };

  // Pass 1: Honor explicit `introducedElementIds[]` recorded by BeatPacer / BoardWorkspacePage
  rawBeats.forEach((rb, beatIdx) => {
    for (const id of rb.entry?.introducedElementIds ?? []) {
      if (
        graph.nodes[id] ||
        graph.groups[id] ||
        readyVisualIdSet.has(id) ||
        pinToVisualId.has(id) ||
        graph.callouts?.[id] ||
        graph.edges[id] ||
        graph.emphases?.[id] ||
        graph.sectionPills?.[id]
      ) {
        assignEntityToBeat(id, beatIdx);
      }
    }
  });

  // Pass 1.5: Assign explicit beatIndex emphasis strokes directly to their target beat
  for (const empId of allEmphasisIds) {
    if (assignedBeat.has(empId)) continue;
    const emp = graph.emphases?.[empId];
    if (!emp) continue;
    if (typeof emp.beatIndex === "number" && emp.beatIndex >= 0 && rawBeats.length > 0) {
      const clampedBeat = Math.min(rawBeats.length - 1, emp.beatIndex);
      assignEntityToBeat(empId, clampedBeat);
    } else if (assignedBeat.has(emp.targetId)) {
      assignEntityToBeat(empId, assignedBeat.get(emp.targetId)!);
    }
  }

  // Pass 2: Assign explicit beat `targetId` (and children of targeted groups) when not already assigned
  rawBeats.forEach((rb, beatIdx) => {
    if (!rb.targetId) return;
    const tid = rb.targetId;
    if (
      graph.nodes[tid] ||
      graph.groups[tid] ||
      readyVisualIdSet.has(tid) ||
      pinToVisualId.has(tid) ||
      graph.callouts?.[tid]
    ) {
      assignEntityToBeat(tid, beatIdx);
    }
    // If a beat explicitly targets a group on a legacy board, assign that group's same-turn children
    if (graph.groups[tid]) {
      for (const n of Object.values(graph.nodes)) {
        if (n.groupId === tid && getOwnerTurn(n.id) <= rb.turnIndex && !assignedBeat.has(n.id)) {
          assignEntityToBeat(n.id, beatIdx);
        }
      }
    }
  });

  // Pass 3: Distribute any remaining unassigned entities STRICTLY within their own turn's beats!
  const turnBeatIndices = new Map<number, number[]>();
  rawBeats.forEach((rb, idx) => {
    const list = turnBeatIndices.get(rb.turnIndex) ?? [];
    list.push(idx);
    turnBeatIndices.set(rb.turnIndex, list);
  });

  const pinLabelById = new Map<string, string>();
  for (const vis of readyVisuals) {
    for (const pin of vis.pins) {
      pinLabelById.set(pin.id, pin.label);
    }
  }

  const findCaptionMatchedPinId = (
    caption: string,
    candidatePinIds: Iterable<string>
  ): string | undefined => {
    const lowerCap = caption.toLowerCase();
    let bestId: string | undefined;
    let bestLen = 0;
    for (const pid of candidatePinIds) {
      const label = (pinLabelById.get(pid) ?? "").trim().toLowerCase();
      if (!label) continue;
      if (lowerCap.includes(label) && label.length > bestLen) {
        bestId = pid;
        bestLen = label.length;
      }
    }
    if (bestId) return bestId;
    // Secondary fallback: match longest distinctive token (>= 5 chars) in a pin label
    for (const pid of candidatePinIds) {
      const label = (pinLabelById.get(pid) ?? "").trim().toLowerCase();
      const tokens = label.split(/[^a-z0-9\u00C0-\u024F]+/).filter((t) => t.length >= 5);
      for (const tok of tokens) {
        if (lowerCap.includes(tok) && tok.length > bestLen) {
          bestId = pid;
          bestLen = tok.length;
        }
      }
    }
    return bestId;
  };

  const distributeUnassignedInTurn = (
    ids: readonly string[],
    options?: { readonly preferPostOverviewBeats?: boolean }
  ) => {
    const byTurn = new Map<number, string[]>();
    for (const id of ids) {
      if (assignedBeat.has(id)) continue;
      const tIdx = getOwnerTurn(id);
      const list = byTurn.get(tIdx) ?? [];
      list.push(id);
      byTurn.set(tIdx, list);
    }

    for (const [tIdx, turnItems] of byTurn.entries()) {
      const allTurnBeats = turnBeatIndices.get(tIdx) ?? [rawBeats.length - 1];
      // When a visual turn has an Overview beat (beat 0 of that turn) PLUS region beats (1..N),
      // place unassigned pins on the region beats (1..N) — matching caption labels first —
      // so Beat 0 remains the clean full-artwork overview and Steps 02..05 zoom pin-by-pin!
      const candidateBeats =
        options?.preferPostOverviewBeats && allTurnBeats.length >= 2
          ? allTurnBeats.slice(1)
          : allTurnBeats;
      const beatCount = candidateBeats.length;

      turnItems.forEach((id, itemIdx) => {
        if (options?.preferPostOverviewBeats && pinLabelById.has(id)) {
          const labelLower = (pinLabelById.get(id) ?? "").trim().toLowerCase();
          const matchedBeatIdx = candidateBeats.find((bIdx) =>
            rawBeats[bIdx].caption.toLowerCase().includes(labelLower)
          );
          if (matchedBeatIdx !== undefined) {
            assignEntityToBeat(id, matchedBeatIdx);
            return;
          }
        }
        const localIdx = Math.min(
          beatCount - 1,
          Math.floor((itemIdx / Math.max(1, turnItems.length)) * beatCount)
        );
        assignEntityToBeat(id, candidateBeats[localIdx]);
      });
    }
  };

  distributeUnassignedInTurn(readyVisuals.map((v) => v.id));
  distributeUnassignedInTurn(allPinIds, { preferPostOverviewBeats: true });
  distributeUnassignedInTurn(allGroupIds);
  distributeUnassignedInTurn(allNodeIds);
  distributeUnassignedInTurn(allCalloutIds);
  distributeUnassignedInTurn(allEmphasisIds);

  // Build cumulative visibility sets + exact newly-introduced deltas + focus targets per beat
  const visibleNodes = new Set<string>();
  const visibleGroups = new Set<string>();
  const visibleVisuals = new Set<string>();
  const visiblePins = new Set<string>();
  const visibleCallouts = new Set<string>();
  const visibleEdges = new Set<string>();
  const visibleEmphases = new Set<string>();
  const visibleSectionPills = new Set<string>();

  const isEndpointVisible = (id: string): boolean =>
    visibleNodes.has(id) ||
    visiblePins.has(id) ||
    visibleVisuals.has(id) ||
    visibleCallouts.has(id);

  return rawBeats.map((rb, beatIdx) => {
    const newlyIntroduced: string[] = [];
    const introCandidates = Array.from(beatIntroSets[beatIdx]);

    for (const id of introCandidates) {
      if (graph.groups[id] && !visibleGroups.has(id)) {
        visibleGroups.add(id);
        newlyIntroduced.push(id);
      } else if (readyVisualIdSet.has(id) && !visibleVisuals.has(id)) {
        visibleVisuals.add(id);
        newlyIntroduced.push(id);
      } else if (graph.nodes[id] && !visibleNodes.has(id)) {
        visibleNodes.add(id);
        newlyIntroduced.push(id);
      } else if (pinToVisualId.has(id) && !visiblePins.has(id)) {
        visiblePins.add(id);
        newlyIntroduced.push(id);
      } else if (graph.callouts?.[id] && !visibleCallouts.has(id)) {
        visibleCallouts.add(id);
        newlyIntroduced.push(id);
      } else if (graph.emphases?.[id] && !graph.emphases[id].userDeleted && !visibleEmphases.has(id)) {
        visibleEmphases.add(id);
        newlyIntroduced.push(id);
      } else if (graph.sectionPills?.[id] && !visibleSectionPills.has(id)) {
        visibleSectionPills.add(id);
        newlyIntroduced.push(id);
      }
    }

    // Activate any section_pill once its target group/node/visual becomes visible
    for (const spId of allSectionPillIds) {
      if (visibleSectionPills.has(spId)) continue;
      const sp = graph.sectionPills?.[spId];
      if (!sp) continue;
      if (getOwnerTurn(spId) > rb.turnIndex) continue;
      if (
        visibleNodes.has(sp.targetId) ||
        visibleGroups.has(sp.targetId) ||
        visibleVisuals.has(sp.targetId) ||
        visibleCallouts.has(sp.targetId)
      ) {
        visibleSectionPills.add(spId);
        newlyIntroduced.push(spId);
      }
    }

    // Activate any edges whose BOTH endpoints are now visible (and whose turn <= current turn)
    for (const eid of allEdgeIds) {
      if (visibleEdges.has(eid)) continue;
      const edge = graph.edges[eid];
      if (!edge) continue;
      if (getOwnerTurn(eid) > rb.turnIndex) continue;
      if (isEndpointVisible(edge.from) && isEndpointVisible(edge.to)) {
        visibleEdges.add(eid);
        newlyIntroduced.push(eid);
      }
    }

    // Compute exact focusTargetIds[] for director camera framing
    const focusSet = new Set<string>();
    const addFocus = (id?: string) => {
      if (!id || id === "all") return;
      if (
        visibleNodes.has(id) ||
        visibleGroups.has(id) ||
        visibleVisuals.has(id) ||
        visiblePins.has(id) ||
        visibleCallouts.has(id)
      ) {
        focusSet.add(id);
      }
    };

    if (rb.entry?.focusTargetIds && rb.entry.focusTargetIds.length > 0) {
      for (const fid of rb.entry.focusTargetIds) addFocus(fid);
    }
    if (rb.targetId) {
      addFocus(rb.targetId);
    }
    if (focusSet.size === 0) {
      for (const id of newlyIntroduced) {
        if (!graph.edges[id]) addFocus(id);
      }
    }

    // Overview framing is reserved strictly for Beat 0 (when introducing the main visual or full overview)
    const introducedVisualOnBeat0 =
      beatIdx === 0 && newlyIntroduced.some((id) => readyVisualIdSet.has(id));
    const isOverviewBeat =
      beatIdx === 0 &&
      (introducedVisualOnBeat0 ||
        focusSet.size === 0 ||
        (visibleVisuals.size > 0 && Array.from(focusSet).every((id) => readyVisualIdSet.has(id))));

    if (isOverviewBeat && visibleVisuals.size > 0) {
      for (const vid of visibleVisuals) focusSet.add(vid);
    }

    // STRICT PER-PIN FOCUS LOCK (Steps 02..05 & Answer-Reveal Refocus beats like Step 09):
    // When a non-overview beat explains a specific pin, focusTargetIds[] MUST contain strictly
    // that single pin ID — NEVER the full parent visual ID or parent group ID!
    let activePinId: string | undefined;
    if (!isOverviewBeat) {
      const newlyIntroducedPins = newlyIntroduced.filter((id) => pinToVisualId.has(id));
      const focusPins = Array.from(focusSet).filter((id) => pinToVisualId.has(id));
      const candidatePins =
        newlyIntroducedPins.length > 0
          ? newlyIntroducedPins
          : focusPins.length > 0
            ? focusPins
            : [];

      if (candidatePins.length > 0) {
        // Prefer explicit targetId if it's a pin, else caption-matched pin, else first candidate pin
        const preferredPin =
          (rb.targetId && candidatePins.includes(rb.targetId) ? rb.targetId : undefined) ??
          findCaptionMatchedPinId(rb.caption, candidatePins) ??
          candidatePins[0];
        activePinId = preferredPin;
        focusSet.clear();
        focusSet.add(preferredPin);
      } else {
        // Legacy / refocus answer-reveal guard: if beat only targets the full visual ID (or is refocus-only)
        // and its narration explicitly names a visible pin (e.g., "Xylem"), lock strictly onto that pin!
        const onlyTargetsFullVisualOrEmpty =
          focusSet.size === 0 ||
          Array.from(focusSet).every((id) => readyVisualIdSet.has(id) || Boolean(graph.groups[id]));
        const isPureNonNodeBeat = newlyIntroduced.every(
          (id) => !graph.nodes[id] && !graph.callouts?.[id]
        );
        if (onlyTargetsFullVisualOrEmpty && isPureNonNodeBeat && visiblePins.size > 0) {
          const matchedPin = findCaptionMatchedPinId(rb.caption, visiblePins);
          if (matchedPin) {
            activePinId = matchedPin;
            focusSet.clear();
            focusSet.add(matchedPin);
          }
        }
      }
    }

    const focusTargetIds = Array.from(focusSet);
    const isRefocusOnly = newlyIntroduced.length === 0;

    return {
      index: beatIdx,
      turnIndex: rb.turnIndex,
      caption: rb.caption,
      targetId: activePinId ?? rb.targetId,
      lang: rb.lang,
      introducedElementIds: newlyIntroduced,
      focusTargetIds,
      isRefocusOnly,
      isOverviewBeat,
      ...(activePinId ? { activePinId } : {}),
      visibleNodeIds: new Set(visibleNodes),
      visibleGroupIds: new Set(visibleGroups),
      visibleVisualIds: new Set(visibleVisuals),
      visiblePinIds: new Set(visiblePins),
      visibleCalloutIds: new Set(visibleCallouts),
      visibleEdgeIds: new Set(visibleEdges),
      visibleEmphasisIds: new Set(visibleEmphases),
      visibleSectionPillIds: new Set(visibleSectionPills),
    };
  });
}

/**
 * Computes the scene bounding box covering ONLY the specified semantic focus targets
 * (never leaking unrelated Turn 2 boxes, full-size parent artwork on pin beats, or slicing active labels).
 */
export function resolveFocusBoundsFromLayout(
  layout: LayoutResult,
  fullBounds: { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number },
  focusTargetIds: readonly string[],
  graph?: SemanticGraphState
): LayoutBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const includeBox = (b?: LayoutBox) => {
    if (!b) return;
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  };

  for (const tid of focusTargetIds) {
    if (layout.nodes[tid]) {
      includeBox(layout.nodes[tid]);
      continue;
    }
    if (layout.groups[tid]) {
      includeBox(layout.groups[tid]);
      continue;
    }
    if (layout.callouts[tid]) {
      includeBox(layout.callouts[tid]);
      continue;
    }
    if (layout.visuals[tid]) {
      includeBox(layout.visuals[tid]);
      continue;
    }
    // Single pin cluster: strictly [activePinBox, activeLeaderArrow, tight localAnchorPatch (~21% x 22%)]
    const pinGeom = resolvePinGeometry(tid, layout, graph);
    if (pinGeom) {
      includeBox(pinGeom.pinBox);
      includeBox(pinGeom.localAnchorPatch);
      for (const pt of pinGeom.leaderPoints) {
        minX = Math.min(minX, pt.x - 10);
        minY = Math.min(minY, pt.y - 10);
        maxX = Math.max(maxX, pt.x + 10);
        maxY = Math.max(maxY, pt.y + 10);
      }
      continue;
    }
  }

  if (!Number.isFinite(minX)) {
    return {
      id: "full",
      x: fullBounds.minX,
      y: fullBounds.minY,
      width: Math.max(320, fullBounds.maxX - fullBounds.minX),
      height: Math.max(240, fullBounds.maxY - fullBounds.minY),
    };
  }

  return {
    id: focusTargetIds.join("+"),
    x: minX,
    y: minY,
    width: Math.max(180, maxX - minX),
    height: Math.max(110, maxY - minY),
  };
}

/**
 * Director-grade camera framing for both 9:16 Vertical (1080x1920) and 16:9 Landscape:
 * - Centers active focus bounds squarely inside the visible white stage with ~10% safe padding.
 * - For 9:16 pin beats, zooms 1.7x-2.4x closer than full-board fit so the exact anatomical spot
 *   and pin label card fill ~70%-85% of phone screen width.
 * - Strictly clamps every non-overview beat to >= 32px left & right clearance (never clipping
 *   cards like Xylem on Step 09 off the screen edge).
 */
export function computeDirectorCameraForBeat(params: {
  readonly focusBox: LayoutBox;
  readonly fullBounds: { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number };
  readonly stageWidth: number;
  readonly stageHeight: number;
  readonly isVertical: boolean;
  readonly isOverview?: boolean;
  readonly isRefocusOnly?: boolean;
  readonly isPinFocus?: boolean;
}): DirectorCameraState {
  const {
    focusBox,
    fullBounds,
    stageWidth,
    stageHeight,
    isVertical,
    isOverview,
    isRefocusOnly,
    isPinFocus,
  } = params;
  const usableW = stageWidth * 0.82;
  const usableH = stageHeight * 0.82;

  const fullW = Math.max(320, fullBounds.maxX - fullBounds.minX);
  const fullH = Math.max(240, fullBounds.maxY - fullBounds.minY);
  const fullFitScale = Math.min(usableW / fullW, usableH / fullH);

  if (isOverview) {
    // Beat 0 overview introducing a specific visual frames that visual cleanly (~82% of stage)
    // instead of shrinking to future unrevealed side cards; final bookend (`overview`) uses fullBounds.
    const useFocusedOverview =
      focusBox.id !== "overview" && focusBox.id !== "full" && focusBox.width > 120;
    const targetW = useFocusedOverview ? focusBox.width : fullW;
    const targetH = useFocusedOverview ? focusBox.height : fullH;
    const targetFit = Math.min(usableW / targetW, usableH / targetH);
    const scale = Math.min(isVertical ? 1.45 : 1.15, Math.max(0.28, targetFit));
    return {
      centerX: useFocusedOverview ? focusBox.x + focusBox.width / 2 : fullBounds.minX + fullW / 2,
      centerY: useFocusedOverview ? focusBox.y + focusBox.height / 2 : fullBounds.minY + fullH / 2,
      scale,
    };
  }

  // Strict >= 40px horizontal clearance on both left & right edges (guarantees >= 32px even outside 4px cobalt ring!)
  const minEdgeMarginX = Math.max(40, Math.round(stageWidth * 0.05));
  const minEdgeMarginY = Math.max(36, Math.round(stageHeight * 0.05));
  const safeNoClipW = (stageWidth - minEdgeMarginX * 2) / Math.max(140, focusBox.width);
  const safeNoClipH = (stageHeight - minEdgeMarginY * 2) / Math.max(100, focusBox.height);
  const safeNoClip = Math.min(safeNoClipW, safeNoClipH);

  // Target ~80% stage fill (~10% safe padding each side)
  const fillTargetW = isVertical
    ? stageWidth * (isPinFocus ? 0.82 : 0.8)
    : stageWidth * 0.76;
  const fillTargetH = isVertical ? stageHeight * 0.78 : stageHeight * 0.76;
  const rawFocusScale = Math.min(
    fillTargetW / Math.max(160, focusBox.width),
    fillTargetH / Math.max(100, focusBox.height)
  );

  let scale: number;
  if (isVertical) {
    if (isPinFocus) {
      // Per-pin 9:16 framing: 1.7x-2.4x closer than full-board fit, strictly clamped below safeNoClip!
      const minPinFloor = Math.min(2.2, Math.max(0.75, fullFitScale * 1.7));
      const maxPinCeil = Math.min(2.65, Math.max(minPinFloor + 0.35, fullFitScale * 2.4));
      scale = Math.max(minPinFloor, Math.min(rawFocusScale, maxPinCeil));
      if (isRefocusOnly) {
        scale = Math.min(maxPinCeil, scale * 1.06);
      }
      // Hard clamp so active pin box + anchor patch ALWAYS have >= 40px clearance on both left and right edges!
      scale = Math.min(scale, safeNoClip);
    } else {
      const minVerticalFloor = Math.min(2.1, Math.max(0.62, fullFitScale * 1.35));
      const maxVerticalCeil = Math.min(2.6, Math.max(minVerticalFloor + 0.35, fullFitScale * 2.4));
      scale = Math.max(minVerticalFloor, Math.min(rawFocusScale, maxVerticalCeil));
      if (isRefocusOnly) {
        scale = Math.min(maxVerticalCeil, scale * 1.08);
      }
      scale = Math.min(scale, safeNoClip);
    }
  } else {
    const minLandscape = Math.max(0.55, fullFitScale * (isPinFocus ? 1.25 : 1.05));
    const maxLandscape = isPinFocus ? 1.85 : 1.45;
    scale = Math.max(minLandscape, Math.min(maxLandscape, rawFocusScale));
    if (isRefocusOnly) {
      scale = Math.min(isPinFocus ? 1.9 : 1.55, scale * 1.08);
    }
    scale = Math.min(scale, safeNoClip);
  }

  return {
    centerX: focusBox.x + focusBox.width / 2,
    centerY: focusBox.y + focusBox.height / 2,
    scale: Math.max(0.28, scale),
  };
}

/**
 * Estimates per-word spoken start/end timestamps across a beat's exact AudioBuffer.duration,
 * weighted by character length and natural punctuation pauses.
 */
export function computeWordTimings(
  text: string,
  speechDurationMs: number
): readonly CaptionWordTiming[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (words.length === 0) return [];
  const totalDur = Math.max(400, speechDurationMs);

  const weights = words.map((w) => {
    const cleanLen = w.replace(/[^a-zA-Z0-9\u00C0-\u024F]/g, "").length;
    let weight = Math.max(2, cleanLen + 1.2);
    if (/[.!?;:]$/.test(w)) {
      weight += 3.5;
    } else if (/[,—–-]$/.test(w)) {
      weight += 1.8;
    }
    return weight;
  });

  const weightSum = weights.reduce((acc, w) => acc + w, 0) || 1;
  let cursor = 0;

  return words.map((word, idx) => {
    const slice = (weights[idx] / weightSum) * totalDur;
    const startMs = Math.round(cursor);
    cursor += slice;
    const endMs = idx === words.length - 1 ? totalDur : Math.round(cursor);
    return { word, startMs, endMs };
  });
}

/**
 * Paginates captions cleanly for 9:16 vertical exports when narration exceeds 22 words:
 * splits into 2 balanced pages (preferring punctuation near the midpoint) synced to audio timestamps.
 */
export function computeCaptionPages(
  text: string,
  speechDurationMs: number,
  isVertical: boolean
): readonly CaptionPageSpec[] {
  const timings = computeWordTimings(text, speechDurationMs);
  if (timings.length === 0) return [];

  if (!isVertical || timings.length <= 22) {
    return [
      {
        pageIndex: 0,
        words: timings,
        startMs: 0,
        endMs: speechDurationMs,
      },
    ];
  }

  // Split cleanly near midpoint, preferring a sentence or comma boundary within +-4 words
  const mid = Math.ceil(timings.length / 2);
  let splitIdx = mid;
  for (let offset = 0; offset <= 4; offset += 1) {
    const left = mid - offset;
    const right = mid + offset;
    if (left >= 6 && /[.!?;,:]$/.test(timings[left - 1].word)) {
      splitIdx = left;
      break;
    }
    if (right <= timings.length - 6 && /[.!?;,:]$/.test(timings[right - 1].word)) {
      splitIdx = right;
      break;
    }
  }

  const page1Words = timings.slice(0, splitIdx);
  const page2Words = timings.slice(splitIdx);
  const swapMs = page2Words[0]?.startMs ?? Math.round(speechDurationMs / 2);

  return [
    {
      pageIndex: 0,
      words: page1Words,
      startMs: 0,
      endMs: swapMs,
    },
    {
      pageIndex: 1,
      words: page2Words,
      startMs: swapMs,
      endMs: speechDurationMs,
    },
  ];
}
