export type FlushReason =
  | "inactivity_debounce"
  | "max_window_checkpoint"
  | "turn_complete"
  | "tab_blur"
  | "board_switch"
  | "manual";

export interface PersistenceControllerOptions<T> {
  /** Inactivity window before writing to Firestore (12-15s per spec). Default: 13_500ms. */
  readonly inactivityDebounceMs?: number;
  /** Periodic checkpoint ceiling during continuous editing. Default: 14_000ms (<=2 writes / 30s). */
  readonly maxContinuousWindowMs?: number;
  /** Fast local backup debounce (localStorage only, zero Firestore quota). Default: 500ms. */
  readonly localDebounceMs?: number;
  readonly getFingerprint: (payload: T) => string;
  readonly onSaveLocal: (payload: T) => void;
  readonly onSaveRemote: (payload: T, reason: FlushReason) => Promise<void>;
  readonly onStateChange?: (status: PersistenceStatus) => void;
}

export interface PersistenceStatus {
  readonly state: "saved" | "dirty" | "saving" | "error";
  readonly remoteWriteCount: number;
  readonly lastSavedAt: string | null;
}

/**
 * Quota-safe persistence controller.
 * - NEVER writes to Firestore on raw Excalidraw onChange events.
 * - Debounces remote writes to 12-15s of inactivity (default 13.5s) with a 14s continuous-edit
 *   checkpoint ceiling so 30s of non-stop editing triggers at most 2-3 Firestore writes.
 * - Flushes dirty state immediately on turn completion, tab blur, or board switch.
 * - Deduplicates identical payloads via content fingerprinting (0 no-op writes).
 */
export class QuotaSafePersistenceController<T> {
  private readonly inactivityDebounceMs: number;
  private readonly maxContinuousWindowMs: number;
  private readonly localDebounceMs: number;
  private readonly getFingerprint: (payload: T) => string;
  private readonly onSaveLocal: (payload: T) => void;
  private readonly onSaveRemote: (payload: T, reason: FlushReason) => Promise<void>;
  private readonly onStateChange?: (status: PersistenceStatus) => void;

  private pendingPayload: T | null = null;
  private pendingFingerprint: string | null = null;
  private lastRemoteFingerprint: string | null = null;
  private dirty = false;
  private saving = false;
  private remoteWriteCount = 0;
  private lastSavedAt: string | null = null;

  private inactivityTimer: ReturnType<typeof setTimeout> | null = null;
  private maxWindowTimer: ReturnType<typeof setTimeout> | null = null;
  private localTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: PersistenceControllerOptions<T>) {
    this.inactivityDebounceMs = options.inactivityDebounceMs ?? 13_500;
    this.maxContinuousWindowMs = options.maxContinuousWindowMs ?? 14_000;
    this.localDebounceMs = options.localDebounceMs ?? 500;
    this.getFingerprint = options.getFingerprint;
    this.onSaveLocal = options.onSaveLocal;
    this.onSaveRemote = options.onSaveRemote;
    this.onStateChange = options.onStateChange;
  }

  /**
   * Seeds the controller with the already-persisted state of a loaded board so
   * initial render does not trigger an unnecessary remote write.
   */
  seedPersisted(payload: T): void {
    this.clearTimers();
    this.pendingPayload = payload;
    const fp = this.getFingerprint(payload);
    this.pendingFingerprint = fp;
    this.lastRemoteFingerprint = fp;
    this.dirty = false;
    this.emitStatus("saved");
  }

  /**
   * Records a local mutation (from canvas edits, drags, or UI changes).
   * Schedules a fast local backup and a quota-safe 13.5s remote Firestore write.
   */
  markDirty(payload: T): void {
    const fp = this.getFingerprint(payload);
    this.pendingPayload = payload;
    this.pendingFingerprint = fp;

    if (fp === this.lastRemoteFingerprint) {
      this.dirty = false;
      this.clearRemoteTimers();
      this.emitStatus("saved");
      return;
    }

    this.dirty = true;
    this.emitStatus("dirty");

    // Fast localStorage safety mirror (0 Firestore quota)
    if (this.localTimer !== null) {
      clearTimeout(this.localTimer);
    }
    this.localTimer = setTimeout(() => {
      this.localTimer = null;
      if (this.pendingPayload !== null) {
        this.onSaveLocal(this.pendingPayload);
      }
    }, this.localDebounceMs);

    // Reset inactivity timer (13.5s)
    if (this.inactivityTimer !== null) {
      clearTimeout(this.inactivityTimer);
    }
    this.inactivityTimer = setTimeout(() => {
      this.inactivityTimer = null;
      void this.flushNow("inactivity_debounce");
    }, this.inactivityDebounceMs);

    // Start periodic checkpoint timer once per dirty cycle (14s ceiling => <= 2 writes / 30s)
    if (this.maxWindowTimer === null) {
      this.maxWindowTimer = setTimeout(() => {
        this.maxWindowTimer = null;
        void this.flushNow("max_window_checkpoint");
      }, this.maxContinuousWindowMs);
    }
  }

  /**
   * Immediately flushes pending dirty state to Firestore (used on turn completion,
   * tab blur/visibilitychange, or switching boards). No-ops cleanly if unchanged.
   */
  async flushNow(reason: FlushReason, overridePayload?: T): Promise<boolean> {
    if (overridePayload !== undefined) {
      this.pendingPayload = overridePayload;
      this.pendingFingerprint = this.getFingerprint(overridePayload);
      this.dirty = this.pendingFingerprint !== this.lastRemoteFingerprint;
    }

    if (!this.dirty || this.pendingPayload === null || this.pendingFingerprint === null) {
      this.clearRemoteTimers();
      return false;
    }

    if (this.pendingFingerprint === this.lastRemoteFingerprint) {
      this.dirty = false;
      this.clearRemoteTimers();
      this.emitStatus("saved");
      return false;
    }

    if (this.saving) {
      return false;
    }

    this.clearTimers();
    const payloadToWrite = this.pendingPayload;
    const fpToWrite = this.pendingFingerprint;

    this.onSaveLocal(payloadToWrite);
    this.saving = true;
    this.emitStatus("saving");

    try {
      await this.onSaveRemote(payloadToWrite, reason);
      this.remoteWriteCount += 1;
      this.lastRemoteFingerprint = fpToWrite;
      this.lastSavedAt = new Date().toISOString();

      // If another edit arrived while saving, stay dirty and arm timers again.
      if (this.pendingFingerprint !== fpToWrite && this.pendingPayload !== null) {
        this.dirty = true;
        this.saving = false;
        this.markDirty(this.pendingPayload);
        return true;
      }

      this.dirty = false;
      this.saving = false;
      this.emitStatus("saved");
      return true;
    } catch {
      this.saving = false;
      this.dirty = true;
      this.emitStatus("error");
      return false;
    }
  }

  getRemoteWriteCount(): number {
    return this.remoteWriteCount;
  }

  isDirty(): boolean {
    return this.dirty;
  }

  dispose(): void {
    this.clearTimers();
  }

  private clearRemoteTimers(): void {
    if (this.inactivityTimer !== null) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
    if (this.maxWindowTimer !== null) {
      clearTimeout(this.maxWindowTimer);
      this.maxWindowTimer = null;
    }
  }

  private clearTimers(): void {
    this.clearRemoteTimers();
    if (this.localTimer !== null) {
      clearTimeout(this.localTimer);
      this.localTimer = null;
    }
  }

  private emitStatus(state: PersistenceStatus["state"]): void {
    this.onStateChange?.({
      state,
      remoteWriteCount: this.remoteWriteCount,
      lastSavedAt: this.lastSavedAt,
    });
  }
}
