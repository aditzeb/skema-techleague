import { exportToBlob, getCommonBounds } from "@excalidraw/excalidraw";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import {
  getSemanticIdFromElement,
  isSkemaManagedElement,
} from "./excalidrawAdapter";

export interface InkCaptureResult {
  readonly dataUrl: string;
  readonly circledNodeIds: readonly string[];
  readonly strokeCount: number;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to encode canvas snapshot."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read snapshot blob."));
    reader.readAsDataURL(blob);
  });
}

function boundsIntersect(
  a: readonly [number, number, number, number],
  b: readonly [number, number, number, number],
  pad = 24
): boolean {
  return (
    a[0] - pad <= b[2] &&
    a[2] + pad >= b[0] &&
    a[1] - pad <= b[3] &&
    a[3] + pad >= b[1]
  );
}

/**
 * Detects user freehand strokes/circles on the canvas, identifies any semantic nodes
 * enclosed or touched by the ink, and exports a cropped PNG snapshot for turn context.
 */
export async function captureFreehandInkSnapshot(
  elements: readonly ExcalidrawElement[],
  files: BinaryFiles
): Promise<InkCaptureResult | null> {
  const active = elements.filter((el) => !el.isDeleted);
  const strokes = active.filter(
    (el) => el.type === "freedraw" && !isSkemaManagedElement(el)
  );
  if (strokes.length === 0) {
    return null;
  }

  const inkBounds = getCommonBounds(strokes);
  const circledNodeIds = new Set<string>();
  const elementsToRender: ExcalidrawElement[] = [...strokes];
  const addedIds = new Set<string>(strokes.map((s) => s.id));

  for (const el of active) {
    if (addedIds.has(el.id)) continue;
    const elBounds = getCommonBounds([el]);
    if (boundsIntersect(inkBounds, elBounds, 40)) {
      elementsToRender.push(el);
      addedIds.add(el.id);
      const semanticId = getSemanticIdFromElement(el);
      if (semanticId) {
        circledNodeIds.add(semanticId);
      }
    }
  }

  try {
    const blob = await exportToBlob({
      elements: elementsToRender,
      appState: {
        exportBackground: true,
        viewBackgroundColor: "#FFFFFF",
        exportWithDarkMode: false,
      },
      files,
      mimeType: "image/png",
      exportPadding: 24,
      maxWidthOrHeight: 768,
    });

    const dataUrl = await blobToDataUrl(blob);
    return {
      dataUrl,
      circledNodeIds: Array.from(circledNodeIds),
      strokeCount: strokes.length,
    };
  } catch {
    return null;
  }
}
