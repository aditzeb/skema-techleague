import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { getSkemaServices } from "../firebase";
import {
  createEmptySemanticGraph,
  normalizeSemanticGraph,
  type SemanticGraphState,
  type SemanticVisual,
} from "../dsl/schema";
import {
  estimateUtf8Bytes,
  MAX_FIRESTORE_BOARD_BYTES,
  type CompressedSceneSnapshot,
} from "./sceneCompression";
import {
  normalizeWorkspaceModeId,
  type SkemaMode,
  type SkemaTemplateId,
} from "../../types/skema";

export interface AttachedSourceSummary {
  readonly id: string;
  readonly name: string;
  readonly kind: "pdf" | "document" | "url";
  readonly charCount: number;
  readonly pageCount?: number;
  readonly summary: string;
  readonly addedAt: string;
}

export type BoardOrgVisibility = "private" | "org_view" | "org_clone";

export interface StoredBoardRecord {
  readonly id: string;
  readonly ownerId: string;
  readonly title: string;
  readonly mode: SkemaMode;
  readonly templateId: SkemaTemplateId;
  readonly graph: SemanticGraphState;
  readonly sources: readonly AttachedSourceSummary[];
  readonly sceneSnapshot?: CompressedSceneSnapshot;
  /** Optional Org workspace association and shared library folder/visibility. */
  readonly orgId?: string | null;
  readonly folderId?: string | null;
  readonly visibility?: BoardOrgVisibility;
  readonly clonedFromBoardId?: string | null;
  /** Pin board to the top of the user's sidebar library. */
  readonly pinned?: boolean;
  /** True for unsaved local draft boards until user prompts, attaches a source, or draws. */
  readonly isDraft?: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

const LOCAL_STORAGE_KEY = "skema.techleague.boards.v1";

function generateBoardId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `brd_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  }
  return `brd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function readLocalBoards(): StoredBoardRecord[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as StoredBoardRecord[])
          .filter((item) => !item.isDraft && !isBoardEmpty(item))
          .map((item) => {
            const normalizedGraph = normalizeSemanticGraph(item.graph, item.title);
            return {
              ...item,
              templateId: inferWorkspaceTemplateId(item.templateId, normalizedGraph, item.title),
              pinned: item.pinned === true,
              graph: normalizedGraph,
            };
          })
      : [];
  } catch {
    return [];
  }
}

function writeLocalBoards(boards: readonly StoredBoardRecord[]): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const persistedOnly = boards.filter((item) => !item.isDraft);
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(persistedOnly));
  } catch {
    // Ignore storage quota issues cleanly.
  }
}

export function inferWorkspaceTemplateId(
  rawTemplateId: unknown,
  graph: SemanticGraphState,
  title: string
): SkemaTemplateId {
  const normalized = normalizeWorkspaceModeId(rawTemplateId);
  if (normalized) {
    return normalized;
  }
  const nodes = Object.values(graph.nodes);
  const visuals = Object.values(graph.visuals ?? {});
  const mathCount = nodes.filter((n) => n.kind === "math").length;
  const codeOrDbCount = nodes.filter((n) => n.kind === "code" || n.kind === "database").length;
  const lowerTitle = title.toLowerCase();

  if (visuals.length > 0 && mathCount === 0 && codeOrDbCount === 0) {
    return "photo_visual_lab";
  }
  if (codeOrDbCount > 0 || /api|pipeline|service|checkout|architecture|system|db|queue|shortener/i.test(lowerTitle)) {
    return "system_design";
  }
  if (mathCount > 0 || /math|calculus|derivative|bayes|backprop|equation|proof|theorem/i.test(lowerTitle)) {
    return "study_math";
  }
  if (/video|reel|short|tiktok|storyboard|hook|30s|45s|60s/i.test(lowerTitle)) {
    return "video_storyboard";
  }
  if (/lesson|class|grade|quiz|pelajaran|kelas|unterricht/i.test(lowerTitle)) {
    return "teaching_classroom";
  }
  if (/funnel|gtm|roadmap|pricing|strategy|pitch|unit economics|ltv/i.test(lowerTitle)) {
    return "strategy_pitch";
  }
  if (/rfc|brief|pdf|policy|doc|spec|recovery kit/i.test(lowerTitle)) {
    return "doc_briefing";
  }
  return "system_design";
}

function normalizeRemoteBoard(
  id: string,
  uid: string,
  data: Record<string, unknown>
): StoredBoardRecord {
  const title = typeof data.title === "string" ? data.title : "Papan Tanpa Judul";
  const graph = normalizeSemanticGraph(
    data.graph as Partial<SemanticGraphState> | undefined,
    title
  );
  const snapshot =
    typeof data.sceneSnapshot === "object" && data.sceneSnapshot !== null
      ? (data.sceneSnapshot as CompressedSceneSnapshot)
      : undefined;

  const visibility: BoardOrgVisibility =
    data.visibility === "org_clone" || data.visibility === "org_view"
      ? data.visibility
      : "private";

  return {
    id,
    ownerId: typeof data.ownerId === "string" && data.ownerId ? data.ownerId : uid,
    title,
    mode: data.mode === "deep_plan" ? "deep_plan" : "fast_draw",
    templateId: inferWorkspaceTemplateId(data.templateId, graph, title),
    graph,
    sources: Array.isArray(data.sources) ? (data.sources as AttachedSourceSummary[]) : [],
    ...(snapshot ? { sceneSnapshot: snapshot } : {}),
    ...(typeof data.orgId === "string" && data.orgId ? { orgId: data.orgId } : {}),
    ...(typeof data.folderId === "string" && data.folderId ? { folderId: data.folderId } : {}),
    visibility,
    ...(typeof data.clonedFromBoardId === "string" && data.clonedFromBoardId
      ? { clonedFromBoardId: data.clonedFromBoardId }
      : {}),
    pinned: data.pinned === true,
    isDraft: false,
    createdAt: typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString(),
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : new Date().toISOString(),
  };
}

export function isBoardEmpty(board: StoredBoardRecord): boolean {
  const nodeCount = Object.keys(board.graph.nodes).length;
  const groupCount = Object.keys(board.graph.groups).length;
  const visualCount = Object.keys(board.graph.visuals ?? {}).length;
  const sourceCount = board.sources.length;
  const userElementCount = board.sceneSnapshot?.elementCount ?? 0;
  return (
    nodeCount === 0 &&
    groupCount === 0 &&
    visualCount === 0 &&
    sourceCount === 0 &&
    userElementCount === 0
  );
}

export function createNewBoardRecord(params: {
  readonly ownerId?: string;
  readonly title?: string;
  readonly mode?: SkemaMode;
  readonly templateId?: SkemaTemplateId;
  readonly graph?: SemanticGraphState;
  readonly sceneSnapshot?: CompressedSceneSnapshot;
  readonly orgId?: string | null;
  readonly folderId?: string | null;
  readonly visibility?: BoardOrgVisibility;
  readonly isDraft?: boolean;
}): StoredBoardRecord {
  const now = new Date().toISOString();
  const title = params.title?.trim() || "Papan Tanpa Judul";
  return {
    id: generateBoardId(),
    ownerId: params.ownerId ?? "local",
    title,
    mode: params.mode ?? "fast_draw",
    templateId: params.templateId ?? "system_design",
    graph: params.graph ?? createEmptySemanticGraph(title),
    ...(params.orgId ? { orgId: params.orgId } : {}),
    ...(params.folderId ? { folderId: params.folderId } : {}),
    ...(params.visibility ? { visibility: params.visibility } : {}),
    sources: [],
    ...(params.sceneSnapshot ? { sceneSnapshot: params.sceneSnapshot } : {}),
    isDraft: params.isDraft ?? false,
    createdAt: now,
    updatedAt: now,
  };
}

export function computeBoardFingerprint(board: StoredBoardRecord): string {
  return JSON.stringify({
    id: board.id,
    title: board.title,
    mode: board.mode,
    templateId: board.templateId,
    pinned: board.pinned === true,
    graph: board.graph,
    sources: board.sources,
    scenePayload: board.sceneSnapshot?.payload ?? "",
  });
}

/**
 * Strips any transient in-flight visual placeholders and guarantees ZERO base64
 * image data ever reaches Firestore. Only lightweight visual metadata (fileId,
 * storagePath, dimensions, title, pin definitions) is persisted.
 */
function sanitizeGraphForPersistence(graph: SemanticGraphState): SemanticGraphState {
  const persistedVisuals: Record<string, SemanticVisual> = {};
  for (const [id, vis] of Object.entries(graph.visuals ?? {})) {
    if (vis.status !== "ready" || !vis.storagePath || !vis.fileId) {
      continue;
    }
    persistedVisuals[id] = {
      id: vis.id,
      title: vis.title,
      ...(vis.source ? { source: vis.source } : {}),
      visualPrompt: vis.visualPrompt,
      aspectRatio: vis.aspectRatio,
      ...(vis.groupId ? { groupId: vis.groupId } : {}),
      targetLabels: vis.targetLabels,
      status: "ready",
      ...(vis.imageId ? { imageId: vis.imageId } : {}),
      fileId: vis.fileId,
      storagePath: vis.storagePath,
      ...(vis.downloadUrl && !vis.downloadUrl.startsWith("data:")
        ? { downloadUrl: vis.downloadUrl }
        : {}),
      ...(vis.mimeType ? { mimeType: vis.mimeType } : {}),
      ...(vis.naturalWidth ? { naturalWidth: vis.naturalWidth } : {}),
      ...(vis.naturalHeight ? { naturalHeight: vis.naturalHeight } : {}),
      pins: vis.pins.map((pin) => ({
        id: pin.id,
        label: pin.label,
        anchorX: pin.anchorX,
        anchorY: pin.anchorY,
        side: pin.side,
        ...(pin.note ? { note: pin.note } : {}),
        revealed: true,
        ...(pin.pinned ? { pinned: true } : {}),
        ...(pin.pinnedPosition ? { pinnedPosition: pin.pinnedPosition } : {}),
        ...(pin.userEdited ? { userEdited: true } : {}),
      })),
      ...(vis.pinned ? { pinned: true } : {}),
      ...(vis.pinnedPosition ? { pinnedPosition: vis.pinnedPosition } : {}),
    };
  }

  return {
    ...graph,
    visuals: persistedVisuals,
    callouts: graph.callouts ?? {},
  };
}

export function buildFirestoreBoardPayload(
  board: StoredBoardRecord,
  uid: string
): Record<string, unknown> {
  const cleanGraph = sanitizeGraphForPersistence(board.graph);
  const payload: Record<string, unknown> = {
    ownerId: uid,
    title: board.title,
    mode: board.mode,
    templateId: board.templateId,
    pinned: board.pinned === true,
    orgId: board.orgId ?? null,
    folderId: board.folderId ?? null,
    visibility: board.visibility ?? "private",
    ...(board.clonedFromBoardId ? { clonedFromBoardId: board.clonedFromBoardId } : {}),
    graph: cleanGraph,
    sources: board.sources,
    createdAt: board.createdAt,
    updatedAt: board.updatedAt,
  };

  if (board.sceneSnapshot) {
    const withSceneBytes = estimateUtf8Bytes({
      ...payload,
      sceneSnapshot: board.sceneSnapshot,
    });
    if (withSceneBytes <= MAX_FIRESTORE_BOARD_BYTES) {
      payload.sceneSnapshot = board.sceneSnapshot;
    }
  }

  return payload;
}

export async function listBoardsForUser(uid: string | null): Promise<StoredBoardRecord[]> {
  const localBoards = readLocalBoards();
  const services = getSkemaServices();

  if (!uid || !services) {
    return localBoards.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  try {
    const q = query(collection(services.db, "boards"), where("ownerId", "==", uid));
    const snap = await getDocs(q);
    const remoteBoards: StoredBoardRecord[] = [];
    snap.forEach((docSnap) => {
      remoteBoards.push(
        normalizeRemoteBoard(docSnap.id, uid, docSnap.data() as Record<string, unknown>)
      );
    });

    if (remoteBoards.length > 0) {
      remoteBoards.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      writeLocalBoards(remoteBoards);
      return remoteBoards;
    }
    return localBoards.filter((b) => b.ownerId === uid || b.ownerId === "local");
  } catch {
    return localBoards.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

export async function listSharedOrgBoards(
  orgId: string,
  uid: string | null
): Promise<StoredBoardRecord[]> {
  const services = getSkemaServices();
  if (!orgId || !uid || !services) return [];
  try {
    const q = query(
      collection(services.db, "boards"),
      where("orgId", "==", orgId),
      where("visibility", "in", ["org_view", "org_clone"])
    );
    const snap = await getDocs(q);
    const items: StoredBoardRecord[] = [];
    snap.forEach((docSnap) => {
      items.push(
        normalizeRemoteBoard(docSnap.id, uid, docSnap.data() as Record<string, unknown>)
      );
    });
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export async function getBoardById(
  boardId: string,
  uid: string | null
): Promise<StoredBoardRecord | null> {
  const services = getSkemaServices();
  if (uid && services) {
    try {
      const snap = await getDoc(doc(services.db, "boards", boardId));
      if (snap.exists()) {
        const data = snap.data() as Record<string, unknown>;
        if (
          data.ownerId === uid ||
          (typeof data.orgId === "string" &&
            data.orgId.length > 0 &&
            (data.visibility === "org_view" || data.visibility === "org_clone"))
        ) {
          return normalizeRemoteBoard(snap.id, uid, data);
        }
      }
    } catch {
      // Fall back to local cache if offline.
    }
  }
  return readLocalBoards().find((item) => item.id === boardId) ?? null;
}

/**
 * Writes ONLY to browser localStorage (0 Firestore writes).
 * Skips unsaved empty draft boards to prevent sidebar/storage spam.
 */
export function saveBoardLocalOnly(
  board: StoredBoardRecord,
  uid: string | null
): StoredBoardRecord {
  if (board.isDraft && isBoardEmpty(board)) {
    return board;
  }

  const updated: StoredBoardRecord = {
    ...board,
    isDraft: false,
    ownerId: uid ?? board.ownerId,
    updatedAt: new Date().toISOString(),
  };

  const localBoards = readLocalBoards();
  const existingIdx = localBoards.findIndex((item) => item.id === updated.id);
  const nextLocal =
    existingIdx >= 0
      ? localBoards.map((item, idx) => (idx === existingIdx ? updated : item))
      : [updated, ...localBoards];
  writeLocalBoards(nextLocal);
  return updated;
}

/**
 * Quota-safe remote Firestore write (invoked ONLY by QuotaSafePersistenceController
 * or explicit materialization — never on raw Excalidraw onChange or empty drafts).
 */
export async function saveBoardRemote(
  board: StoredBoardRecord,
  uid: string | null
): Promise<StoredBoardRecord> {
  if (board.isDraft && isBoardEmpty(board)) {
    return board;
  }

  const updated = saveBoardLocalOnly({ ...board, isDraft: false }, uid);
  const services = getSkemaServices();

  if (uid && services) {
    const payload = buildFirestoreBoardPayload(updated, uid);
    await setDoc(doc(services.db, "boards", updated.id), payload, { merge: true });
  }

  return updated;
}

export async function deleteBoardRecord(boardId: string, uid: string | null): Promise<void> {
  const nextLocal = readLocalBoards().filter((item) => item.id !== boardId);
  writeLocalBoards(nextLocal);

  const services = getSkemaServices();
  if (uid && services) {
    try {
      await deleteDoc(doc(services.db, "boards", boardId));
    } catch {
      // Ignore network errors after local deletion.
    }
  }
}
