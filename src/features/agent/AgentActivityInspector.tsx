import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AGENT_TOOL_DEFINITIONS,
  type AgentRunState,
  type AgentToolTraceEntry,
} from "./agentTypes";

interface AgentActivityInspectorProps {
  readonly traces: readonly AgentToolTraceEntry[];
  readonly runState: AgentRunState;
  readonly onClearTraces?: () => void;
}

const TOOL_LABEL_MAP = Object.fromEntries(
  AGENT_TOOL_DEFINITIONS.map((d) => [d.name, d.label])
);

function statusBadgeStyle(status: AgentToolTraceEntry["status"]): string {
  switch (status) {
    case "Selesai":
      return "border-[#15803D]/35 bg-[#F0FDF4] text-[#15803D]";
    case "Berjalan":
      return "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]";
    case "Menunggu Persetujuan":
      return "border-[#D97706]/45 bg-[#FFFBEB] text-[#B45309]";
    case "Dibatalkan Manusia":
      return "border-[#DC2626]/40 bg-[#FEF2F2] text-[#DC2626]";
    case "Gagal":
      return "border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]";
  }
}

export function AgentActivityInspector({
  traces,
  runState,
  onClearTraces,
}: AgentActivityInspectorProps) {
  const reducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);

  const runningCount = traces.filter((t) => t.status === "Berjalan").length;
  const pendingCount = traces.filter((t) => t.status === "Menunggu Persetujuan").length;

  return (
    <div
      data-agent-inspector="true"
      className="border-b border-[#E5E7EB] bg-[#FAF9F6] px-3.5 py-2 shrink-0"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          data-agent-inspector-pill="true"
          className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white border border-[#D1D5DB] hover:border-[#2563EB] text-[11px] font-medium text-[#111827] transition-colors cursor-pointer"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className={runningCount > 0 ? "text-[#2563EB]" : "text-[#4B5563]"}
          >
            <path
              d="M2.5 4.5H13.5M2.5 8H10.5M2.5 11.5H8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <span>Aktivitas Agen · {traces.length} langkah</span>
          {runningCount > 0 ? (
            <span className="font-mono text-[9.5px] text-[#2563EB]">Berjalan</span>
          ) : pendingCount > 0 ? (
            <span className="font-mono text-[9.5px] text-[#B45309]">Menunggu</span>
          ) : null}
          <svg
            width="10"
            height="10"
            viewBox="0 0 12 12"
            fill="none"
            aria-hidden="true"
            className={`text-[#6B7280] transition-transform ${open ? "rotate-180" : ""}`}
          >
            <path
              d="M3 4.5L6 7.5L9 4.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <span className="font-mono text-[10px] text-[#6B7280] truncate">
          {runState === "awaiting_plan_approval"
            ? "Izin #1"
            : runState === "awaiting_external_auth"
              ? "Izin #2"
              : runState === "interrupted"
                ? "Dihentikan"
                : "Log Fitur AI"}
        </span>
      </div>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={reducedMotion ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-2.5 max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
              {traces.length === 0 ? (
                <div className="bg-white border border-[#E5E7EB] p-2.5 text-[11px] text-[#6B7280]">
                  Belum ada langkah AI pada papan ini. Kirim pertanyaan atau bagikan QR untuk
                  melihat catatan fitur AI secara langsung.
                </div>
              ) : (
                [...traces].reverse().map((entry) => (
                  <div
                    key={entry.id}
                    data-tool-trace={entry.toolName}
                    className="bg-white border border-[#E5E7EB] p-2.5 space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11.5px] font-semibold text-[#111827] leading-snug truncate">
                          {TOOL_LABEL_MAP[entry.toolName] ?? entry.toolName}
                        </p>
                        <code className="font-mono text-[9.5px] text-[#6B7280]">
                          {entry.toolName}
                        </code>
                      </div>
                      <span
                        className={`font-mono text-[9.5px] px-1.5 py-0.5 border shrink-0 ${statusBadgeStyle(
                          entry.status
                        )}`}
                      >
                        {entry.status}
                      </span>
                    </div>

                    <p className="text-[11px] leading-4 text-[#4B5563] break-words">
                      {entry.argsSummary}
                    </p>

                    {entry.resultSummary ? (
                      <p className="font-mono text-[10px] text-[#111827] truncate">
                        ↳ {entry.resultSummary}
                      </p>
                    ) : null}

                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#6B7280]">
                      <div className="flex items-center gap-1.5">
                        {entry.approvedByHuman ? (
                          <span className="px-1.5 py-0.2 border border-[#2563EB]/35 bg-[#EFF6FF] text-[#2563EB]">
                            Disetujui Pengguna
                          </span>
                        ) : (
                          <span>
                            {entry.gate === "gerbang_2" ? "Izin Bagikan (#2)" : "Izin Rencana (#1)"}
                          </span>
                        )}
                      </div>
                      <span>
                        {typeof entry.durationMs === "number" ? `${entry.durationMs} ms` : "…"}
                      </span>
                    </div>
                  </div>
                ))
              )}

              {traces.length > 0 && onClearTraces ? (
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={onClearTraces}
                    className="font-mono text-[10px] text-[#6B7280] hover:text-[#111827] cursor-pointer"
                  >
                    Bersihkan catatan
                  </button>
                </div>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
