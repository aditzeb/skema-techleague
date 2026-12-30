import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { getSkemaServices } from "./firebase";
import { loadJudgeDemoCredentials } from "./env";
import type { UserProfile } from "../types/skema";

const JUDGE_LOCAL_SESSION_KEY = "skema.techleague.judge_mode.v1";

interface AuthContextValue {
  readonly user: User | null;
  readonly profile: UserProfile | null;
  readonly isJudgeMode: boolean;
  readonly hasJudgeEnvCredentials: boolean;
  readonly loading: boolean;
  readonly configured: boolean;
  readonly signInWithJudgeDemo: () => Promise<{ readonly authenticatedBackend: boolean }>;
  readonly signInWithGoogle: () => Promise<UserProfile>;
  readonly signInWithEmail: (email: string, password: string) => Promise<UserProfile>;
  readonly signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function formatSkemaAuthErrorId(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
      ? error.code
      : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email atau kata sandi tidak cocok dengan akun yang terdaftar.";
    case "auth/invalid-email":
      return "Format alamat email tidak valid.";
    case "auth/too-many-requests":
      return "Terlalu banyak percobaan masuk. Tunggu beberapa saat lalu coba lagi.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Jendela masuk Google ditutup sebelum selesai.";
    case "auth/popup-blocked":
      return "Izinkan pop-up di browser untuk melanjutkan masuk dengan Google.";
    case "auth/network-request-failed":
      return "Gangguan jaringan saat masuk. Periksa koneksi internet Anda.";
    default:
      return "Tidak dapat menyelesaikan proses masuk saat ini. Silakan coba lagi.";
  }
}

function buildProfileFromUser(user: User, isJudgeDemo = false): UserProfile {
  return {
    uid: user.uid,
    email: user.email,
    emailVerified: user.emailVerified,
    displayName: user.displayName || (isJudgeDemo ? "Dewan Juri Tech League" : "Pengguna Skema"),
    photoURL: user.photoURL,
    isJudgeDemo,
    defaultWorkspaceMode: "teaching_classroom",
    defaultDrawMode: "fast_draw",
  };
}

const LOCAL_JUDGE_PROFILE: UserProfile = {
  uid: "judge_demo_local",
  email: "juri.techleague@primevora.id",
  emailVerified: true,
  displayName: "Dewan Juri Tech League",
  photoURL: null,
  isJudgeDemo: true,
  defaultWorkspaceMode: "teaching_classroom",
  defaultDrawMode: "fast_draw",
};

export function AuthProvider({ children }: { readonly children: ReactNode }) {
  const services = getSkemaServices();
  const judgeEnvCreds = useMemo(() => loadJudgeDemoCredentials(), []);
  const judgeLoginInFlightRef = useRef<Promise<{ readonly authenticatedBackend: boolean }> | null>(
    null
  );

  const [user, setUser] = useState<User | null>(null);
  const [isLocalJudgeSession, setIsLocalJudgeSession] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.sessionStorage.getItem(JUDGE_LOCAL_SESSION_KEY) === "1";
  });
  const [loading, setLoading] = useState<boolean>(services !== null);

  useEffect(() => {
    if (!services) {
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(services.auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [services]);

  const signInWithJudgeDemo = useCallback(async (): Promise<{
    readonly authenticatedBackend: boolean;
  }> => {
    if (judgeLoginInFlightRef.current) {
      return judgeLoginInFlightRef.current;
    }

    const task = (async () => {
      if (services?.auth.currentUser) {
        try {
          window.sessionStorage.setItem(JUDGE_LOCAL_SESSION_KEY, "1");
        } catch {
          // abaikan
        }
        setUser(services.auth.currentUser);
        setIsLocalJudgeSession(true);
        return { authenticatedBackend: true };
      }

      // Masuk otomatis ke akun demo juri terverifikasi pada Firebase Auth proyek getskema
      if (services && judgeEnvCreds) {
        try {
          const cred = await signInWithEmailAndPassword(
            services.auth,
            judgeEnvCreds.email,
            judgeEnvCreds.password
          );
          await cred.user.getIdToken(true);
          setUser(cred.user);
          try {
            window.sessionStorage.setItem(JUDGE_LOCAL_SESSION_KEY, "1");
          } catch {
            // abaikan
          }
          setIsLocalJudgeSession(true);
          return { authenticatedBackend: true };
        } catch {
          // Cadangan jika perangkat sedang luring total
        }
      }

      try {
        window.sessionStorage.setItem(JUDGE_LOCAL_SESSION_KEY, "1");
      } catch {
        // abaikan
      }
      setIsLocalJudgeSession(true);
      return { authenticatedBackend: Boolean(services?.auth.currentUser) };
    })();

    judgeLoginInFlightRef.current = task;
    try {
      return await task;
    } finally {
      judgeLoginInFlightRef.current = null;
    }
  }, [judgeEnvCreds, services]);

  // Pulihkan sesi Mode Juri terautentikasi secara otomatis bila pengguna membuka /app?juri=1 langsung
  useEffect(() => {
    if (loading || user || !services || !judgeEnvCreds) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const wantsJudge = params.get("juri") === "1" || isLocalJudgeSession;
    if (wantsJudge) {
      void signInWithJudgeDemo();
    }
  }, [isLocalJudgeSession, judgeEnvCreds, loading, services, signInWithJudgeDemo, user]);

  const signInWithGoogle = useCallback(async (): Promise<UserProfile> => {
    if (!services) {
      throw new Error("Layanan autentikasi belum siap.");
    }
    const cred = await signInWithPopup(services.auth, services.googleProvider);
    setUser(cred.user);
    return buildProfileFromUser(cred.user, false);
  }, [services]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<UserProfile> => {
      if (!services) {
        throw new Error("Layanan autentikasi belum siap.");
      }
      const cred = await signInWithEmailAndPassword(services.auth, email.trim(), password);
      setUser(cred.user);
      return buildProfileFromUser(cred.user, false);
    },
    [services]
  );

  const signOutUser = useCallback(async () => {
    try {
      window.sessionStorage.removeItem(JUDGE_LOCAL_SESSION_KEY);
    } catch {
      // abaikan
    }
    setIsLocalJudgeSession(false);
    if (services && services.auth.currentUser) {
      await signOut(services.auth);
    }
    setUser(null);
  }, [services]);

  const isJudgeMode = useMemo(() => {
    if (user?.email && judgeEnvCreds?.email) {
      if (user.email.toLowerCase() === judgeEnvCreds.email.toLowerCase()) {
        return true;
      }
    }
    return isLocalJudgeSession && !user;
  }, [isLocalJudgeSession, judgeEnvCreds?.email, user]);

  const profile = useMemo<UserProfile | null>(() => {
    if (user) {
      return buildProfileFromUser(user, isJudgeMode);
    }
    if (isLocalJudgeSession) {
      return LOCAL_JUDGE_PROFILE;
    }
    return null;
  }, [isJudgeMode, isLocalJudgeSession, user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      isJudgeMode,
      hasJudgeEnvCredentials: Boolean(judgeEnvCreds),
      loading,
      configured: services !== null,
      signInWithJudgeDemo,
      signInWithGoogle,
      signInWithEmail,
      signOutUser,
    }),
    [
      user,
      profile,
      isJudgeMode,
      judgeEnvCreds,
      loading,
      services,
      signInWithJudgeDemo,
      signInWithGoogle,
      signInWithEmail,
      signOutUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider.");
  }
  return ctx;
}
