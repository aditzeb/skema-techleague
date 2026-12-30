import { doc, getDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { getDownloadURL, ref } from "firebase/storage";
import type { BinaryFileData } from "@excalidraw/excalidraw/types";
import { getSkemaServices } from "./firebase";
import { parseSkemaApiError, SkemaClientError } from "./apiClient";
import type { VisibleBoardStateDiff } from "../features/canvas/stateSerializer";
import type {
  LocalizedVisualPin,
  SemanticGraphState,
  VisualAspectRatio,
} from "./dsl/schema";
import type { AttachedSourceSummary } from "./boards/boardStore";
import type {
  CompressedFrozenReplayScene,
  CompressedSceneSnapshot,
} from "./boards/sceneCompression";
import type {
  ReplayBeatRecord,
  ReplayVisualManifestEntry,
} from "../features/replay/replayScene";
import type { SkemaMode, SkemaTemplateId } from "../types/skema";

export interface AttachedBoardPhotoPayload {
  readonly visualId: string;
  readonly title: string;
  readonly width: number;
  readonly height: number;
  readonly dataUrl: string;
}

export interface StreamBoardTurnRequest {
  readonly boardId: string;
  readonly prompt: string;
  readonly mode: SkemaMode;
  readonly templateId?: SkemaTemplateId;
  readonly uiLanguage?: "id";
  readonly turnNumber: number;
  readonly paintVisualRequested?: boolean;
  readonly attachedPhoto?: AttachedBoardPhotoPayload;
  readonly boardDiff: VisibleBoardStateDiff;
  readonly inkSnapshotDataUrl?: string;
}

export interface StreamBoardTurnChunk {
  readonly type: "ndjson" | "title" | "status";
  readonly delta?: string;
  readonly title?: string;
  readonly status?: string;
}

export interface StreamBoardTurnResponse {
  readonly turnId: string;
  readonly title?: string;
  readonly aborted: boolean;
  readonly usage: {
    readonly promptTokens: number;
    readonly cachedTokens: number;
    readonly outputTokens: number;
  };
}

export interface IngestSourceRequest {
  readonly boardId: string;
  readonly kind: "pdf" | "document" | "url";
  readonly name?: string;
  readonly url?: string;
  readonly mimeType?: string;
  readonly contentBase64?: string;
}

export interface IngestSourceResponse {
  readonly source: AttachedSourceSummary;
}

export interface GenerateBoardVisualRequest {
  readonly boardId: string;
  readonly visualId: string;
  readonly title: string;
  readonly visualPrompt: string;
  readonly aspectRatio: VisualAspectRatio;
  readonly targetLabels: readonly string[];
  readonly lang?: "id";
}

export interface GenerateBoardVisualResponse {
  readonly imageId: string;
  readonly fileId: string;
  readonly storagePath: string;
  readonly downloadUrl: string;
  readonly mimeType: string;
  readonly width: number;
  readonly height: number;
  readonly pins: readonly LocalizedVisualPin[];
}

export type SkemaVoiceStyle = "warm" | "calm";

export interface SynthesizeSpeechRequest {
  readonly text?: string;
  readonly lang?: string;
  readonly voiceStyle?: SkemaVoiceStyle;
  readonly speed?: number;
  readonly demoBeatKey?: string;
  readonly replayShareId?: string;
  readonly beatIndex?: number;
}

export interface SynthesizeSpeechResponse {
  readonly audioBase64: string;
  readonly mimeType: "audio/mpeg" | "audio/wav";
  readonly locale: string;
  readonly charCount: number;
  readonly remainingChars: number;
  readonly limitChars: number;
}

export interface TranscribeVoicePromptRequest {
  readonly audioBase64: string;
  readonly mimeType: "audio/wav" | "audio/ogg";
}

export interface TranscribeVoicePromptResponse {
  readonly text: string;
  readonly durationMs: number;
  readonly remainingSec: number;
  readonly limitSec: number;
}

export interface ReplayQuizQuestion {
  readonly id: string;
  readonly prompt: string;
  readonly options: readonly string[];
  readonly correctIndex: number;
  readonly explanation: string;
}

export interface InlineReplayAssetPayload {
  readonly dataURL: string;
  readonly mimeType?: string;
  readonly width?: number;
  readonly height?: number;
  readonly title?: string;
}

export interface PublishBoardReplayRequest {
  readonly action?: "publish" | "revoke" | "list_mine";
  readonly boardId?: string;
  readonly shareId?: string;
  readonly regenerate?: boolean;
  readonly includeQuiz?: boolean;
  readonly showCreatorLabel?: boolean;
  readonly creatorLabel?: string;
  readonly lang?: "id";
  readonly title?: string;
  readonly mode?: SkemaMode;
  readonly templateId?: SkemaTemplateId;
  readonly graph?: SemanticGraphState;
  readonly sceneSnapshot?: CompressedSceneSnapshot;
  readonly frozenScene?: CompressedFrozenReplayScene;
  readonly inlineAssets?: Record<string, InlineReplayAssetPayload>;
  readonly beats?: readonly ReplayBeatRecord[];
}

export interface PublishBoardReplayResponse {
  readonly action: "publish" | "revoke" | "list_mine";
  readonly shareId?: string;
  readonly shareUrl?: string;
  readonly title?: string;
  readonly lang?: "id";
  readonly includeQuiz?: boolean;
  readonly quizCount?: number;
  readonly activeCount?: number;
  readonly limit?: number | null;
  readonly replays?: ReadonlyArray<{
    readonly shareId: string;
    readonly boardId: string;
    readonly title: string;
    readonly includeQuiz: boolean;
    readonly needsAssetUpgrade?: boolean;
    readonly createdAt: string;
    readonly updatedAt: string;
  }>;
}

export interface PublicReplaySnapshot {
  readonly shareId: string;
  readonly boardId: string;
  readonly revoked?: boolean;
  readonly title: string;
  readonly lang?: "id";
  readonly mode: SkemaMode;
  readonly templateId: SkemaTemplateId;
  readonly creatorLabel?: string;
  readonly brandLogoUrl?: string;
  readonly brandName?: string;
  readonly embedAllowed?: boolean;
  readonly activeQuizSessionId?: string | null;
  readonly includeQuiz: boolean;
  readonly quizQuestions: readonly ReplayQuizQuestion[];
  readonly visuals?: readonly ReplayVisualManifestEntry[];
  readonly beats?: readonly ReplayBeatRecord[];
  readonly graph: SemanticGraphState;
  readonly frozenScene?: CompressedFrozenReplayScene;
  readonly sceneSnapshot?: CompressedSceneSnapshot;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateDisplaySessionResponse {
  readonly sessionId: string;
  readonly code: string;
  readonly screenSecret: string;
  readonly expiresAt: string;
}

export interface DisplayBoardPayload {
  readonly boardId: string;
  readonly title: string;
  readonly mode: SkemaMode;
  readonly templateId: SkemaTemplateId;
  readonly brandLogoUrl?: string | null;
  readonly brandName?: string | null;
  readonly graph: SemanticGraphState;
}

export interface ClaimDisplaySessionRequest {
  readonly sessionId?: string;
  readonly code?: string;
  readonly board?: DisplayBoardPayload;
}

export interface ClaimDisplaySessionResponse {
  readonly sessionId: string;
  readonly code: string;
  readonly status: "paired";
  readonly expiresAt: string;
}

export type DisplayCommandType =
  | "load_board"
  | "play"
  | "pause"
  | "next_beat"
  | "prev_beat"
  | "fit_board"
  | "toggle_mask"
  | "reveal_item"
  | "show_qr"
  | "hide_qr"
  | "beam_photo";

export interface SendDisplayCommandRequest {
  readonly sessionId: string;
  readonly type: DisplayCommandType;
  readonly board?: DisplayBoardPayload;
  readonly targetId?: string;
  readonly masked?: boolean;
  readonly beatIndex?: number;
  readonly qr?: {
    readonly shareId: string;
    readonly shareUrl: string;
    readonly title: string;
    readonly quizSessionId?: string | null;
  };
  readonly photo?: {
    readonly visualId: string;
    readonly uploadId: string;
    readonly fileId: string;
    readonly title: string;
    readonly storagePath: string;
    readonly downloadUrl?: string;
    readonly mimeType: string;
    readonly width: number;
    readonly height: number;
    readonly aspectRatio: VisualAspectRatio;
  };
}

export interface SendDisplayCommandResponse {
  readonly ok: true;
  readonly commandSeq: number;
  readonly resolvedDownloadUrl?: string;
}

export interface DisplaySessionDoc {
  readonly sessionId: string;
  readonly code?: string;
  readonly status: "waiting" | "paired" | "ended";
  readonly commandSeq: number;
  readonly maskEnabled?: boolean;
  readonly revealedIds?: readonly string[];
  readonly playbackState?: "playing" | "paused";
  readonly activeBeatIndex?: number;
  readonly boardState?: DisplayBoardPayload | null;
  readonly activeQr?: {
    readonly shareId: string;
    readonly shareUrl: string;
    readonly title: string;
    readonly quizSessionId?: string | null;
  } | null;
  readonly lastCommand?: {
    readonly type: DisplayCommandType;
    readonly seq: number;
    readonly at: string;
    readonly targetId?: string;
    readonly beatIndex?: number;
  } | null;
  readonly expiresAt?: string;
}

export interface QuizPulseSummary {
  readonly totalResponses: number;
  readonly totalScoreSum: number;
  readonly avgScore: number;
  readonly questionCount: number;
  readonly perQuestionCorrect: readonly number[];
}

export interface QuizPulseSessionState {
  readonly sessionId: string;
  readonly shareId: string;
  readonly active: boolean;
  readonly hideNamesOnScreen: boolean;
  readonly expiresAt: string;
  readonly summary: QuizPulseSummary;
}

export interface QuizPulseResponseRecord {
  readonly id: string;
  readonly nickname: string;
  readonly answers: readonly number[];
  readonly score: number;
  readonly submittedAt: string;
}

function toClientError(error: unknown, fallback?: string): SkemaClientError {
  const parsed = parseSkemaApiError(error);
  const details =
    typeof error === "object" &&
    error !== null &&
    "details" in error &&
    typeof (error as { details?: unknown }).details === "object" &&
    (error as { details?: unknown }).details !== null
      ? (error as { details: Record<string, unknown> }).details
      : undefined;
  const message = parsed.code === "UNKNOWN" && fallback ? fallback : parsed.message;
  return new SkemaClientError({ ...parsed, message }, details);
}

/**
 * Mengalirkan langkah gambar & penjelasan NDJSON dari Cloud Function `streamBoardTurn` (getskema / asia-southeast1).
 */
export async function streamBoardTurnRemote(
  payload: StreamBoardTurnRequest,
  options: {
    readonly signal: AbortSignal;
    readonly onChunk: (chunk: StreamBoardTurnChunk) => void;
  }
): Promise<StreamBoardTurnResponse> {
  const services = getSkemaServices();
  if (!services) {
    throw new Error("Koneksi layanan ruang kerja belum tersedia.");
  }

  const callable = httpsCallable<
    StreamBoardTurnRequest,
    StreamBoardTurnResponse,
    StreamBoardTurnChunk
  >(services.functions, "streamBoardTurn", { timeout: 180_000 });

  try {
    const { stream, data } = await callable.stream(
      { ...payload, uiLanguage: "id" },
      { signal: options.signal }
    );

    for await (const chunk of stream) {
      if (options.signal.aborted) break;
      options.onChunk(chunk);
    }

    return await data;
  } catch (error) {
    if (options.signal.aborted) {
      return {
        turnId: "",
        aborted: true,
        usage: { promptTokens: 0, cachedTokens: 0, outputTokens: 0 },
      };
    }
    throw toClientError(error, "Agen tidak dapat menyelesaikan giliran ini sekarang. Silakan coba lagi.");
  }
}

export async function ingestBoardSourceRemote(
  payload: IngestSourceRequest
): Promise<IngestSourceResponse> {
  const services = getSkemaServices();
  if (!services) {
    throw new Error("Layanan sumber dokumen belum tersedia.");
  }
  const callable = httpsCallable<IngestSourceRequest, IngestSourceResponse>(
    services.functions,
    "ingestSource",
    { timeout: 60_000 }
  );
  try {
    return (await callable(payload)).data;
  } catch (error) {
    throw toClientError(error, "Gagal mengekstrak isi dokumen atau tautan.");
  }
}

export async function generateBoardVisualRemote(
  payload: GenerateBoardVisualRequest
): Promise<GenerateBoardVisualResponse> {
  const services = getSkemaServices();
  if (!services) {
    throw new Error("Layanan ilustrasi visual belum tersedia.");
  }
  const callable = httpsCallable<GenerateBoardVisualRequest, GenerateBoardVisualResponse>(
    services.functions,
    "generateBoardVisual",
    { timeout: 120_000 }
  );
  try {
    return (await callable({ ...payload, lang: "id" })).data;
  } catch (error) {
    throw toClientError(
      error,
      "Skema belum dapat melukis ilustrasi saat ini. Penggambaran diagram standar tetap berjalan normal."
    );
  }
}

export async function synthesizeSpeechRemote(
  payload: SynthesizeSpeechRequest
): Promise<SynthesizeSpeechResponse> {
  const services = getSkemaServices();
  if (!services) {
    throw new Error("Layanan narasi suara belum tersedia.");
  }
  const callable = httpsCallable<SynthesizeSpeechRequest, SynthesizeSpeechResponse>(
    services.functions,
    "synthesizeSpeech",
    { timeout: 60_000 }
  );
  try {
    return (await callable({ ...payload, lang: payload.lang ?? "id-ID" })).data;
  } catch (error) {
    throw toClientError(error, "Narasi suara sedang dialihkan ke suara peramban lokal.");
  }
}

export async function transcribeVoicePromptRemote(
  payload: TranscribeVoicePromptRequest
): Promise<TranscribeVoicePromptResponse> {
  const services = getSkemaServices();
  if (!services) {
    throw new Error("Layanan transkripsi suara belum tersedia.");
  }
  const callable = httpsCallable<TranscribeVoicePromptRequest, TranscribeVoicePromptResponse>(
    services.functions,
    "transcribeVoicePrompt",
    { timeout: 60_000 }
  );
  try {
    return (await callable(payload)).data;
  } catch (error) {
    throw toClientError(error, "Suara belum terdengar jelas. Coba bicara lebih dekat ke mikrofon.");
  }
}

export async function publishBoardReplayRemote(
  payload: PublishBoardReplayRequest
): Promise<PublishBoardReplayResponse> {
  const services = getSkemaServices();
  if (!services) {
    throw new Error("Layanan publikasi tautan QR belum tersedia.");
  }
  const callable = httpsCallable<PublishBoardReplayRequest, PublishBoardReplayResponse>(
    services.functions,
    "publishBoardReplay",
    { timeout: 60_000 }
  );
  try {
    return (await callable({ ...payload, lang: "id" })).data;
  } catch (error) {
    throw toClientError(error, "Tidak dapat menerbitkan tautan QR putar ulang saat ini.");
  }
}

export async function fetchPublicReplayById(
  shareId: string
): Promise<PublicReplaySnapshot | null> {
  const services = getSkemaServices();
  if (!services || !shareId.trim()) return null;
  const snap = await getDoc(doc(services.db, "publicReplays", shareId.trim()));
  if (!snap.exists()) return null;
  return snap.data() as PublicReplaySnapshot;
}

export async function createDisplaySessionRemote(): Promise<CreateDisplaySessionResponse> {
  const services = getSkemaServices();
  if (!services) {
    throw new Error("Layanan Papan Pintar belum tersedia.");
  }
  const callable = httpsCallable<Record<string, never>, CreateDisplaySessionResponse>(
    services.functions,
    "createDisplaySession",
    { timeout: 20_000 }
  );
  try {
    return (await callable({})).data;
  } catch (error) {
    throw toClientError(error, "Tidak dapat memulai sesi Papan Pintar saat ini. Silakan muat ulang.");
  }
}

export async function claimDisplaySessionRemote(
  payload: ClaimDisplaySessionRequest
): Promise<ClaimDisplaySessionResponse> {
  const services = getSkemaServices();
  if (!services) {
    throw new Error("Layanan pemasangan remote belum tersedia.");
  }
  const callable = httpsCallable<ClaimDisplaySessionRequest, ClaimDisplaySessionResponse>(
    services.functions,
    "claimDisplaySession",
    { timeout: 30_000 }
  );
  try {
    return (await callable(payload)).data;
  } catch (error) {
    throw toClientError(error, "Kode 6 digit Papan Pintar tidak ditemukan atau sudah kedaluwarsa.");
  }
}

export async function sendDisplayCommandRemote(
  payload: SendDisplayCommandRequest
): Promise<SendDisplayCommandResponse> {
  const services = getSkemaServices();
  if (!services) {
    throw new Error("Kendali Papan Pintar belum tersedia.");
  }
  const callable = httpsCallable<SendDisplayCommandRequest, SendDisplayCommandResponse>(
    services.functions,
    "sendDisplayCommand",
    { timeout: 30_000 }
  );
  try {
    return (await callable(payload)).data;
  } catch (error) {
    throw toClientError(error, "Gagal mengirim perintah ke Papan Pintar. Periksa koneksi internet.");
  }
}

export async function endDisplaySessionRemote(payload: {
  readonly sessionId: string;
  readonly screenSecret?: string;
}): Promise<void> {
  const services = getSkemaServices();
  if (!services) return;
  const callable = httpsCallable<
    { readonly sessionId: string; readonly screenSecret?: string },
    { readonly ok: true }
  >(services.functions, "endDisplaySession", { timeout: 20_000 });
  try {
    await callable(payload);
  } catch {
    // Abaikan galat saat menutup sesi yang sudah berakhir
  }
}

export async function manageQuizSessionRemote(payload: {
  readonly action: "start" | "stop" | "toggle_privacy" | "get_status";
  readonly shareId?: string;
  readonly sessionId?: string;
  readonly hideNamesOnScreen?: boolean;
}): Promise<{
  readonly session: QuizPulseSessionState | null;
  readonly responses?: readonly QuizPulseResponseRecord[];
}> {
  const services = getSkemaServices();
  if (!services) {
    throw new Error("Layanan Kuis Kelas Live belum tersedia.");
  }
  const callable = httpsCallable<
    typeof payload,
    {
      readonly session: QuizPulseSessionState | null;
      readonly responses?: readonly QuizPulseResponseRecord[];
    }
  >(services.functions, "manageQuizSession", { timeout: 30_000 });
  try {
    return (await callable(payload)).data;
  } catch (error) {
    throw toClientError(error, "Gagal memperbarui sesi Kuis Kelas Live.");
  }
}

export async function submitQuizPulseResponseRemote(payload: {
  readonly sessionId: string;
  readonly nickname: string;
  readonly answers: readonly number[];
  readonly clientToken: string;
}): Promise<{
  readonly alreadySubmitted: boolean;
  readonly score: number;
  readonly questionCount: number;
  readonly summary: QuizPulseSummary;
}> {
  const services = getSkemaServices();
  if (!services) {
    throw new Error("Layanan pengiriman jawaban kuis belum tersedia.");
  }
  const callable = httpsCallable<
    typeof payload,
    {
      readonly alreadySubmitted: boolean;
      readonly score: number;
      readonly questionCount: number;
      readonly summary: QuizPulseSummary;
    }
  >(services.functions, "submitQuizPulseResponse", { timeout: 30_000 });
  try {
    return (await callable(payload)).data;
  } catch (error) {
    throw toClientError(error, "Jawaban kuis belum dapat dikirim saat ini.");
  }
}

const hydratedVisualCache = new Map<string, BinaryFileData>();

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Gagal mendekode aset gambar."));
      }
    };
    reader.onerror = () => reject(new Error("Gagal membaca aset gambar."));
    reader.readAsDataURL(blob);
  });
}

function normalizeImageMimeType(raw?: string): BinaryFileData["mimeType"] {
  if (raw === "image/jpeg" || raw === "image/jpg") return "image/jpeg";
  if (raw === "image/webp") return "image/webp";
  if (raw === "image/svg+xml") return "image/svg+xml";
  return "image/png";
}

export function getCachedVisualFile(fileId: string): BinaryFileData | undefined {
  return hydratedVisualCache.get(fileId);
}

export function registerCachedVisualFile(fileId: string, binary: BinaryFileData): void {
  hydratedVisualCache.set(fileId, binary);
}

export async function hydrateVisualBinaryFile(params: {
  readonly fileId: string;
  readonly storagePath?: string;
  readonly downloadUrl?: string;
  readonly mimeType?: string;
  readonly signal?: AbortSignal;
}): Promise<BinaryFileData | null> {
  const cached = hydratedVisualCache.get(params.fileId);
  if (cached) return cached;

  let fetchUrl = params.downloadUrl;
  const services = getSkemaServices();

  if (
    services &&
    params.storagePath &&
    !(typeof fetchUrl === "string" && (fetchUrl.startsWith("/api/replay-asset/") || fetchUrl.startsWith("/demos/")))
  ) {
    try {
      fetchUrl = await getDownloadURL(ref(services.storage, params.storagePath));
    } catch {
      // Gunakan downloadUrl sebagai cadangan bila lookup Storage gagal
    }
  }

  if (!fetchUrl) return null;

  try {
    const response = await fetch(fetchUrl, { signal: params.signal });
    if (!response.ok) return null;
    const blob = await response.blob();
    if (params.signal?.aborted) return null;
    const dataURL = await blobToDataUrl(blob);
    const mimeType = normalizeImageMimeType(blob.type || params.mimeType);
    const now = Date.now();
    const binary: BinaryFileData = {
      id: params.fileId as BinaryFileData["id"],
      dataURL: dataURL as BinaryFileData["dataURL"],
      mimeType,
      created: now,
      lastRetrieved: now,
    };
    hydratedVisualCache.set(params.fileId, binary);
    return binary;
  } catch {
    return null;
  }
}
