import { ModeIcon } from "../shared/ModeIcon";
import {
  getLocalizedModeList,
  getLocalizedModeSpec,
  type ModePromptPreset,
} from "../../lib/modes/modePresets";
import { useLanguage } from "../../lib/i18n";
import type { SkemaTemplateId } from "../../types/skema";

interface ModeStarterOverlayProps {
  readonly activeTemplateId: SkemaTemplateId;
  readonly onSelectTemplate: (templateId: SkemaTemplateId) => void;
  readonly onSelectPreset: (preset: ModePromptPreset) => void;
  readonly onLoadStarterTemplate: (templateId: SkemaTemplateId) => void;
  readonly onOpenAttachSource: () => void;
  readonly onPickPhoto?: () => void;
}

export function ModeStarterOverlay({
  activeTemplateId,
  onSelectTemplate,
  onSelectPreset,
  onLoadStarterTemplate,
  onOpenAttachSource,
  onPickPhoto,
}: ModeStarterOverlayProps) {
  const { language, t } = useLanguage();
  const modeList = getLocalizedModeList(language);
  const activeSpec = getLocalizedModeSpec(activeTemplateId, language);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-4 sm:px-6 pt-16 pb-16">
      <div className="pointer-events-auto w-full max-w-2xl bg-white border border-[#E5E7EB] shadow-[0_2px_12px_rgba(17,24,39,0.04)]">
        {/* Clean Wrapped 7-Mode Architectural Pill Strip */}
        <div className="p-2.5 border-b border-[#E5E7EB] bg-[#FAF9F6] flex flex-wrap gap-1.5">
          {modeList.map((spec) => {
            const active = spec.id === activeSpec.id;
            return (
              <button
                key={spec.id}
                type="button"
                onClick={() => onSelectTemplate(spec.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#EFF6FF] border-[#2563EB] text-[#111827]"
                    : "bg-white border-[#E5E7EB] text-[#4B5563] hover:text-[#111827] hover:border-[#D1D5DB]"
                }`}
              >
                <ModeIcon
                  mode={spec.id}
                  size={13}
                  className={active ? "text-[#2563EB] shrink-0" : "text-[#6B7280] shrink-0"}
                />
                <span>{spec.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-2.5">
            <span className="w-7 h-7 rounded-md border border-[#E5E7EB] bg-[#FAF9F6] text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5">
              <ModeIcon mode={activeSpec.id} size={15} />
            </span>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#2563EB]">
                {activeSpec.label}
              </p>
              <p className="mt-1 text-sm text-[#4B5563] leading-6">{activeSpec.tagline}</p>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block font-mono text-[10.5px] uppercase tracking-wider text-[#6B7280]">
              {t.workspace.starterPresets}
            </span>
            <div className="grid grid-cols-1 gap-2">
              {activeSpec.presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset)}
                  className="text-left p-3 border border-[#E5E7EB] hover:border-[#2563EB] bg-[#F8F9FA] hover:bg-white transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#111827]">{preset.label}</span>
                    <span className="font-mono text-[10px] text-[#6B7280] shrink-0">
                      {preset.recommendedMode === "deep_plan" ? "Rencana Mendalam" : "Sketsa Cepat"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#4B5563] line-clamp-2">{preset.prompt}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onLoadStarterTemplate(activeSpec.id)}
              className="px-3.5 py-2 bg-[#111827] hover:bg-[#1F2937] text-white font-mono text-xs transition-colors cursor-pointer"
            >
              {t.workspace.playStarterPrefix} {activeSpec.label} {t.workspace.starterSuffix}
            </button>

            {activeSpec.id === "doc_briefing" ? (
              <button
                type="button"
                onClick={onOpenAttachSource}
                className="px-3.5 py-2 border border-[#2563EB] text-[#2563EB] hover:bg-[#EFF6FF] font-mono text-xs transition-colors cursor-pointer"
              >
                {t.workspace.attachPdfUrl}
              </button>
            ) : (activeSpec.id === "photo_visual_lab" ||
                activeSpec.id === "teaching_classroom" ||
                activeSpec.id === "study_math") &&
              onPickPhoto ? (
              <button
                type="button"
                onClick={onPickPhoto}
                className="px-3.5 py-2 border border-[#2563EB] text-[#2563EB] hover:bg-[#EFF6FF] font-mono text-xs transition-colors cursor-pointer"
              >
                {t.workspace.uploadPhotoMenu}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
