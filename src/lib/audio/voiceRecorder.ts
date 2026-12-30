/**
 * Cross-browser client-side microphone recorder that always downsamples & encodes
 * audio into 16kHz mono 16-bit PCM WAV (~32 KB/sec) via Web Audio API so Chrome,
 * Safari, Firefox, and Edge all work cleanly without container format rejections.
 * Always calls `track.stop()` on cancel, completion, auto-stop, or error.
 */

export const VOICE_TARGET_SAMPLE_RATE = 16_000;
export const VOICE_MAX_RECORDING_SEC = 115;
export const VOICE_LEVEL_BAR_COUNT = 10;

export interface RecordedVoiceClip {
  readonly wavBytes: Uint8Array;
  readonly base64: string;
  readonly mimeType: "audio/wav";
  readonly durationMs: number;
}

export interface VoiceRecorderCallbacks {
  readonly onLevels: (bars: readonly number[]) => void;
  readonly onElapsedSec: (elapsedSec: number) => void;
  readonly onAutoStop: (clip: RecordedVoiceClip) => void;
  readonly onError: (message: string) => void;
}

/**
 * Downsamples Float32 PCM audio from `sourceSampleRate` to `targetSampleRate` (16 kHz)
 * using linear interpolation and encodes a standard RIFF 16-bit PCM mono WAV buffer.
 */
export function encodePcm16MonoWav(
  samples: Float32Array,
  sourceSampleRate: number,
  targetSampleRate = VOICE_TARGET_SAMPLE_RATE
): Uint8Array {
  const ratio = sourceSampleRate / targetSampleRate;
  const targetLength = Math.max(1, Math.round(samples.length / ratio));
  const dataByteLength = targetLength * 2; // 16-bit mono = 2 bytes per sample
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  // Standard 44-byte RIFF / WAVE / PCM header
  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, 1, true); // NumChannels = 1 (Mono)
  view.setUint32(24, targetSampleRate, true); // SampleRate = 16000
  view.setUint32(28, targetSampleRate * 2, true); // ByteRate = SampleRate * 1 * 2
  view.setUint16(32, 2, true); // BlockAlign = 2
  view.setUint16(34, 16, true); // BitsPerSample = 16
  writeAscii(36, "data");
  view.setUint32(40, dataByteLength, true);

  let writeOffset = 44;
  for (let i = 0; i < targetLength; i += 1) {
    const srcPos = i * ratio;
    const i0 = Math.min(samples.length - 1, Math.floor(srcPos));
    const i1 = Math.min(samples.length - 1, i0 + 1);
    const frac = srcPos - i0;
    const sample = samples[i0] + (samples[i1] - samples[i0]) * frac;
    const clamped = Math.max(-1, Math.min(1, sample));
    const int16 = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
    view.setInt16(writeOffset, int16, true);
    writeOffset += 2;
  }

  return new Uint8Array(buffer);
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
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
  return bufferCtor ? bufferCtor.from(bytes).toString("base64") : "";
}

function mergeFloat32Chunks(chunks: readonly Float32Array[], totalLength: number): Float32Array {
  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return merged;
}

export class SkemaVoiceRecorder {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private silentGainNode: GainNode | null = null;

  private pcmChunks: Float32Array[] = [];
  private totalSamples = 0;
  private sourceSampleRate = 48_000;
  private startedAt = 0;
  private levelRafId: number | null = null;
  private timerIntervalId: number | null = null;
  private recording = false;
  private callbacks: VoiceRecorderCallbacks | null = null;

  isRecording(): boolean {
    return this.recording;
  }

  async start(callbacks: VoiceRecorderCallbacks): Promise<void> {
    this.cancel();
    this.callbacks = callbacks;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function"
    ) {
      callbacks.onError(
        "Microphone capture is unavailable in this browser. Check browser permissions or type your prompt."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      this.stream = stream;

      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtxCtor();
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      this.audioCtx = ctx;
      this.sourceSampleRate = ctx.sampleRate || 48_000;
      this.pcmChunks = [];
      this.totalSamples = 0;
      this.startedAt = performance.now();
      this.recording = true;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;

      const processor = ctx.createScriptProcessor(4096, 1, 1);
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;

      processor.onaudioprocess = (event: AudioProcessingEvent) => {
        if (!this.recording) return;
        const input = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(input.length);
        copy.set(input);
        this.pcmChunks.push(copy);
        this.totalSamples += copy.length;
      };

      source.connect(analyser);
      analyser.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(ctx.destination);

      this.sourceNode = source;
      this.analyserNode = analyser;
      this.processorNode = processor;
      this.silentGainNode = silentGain;

      // Drive 10 crisp vertical hairline level bars via AnalyserNode
      const freqBins = new Uint8Array(analyser.frequencyBinCount);
      const tickLevels = () => {
        if (!this.recording || !this.analyserNode) return;
        this.analyserNode.getByteFrequencyData(freqBins);
        const bars: number[] = [];
        const usableBins = Math.min(freqBins.length, 40);
        const step = Math.max(1, Math.floor(usableBins / VOICE_LEVEL_BAR_COUNT));
        for (let b = 0; b < VOICE_LEVEL_BAR_COUNT; b += 1) {
          let sum = 0;
          const start = b * step;
          for (let k = 0; k < step && start + k < freqBins.length; k += 1) {
            sum += freqBins[start + k];
          }
          const avg = sum / step / 255;
          bars.push(Math.max(0.12, Math.min(1, avg * 1.45)));
        }
        this.callbacks?.onLevels(bars);
        this.levelRafId = window.requestAnimationFrame(tickLevels);
      };
      this.levelRafId = window.requestAnimationFrame(tickLevels);

      // Update timer cleanly and gracefully auto-stop at 115s
      this.timerIntervalId = window.setInterval(() => {
        if (!this.recording) return;
        const elapsedSec = Math.floor((performance.now() - this.startedAt) / 1000);
        this.callbacks?.onElapsedSec(elapsedSec);
        if (elapsedSec >= VOICE_MAX_RECORDING_SEC) {
          const clip = this.stopAndEncode();
          if (clip) {
            this.callbacks?.onAutoStop(clip);
          }
        }
      }, 250);
    } catch (err) {
      this.releaseHardware();
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        callbacks.onError(
          "Microphone access was blocked. Allow microphone permission in your browser to speak prompts."
        );
      } else if (name === "NotFoundError") {
        callbacks.onError("No microphone was detected on this device.");
      } else {
        callbacks.onError("Could not start microphone recording. Check your audio input device.");
      }
    }
  }

  stopAndEncode(): RecordedVoiceClip | null {
    if (!this.recording) {
      this.releaseHardware();
      return null;
    }

    const durationMs = Math.max(200, Math.round(performance.now() - this.startedAt));
    const chunks = this.pcmChunks;
    const total = this.totalSamples;
    const sampleRate = this.sourceSampleRate;

    this.recording = false;
    this.releaseHardware();

    if (total === 0) {
      return null;
    }

    const merged = mergeFloat32Chunks(chunks, total);
    const wavBytes = encodePcm16MonoWav(merged, sampleRate, VOICE_TARGET_SAMPLE_RATE);
    const base64 = uint8ArrayToBase64(wavBytes);
    return {
      wavBytes,
      base64,
      mimeType: "audio/wav",
      durationMs,
    };
  }

  cancel(): void {
    this.recording = false;
    this.releaseHardware();
  }

  private releaseHardware(): void {
    if (this.levelRafId !== null) {
      window.cancelAnimationFrame(this.levelRafId);
      this.levelRafId = null;
    }
    if (this.timerIntervalId !== null) {
      window.clearInterval(this.timerIntervalId);
      this.timerIntervalId = null;
    }
    try {
      this.processorNode?.disconnect();
      this.analyserNode?.disconnect();
      this.sourceNode?.disconnect();
      this.silentGainNode?.disconnect();
    } catch {
      // Ignore disconnect errors on already-closed nodes
    }
    this.processorNode = null;
    this.analyserNode = null;
    this.sourceNode = null;
    this.silentGainNode = null;

    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ensure every MediaStreamTrack stops cleanly
        }
      }
      this.stream = null;
    }

    if (this.audioCtx) {
      const ctx = this.audioCtx;
      this.audioCtx = null;
      void ctx.close().catch(() => {});
    }

    this.pcmChunks = [];
    this.totalSamples = 0;
  }
}
