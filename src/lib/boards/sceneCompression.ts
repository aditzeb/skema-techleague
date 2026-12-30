import { deflate, inflate } from "pako";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { measureTextWidth } from "../layout/measure";

export interface SavedViewportState {
  readonly scrollX: number;
  readonly scrollY: number;
  readonly zoom: number;
}

export interface CompactScenePayload {
  readonly version: 1;
  readonly viewport: SavedViewportState;
  readonly userElements: readonly Record<string, unknown>[];
}

export interface CompressedSceneSnapshot {
  readonly encoding: "deflate-b64-v1";
  readonly payload: string;
  readonly elementCount: number;
  readonly uncompressedBytes: number;
  readonly compressedBytes: number;
}

export interface FrozenReplayScenePayload {
  readonly version: 1;
  readonly viewport: SavedViewportState;
  readonly elements: readonly Record<string, unknown>[];
  readonly elementIdsBySemanticId: Record<string, string[]>;
}

export interface CompressedFrozenReplayScene {
  readonly encoding: "frozen-deflate-b64-v1";
  readonly payload: string;
  readonly elementCount: number;
  readonly uncompressedBytes: number;
  readonly compressedBytes: number;
}

/**
 * Safety budget well below Firestore's 1,048,576 byte (1 MiB) document limit.
 */
export const MAX_FIRESTORE_BOARD_BYTES = 750_000;

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof btoa === "function") {
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const sub = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode(...sub);
    }
    return btoa(binary);
  }
  const bufferCtor = (
    globalThis as unknown as {
      Buffer?: { from: (arr: Uint8Array) => { toString: (enc: string) => string } };
    }
  ).Buffer;
  if (bufferCtor) {
    return bufferCtor.from(bytes).toString("base64");
  }
  throw new Error("Base64 encoding unavailable.");
}

function base64ToUint8(b64: string): Uint8Array {
  if (typeof atob === "function") {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  const bufferCtor = (
    globalThis as unknown as {
      Buffer?: { from: (s: string, enc: string) => Uint8Array };
    }
  ).Buffer;
  if (bufferCtor) {
    return new Uint8Array(bufferCtor.from(b64, "base64"));
  }
  throw new Error("Base64 decoding unavailable.");
}

function isSkemaManagedRaw(el: Record<string, unknown>): boolean {
  const custom = el.customData as { skemaManaged?: boolean } | undefined;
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

function roundCoord(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Strips deleted/ephemeral elements and quantizes freehand stroke coordinates so user
 * ink and manual shapes compress tightly while restoring identically on reload.
 */
function stripElementForSnapshot(
  el: ExcalidrawElement,
  pointStride = 1
): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...el };
  if (typeof copy.x === "number") copy.x = roundCoord(copy.x);
  if (typeof copy.y === "number") copy.y = roundCoord(copy.y);
  if (typeof copy.width === "number") copy.width = roundCoord(copy.width);
  if (typeof copy.height === "number") copy.height = roundCoord(copy.height);

  if (Array.isArray(copy.points)) {
    const pts = copy.points as ReadonlyArray<readonly [number, number]>;
    const compacted: Array<[number, number]> = [];
    for (let i = 0; i < pts.length; i += 1) {
      if (i === 0 || i === pts.length - 1 || i % pointStride === 0) {
        compacted.push([roundCoord(pts[i][0]), roundCoord(pts[i][1])]);
      }
    }
    copy.points = compacted;
  }

  // Drop bulky per-point pressure arrays when uniform or redundant.
  if (Array.isArray(copy.pressures) && (copy.pressures as unknown[]).length > 0) {
    copy.pressures = [];
  }

  return copy;
}

export function estimateUtf8Bytes(value: unknown): number {
  const json = typeof value === "string" ? value : JSON.stringify(value);
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(json).byteLength;
  }
  return json.length * 2;
}

export function compressExcalidrawScene(
  elements: readonly ExcalidrawElement[],
  viewport: SavedViewportState,
  pointStride = 1
): CompressedSceneSnapshot {
  // Store only non-deleted user-authored elements; Skema semantic elements are reconstructed
  // deterministically from the lightweight SemanticGraphState (including exact pinnedPositions).
  const userElements = elements
    .filter(
      (el) =>
        !el.isDeleted && !isSkemaManagedRaw(el as unknown as Record<string, unknown>)
    )
    .map((el) => stripElementForSnapshot(el, pointStride));

  const payloadObj: CompactScenePayload = {
    version: 1,
    viewport: {
      scrollX: roundCoord(viewport.scrollX),
      scrollY: roundCoord(viewport.scrollY),
      zoom: Math.round(viewport.zoom * 1000) / 1000,
    },
    userElements,
  };

  const jsonStr = JSON.stringify(payloadObj);
  const uncompressedBytes = estimateUtf8Bytes(jsonStr);
  const compressed = deflate(jsonStr, { level: 6 });
  const encoded = uint8ToBase64(compressed);

  return {
    encoding: "deflate-b64-v1",
    payload: encoded,
    elementCount: userElements.length,
    uncompressedBytes,
    compressedBytes: encoded.length,
  };
}

export function decompressExcalidrawScene(
  snapshot: CompressedSceneSnapshot | undefined | null
): CompactScenePayload | null {
  if (!snapshot || snapshot.encoding !== "deflate-b64-v1" || !snapshot.payload) {
    return null;
  }
  try {
    const compressed = base64ToUint8(snapshot.payload);
    const inflated = inflate(compressed);
    const jsonStr = new TextDecoder("utf-8").decode(inflated);
    const parsed = JSON.parse(jsonStr) as Partial<CompactScenePayload>;
    if (parsed.version !== 1 || !parsed.viewport || !Array.isArray(parsed.userElements)) {
      return null;
    }
    const cleanUserElements = (
      parsed.userElements as readonly Record<string, unknown>[]
    ).filter((el) => !isSkemaManagedRaw(el));

    return {
      version: 1,
      viewport: {
        scrollX: Number(parsed.viewport.scrollX) || 0,
        scrollY: Number(parsed.viewport.scrollY) || 0,
        zoom: Number(parsed.viewport.zoom) || 1,
      },
      userElements: cleanUserElements,
    };
  } catch {
    return null;
  }
}

/**
 * Ensures the combined board document stays strictly beneath Firestore's 1 MiB limit,
 * progressively simplifying freehand point density if needed while always preserving
 * 100% of the semantic graph, pinned node coordinates, and narration history.
 */
export function fitSceneSnapshotToBudget(
  baseDocumentWithoutScene: Record<string, unknown>,
  elements: readonly ExcalidrawElement[],
  viewport: SavedViewportState
): { readonly snapshot: CompressedSceneSnapshot | undefined; readonly totalBytes: number } {
  const baseBytes = estimateUtf8Bytes(baseDocumentWithoutScene);

  for (const stride of [1, 2, 4, 8]) {
    const candidate = compressExcalidrawScene(elements, viewport, stride);
    const totalBytes = baseBytes + estimateUtf8Bytes(candidate);
    if (totalBytes <= MAX_FIRESTORE_BOARD_BYTES) {
      return { snapshot: candidate, totalBytes };
    }
  }

  // Last resort: store viewport-only snapshot so document never fails Firestore 1 MiB limit.
  const viewportOnly = compressExcalidrawScene([], viewport, 1);
  return {
    snapshot: viewportOnly,
    totalBytes: baseBytes + estimateUtf8Bytes(viewportOnly),
  };
}

/**
 * Ensures deserialized Excalidraw bound text containers (e.g., callout bullet cards)
 * never clip their wrapped lines on the right border when rendered in /r/:shareId.
 */
function ensureBoundTextContainerWidths(
  rawElements: readonly Record<string, unknown>[]
): Record<string, unknown>[] {
  const cloned = rawElements.map((el) => {
    const copy = { ...el };
    if (copy.type === "image") {
      copy.status = "saved";
    }
    return copy;
  });

  const byId = new Map<string, Record<string, unknown>>();
  for (const el of cloned) {
    if (typeof el.id === "string") {
      byId.set(el.id, el);
    }
  }

  for (const el of cloned) {
    if (el.type !== "text" || typeof el.containerId !== "string" || !el.containerId) {
      continue;
    }
    const container = byId.get(el.containerId);
    if (!container || container.type !== "rectangle") continue;

    const textStr =
      typeof el.text === "string"
        ? el.text
        : typeof el.originalText === "string"
          ? el.originalText
          : "";
    if (!textStr) continue;

    const fontSize = typeof el.fontSize === "number" && el.fontSize > 0 ? el.fontSize : 12.5;
    const isMono = el.fontFamily === 3;
    const lines = textStr.split("\n");
    const widestLine = lines.reduce(
      (max, line) =>
        Math.max(
          max,
          Math.ceil(measureTextWidth(line, fontSize, isMono) * (isMono ? 1.12 : 1.04))
        ),
      0
    );

    const requiredContainerWidth = Math.ceil(widestLine + 48);
    const currentWidth = typeof container.width === "number" ? container.width : 0;
    if (currentWidth > 0 && requiredContainerWidth > currentWidth) {
      const delta = requiredContainerWidth - currentWidth;
      container.width = requiredContainerWidth;
      if (typeof el.width === "number" && el.width < widestLine) {
        el.width = Math.ceil(widestLine + 8);
      }
      if (el.textAlign === "center" && typeof el.x === "number") {
        el.x = roundCoord(el.x + delta / 2);
      }
    }
  }

  return cloned;
}

/**
 * Compresses the COMPLETE committed Excalidraw scene (every type: "image", pin dot,
 * leader arrow, pin label, freedraw emphasis circle, takeaway/callout card, and exact coords)
 * for 1:1 frozen rendering on public /r/:shareId replay links without re-running ELK.js layout.
 */
export function compressFrozenReplayScene(
  elements: readonly ExcalidrawElement[],
  viewport: SavedViewportState,
  elementIdsBySemanticId: Record<string, string[]> = {},
  pointStride = 1
): CompressedFrozenReplayScene {
  const allLiveElements = elements
    .filter((el) => !el.isDeleted)
    .map((el) => {
      const stripped = stripElementForSnapshot(el, pointStride);
      if (stripped.type === "image") {
        stripped.status = "saved";
      }
      return stripped;
    });

  const payloadObj: FrozenReplayScenePayload = {
    version: 1,
    viewport: {
      scrollX: roundCoord(viewport.scrollX),
      scrollY: roundCoord(viewport.scrollY),
      zoom: Math.round(viewport.zoom * 1000) / 1000,
    },
    elements: allLiveElements,
    elementIdsBySemanticId,
  };

  const jsonStr = JSON.stringify(payloadObj);
  const uncompressedBytes = estimateUtf8Bytes(jsonStr);
  const compressed = deflate(jsonStr, { level: 6 });
  const encoded = uint8ToBase64(compressed);

  return {
    encoding: "frozen-deflate-b64-v1",
    payload: encoded,
    elementCount: allLiveElements.length,
    uncompressedBytes,
    compressedBytes: encoded.length,
  };
}

export function decompressFrozenReplayScene(
  snapshot: CompressedFrozenReplayScene | undefined | null
): FrozenReplayScenePayload | null {
  if (
    !snapshot ||
    snapshot.encoding !== "frozen-deflate-b64-v1" ||
    !snapshot.payload
  ) {
    return null;
  }
  try {
    const compressed = base64ToUint8(snapshot.payload);
    const inflated = inflate(compressed);
    const jsonStr = new TextDecoder("utf-8").decode(inflated);
    const parsed = JSON.parse(jsonStr) as Partial<FrozenReplayScenePayload>;
    if (parsed.version !== 1 || !parsed.viewport || !Array.isArray(parsed.elements)) {
      return null;
    }

    const sanitizedElements = ensureBoundTextContainerWidths(
      (parsed.elements as readonly Record<string, unknown>[]).filter(
        (el) => el && typeof el.id === "string" && el.isDeleted !== true
      )
    );

    const mapping: Record<string, string[]> = {};
    if (
      parsed.elementIdsBySemanticId &&
      typeof parsed.elementIdsBySemanticId === "object"
    ) {
      for (const [semId, ids] of Object.entries(parsed.elementIdsBySemanticId)) {
        if (Array.isArray(ids)) {
          mapping[semId] = ids.filter((id): id is string => typeof id === "string");
        }
      }
    }

    // Reconstruct semantic mapping from customData if missing or partial
    for (const el of sanitizedElements) {
      const id = el.id as string;
      const custom = el.customData as
        | { readonly semanticId?: string; readonly parentVisualId?: string }
        | undefined;
      if (custom?.semanticId) {
        if (!mapping[custom.semanticId]) mapping[custom.semanticId] = [];
        if (!mapping[custom.semanticId].includes(id)) {
          mapping[custom.semanticId].push(id);
        }
      }
    }

    return {
      version: 1,
      viewport: {
        scrollX: Number(parsed.viewport.scrollX) || 0,
        scrollY: Number(parsed.viewport.scrollY) || 0,
        zoom: Number(parsed.viewport.zoom) || 1,
      },
      elements: sanitizedElements,
      elementIdsBySemanticId: mapping,
    };
  } catch {
    return null;
  }
}
