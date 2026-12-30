export interface ClientBackendConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly storageBucket: string;
  readonly messagingSenderId: string;
  readonly appId: string;
  readonly measurementId?: string;
}

export interface JudgeDemoCredentials {
  readonly email: string;
  readonly password: string;
}

const REQUIRED_KEYS = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_STORAGE_BUCKET",
  "VITE_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_FIREBASE_APP_ID",
] as const;

export function hasCompleteClientConfig(): boolean {
  return REQUIRED_KEYS.every((key) => {
    const value = import.meta.env[key];
    return typeof value === "string" && value.trim().length > 0;
  });
}

export function loadClientBackendConfig(): ClientBackendConfig | null {
  if (!hasCompleteClientConfig()) {
    return null;
  }

  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
    ...(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
      ? { measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID }
      : {}),
  };
}

/**
 * Kredensial akun demo khusus juri HANYA dibaca dari variabel lingkungan
 * build-time (.env.local) dan tidak pernah di-hardcode di kode sumber.
 */
export function loadJudgeDemoCredentials(): JudgeDemoCredentials | null {
  const email = import.meta.env.VITE_JUDGE_DEMO_EMAIL?.trim() ?? "";
  const password = import.meta.env.VITE_JUDGE_DEMO_PASSWORD?.trim() ?? "";
  if (!email || !password) {
    return null;
  }
  return { email, password };
}
