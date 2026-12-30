import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ExternalAuthRequest } from "./agentTypes";

interface HitlExternalAuthModalProps {
  readonly request: ExternalAuthRequest | null;
  readonly busy?: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

/**
 * Gerbang Persetujuan #2 — Otorisasi Aksi Eksternal / Publik:
 * Menghentikan setiap aksi publikasi (Tautan QR, Kuis Kelas Live, Kirim ke Smartboard)
 * agar manusia selalu meninjau ringkasan data publik sebelum benar-benar diterbitkan.
 */
export function HitlExternalAuthModal({
  request,
  busy = false,
  onConfirm,
  onCancel,
}: HitlExternalAuthModalProps) {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!request) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        onCancel();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [request, busy, onCancel]);

  return (
    <AnimatePresence>
      {request ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hitl-external-auth-title"
          data-hitl-gate="external-auth"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!busy) onCancel();
            }}
            className="absolute inset-0 bg-[#111827]/45"
          />

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 6, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-md bg-white border border-[#111827] shadow-[0_16px_48px_rgba(17,24,39,0.18)] overflow-hidden"
          >
            {/* Header Otorisasi */}
            <div className="px-5 py-4 bg-[#FAF9F6] border-b border-[#E5E7EB]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] font-semibold text-[#DC2626]">
                  GERBANG HITL #2 · OTORISASI PUBLIKASI
                </span>
                <code className="font-mono text-[10px] px-1.5 py-0.5 bg-white border border-[#E5E7EB] text-[#111827]">
                  {request.toolName}
                </code>
              </div>
              <h2
                id="hitl-external-auth-title"
                className="mt-1.5 text-base font-bold text-[#111827]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {request.title}
              </h2>
            </div>

            {/* Ringkasan Data yang Akan Diterbitkan */}
            <div className="p-5 space-y-4">
              <div className="border border-[#E5E7EB] bg-[#FAF9F6] p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6B7280]">Papan:</span>
                  <span className="font-semibold text-[#111827] truncate max-w-[220px]">
                    {request.boardTitle}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6B7280]">Tujuan:</span>
                  <span className="font-mono text-[11px] text-[#2563EB]">
                    {request.destinationLabel}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                  RINGKASAN DATA PUBLIK YANG DITERBITKAN
                </p>
                <ul className="space-y-1.5">
                  {request.publicDataSummary.map((line) => (
                    <li
                      key={line}
                      className="text-xs leading-5 text-[#374151] flex items-start gap-2"
                    >
                      <span className="text-[#2563EB] font-mono shrink-0">·</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="border-t border-[#E5E7EB] pt-3 text-[11px] leading-5 text-[#6B7280]">
                {request.privacyNote}
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onCancel}
                  className="border border-[#D1D5DB] hover:border-[#111827] bg-white text-[#374151] text-xs font-medium px-4 py-2.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onConfirm}
                  data-hitl-confirm-external="true"
                  className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold px-4 py-2.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {busy ? "Memproses..." : request.confirmLabel}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
