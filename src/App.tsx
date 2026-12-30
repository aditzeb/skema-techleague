import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider } from "./lib/auth";
import { LanguageProvider, useLanguage } from "./lib/i18n";
import { HomePage } from "./features/home/HomePage";
import { LoginPage } from "./pages/LoginPage";

const BoardWorkspacePage = lazy(async () => {
  const mod = await import("./pages/BoardWorkspacePage");
  return { default: mod.BoardWorkspacePage };
});

const PublicReplayPage = lazy(async () => {
  const mod = await import("./features/replay/PublicReplayPage");
  return { default: mod.PublicReplayPage };
});

const SmartboardScreenPage = lazy(async () => {
  const mod = await import("./features/smartboard/SmartboardScreenPage");
  return { default: mod.SmartboardScreenPage };
});

const PhoneRemotePage = lazy(async () => {
  const mod = await import("./features/smartboard/PhoneRemotePage");
  return { default: mod.PhoneRemotePage };
});

function LegacyRedirect({ to }: { readonly to: string }) {
  const location = useLocation();
  return <Navigate to={`${to}${location.search}`} replace />;
}

function WorkspaceLoadingFallback() {
  const { t } = useLanguage();
  return (
    <div className="h-screen w-screen flex items-center justify-center bg-[#FAF9F6] text-[#111827]">
      <div className="border border-[#E5E7EB] bg-white px-5 py-3 font-mono text-xs text-[#4B5563]">
        {t.workspace.loadingWorkspace}
      </div>
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/masuk" element={<LoginPage />} />
            <Route path="/auth" element={<LegacyRedirect to="/masuk" />} />
            <Route
              path="/app"
              element={
                <Suspense fallback={<WorkspaceLoadingFallback />}>
                  <BoardWorkspacePage />
                </Suspense>
              }
            />
            <Route
              path="/board/:boardId"
              element={
                <Suspense fallback={<WorkspaceLoadingFallback />}>
                  <BoardWorkspacePage />
                </Suspense>
              }
            />
            <Route
              path="/r/:shareId"
              element={
                <Suspense fallback={<WorkspaceLoadingFallback />}>
                  <PublicReplayPage />
                </Suspense>
              }
            />
            <Route
              path="/embed/:shareId"
              element={
                <Suspense fallback={<WorkspaceLoadingFallback />}>
                  <PublicReplayPage embedMode />
                </Suspense>
              }
            />
            <Route
              path="/screen"
              element={
                <Suspense fallback={<WorkspaceLoadingFallback />}>
                  <SmartboardScreenPage />
                </Suspense>
              }
            />
            <Route
              path="/remote"
              element={
                <Suspense fallback={<WorkspaceLoadingFallback />}>
                  <PhoneRemotePage />
                </Suspense>
              }
            />
            <Route
              path="/remote/:sessionId"
              element={
                <Suspense fallback={<WorkspaceLoadingFallback />}>
                  <PhoneRemotePage />
                </Suspense>
              }
            />
            <Route path="/workspace" element={<LegacyRedirect to="/app" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </LanguageProvider>
    </AuthProvider>
  );
}
