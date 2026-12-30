import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import type { BinaryFileData } from "@excalidraw/excalidraw/types";
import { getSkemaServices } from "../../lib/firebase";
import { registerCachedVisualFile } from "../../lib/skemaApi";
import type { VisualAspectRatio } from "../../lib/dsl/schema";

export const MAX_UPLOAD_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export interface PreparedLocalPhoto {
  readonly localId: string;
  readonly file: File;
  readonly fileName: string;
  readonly title: string;
  readonly mimeType: "image/png" | "image/jpeg" | "image/webp";
  readonly width: number;
  readonly height: number;
  readonly aspectRatio: VisualAspectRatio;
  readonly previewUrl: string;
  readonly visionDataUrl: string;
  readonly canvasDataUrl: string;
}

export interface UploadedBoardPhoto {
  readonly uploadId: string;
  readonly visualId: string;
  readonly fileId: string;
  readonly title: string;
  readonly storagePath?: string;
  readonly downloadUrl?: string;
  readonly mimeType: "image/png" | "image/jpeg" | "image/webp";
  readonly width: number;
  readonly height: number;
  readonly aspectRatio: VisualAspectRatio;
  readonly visionDataUrl: string;
  readonly binaryFile: BinaryFileData;
}

function generateUploadId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `upl_${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`;
  }
  return `upl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeMime(raw: string): "image/png" | "image/jpeg" | "image/webp" | null {
  const lower = raw.toLowerCase();
  if (lower === "image/jpg" || lower === "image/jpeg") return "image/jpeg";
  if (lower === "image/png") return "image/png";
  if (lower === "image/webp") return "image/webp";
  return ALLOWED_MIME_TYPES.has(lower)
    ? (lower as "image/png" | "image/jpeg" | "image/webp")
    : null;
}

function extensionForMime(mime: "image/png" | "image/jpeg" | "image/webp"): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/webp") return "webp";
  return "png";
}

function inferAspectRatio(width: number, height: number): VisualAspectRatio {
  if (height <= 0) return "4:3";
  const ratio = width / height;
  if (ratio >= 1.52) return "16:9";
  if (ratio <= 1.12 && ratio >= 0.88) return "1:1";
  return "4:3";
}

function deriveCleanTitle(fileName: string): string {
  const base = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!base || /^image$/i.test(base) || /^screenshot/i.test(base)) {
    return "Uploaded Diagram";
  }
  return base.charAt(0).toUpperCase() + base.slice(1).slice(0, 64);
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read image file."));
      }
    };
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image."));
    img.src = src;
  });
}

/**
 * Downscales large classroom photos to <= 1280px max edge for rapid vision-grounded
 * coordinate pinning without bloating callable payloads, while preserving original
 * crisp clarity in Firebase Storage & Excalidraw.
 */
async function buildCompressedVisionDataUrl(
  img: HTMLImageElement,
  mimeType: "image/png" | "image/jpeg" | "image/webp",
  originalDataUrl: string
): Promise<string> {
  const maxEdge = 1280;
  const w = img.naturalWidth || 1024;
  const h = img.naturalHeight || 768;

  if (w <= maxEdge && h <= maxEdge && originalDataUrl.length < 950_000) {
    return originalDataUrl;
  }

  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const targetW = Math.max(1, Math.round(w * scale));
  const targetH = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return originalDataUrl;
  }

  // Fill pure white behind transparent PNGs before JPEG encoding so vision contrast stays crisp.
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const outMime = mimeType === "image/png" && targetW * targetH < 650_000 ? "image/png" : "image/jpeg";
  return canvas.toDataURL(outMime, 0.86);
}

/**
 * Validates and prepares a dropped, pasted, or picked teacher photo for preview in the composer.
 */
export async function prepareLocalPhotoForComposer(
  file: File
): Promise<PreparedLocalPhoto> {
  const mimeType = normalizeMime(file.type);
  if (!mimeType) {
    throw new Error("Unsupported image format. Upload a PNG, JPG, or WebP photo.");
  }
  if (file.size > MAX_UPLOAD_PHOTO_BYTES) {
    throw new Error("Photo exceeds the 10 MB limit. Choose a smaller PNG, JPG, or WebP image.");
  }

  const canvasDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(canvasDataUrl);
  const width = img.naturalWidth || 1024;
  const height = img.naturalHeight || 768;
  const visionDataUrl = await buildCompressedVisionDataUrl(img, mimeType, canvasDataUrl);

  return {
    localId: generateUploadId(),
    file,
    fileName: file.name || `photo.${extensionForMime(mimeType)}`,
    title: deriveCleanTitle(file.name || ""),
    mimeType,
    width,
    height,
    aspectRatio: inferAspectRatio(width, height),
    previewUrl: canvasDataUrl,
    visionDataUrl,
    canvasDataUrl,
  };
}

/**
 * Persists an uploaded teacher photo to Firebase Storage at:
 *   users/{uid}/boards/{boardId}/uploads/{uploadId}.{ext}
 * (NEVER base64 in Firestore!) and caches the BinaryFileData in memory so Excalidraw renders immediately.
 */
export async function uploadBoardPhotoAsset(params: {
  readonly prepared: PreparedLocalPhoto;
  readonly uid: string | null;
  readonly boardId: string;
}): Promise<UploadedBoardPhoto> {
  const { prepared, uid, boardId } = params;
  const uploadId = prepared.localId;
  const visualId = `vis_upload_${uploadId}`;
  const fileId = `skema-upload-file-${uploadId}`;
  const ext = extensionForMime(prepared.mimeType);

  let storagePath: string | undefined;
  let downloadUrl: string | undefined;

  const services = getSkemaServices();
  if (uid && services) {
    storagePath = `users/${uid}/boards/${boardId}/uploads/${uploadId}.${ext}`;
    const storageRef = ref(services.storage, storagePath);
    await uploadBytes(storageRef, prepared.file, {
      contentType: prepared.mimeType,
      cacheControl: "private, max-age=31536000",
      customMetadata: {
        ownerId: uid,
        boardId,
        visualId,
      },
    });
    downloadUrl = await getDownloadURL(storageRef);
  }

  const now = Date.now();
  const binaryFile: BinaryFileData = {
    id: fileId as BinaryFileData["id"],
    dataURL: prepared.canvasDataUrl as BinaryFileData["dataURL"],
    mimeType: prepared.mimeType,
    created: now,
    lastRetrieved: now,
  };

  registerCachedVisualFile(fileId, binaryFile);

  return {
    uploadId,
    visualId,
    fileId,
    title: prepared.title,
    ...(storagePath ? { storagePath } : {}),
    ...(downloadUrl ? { downloadUrl } : {}),
    mimeType: prepared.mimeType,
    width: prepared.width,
    height: prepared.height,
    aspectRatio: prepared.aspectRatio,
    visionDataUrl: prepared.visionDataUrl,
    binaryFile,
  };
}
