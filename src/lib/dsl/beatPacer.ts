import type { CanvasOp, NarrateOp } from "./schema";
import {
  cleanNarrationForSpeech,
  estimateSpeechDurationMs,
  type SkemaTtsEngine,
  type SpeechSpeed,
  type VoiceStyle,
} from "../audio/ttsEngine";

export interface TeachingBeat {
  readonly id: string;
  readonly narrateOp?: NarrateOp;
  readonly visualOps: readonly CanvasOp[];
  readonly introducedElementIds: readonly string[];
  readonly targetIds: readonly string[];
  readonly cameraTarget?: string;
}

export interface BeatPacerOptions {
  readonly speed?: SpeechSpeed;
  readonly voiceEnabled?: boolean;
  readonly isAuthenticated?: boolean;
  readonly voiceStyle?: VoiceStyle;
  readonly reducedMotion?: boolean;
  readonly ttsEngine?: SkemaTtsEngine;
  readonly onImmediateOp: (op: CanvasOp) => void | Promise<void>;
  /** Called before Beat N begins drawing when its target region already exists on canvas (420ms camera glide). */
  readonly onBeatCameraPrep?: (beat: TeachingBeat) => void | Promise<void>;
  readonly onBeatStart?: (beat: TeachingBeat) => void;
  readonly onBeatVisualOp: (op: CanvasOp, beat: TeachingBeat) => void | Promise<void>;
  /** Called right after all visual ops of Beat N have committed so camera cleanly frames the full beat target set. */
  readonly onBeatFrameFinal?: (beat: TeachingBeat) => void | Promise<void>;
  readonly onBeatEnd?: (beat: TeachingBeat) => void;
  readonly onDrain?: () => void;
}

const VISUAL_OP_PRIORITY: Readonly<Record<CanvasOp["op"], number>> = {
  title: 0,
  plan: 0,
  group: 1,
  section_pill: 1.5,
  visual: 2,
  node: 3,
  takeaway: 3.5,
  edge: 4,
  pin: 5,
  highlight_region: 5,
  callout: 6,
  scale_note: 6,
  highlight: 7,
  emphasize: 7.5,
  camera: 8,
  narrate: 9,
};

/**
 * Strict muted reading-time floor: 155 words per minute with a minimum 2.6 seconds
 * (2600ms) hold per beat, scaled cleanly by the user's speed selector (0.75x - 1.5x).
 */
export function computeReadingHoldMs(text: string | undefined, speed: SpeechSpeed): number {
  if (!text || !text.trim()) {
    return Math.round(1400 / speed);
  }
  const words = cleanNarrationForSpeech(text)
    .split(/\s+/)
    .filter(Boolean).length;
  const rawMs = Math.max(2600, Math.round((words / 155) * 60_000));
  return Math.round(rawMs / speed);
}

/**
 * Strict Sequential Blocking Beat Sequencer:
 * - Buffers incoming streamed NDJSON operations silently into `beatQueue[]`.
 * - NEVER reveals Beat N+1's narration text or canvas shapes until Beat N finishes
 *   drawing AND finishes speaking (or muted reading floor) + 550ms natural breath pause.
 * - Prefetches Beat N+1 neural voice while Beat N plays.
 */
export class BeatPacer {
  private pendingOps: CanvasOp[] = [];
  private beatQueue: TeachingBeat[] = [];
  private beatCounter = 0;
  private running = false;
  private streamFinished = false;
  private aborted = false;
  private paused = false;
  private resumeWaiters: Array<() => void> = [];
  private activeTimers = new Set<ReturnType<typeof setTimeout>>();

  private speed: SpeechSpeed;
  private voiceEnabled: boolean;
  private isAuthenticated: boolean;
  private voiceStyle: VoiceStyle;
  private reducedMotion: boolean;
  private readonly ttsEngine?: SkemaTtsEngine;
  private readonly onImmediateOp: (op: CanvasOp) => void | Promise<void>;
  private readonly onBeatCameraPrep?: (beat: TeachingBeat) => void | Promise<void>;
  private readonly onBeatStart?: (beat: TeachingBeat) => void;
  private readonly onBeatVisualOp: (op: CanvasOp, beat: TeachingBeat) => void | Promise<void>;
  private readonly onBeatFrameFinal?: (beat: TeachingBeat) => void | Promise<void>;
  private readonly onBeatEnd?: (beat: TeachingBeat) => void;
  private readonly onDrain?: () => void;

  constructor(options: BeatPacerOptions) {
    this.speed = options.speed ?? 1;
    this.voiceEnabled = options.voiceEnabled ?? false;
    this.isAuthenticated = options.isAuthenticated ?? false;
    this.voiceStyle = options.voiceStyle ?? "warm";
    this.reducedMotion = options.reducedMotion ?? false;
    this.ttsEngine = options.ttsEngine;
    this.onImmediateOp = options.onImmediateOp;
    this.onBeatCameraPrep = options.onBeatCameraPrep;
    this.onBeatStart = options.onBeatStart;
    this.onBeatVisualOp = options.onBeatVisualOp;
    this.onBeatFrameFinal = options.onBeatFrameFinal;
    this.onBeatEnd = options.onBeatEnd;
    this.onDrain = options.onDrain;
  }

  setSpeed(speed: SpeechSpeed): void {
    this.speed = speed;
  }

  setVoiceEnabled(enabled: boolean): void {
    this.voiceEnabled = enabled;
    if (!enabled) {
      this.ttsEngine?.stop();
    }
  }

  setIsAuthenticated(authed: boolean): void {
    this.isAuthenticated = authed;
  }

  setVoiceStyle(style: VoiceStyle): void {
    this.voiceStyle = style;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  reset(): void {
    this.clearTimers();
    this.ttsEngine?.stop();
    this.pendingOps = [];
    this.beatQueue = [];
    this.running = false;
    this.streamFinished = false;
    this.aborted = false;
    this.paused = false;
    this.flushResumeWaiters();
  }

  isPaused(): boolean {
    return this.paused;
  }

  isActive(): boolean {
    return this.running || this.beatQueue.length > 0 || this.pendingOps.length > 0;
  }

  pause(): void {
    if (this.paused || this.aborted) return;
    this.paused = true;
    this.ttsEngine?.pause();
  }

  resume(): void {
    if (!this.paused || this.aborted) return;
    this.paused = false;
    this.ttsEngine?.resume();
    this.flushResumeWaiters();
  }

  /**
   * Immediately halts speech, cancels all beat timers, discards unplayed beats in `beatQueue[]`,
   * and freezes the board at the exact last drawn element.
   */
  abort(): number {
    this.aborted = true;
    this.paused = false;
    this.clearTimers();
    this.ttsEngine?.stop();
    this.flushResumeWaiters();
    const dropped =
      this.pendingOps.length +
      this.beatQueue.reduce(
        (sum, b) => sum + b.visualOps.length + (b.narrateOp ? 1 : 0),
        0
      );
    this.pendingOps = [];
    this.beatQueue = [];
    this.running = false;
    return dropped;
  }

  pushOps(ops: readonly CanvasOp[]): void {
    if (this.aborted || ops.length === 0) return;

    for (const op of ops) {
      if (op.op === "title" || op.op === "plan") {
        // Title & collapsible Plan outline land upfront without revealing Beat 1..N prose early
        void this.onImmediateOp(op);
        continue;
      }

      if (op.op === "narrate") {
        const orderedVisuals = this.orderVisualOps(this.pendingOps);
        const introducedElementIds = this.collectIntroducedElementIds(orderedVisuals);
        const targetIds = this.collectBeatTargets(orderedVisuals, op);
        const cameraTarget = op.targetId ?? targetIds[0];
        const enrichedNarrate: NarrateOp = {
          ...op,
          introducedElementIds,
          focusTargetIds: targetIds,
        };
        const beat: TeachingBeat = {
          id: `beat_${++this.beatCounter}`,
          narrateOp: enrichedNarrate,
          visualOps: orderedVisuals,
          introducedElementIds,
          targetIds,
          ...(cameraTarget ? { cameraTarget } : {}),
        };
        this.pendingOps = [];
        this.beatQueue.push(beat);
        // If Beat N is already playing and Beat N+1 just arrived from the stream,
        // prefetch Beat N+1's TTS audio immediately so transitions have zero gap.
        if (
          this.running &&
          this.voiceEnabled &&
          this.beatQueue.length === 1 &&
          this.ttsEngine
        ) {
          const nextSpeechText = (
            beat.narrateOp?.spokenText ?? beat.narrateOp?.text ?? ""
          ).trim();
          if (nextSpeechText) {
            this.ttsEngine.prefetch(nextSpeechText, {
              isAuthenticated: this.isAuthenticated,
              speed: this.speed,
              voiceStyle: this.voiceStyle,
              lang: beat.narrateOp?.lang,
            });
          }
        }
        continue;
      }

      this.pendingOps.push(op);

      // Only force-split an un-narrated chunk if a turn streams > 8 visual ops without narrate
      if (this.pendingOps.length >= 8) {
        const orderedVisuals = this.orderVisualOps(this.pendingOps);
        const introducedElementIds = this.collectIntroducedElementIds(orderedVisuals);
        const targetIds = this.collectBeatTargets(orderedVisuals);
        const cameraTarget = targetIds[0];
        this.beatQueue.push({
          id: `beat_${++this.beatCounter}`,
          visualOps: orderedVisuals,
          introducedElementIds,
          targetIds,
          ...(cameraTarget ? { cameraTarget } : {}),
        });
        this.pendingOps = [];
      }
    }

    if (!this.running && this.beatQueue.length > 0) {
      void this.runLoop();
    }
  }

  finishStream(): void {
    if (this.aborted) return;
    this.streamFinished = true;
    if (this.pendingOps.length > 0) {
      const orderedVisuals = this.orderVisualOps(this.pendingOps);
      const introducedElementIds = this.collectIntroducedElementIds(orderedVisuals);
      const targetIds = this.collectBeatTargets(orderedVisuals);
      const cameraTarget = targetIds[0];
      this.beatQueue.push({
        id: `beat_${++this.beatCounter}`,
        visualOps: orderedVisuals,
        introducedElementIds,
        targetIds,
        ...(cameraTarget ? { cameraTarget } : {}),
      });
      this.pendingOps = [];
    }

    if (!this.running) {
      if (this.beatQueue.length > 0) {
        void this.runLoop();
      } else {
        this.onDrain?.();
      }
    }
  }

  private orderVisualOps(ops: readonly CanvasOp[]): readonly CanvasOp[] {
    return ops
      .map((op, index) => ({ op, index }))
      .sort((a, b) => {
        const diff = VISUAL_OP_PRIORITY[a.op.op] - VISUAL_OP_PRIORITY[b.op.op];
        return diff !== 0 ? diff : a.index - b.index;
      })
      .map((item) => item.op);
  }

  private collectIntroducedElementIds(ops: readonly CanvasOp[]): readonly string[] {
    const ids: string[] = [];
    const seen = new Set<string>();
    const add = (id?: string) => {
      if (!id || seen.has(id)) return;
      seen.add(id);
      ids.push(id);
    };
    for (const op of ops) {
      if (
        op.op === "group" ||
        op.op === "visual" ||
        op.op === "node" ||
        op.op === "takeaway" ||
        op.op === "section_pill" ||
        op.op === "emphasize" ||
        op.op === "pin" ||
        op.op === "highlight_region" ||
        op.op === "callout" ||
        op.op === "scale_note"
      ) {
        add(op.id);
        if (op.op === "takeaway" && op.pillTitle) {
          add(`pill_${op.id}`);
        }
      } else if (op.op === "edge") {
        add(op.id ?? `edge:${op.from}->${op.to}:${op.label ?? ""}`);
      }
    }
    return ids;
  }

  private collectBeatTargets(
    ops: readonly CanvasOp[],
    narrateOp?: NarrateOp
  ): readonly string[] {
    const ids: string[] = [];
    const seen = new Set<string>();
    const add = (id?: string) => {
      if (!id || id === "all" || seen.has(id)) return;
      seen.add(id);
      ids.push(id);
    };

    if (narrateOp?.targetId) {
      add(narrateOp.targetId);
    }
    for (const op of ops) {
      if (
        op.op === "group" ||
        op.op === "visual" ||
        op.op === "node" ||
        op.op === "takeaway" ||
        op.op === "pin" ||
        op.op === "highlight_region" ||
        op.op === "callout" ||
        op.op === "scale_note"
      ) {
        add(op.id);
      } else if (op.op === "highlight" || op.op === "emphasize" || op.op === "section_pill") {
        add(op.targetId);
      } else if (op.op === "camera" && op.targetId) {
        add(op.targetId);
      }
    }
    return ids;
  }

  private flushResumeWaiters(): void {
    const waiters = [...this.resumeWaiters];
    this.resumeWaiters = [];
    for (const w of waiters) {
      w();
    }
  }

  private clearTimers(): void {
    for (const t of this.activeTimers) {
      clearTimeout(t);
    }
    this.activeTimers.clear();
  }

  private async waitWhilePaused(): Promise<void> {
    while (this.paused && !this.aborted) {
      await new Promise<void>((resolve) => {
        this.resumeWaiters.push(resolve);
      });
    }
  }

  private async pauseAwareSleep(ms: number): Promise<void> {
    if (ms <= 0 || this.aborted) return;
    let remaining = ms;
    while (remaining > 0 && !this.aborted) {
      await this.waitWhilePaused();
      if (this.aborted) return;

      const slice = Math.min(remaining, 100);
      const started = Date.now();
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          this.activeTimers.delete(timer);
          resolve();
        }, slice);
        this.activeTimers.add(timer);
      });
      if (!this.paused) {
        remaining -= Math.max(slice, Date.now() - started);
      }
    }
  }

  private async runLoop(): Promise<void> {
    if (this.running) return;
    this.running = true;

    try {
      while (!this.aborted) {
        await this.waitWhilePaused();
        if (this.aborted) break;

        const beat = this.beatQueue.shift();
        if (!beat) {
          break;
        }

        // Prefetch Beat N+1 neural voice while Beat N executes so there is zero network gap
        const nextBeat = this.beatQueue[0];
        const nextSpoken = (
          nextBeat?.narrateOp?.spokenText ?? nextBeat?.narrateOp?.text ?? ""
        ).trim();
        if (this.voiceEnabled && nextSpoken && this.ttsEngine) {
          this.ttsEngine.prefetch(nextSpoken, {
            isAuthenticated: this.isAuthenticated,
            speed: this.speed,
            voiceStyle: this.voiceStyle,
            lang: nextBeat.narrateOp?.lang,
          });
        }

        await this.runBeat(beat);
        if (this.aborted) break;

        this.onBeatEnd?.(beat);

        // Natural breath pause after audio `ended` (250ms when speaking, 550ms when reading silently)
        const hasMore = this.beatQueue.length > 0 || !this.streamFinished;
        if (hasMore && !this.aborted) {
          const breathMs = this.reducedMotion
            ? 100
            : this.voiceEnabled
              ? 250
              : 550;
          await this.pauseAwareSleep(breathMs);
        }
      }
    } finally {
      this.running = false;
      if (
        !this.aborted &&
        this.streamFinished &&
        this.beatQueue.length === 0 &&
        this.pendingOps.length === 0
      ) {
        this.onDrain?.();
      }
    }
  }

  private async runBeat(beat: TeachingBeat): Promise<void> {
    const beatStartedAt = Date.now();

    // 1. Camera First (420ms glide if Beat N targets an existing region/photo/node)
    if (this.onBeatCameraPrep) {
      await this.onBeatCameraPrep(beat);
    }
    if (this.aborted) return;

    // 2. Reveal Narration + Start Audio Together
    if (beat.narrateOp) {
      await this.onImmediateOp(beat.narrateOp);
    }
    if (this.aborted) return;
    this.onBeatStart?.(beat);

    const visualCount = beat.visualOps.length;
    const spokenSource = (
      beat.narrateOp?.spokenText ?? beat.narrateOp?.text ?? ""
    ).trim();
    const hasSpokenText = Boolean(spokenSource);
    const useVoice = this.voiceEnabled && hasSpokenText && Boolean(this.ttsEngine);

    if (useVoice && beat.narrateOp && this.ttsEngine) {
      let speechDurationMs = estimateSpeechDurationMs(
        spokenSource,
        this.speed,
        beat.narrateOp.lang
      );

      const speechPromise = this.ttsEngine.speak(spokenSource, {
        isAuthenticated: this.isAuthenticated,
        speed: this.speed,
        voiceStyle: this.voiceStyle,
        lang: beat.narrateOp.lang,
        onDurationKnown: (dur) => {
          speechDurationMs = dur;
        },
      });

      // 3. Progressive Staggered Drawing across the first 70% of actual audio duration (>= 420ms min/node)
      const drawOpsPromise = (async () => {
        if (visualCount === 0) return;

        for (let i = 0; i < visualCount; i += 1) {
          await this.waitWhilePaused();
          if (this.aborted) return;
          await this.onBeatVisualOp(beat.visualOps[i], beat);

          if (i < visualCount - 1 && !this.aborted) {
            const spreadWindow = Math.max(
              visualCount * 420,
              Math.round(speechDurationMs * 0.7)
            );
            const rawStagger = Math.round(spreadWindow / Math.max(1, visualCount));
            const perOpDelay = this.reducedMotion
              ? 65
              : Math.max(420, Math.min(1150, rawStagger));
            await this.pauseAwareSleep(perOpDelay);
          }
        }

        if (!this.aborted && this.onBeatFrameFinal) {
          await this.onBeatFrameFinal(beat);
        }
      })();

      // 4. Strict Completion Gate: BOTH all beat visual ops AND full audio playback must finish
      await Promise.all([speechPromise, drawOpsPromise]);
      return;
    }

    // Voice OFF (muted): calm staggered drawing (>= 420ms per element) + strict 155 WPM / 2.6s reading floor
    const perOpStagger = this.reducedMotion
      ? 60
      : Math.max(420, Math.min(680, Math.round(480 / this.speed)));

    for (let i = 0; i < visualCount; i += 1) {
      await this.waitWhilePaused();
      if (this.aborted) return;
      await this.onBeatVisualOp(beat.visualOps[i], beat);
      if (i < visualCount - 1 && !this.aborted) {
        await this.pauseAwareSleep(perOpStagger);
      }
    }

    if (!this.aborted && this.onBeatFrameFinal) {
      await this.onBeatFrameFinal(beat);
    }
    if (this.aborted) return;

    const targetHoldMs = this.reducedMotion
      ? 180
      : computeReadingHoldMs(beat.narrateOp?.text, this.speed);
    const elapsed = Date.now() - beatStartedAt;
    const remainingHold = Math.max(0, targetHoldMs - elapsed);
    if (remainingHold > 0) {
      await this.pauseAwareSleep(remainingHold);
    }
  }
}
