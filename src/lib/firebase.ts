import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getFunctions, type Functions } from "firebase/functions";
import { getStorage, type FirebaseStorage } from "firebase/storage";
import { loadClientBackendConfig } from "./env";

export const SKEMA_BACKEND_REGION = "asia-southeast1" as const;
export const SKEMA_PUBLIC_ORIGIN = "https://skema-techleague.web.app" as const;

export interface SkemaClientServices {
  readonly app: FirebaseApp;
  readonly auth: Auth;
  readonly googleProvider: GoogleAuthProvider;
  readonly db: Firestore;
  readonly functions: Functions;
  readonly storage: FirebaseStorage;
}

let cachedServices: SkemaClientServices | null = null;

export function getSkemaServices(): SkemaClientServices | null {
  if (cachedServices) {
    return cachedServices;
  }

  const config = loadClientBackendConfig();
  if (!config) {
    return null;
  }

  const app = getApps().length > 0 ? getApps()[0] : initializeApp(config);
  const auth = getAuth(app);
  const googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: "select_account" });
  const db = getFirestore(app);
  const functions = getFunctions(app, SKEMA_BACKEND_REGION);
  const storage = getStorage(app);

  cachedServices = { app, auth, googleProvider, db, functions, storage };
  return cachedServices;
}

export function isWorkspaceSessionConfigured(): boolean {
  return getSkemaServices() !== null;
}

export function getShareOrigin(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return SKEMA_PUBLIC_ORIGIN;
}
