import type { AgentPlanProposal } from "./agentTypes";

interface HitlPlanGateCardProps {
  readonly proposal: AgentPlanProposal;
  readonly onToggleTask: (taskId: string) => void;
  readonly onToggleVisual: (next: boolean) => void;
  readonly onToggleVoice: (next: boolean) => void;
  readonly onApprove: () => void;
  readonly onEditPrompt: () => void;
  readonly onCancel: () => void;
}

export function HitlPlanGateCard({
  proposal,
  onToggleTask,
  onToggleVisual,
  onToggleVoice,
  onApprove,
  onEditPrompt,
  onCancel,
}: HitlPlanGateCardProps) {
  const enabledCount = proposal.tasks.filter((t) => t.enabled).length;

  return (
    <section
      aria-label="Gerbang Persetujuan Rencana Manusia"
      data-hitl-gate="plan-approval"
      className="border border-[#2563EB] bg-[#FAF9F6] p-3.5 space-y-3"
    >
      {/* Header Gerbang #1 */}
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#E5E7EB]">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] font-semibold text-[#2563EB]">
            GERBANG HITL #1 · PERSETUJUAN RENCANA
          </p>
          <h3 className="mt-0.5 text-xs font-semibold text-[#111827] leading-snug">
            Tinjau rencana sebelum agen mulai menggambar
          </h3>
        </div>
        <span className="font-mono text-[9.5px] px-1.5 py-0.5 border border-[#2563EB]/40 bg-[#EFF6FF] text-[#2563EB] shrink-0">
          Menunggu Izin
        </span>
      </div>

      {/* Ringkasan Instruksi */}
      <div className="bg-white border border-[#E5E7EB] px-2.5 py-2">
        <p className="font-mono text-[9.5px] uppercase tracking-wider text-[#6B7280]">
          INSTRUKSI PENGGUNA
        </p>
        <p className="mt-0.5 text-xs text-[#111827] leading-5 line-clamp-3">
          {proposal.prompt}
        </p>
      </div>

      {/* Daftar Sub-Tugas & Tool yang Dapat Dicentang Manusia */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10.5px] font-mono text-[#6B7280]">
          <span>SUB-TUGAS TERDEKOMPOSISI ({enabledCount}/{proposal.tasks.length})</span>
          <span>TOOL</span>
        </div>

        {proposal.tasks.map((task, idx) => (
          <label
            key={task.id}
            className={`flex items-start gap-2.5 p-2 border bg-white transition-colors cursor-pointer ${
              task.enabled ? "border-[#D1D5DB]" : "border-[#E5E7EB] opacity-55"
            }`}
          >
            <input
              type="checkbox"
              checked={task.enabled}
              onChange={() => onToggleTask(task.id)}
              className="mt-0.5 h-3.5 w-3.5 accent-[#2563EB] cursor-pointer shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-medium text-[#111827] leading-snug">
                  {idx + 1}. {task.title}
                </span>
                <code className="font-mono text-[9.5px] px-1.5 py-0.5 bg-[#F8F9FA] border border-[#E5E7EB] text-[#2563EB] shrink-0">
                  {task.toolName}
                </code>
              </div>
              <p className="mt-0.5 text-[10.5px] leading-4 text-[#6B7280]">{task.detail}</p>
            </div>
          </label>
        ))}
      </div>

      {/* Saklar Cepat Visual & Suara */}
      <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[#374151]">
        {!proposal.hasAttachedPhoto ? (
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={proposal.includeVisual}
              onChange={(e) => onToggleVisual(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#2563EB] cursor-pointer"
            />
            <span>Lukis ilustrasi visual</span>
          </label>
        ) : null}

        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={proposal.includeVoice}
            onChange={(e) => onToggleVoice(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#2563EB] cursor-pointer"
          />
          <span>Narasi suara Indonesia</span>
        </label>
      </div>

      {/* 3 Tombol Kendali Manusia */}
      <div className="pt-2 border-t border-[#E5E7EB] flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={enabledCount === 0}
          onClick={onApprove}
          data-hitl-approve-plan="true"
          className="flex-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold py-2 px-3 transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap"
        >
          Setujui &amp; Jalankan Agen
        </button>
        <button
          type="button"
          onClick={onEditPrompt}
          className="border border-[#D1D5DB] hover:border-[#111827] bg-white text-[#111827] text-xs font-medium py-2 px-2.5 transition-colors cursor-pointer"
        >
          Ubah Instruksi
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="border border-[#E5E7EB] hover:border-[#DC2626] hover:text-[#DC2626] bg-white text-[#6B7280] text-xs font-medium py-2 px-2.5 transition-colors cursor-pointer"
        >
          Batalkan
        </button>
      </div>
    </section>
  );
}
