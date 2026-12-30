export const SKEMA_PENDING_PROMPT_KEY = "skema_pending_prompt";

export interface HeroPendingPrompt {
  readonly prompt: string;
  readonly createdAt: string;
}

const MAX_PENDING_AGE_MS = 15 * 60 * 1000;

export function saveHeroPendingPrompt(prompt: string): void {
  const trimmed = prompt.trim();
  if (!trimmed || typeof window === "undefined") return;
  try {
    const payload: HeroPendingPrompt = {
      prompt: trimmed,
      createdAt: new Date().toISOString(),
    };
    window.sessionStorage.setItem(SKEMA_PENDING_PROMPT_KEY, JSON.stringify(payload));
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

export function readHeroPendingPrompt(): HeroPendingPrompt | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SKEMA_PENDING_PROMPT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HeroPendingPrompt>;
    if (typeof parsed.prompt !== "string" || !parsed.prompt.trim()) {
      clearHeroPendingPrompt();
      return null;
    }
    const createdMs = parsed.createdAt ? Date.parse(parsed.createdAt) : NaN;
    if (Number.isFinite(createdMs) && Date.now() - createdMs > MAX_PENDING_AGE_MS) {
      clearHeroPendingPrompt();
      return null;
    }
    return {
      prompt: parsed.prompt.trim(),
      createdAt: parsed.createdAt ?? new Date().toISOString(),
    };
  } catch {
    clearHeroPendingPrompt();
    return null;
  }
}

export function clearHeroPendingPrompt(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SKEMA_PENDING_PROMPT_KEY);
  } catch {
    // Abaikan
  }
}
