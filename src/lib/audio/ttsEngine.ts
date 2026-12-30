import {
  synthesizeSpeechRemote,
  type SkemaVoiceStyle,
} from "../skemaApi";
import { normalizeForSpeech } from "../latexSanitizer";

export type SpeechSpeed = 0.75 | 1 | 1.25 | 1.5;
export type VoiceStyle = SkemaVoiceStyle;

export interface SpeakBeatOptions {
  readonly isAuthenticated: boolean;
  readonly speed: SpeechSpeed;
  readonly voiceStyle?: VoiceStyle;
  readonly lang?: string;
  readonly onDurationKnown?: (durationMs: number) => void;
}

export interface SpeakBeatResult {
  readonly aborted: boolean;
  readonly durationMs: number;
  readonly tierUsed: "neural" | "browser" | "silent";
  readonly locale: string;
}

interface CachedNeuralAudio {
  readonly objectUrl: string;
  readonly arrayBuffer: ArrayBuffer;
  readonly mimeType: string;
  readonly durationMs: number;
  readonly locale: string;
}

const INDONESIAN_MARKERS =
  /\b(yang|dan|dengan|untuk|dari|pada|adalah|dalam|sebagai|akan|tidak|bisa|dapat|menjadi|proses|tahap|bagian|karena|sehingga|oleh|atau|agar|seperti|melalui|secara|yaitu|namun|tetapi|saat|ketika|hingga|sangat|lebih|paling|juga|sudah|telah|selain|antara|setiap|terjadi|berfungsi|membantu|menghasilkan|makanan|pencernaan|lambung|rumen|retikulum|omasum|abomasum|mikroba|selulosa|fermentasi|jantung|darah|tubuh|energi|sekitar|persen|menuju|cek|pemahaman|sapi|hewan|tumbuhan|daun|akar|air|perkalian|penjumlahan|pengurangan|pembagian|bilangan|angka|kali|dikali|dibagi|tambah|ditambah|dikurangi|sama|hasil|hasilnya|contoh|konkret|inti|berulang|kelompok|keranjang|apel|sebanyak|rumus|persamaan|pecahan|kuadrat|pangkat|penjelasan|sederhana)\b/gi;

const MALAY_MARKERS =
  /\b(ialah|kerana|tetapi|sahaja|boleh|daripada|kepada|bahawa|hendak|supaya|selepas|sebelum|bagaimana|mengapa|berlaku|penghadaman)\b/gi;

const GERMAN_MARKERS =
  /\b(und|der|die|das|den|dem|des|ist|sind|nicht|ein|eine|einer|einem|einen|mit|für|auf|werden|wird|durch|oder|sich|auch|als|nach|über|unter|bei|vom|zum|zur|wie|warum|erkläre|zeichne|schritt|knoten|prozess|system|herz|blut|zelle|gleichung|ableitung|grenzwert|pumpen|etwa|prozent|hier|diese|dieser|dieses|damit|weil|wenn|aber|zwischen|während|dadurch)\b/gi;

const FRENCH_MARKERS =
  /\b(les|des|une|dans|pour|avec|est|sont|que|qui|par|sur|plus|cette|comme|mais)\b/gi;

const SPANISH_MARKERS =
  /\b(los|las|una|para|con|por|que|como|pero|entre|más|está|son|desde|hacia|sobre)\b/gi;

const DUTCH_MARKERS =
  /\b(het|een|van|voor|met|naar|door|ook|maar|wordt|zijn|deze|waar|omdat)\b/gi;

function normalizeLocaleHint(raw?: string): string | null {
  if (!raw || typeof raw !== "string") return null;
  const cleaned = raw.trim().replace(/_/g, "-");
  const lower = cleaned.toLowerCase();
  if (lower.startsWith("id")) return "id-ID";
  if (lower.startsWith("ms")) return "ms-MY";
  if (lower.startsWith("de")) return "de-DE";
  if (lower.startsWith("fr")) return "fr-FR";
  if (lower.startsWith("es")) return "es-ES";
  if (lower.startsWith("nl")) return "nl-NL";
  if (lower.startsWith("vi")) return "vi-VN";
  if (lower.startsWith("th")) return "th-TH";
  if (lower === "en-gb") return "en-GB";
  if (lower.startsWith("en")) return "id-ID";
  return null;
}

/**
 * Mirrors server-side BCP-47 detection so client caching and offline browser
 * fallback ALWAYS use the matching locale (never sending Bahasa Indonesia to en-US).
 */
export function detectClientSpeechLocale(rawText: string, hintLang?: string): string {
  const sample = rawText.trim();
  if (!sample) return normalizeLocaleHint(hintLang) ?? "id-ID";

  if (/[\u0E00-\u0E7F]{3,}/.test(sample)) return "th-TH";
  if (/[ăâđêôơưĂÂĐÊÔƠƯạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỷỹỵ]{2,}/.test(sample)) {
    return "vi-VN";
  }

  const idHits = (sample.match(INDONESIAN_MARKERS) ?? []).length;
  const idMorphHits = (
    sample.match(/\b(me[a-z]{3,}(kan|i)|ber[a-z]{4,}|ter[a-z]{4,}|pe[a-z]{3,}an|[a-z]{4,}nya)\b/gi) ?? []
  ).length;
  const idScore = idHits * 2 + idMorphHits;
  const msHits = (sample.match(MALAY_MARKERS) ?? []).length;
  const deWordHits = (sample.match(GERMAN_MARKERS) ?? []).length;
  const deScore = deWordHits * 2 + (sample.match(/[äöüßÄÖÜ]/g) ?? []).length;

  const normalizedHint = normalizeLocaleHint(hintLang);
  if (idScore >= 3 && msHits < idHits) {
    return normalizedHint === "ms-MY" && msHits >= 2 ? "ms-MY" : "id-ID";
  }
  if (msHits >= 3) return "ms-MY";
  if (deScore >= 4 && deWordHits >= 2) return "de-DE";
  if (normalizedHint) return normalizedHint;
  if (idScore >= 2) return "id-ID";
  if (deScore >= 3) return "de-DE";
  if ((sample.match(FRENCH_MARKERS) ?? []).length >= 3) return "fr-FR";
  if ((sample.match(SPANISH_MARKERS) ?? []).length >= 3) return "es-ES";
  if ((sample.match(DUTCH_MARKERS) ?? []).length >= 3) return "nl-NL";
  return "id-ID";
}

/**
 * Converts narration prose (including inline $...$ / \(...\) LaTeX math, single-letter
 * variables, operators, fractions, and powers) into natural spoken teacher phrasing
 * strictly in the beat's active language with ZERO skipped words.
 */
export function cleanNarrationForSpeech(raw: string, hintLocale?: string): string {
  const locale = detectClientSpeechLocale(raw, hintLocale);
  return normalizeForSpeech(raw, locale);
}

export function estimateSpeechDurationMs(
  text: string,
  speed: SpeechSpeed,
  locale?: string
): number {
  const words = cleanNarrationForSpeech(text, locale)
    .split(/\s+/)
    .filter(Boolean).length;
  // Measured teacher speaking cadence (~145 WPM at 1x, >= 2.4s minimum)
  const baseMs = Math.max(2400, Math.round((words / 145) * 60_000));
  return Math.round(baseMs / speed);
}

function hashSpeechKey(
  text: string,
  locale: string,
  voiceStyle: VoiceStyle,
  speed: SpeechSpeed
): string {
  let h = 2166136261;
  const input = `v2::${locale}::${voiceStyle}::${speed}::${text}`;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `tts_v2_${(h >>> 0).toString(36)}_${text.length}`;
}

function decodeBase64ToAudioPayload(
  base64: string,
  mimeType: string
): { readonly objectUrl: string; readonly arrayBuffer: ArrayBuffer } {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return {
    objectUrl: URL.createObjectURL(blob),
    arrayBuffer: bytes.buffer.slice(0),
  };
}

function probeAudioDurationMs(objectUrl: string, fallbackMs: number): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    const timer = window.setTimeout(() => {
      audio.src = "";
      resolve(fallbackMs);
    }, 2500);

    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur =
        Number.isFinite(audio.duration) && audio.duration > 0.2
          ? Math.round(audio.duration * 1000)
          : fallbackMs;
      resolve(dur);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      resolve(fallbackMs);
    };
    audio.src = objectUrl;
  });
}

function pickBestBrowserVoice(locale: string): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) {
    return null;
  }

  const normalized = locale.toLowerCase();
  const langPrefix = normalized.split("-")[0];

  // Exact locale matches first (preferring natural/neural/Google voices)
  const exactMatches = voices.filter(
    (v) => v.lang.toLowerCase().replace("_", "-") === normalized
  );
  if (exactMatches.length > 0) {
    const preferredExact = exactMatches.find((v) =>
      /Google|Natural|Neural|Damayanti|Gadis|Ardi|Samantha|Aria|Jenny/i.test(v.name)
    );
    return preferredExact ?? exactMatches[0];
  }

  // Same language family match (e.g. "id" -> "id-ID")
  const prefixMatches = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(`${langPrefix}-`) || v.lang.toLowerCase() === langPrefix
  );
  if (prefixMatches.length > 0) {
    const preferredPrefix = prefixMatches.find((v) =>
      /Google|Natural|Neural|Damayanti|Gadis|Ardi/i.test(v.name)
    );
    return preferredPrefix ?? prefixMatches[0];
  }

  return voices.find((v) => v.lang.toLowerCase().startsWith("en")) ?? voices[0] ?? null;
}

/**
 * Natural multilingual neural TTS engine:
 * - Primary (BOTH Free and Pro authenticated accounts): calls `synthesizeSpeech`
 *   for native-accented neural voices (id-ID, en-US, SEA & European locales),
 *   caching MP3/WAV blobs client-side by (textHash + locale + voiceStyle + speed)
 *   so beat replays incur zero API calls.
 * - Offline / Guest / Quota-exhausted fallback: browser SpeechSynthesis explicitly
 *   pinned to the detected BCP-47 locale (`utterance.lang = locale`) and best matching voice.
 */
export class SkemaTtsEngine {
  private readonly neuralCache = new Map<string, CachedNeuralAudio>();
  private readonly inFlightPrefetch = new Map<string, Promise<CachedNeuralAudio | null>>();
  private activeAudio: HTMLAudioElement | null = null;
  private activeResolve: ((result: SpeakBeatResult) => void) | null = null;
  private activeGeneration = 0;
  private neuralQuotaExhausted = false;
  private sharedAudioCtx: AudioContext | null = null;
  private audioWarmed = false;

  /**
   * Resumes and warms the browser's AudioContext with a silent frame before Beat 1
   * starts speaking so audio hardware wake-up never swallows the opening 150–250ms.
   */
  async warmAudioContext(): Promise<void> {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const AudioCtxCtor = win.AudioContext ?? win.webkitAudioContext;
    if (!AudioCtxCtor) {
      this.audioWarmed = true;
      return;
    }

    const firstColdWarm = !this.audioWarmed;
    try {
      if (!this.sharedAudioCtx || this.sharedAudioCtx.state === "closed") {
        this.sharedAudioCtx = new AudioCtxCtor();
      }
      if (this.sharedAudioCtx.state === "suspended") {
        await this.sharedAudioCtx.resume();
      }
      if (firstColdWarm && this.sharedAudioCtx.state === "running") {
        // Play a brief silent buffer to wake OS/Bluetooth audio output cleanly
        const sampleRate = this.sharedAudioCtx.sampleRate || 44100;
        const silentBuf = this.sharedAudioCtx.createBuffer(
          1,
          Math.max(1, Math.round(sampleRate * 0.05)),
          sampleRate
        );
        const src = this.sharedAudioCtx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(this.sharedAudioCtx.destination);
        src.start(0);
        this.audioWarmed = true;
        await new Promise((r) => window.setTimeout(r, 90));
      } else {
        this.audioWarmed = true;
      }
    } catch {
      this.audioWarmed = true;
    }
  }

  private async fetchAndCacheNeural(params: {
    readonly cleanedText: string;
    readonly locale: string;
    readonly voiceStyle: VoiceStyle;
    readonly speed: SpeechSpeed;
    readonly demoBeatKey?: string;
    readonly replayShareId?: string;
    readonly beatIndex?: number;
  }): Promise<CachedNeuralAudio | null> {
    if (!params.demoBeatKey && !params.replayShareId && this.neuralQuotaExhausted) {
      return null;
    }

    const key = params.demoBeatKey
      ? `v2::demo::${params.demoBeatKey}::${params.voiceStyle}::${params.speed}`
      : params.replayShareId && typeof params.beatIndex === "number"
        ? `v2::replay::${params.replayShareId}::${params.beatIndex}::${params.voiceStyle}::${params.speed}`
        : hashSpeechKey(params.cleanedText, params.locale, params.voiceStyle, params.speed);

    const cached = this.neuralCache.get(key);
    if (cached) {
      return cached;
    }

    const existing = this.inFlightPrefetch.get(key);
    if (existing) {
      return existing;
    }

    const invokeSynthesize = () =>
      synthesizeSpeechRemote(
        params.demoBeatKey
          ? {
              demoBeatKey: params.demoBeatKey,
              voiceStyle: params.voiceStyle,
              speed: params.speed,
            }
          : params.replayShareId && typeof params.beatIndex === "number"
            ? {
                replayShareId: params.replayShareId,
                beatIndex: params.beatIndex,
                voiceStyle: params.voiceStyle,
                speed: params.speed,
              }
            : {
                text: params.cleanedText,
                lang: params.locale,
                voiceStyle: params.voiceStyle,
                speed: params.speed,
              }
      );

    const promise = (async (): Promise<CachedNeuralAudio | null> => {
      const maxAttempts = 2; // 1 automatic retry on transient failure
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          const res = await invokeSynthesize();
          const decoded = decodeBase64ToAudioPayload(res.audioBase64, res.mimeType);
          const fallbackMs = estimateSpeechDurationMs(
            params.cleanedText,
            params.speed,
            res.locale || params.locale
          );
          const durationMs = await probeAudioDurationMs(decoded.objectUrl, fallbackMs);
          const entry: CachedNeuralAudio = {
            objectUrl: decoded.objectUrl,
            arrayBuffer: decoded.arrayBuffer,
            mimeType: res.mimeType,
            durationMs,
            locale: res.locale || params.locale,
          };
          this.neuralCache.set(key, entry);
          return entry;
        } catch (err) {
          const msg = err instanceof Error ? err.message.toLowerCase() : "";
          const isQuotaOrAuth =
            msg.includes("allowance reached") ||
            msg.includes("limit reached") ||
            msg.includes("unauthenticated") ||
            msg.includes("permission-denied") ||
            msg.includes("invalid-argument");
          if (!params.demoBeatKey && !params.replayShareId && (msg.includes("allowance reached") || msg.includes("limit reached"))) {
            this.neuralQuotaExhausted = true;
          }
          if (isQuotaOrAuth || attempt >= maxAttempts) {
            return null;
          }
          await new Promise((r) => setTimeout(r, 350));
        }
      }
      return null;
    })().finally(() => {
      this.inFlightPrefetch.delete(key);
    });

    this.inFlightPrefetch.set(key, promise);
    return promise;
  }

  /**
   * Returns a fresh copy of the raw MP3/WAV ArrayBuffer for client-side video
   * audio mixing (reusing session cache cleanly with zero duplicate API calls).
   */
  async resolveAudioBufferForExport(
    rawText: string,
    options: {
      readonly isAuthenticated: boolean;
      readonly speed: SpeechSpeed;
      readonly voiceStyle?: VoiceStyle;
      readonly lang?: string;
    }
  ): Promise<{ readonly arrayBuffer: ArrayBuffer; readonly durationMs: number } | null> {
    if (!options.isAuthenticated || this.neuralQuotaExhausted) {
      return null;
    }
    const locale = detectClientSpeechLocale(rawText, options.lang);
    const cleaned = cleanNarrationForSpeech(rawText, locale);
    if (!cleaned || cleaned.length > 1500) {
      return null;
    }
    const entry = await this.fetchAndCacheNeural({
      cleanedText: cleaned,
      locale,
      voiceStyle: options.voiceStyle ?? "warm",
      speed: options.speed,
    });
    if (!entry) return null;
    return {
      arrayBuffer: entry.arrayBuffer.slice(0),
      durationMs: entry.durationMs,
    };
  }

  prefetchReplayBeat(
    replayShareId: string,
    beatIndex: number,
    fallbackText: string,
    options?: {
      readonly speed?: SpeechSpeed;
      readonly voiceStyle?: VoiceStyle;
      readonly lang?: string;
    }
  ): void {
    const locale = detectClientSpeechLocale(fallbackText, options?.lang);
    const cleaned = cleanNarrationForSpeech(fallbackText, locale);
    if (!cleaned) return;
    void this.fetchAndCacheNeural({
      cleanedText: cleaned,
      locale,
      voiceStyle: options?.voiceStyle ?? "warm",
      speed: options?.speed ?? 1,
      replayShareId,
      beatIndex,
    });
  }

  async speakReplayBeat(
    replayShareId: string,
    beatIndex: number,
    fallbackText: string,
    options?: {
      readonly speed?: SpeechSpeed;
      readonly voiceStyle?: VoiceStyle;
      readonly lang?: string;
      readonly onDurationKnown?: (durationMs: number) => void;
    }
  ): Promise<SpeakBeatResult> {
    this.stop();
    const generation = ++this.activeGeneration;
    const speed = options?.speed ?? 1;
    const style = options?.voiceStyle ?? "warm";
    const locale = detectClientSpeechLocale(fallbackText, options?.lang);
    const cleaned = cleanNarrationForSpeech(fallbackText, locale);
    const estimatedMs = estimateSpeechDurationMs(cleaned, speed, locale);

    if (!cleaned) {
      return { aborted: false, durationMs: 0, tierUsed: "silent", locale };
    }

    const neural = await this.fetchAndCacheNeural({
      cleanedText: cleaned,
      locale,
      voiceStyle: style,
      speed,
      replayShareId,
      beatIndex,
    });

    if (generation !== this.activeGeneration) {
      return { aborted: true, durationMs: 0, tierUsed: "neural", locale };
    }

    if (neural) {
      options?.onDurationKnown?.(neural.durationMs);
      return this.playHtmlAudio(neural.objectUrl, neural.durationMs, neural.locale, generation);
    }

    options?.onDurationKnown?.(estimatedMs);
    return this.playBrowserSpeech(cleaned, speed, locale, estimatedMs, generation);
  }

  /**
   * Prefetches Beat N+1 neural audio while Beat N is playing so transitions have zero silence gap.
   */
  prefetch(
    rawText: string,
    options: {
      readonly isAuthenticated: boolean;
      readonly speed: SpeechSpeed;
      readonly voiceStyle?: VoiceStyle;
      readonly lang?: string;
    }
  ): void {
    if (!options.isAuthenticated || this.neuralQuotaExhausted) {
      return;
    }
    const locale = detectClientSpeechLocale(rawText, options.lang);
    const cleaned = cleanNarrationForSpeech(rawText, locale);
    if (!cleaned || cleaned.length > 1500) {
      return;
    }
    void this.fetchAndCacheNeural({
      cleanedText: cleaned,
      locale,
      voiceStyle: options.voiceStyle ?? "warm",
      speed: options.speed,
    });
  }

  prefetchDemoBeat(
    demoBeatKey: string,
    fallbackText: string,
    voiceStyle: VoiceStyle = "warm"
  ): void {
    void this.fetchAndCacheNeural({
      cleanedText: fallbackText,
      locale: "id-ID",
      voiceStyle,
      speed: 1,
      demoBeatKey,
    });
  }

  async speakDemoBeat(
    demoBeatKey: string,
    fallbackText: string,
    options?: {
      readonly voiceStyle?: VoiceStyle;
      readonly onDurationKnown?: (durationMs: number) => void;
    }
  ): Promise<SpeakBeatResult> {
    this.stop();
    const generation = ++this.activeGeneration;
    const style = options?.voiceStyle ?? "warm";
    const estimatedMs = estimateSpeechDurationMs(fallbackText, 1, "en-US");

    const neural = await this.fetchAndCacheNeural({
      cleanedText: fallbackText,
      locale: "id-ID",
      voiceStyle: style,
      speed: 1,
      demoBeatKey,
    });

    if (generation !== this.activeGeneration) {
      return { aborted: true, durationMs: 0, tierUsed: "neural", locale: "id-ID" };
    }

    if (neural) {
      options?.onDurationKnown?.(neural.durationMs);
      return this.playHtmlAudio(neural.objectUrl, neural.durationMs, neural.locale, generation);
    }

    options?.onDurationKnown?.(estimatedMs);
    return this.playBrowserSpeech(fallbackText, 1, "en-US", estimatedMs, generation);
  }

  async speak(rawText: string, options: SpeakBeatOptions): Promise<SpeakBeatResult> {
    this.stop();
    const generation = ++this.activeGeneration;
    const locale = detectClientSpeechLocale(rawText, options.lang);
    const cleaned = cleanNarrationForSpeech(rawText, locale);
    const estimatedMs = estimateSpeechDurationMs(cleaned, options.speed, locale);

    if (!cleaned) {
      return { aborted: false, durationMs: 0, tierUsed: "silent", locale };
    }

    // Primary for ALL authenticated accounts (both Free & Pro): Natural Neural Voice
    if (options.isAuthenticated && !this.neuralQuotaExhausted) {
      const neural = await this.fetchAndCacheNeural({
        cleanedText: cleaned,
        locale,
        voiceStyle: options.voiceStyle ?? "warm",
        speed: options.speed,
      });

      if (generation !== this.activeGeneration) {
        return { aborted: true, durationMs: 0, tierUsed: "neural", locale };
      }

      if (neural) {
        options.onDurationKnown?.(neural.durationMs);
        return this.playHtmlAudio(
          neural.objectUrl,
          neural.durationMs,
          neural.locale,
          generation
        );
      }
    }

    if (generation !== this.activeGeneration) {
      return { aborted: true, durationMs: 0, tierUsed: "browser", locale };
    }

    // Fallback ONLY when offline, guest, or quota exhausted: locale-pinned browser speech
    options.onDurationKnown?.(estimatedMs);
    return this.playBrowserSpeech(cleaned, options.speed, locale, estimatedMs, generation);
  }

  private async playHtmlAudio(
    objectUrl: string,
    durationMs: number,
    locale: string,
    generation: number
  ): Promise<SpeakBeatResult> {
    await this.warmAudioContext();
    if (generation !== this.activeGeneration) {
      return { aborted: true, durationMs: 0, tierUsed: "neural", locale };
    }

    return new Promise((resolve) => {
      const audio = new Audio();
      audio.preload = "auto";
      audio.src = objectUrl;
      // Speaking rate is already applied natively on the server (0.94 * speed) -> keep playbackRate = 1.0
      audio.playbackRate = 1.0;
      this.activeAudio = audio;
      this.activeResolve = resolve;

      let finished = false;
      const finish = (aborted: boolean) => {
        if (finished) return;
        finished = true;
        if (this.activeAudio === audio) {
          this.activeAudio = null;
        }
        if (this.activeResolve === resolve) {
          this.activeResolve = null;
        }
        audio.onended = null;
        audio.onerror = null;
        audio.oncanplaythrough = null;
        resolve({ aborted, durationMs, tierUsed: "neural", locale });
      };

      // Advance strictly on the active audio element's `ended` event (never cutting off final words early)
      audio.onended = () => finish(generation !== this.activeGeneration);
      audio.onerror = () => finish(false);

      const startPlayback = () => {
        if (finished || generation !== this.activeGeneration) {
          finish(true);
          return;
        }
        try {
          audio.currentTime = 0;
        } catch {
          // Ignore seek errors on unbuffered streams
        }
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            finish(false);
          });
        }
      };

      if (audio.readyState >= 3) {
        startPlayback();
      } else {
        let readyTimer: number | null = null;
        const onReady = () => {
          if (readyTimer !== null) {
            window.clearTimeout(readyTimer);
            readyTimer = null;
          }
          audio.oncanplaythrough = null;
          startPlayback();
        };
        audio.oncanplaythrough = onReady;
        readyTimer = window.setTimeout(onReady, 500);
        try {
          audio.load();
        } catch {
          // Ignore explicit load errors
        }
      }
    });
  }

  private playBrowserSpeech(
    cleanedText: string,
    speed: SpeechSpeed,
    locale: string,
    estimatedMs: number,
    generation: number
  ): Promise<SpeakBeatResult> {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return Promise.resolve({
        aborted: false,
        durationMs: estimatedMs,
        tierUsed: "silent",
        locale,
      });
    }

    return new Promise((resolve) => {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(cleanedText);
        utterance.lang = locale;
        utterance.rate = Math.min(1.5, Math.max(0.7, Number((0.94 * speed).toFixed(2))));
        const voice = pickBestBrowserVoice(locale);
        if (voice) {
          utterance.voice = voice;
        }

        this.activeResolve = resolve;
        const safetyTimer = window.setTimeout(() => {
          finish(generation !== this.activeGeneration);
        }, Math.max(12_000, estimatedMs * 2 + 4000));

        const finish = (aborted: boolean) => {
          window.clearTimeout(safetyTimer);
          if (this.activeResolve === resolve) {
            this.activeResolve = null;
          }
          utterance.onend = null;
          utterance.onerror = null;
          resolve({ aborted, durationMs: estimatedMs, tierUsed: "browser", locale });
        };

        utterance.onend = () => finish(generation !== this.activeGeneration);
        utterance.onerror = () => finish(generation !== this.activeGeneration);
        window.speechSynthesis.speak(utterance);
      } catch {
        resolve({
          aborted: false,
          durationMs: estimatedMs,
          tierUsed: "silent",
          locale,
        });
      }
    });
  }

  pause(): void {
    if (this.activeAudio && !this.activeAudio.paused) {
      this.activeAudio.pause();
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
          window.speechSynthesis.pause();
        }
      } catch {
        // Ignore browser speech pause errors cleanly.
      }
    }
  }

  resume(): void {
    if (this.activeAudio && this.activeAudio.paused) {
      void this.activeAudio.play().catch(() => {});
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {
        // Ignore browser speech resume errors cleanly.
      }
    }
  }

  stop(): void {
    this.activeGeneration += 1;
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
        this.activeAudio.src = "";
      } catch {
        // Ignore audio reset errors.
      }
      this.activeAudio = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser cancel errors.
      }
    }
    if (this.activeResolve) {
      const res = this.activeResolve;
      this.activeResolve = null;
      res({ aborted: true, durationMs: 0, tierUsed: "silent", locale: "id-ID" });
    }
  }

  dispose(): void {
    this.stop();
    for (const entry of this.neuralCache.values()) {
      try {
        URL.revokeObjectURL(entry.objectUrl);
      } catch {
        // Ignore blob cleanup errors.
      }
    }
    this.neuralCache.clear();
    this.inFlightPrefetch.clear();
    if (this.sharedAudioCtx && this.sharedAudioCtx.state !== "closed") {
      void this.sharedAudioCtx.close().catch(() => {});
      this.sharedAudioCtx = null;
    }
    this.audioWarmed = false;
  }
}
