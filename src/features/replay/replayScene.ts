import type { BinaryFileData } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { SemanticGraphState } from "../../lib/dsl/schema";
import type { SkemaElementCustomData } from "../canvas/excalidrawAdapter";
import { collectTargetElementIds } from "../canvas/cameraController";
import { expandWithBoundElements } from "../compositor/videoPlan";

export interface ReplayAssetDescriptor {
  readonly fileId: string;
  readonly assetUrl: string;
  readonly fallbackUrl?: string;
  readonly mimeType?: string;
  readonly title?: string;
}

export interface ReplayBeatRecord {
  readonly index: number;
  readonly id: string;
  readonly text: string;
  readonly targetId?: string;
  readonly lang?: string;
  readonly turnId?: string;
  readonly introducedElementIds: readonly string[];
  readonly focusTargetIds: readonly string[];
}

export interface ReplayVisualManifestEntry {
  readonly id: string;
  readonly fileId: string;
  readonly title: string;
  readonly width?: number;
  readonly height?: number;
  readonly mimeType: string;
  readonly assetUrl: string;
  readonly pins?: readonly Record<string, unknown>[];
}

export interface ReplaySnapshotLike {
  readonly shareId: string;
  readonly title: string;
  readonly lang?: string;
  readonly graph: SemanticGraphState;
  readonly visuals?: readonly ReplayVisualManifestEntry[];
  readonly beats?: readonly ReplayBeatRecord[];
}

export function buildSameOriginReplayAssetUrl(shareId: string, fileId: string): string {
  return `/api/replay-asset/${encodeURIComponent(shareId)}/${encodeURIComponent(fileId)}`;
}

/**
 * Collects every image asset required by a shared replay from:
 * 1. `replay.visuals[]` manifest (preferring same-origin `/api/replay-asset/:shareId/:fileId`)
 * 2. `replay.graph.visuals` (backwards-compatible fallback for older snapshots)
 * 3. Any `type: "image"` element `fileId` inside frozen Excalidraw elements (e.g., math SVGs)
 */
export function collectReplayAssetDescriptors(
  replay: ReplaySnapshotLike,
  frozenElements?: readonly ExcalidrawElement[] | null
): ReplayAssetDescriptor[] {
  const byFileId = new Map<string, ReplayAssetDescriptor>();

  for (const entry of replay.visuals ?? []) {
    if (!entry?.fileId) continue;
    const primary = entry.assetUrl || buildSameOriginReplayAssetUrl(replay.shareId, entry.fileId);
    byFileId.set(entry.fileId, {
      fileId: entry.fileId,
      assetUrl: primary,
      mimeType: entry.mimeType,
      title: entry.title,
    });
  }

  for (const vis of Object.values(replay.graph.visuals ?? {})) {
    if (!vis || vis.status !== "ready" || !vis.fileId) continue;
    const existing = byFileId.get(vis.fileId);
    const visAny = vis as unknown as { readonly assetUrl?: string };
    const preferredUrl =
      visAny.assetUrl ||
      (vis.downloadUrl?.startsWith("/api/replay-asset/") ? vis.downloadUrl : undefined) ||
      existing?.assetUrl ||
      buildSameOriginReplayAssetUrl(replay.shareId, vis.fileId);
    const fallbackUrl =
      vis.downloadUrl && vis.downloadUrl !== preferredUrl ? vis.downloadUrl : existing?.fallbackUrl;

    byFileId.set(vis.fileId, {
      fileId: vis.fileId,
      assetUrl: preferredUrl,
      ...(fallbackUrl ? { fallbackUrl } : {}),
      mimeType: vis.mimeType ?? existing?.mimeType,
      title: vis.title ?? existing?.title,
    });
  }

  for (const el of frozenElements ?? []) {
    if (el.isDeleted || el.type !== "image") continue;
    const fileId = (el as unknown as { readonly fileId?: string }).fileId;
    if (!fileId || byFileId.has(fileId)) continue;
    byFileId.set(fileId, {
      fileId,
      assetUrl: buildSameOriginReplayAssetUrl(replay.shareId, fileId),
      mimeType: fileId.startsWith("skema-math-file-") ? "image/svg+xml" : "image/png",
    });
  }

  return Array.from(byFileId.values());
}

/**
 * Normalizes beat metadata from either the frozen `replay.beats[]` array or `graph.narrations`,
 * guaranteeing every beat carries its `introducedElementIds[]` and `focusTargetIds[]`.
 */
export function resolveReplayBeats(
  replay: ReplaySnapshotLike,
  elementIdsBySemanticId: Record<string, string[]>,
  emptyFallbackText: string
): ReplayBeatRecord[] {
  const sourceBeats =
    Array.isArray(replay.beats) && replay.beats.length > 0
      ? replay.beats
      : replay.graph.narrations.map((n, idx) => ({
          index: idx,
          id: n.id || `beat_${idx}`,
          text: n.text,
          targetId: n.targetId,
          lang: n.lang,
          turnId: n.turnId,
          introducedElementIds: n.introducedElementIds ?? [],
          focusTargetIds:
            n.focusTargetIds && n.focusTargetIds.length > 0
              ? n.focusTargetIds
              : n.targetId
                ? [n.targetId]
                : [],
        }));

  if (sourceBeats.length === 0) {
    return [
      {
        index: 0,
        id: "beat_0",
        text: emptyFallbackText,
        lang: replay.lang,
        introducedElementIds: [],
        focusTargetIds: [],
      },
    ];
  }

  return sourceBeats.map((b, idx) => {
    const focusTargetIds =
      b.focusTargetIds && b.focusTargetIds.length > 0
        ? b.focusTargetIds
        : b.targetId
          ? [b.targetId]
          : [];

    // Expand semantic IDs into concrete Excalidraw element IDs when needed
    const resolvedIntroduced = new Set<string>();
    for (const rawId of b.introducedElementIds ?? []) {
      resolvedIntroduced.add(rawId);
      const mapped = elementIdsBySemanticId[rawId];
      if (mapped) {
        for (const elId of mapped) resolvedIntroduced.add(elId);
      }
    }

    return {
      index: idx,
      id: b.id || `beat_${idx}`,
      text: b.text,
      ...(b.targetId ? { targetId: b.targetId } : {}),
      ...(b.lang ? { lang: b.lang } : {}),
      ...(b.turnId ? { turnId: b.turnId } : {}),
      introducedElementIds: Array.from(resolvedIntroduced),
      focusTargetIds,
    };
  });
}

function isVisualOrPinElement(el: ExcalidrawElement): boolean {
  if (el.type === "image") return true;
  const custom = el.customData as Partial<SkemaElementCustomData> | undefined;
  if (!custom?.skemaRole) return false;
  return (
    custom.skemaRole === "visual-image" ||
    custom.skemaRole === "visual-title" ||
    custom.skemaRole === "visual-placeholder" ||
    custom.skemaRole === "visual-pin-dot" ||
    custom.skemaRole === "visual-pin-leader" ||
    custom.skemaRole === "visual-pin-label"
  );
}

/**
 * Deterministic step visibility filter for `/r/:shareId`.
 *
 * Non-negotiable guarantees:
 * 1. NEVER strips `type: "image"` elements or their anchor dots, leader arrows, and pin labels
 *    from the beat that introduces them through the final beat.
 * 2. Backwards compatible: if a replay snapshot has no `introducedElementIds` stamped on beats,
 *    shows the complete scene (including all visuals and pins) cleanly from Step 1 onward.
 * 3. On the final beat, guarantees every non-deleted board element is visible.
 */
export function visibleElementsForStep(
  allElements: readonly ExcalidrawElement[],
  beats: readonly ReplayBeatRecord[],
  activeBeatIdx: number,
  elementIdsBySemanticId: Record<string, string[]> = {}
): ExcalidrawElement[] {
  const live = allElements.filter((el) => !el.isDeleted);
  if (live.length === 0) return [];

  // Final step always displays the complete frozen board 1:1
  if (beats.length <= 1 || activeBeatIdx >= beats.length - 1) {
    return live;
  }

  // Check if beats carry real per-step ownership IDs matching elements in this scene
  const liveIdSet = new Set(live.map((el) => el.id));
  const introBeatByElId = new Map<string, number>();

  for (let bIdx = 0; bIdx < beats.length; bIdx += 1) {
    const beat = beats[bIdx];
    const candidateIds = new Set<string>(beat.introducedElementIds);

    // Also include elements owned by beat.targetId / focusTargetIds if explicitly stamped
    for (const rawId of beat.introducedElementIds) {
      const mapped = elementIdsBySemanticId[rawId];
      if (mapped) {
        for (const elId of mapped) candidateIds.add(elId);
      }
    }

    for (const id of candidateIds) {
      if (liveIdSet.has(id) && !introBeatByElId.has(id)) {
        introBeatByElId.set(id, bIdx);
      }
    }
  }

  // Backwards compatibility: older snapshots without introducedElementIds show all elements from Step 1
  if (introBeatByElId.size === 0) {
    return live;
  }

  // Determine earliest beat for each visual so its image + title never lag behind its pins
  const visualIntroBeat = new Map<string, number>();
  for (const el of live) {
    const custom = el.customData as Partial<SkemaElementCustomData> | undefined;
    const assigned = introBeatByElId.get(el.id);
    if (assigned === undefined) continue;
    const visId =
      custom?.skemaRole === "visual-image" || custom?.skemaRole === "visual-title"
        ? custom.semanticId
        : custom?.parentVisualId;
    if (visId) {
      const prev = visualIntroBeat.get(visId);
      if (prev === undefined || assigned < prev) {
        visualIntroBeat.set(visId, assigned);
      }
    }
  }

  const visibleIds = new Set<string>();

  for (const el of live) {
    const assignedBeat = introBeatByElId.get(el.id);

    // Elements not assigned to a future beat (such as baseline visuals, pins, groups, user ink)
    // stay visible from Step 1 onward so nothing is ever lost.
    if (assignedBeat === undefined) {
      visibleIds.add(el.id);
      continue;
    }

    if (assignedBeat <= activeBeatIdx) {
      visibleIds.add(el.id);
    }
  }

  // Guarantee: any visual introduced at or before activeBeatIdx keeps its image, title,
  // and already-revealed pins visible across every subsequent step.
  for (const el of live) {
    if (!isVisualOrPinElement(el)) continue;
    const custom = el.customData as Partial<SkemaElementCustomData> | undefined;
    const visId =
      custom?.skemaRole === "visual-image" || custom?.skemaRole === "visual-title"
        ? custom.semanticId
        : custom?.parentVisualId;
    if (visId) {
      const visBeat = visualIntroBeat.get(visId);
      if (visBeat === undefined || visBeat <= activeBeatIdx) {
        // Keep the core illustration & title visible; keep any pin whose own beat <= activeBeatIdx
        const ownBeat = introBeatByElId.get(el.id);
        if (
          el.type === "image" ||
          custom?.skemaRole === "visual-image" ||
          custom?.skemaRole === "visual-title" ||
          ownBeat === undefined ||
          ownBeat <= activeBeatIdx
        ) {
          visibleIds.add(el.id);
        }
      }
    } else if (el.type === "image") {
      // Standalone image elements (e.g., uploaded photo or math SVG) without a future beat stay visible
      const ownBeat = introBeatByElId.get(el.id);
      if (ownBeat === undefined || ownBeat <= activeBeatIdx) {
        visibleIds.add(el.id);
      }
    }
  }

  // Always pull in bound text labels and boundElements[] atomically for every visible container
  const coupledVisibleIds = expandWithBoundElements(visibleIds, live);

  return live.filter((el) => coupledVisibleIds.has(el.id));
}

/**
 * Resolves the concrete Excalidraw element IDs to frame for the active replay beat.
 */
export function resolveReplayBeatFocusElementIds(
  graph: SemanticGraphState,
  beats: readonly ReplayBeatRecord[],
  activeBeatIdx: number,
  elementIdsBySemanticId: Record<string, string[]>,
  visibleElements: readonly ExcalidrawElement[]
): Set<string> | null {
  const beat = beats[activeBeatIdx];
  if (!beat) return null;

  const targetIds =
    beat.focusTargetIds.length > 0
      ? beat.focusTargetIds
      : beat.targetId
        ? [beat.targetId]
        : [];
  if (targetIds.length === 0) return null;

  const visibleIdSet = new Set(visibleElements.map((el) => el.id));
  const collected = collectTargetElementIds(graph, elementIdsBySemanticId, targetIds);
  const filtered = new Set<string>();

  if (collected) {
    for (const id of collected) {
      if (visibleIdSet.has(id)) filtered.add(id);
    }
  }

  for (const rawId of targetIds) {
    if (visibleIdSet.has(rawId)) filtered.add(rawId);
  }

  // Fallback match by customData.semanticId in case element IDs were normalized
  if (filtered.size === 0) {
    const targetSet = new Set(targetIds);
    for (const el of visibleElements) {
      const custom = el.customData as Partial<SkemaElementCustomData> | undefined;
      if (custom?.semanticId && targetSet.has(custom.semanticId)) {
        filtered.add(el.id);
      }
    }
  }

  if (filtered.size === 0) return null;
  const expandedFocus = expandWithBoundElements(filtered, visibleElements);
  const visibleBoundOnly = new Set<string>();
  for (const id of expandedFocus) {
    if (visibleIdSet.has(id)) visibleBoundOnly.add(id);
  }
  return visibleBoundOnly.size > 0 ? visibleBoundOnly : null;
}

/**
 * Computes an approximate scene center point for the live Skema cursor from concrete
 * Excalidraw elements (so the cursor works seamlessly on frozen scenes without ELK layout).
 */
export function resolveCursorPointFromElements(
  targetElementIds: ReadonlySet<string> | null,
  visibleElements: readonly ExcalidrawElement[]
): { readonly x: number; readonly y: number } | null {
  if (!targetElementIds || targetElementIds.size === 0) return null;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const el of visibleElements) {
    if (!targetElementIds.has(el.id)) continue;
    // Prefer pin anchor dot if present for crisp pointing
    const custom = el.customData as Partial<SkemaElementCustomData> | undefined;
    if (custom?.skemaRole === "visual-pin-dot") {
      return {
        x: el.x + el.width / 2,
        y: el.y + el.height / 2,
      };
    }
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + el.width);
    maxY = Math.max(maxY, el.y + el.height);
  }

  if (!Number.isFinite(minX)) return null;
  return {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2,
  };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not decode image blob."));
      }
    };
    reader.onerror = () => reject(new Error("Could not read image blob."));
    reader.readAsDataURL(blob);
  });
}

function normalizeExcalidrawMime(raw?: string): BinaryFileData["mimeType"] {
  const lower = (raw ?? "").split(";")[0].trim().toLowerCase();
  if (lower === "image/jpeg" || lower === "image/jpg") return "image/jpeg";
  if (lower === "image/webp") return "image/webp";
  if (lower === "image/svg+xml") return "image/svg+xml";
  return "image/png";
}

/**
 * Fetches a replay asset (preferring same-origin `/api/replay-asset/:shareId/:fileId`),
 * retries once automatically on transient failure, and converts the blob to a DataURL
 * ready for `excalidrawAPI.addFiles(...)`.
 */
export async function fetchReplayAssetWithRetry(
  descriptor: ReplayAssetDescriptor,
  signal?: AbortSignal
): Promise<BinaryFileData | null> {
  const urlsToTry: string[] = [descriptor.assetUrl];
  if (descriptor.fallbackUrl && descriptor.fallbackUrl !== descriptor.assetUrl) {
    urlsToTry.push(descriptor.fallbackUrl);
  }

  for (const url of urlsToTry) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (signal?.aborted) return null;
      try {
        const res = await fetch(url, { signal, credentials: "omit" });
        if (res.ok) {
          const blob = await res.blob();
          if (signal?.aborted) return null;
          if (blob.size > 0) {
            const dataURL = await blobToDataUrl(blob);
            const now = Date.now();
            return {
              id: descriptor.fileId as BinaryFileData["id"],
              dataURL: dataURL as BinaryFileData["dataURL"],
              mimeType: normalizeExcalidrawMime(blob.type || descriptor.mimeType),
              created: now,
              lastRetrieved: now,
            };
          }
        }
        // Do not retry 404 (revoked/missing asset)
        if (res.status === 404 || res.status === 403) {
          break;
        }
      } catch {
        if (signal?.aborted) return null;
      }

      if (attempt === 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 450));
      }
    }
  }

  return null;
}

/**
 * Collects all maskable active-recall target semantic IDs (photo callout pins + takeaway cards)
 * for Student "Test Yourself" tap-to-reveal mode on /r/:shareId and /embed/:shareId.
 */
export function collectMaskableRecallIds(graph: SemanticGraphState): string[] {
  const ids: string[] = [];
  for (const vis of Object.values(graph.visuals ?? {})) {
    for (const pin of vis.pins) {
      if (pin?.id) ids.push(pin.id);
    }
  }
  for (const calloutId of Object.keys(graph.callouts ?? {})) {
    if (calloutId) ids.push(calloutId);
  }
  return Array.from(new Set(ids));
}

/**
 * Applies crisp Swiss slate masks ("Tap to reveal") client-side onto frozen or live
 * Excalidraw scene elements belonging to unrevealed pin labels / takeaway cards.
 * Zero server calls — pure client-side active recall.
 */
export function applyStudentRecallMasks(
  elements: readonly ExcalidrawElement[],
  maskableIds: ReadonlySet<string>,
  revealedIds: ReadonlySet<string>,
  tapToRevealLabel: string
): readonly ExcalidrawElement[] {
  if (maskableIds.size === 0) return elements;

  return elements.map((el) => {
    const custom = (el as { readonly customData?: SkemaElementCustomData }).customData;
    const semId = custom?.semanticId;
    if (!semId || !maskableIds.has(semId) || revealedIds.has(semId)) {
      return el;
    }

    // Never mask anchor dots or leader arrows — keep visual pointers visible so students can think!
    const role = custom?.skemaRole;
    if (
      role === "visual-pin-dot" ||
      role === "visual-pin-leader" ||
      role === "visual-image" ||
      el.type === "arrow" ||
      el.type === "line" ||
      el.type === "ellipse" ||
      el.type === "image"
    ) {
      return el;
    }

    if (el.type === "rectangle") {
      return {
        ...el,
        backgroundColor: "#E5E7EB",
        fillStyle: "solid",
        strokeColor: "#6B7280",
      } as ExcalidrawElement;
    }

    if (el.type === "text") {
      return {
        ...el,
        text: tapToRevealLabel,
        originalText: tapToRevealLabel,
        strokeColor: "#374151",
      } as ExcalidrawElement;
    }

    return el;
  });
}
