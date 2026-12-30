import type { ReactNode } from "react";
import { ModeIcon } from "../shared/ModeIcon";
import {
  getLocalizedModeList,
  getLocalizedModeSpec,
  type ModePromptPreset,
} from "../../lib/modes/modePresets";
import { useLanguage } from "../../lib/i18n";
import type { SkemaTemplateId } from "../../types/skema";

interface MobileWelcomeViewProps {
  readonly userFirstName?: string | null;
  readonly activeTemplateId: SkemaTemplateId;
  readonly onSelectTemplate: (templateId: SkemaTemplateId) => void;
  readonly onSelectPreset: (preset: ModePromptPreset) => void;
  readonly onPickPhoto: () => void;
  readonly onOpenAttachSource: () => void;
  readonly composerSlot: ReactNode;
}

function SkemaWelcomeMark() {
  return (
    <svg width="36" height="36" viewBox="0 0 56 56" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="48" height="48" rx="11" fill="#111827" />
      <path
        d="M38 16 H20 C17.79 16 16 17.79 16 20 V24 C16 26.21 17.79 28 20 28 H36 C38.21 28 40 29.79 40 32 V36 C40 38.21 38.21 40 36 40 H18"
        stroke="#F9FAFB"
        strokeWidth="3.2"
        strokeLinecap="square"
        strokeLinejoin="round"
      />
      <rect x="35" y="13" width="6" height="6" rx="1.5" fill="#2563EB" />
      <rect x="25" y="25" width="6" height="6" rx="1.5" fill="#F9FAFB" />
      <rect x="15" y="37" width="6" height="6" rx="1.5" fill="#F9FAFB" />
    </svg>
  );
}

/**
 * Clean, zero-clutter Mobile New Board Welcome Experience (< 768px only):
 * - Replaces floating ModeStarterOverlay so ZERO controls collide with Excalidraw chrome
 * - Centered Skema mark + personalized greeting
 * - Single horizontal scrollable row of 7 compact mode chips (snap-x, no multi-row wrap)
 * - 3 tappable starter prompts + cobalt "Snap or upload a photo" trigger
 * - Pinned bottom composer anchored cleanly above safe-area / virtual keyboard
 */
export function MobileWelcomeView({
  userFirstName,
  activeTemplateId,
  onSelectTemplate,
  onSelectPreset,
  onPickPhoto,
  onOpenAttachSource,
  composerSlot,
}: MobileWelcomeViewProps) {
  const { language, t } = useLanguage();
  const mob = t.workspace.mobile;
  const modeList = getLocalizedModeList(language);
  const activeSpec = getLocalizedModeSpec(activeTemplateId, language);
  const firstName = userFirstName?.trim().split(/\s+/)[0] || "";

  return (
    <div
      data-mobile-welcome-view="true"
      className="absolute inset-0 z-20 flex flex-col bg-white overflow-hidden"
    >
      {/* Scrollable centered welcome content above the pinned composer */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-6 pb-4 flex flex-col justify-center">
        <div className="w-full max-w-md mx-auto space-y-5">
          {/* Centered Mark & Personalized Greeting */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center">
              <SkemaWelcomeMark />
            </div>
            <h1
              className="text-[22px] font-semibold tracking-tight text-[#111827] leading-tight"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {firstName ? `${mob.greetingNamed} ${firstName}` : mob.greetingDefault}
            </h1>
            <p className="text-[13px] leading-5 text-[#4B5563] max-w-[300px] mx-auto">
              {mob.welcomeSub}
            </p>
          </div>

          {/* Single Horizontal Scrollable Row of 7 Mode Chips */}
          <div
            role="tablist"
            aria-label={t.workspace.workspaceMode}
            data-mobile-mode-strip="true"
            className="flex flex-nowrap items-center gap-2 overflow-x-auto skema-no-scrollbar snap-x snap-mandatory -mx-4 px-4 py-0.5"
          >
            {modeList.map((spec) => {
              const active = spec.id === activeSpec.id;
              return (
                <button
                  key={spec.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectTemplate(spec.id)}
                  className={`snap-start shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-full border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? "bg-[#EFF6FF] border-[#2563EB] text-[#2563EB]"
                      : "bg-[#FAF9F6] border-[#E5E7EB] text-[#374151] active:bg-[#F3F4F6]"
                  }`}
                >
                  <ModeIcon
                    mode={spec.id}
                    size={13.5}
                    className={active ? "text-[#2563EB] shrink-0" : "text-[#6B7280] shrink-0"}
                  />
                  <span>{spec.label}</span>
                </button>
              );
            })}
          </div>

          {/* 3 Tappable Mode-Tailored Starter Prompts */}
          <div className="space-y-2">
            {activeSpec.presets.slice(0, 3).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className="w-full text-left rounded-xl border border-[#E5E7EB] active:border-[#2563EB] bg-[#FAF9F6] active:bg-[#EFF6FF]/60 px-3.5 py-2.5 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#111827] leading-snug">
                    {preset.label}
                  </span>
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                    className="text-[#9CA3AF] shrink-0"
                  >
                    <path
                      d="M3.5 8H12.5M12.5 8L8.75 4.25M12.5 8L8.75 11.75"
                      stroke="currentColor"
                      strokeWidth="1.45"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <p className="mt-0.5 text-[12px] text-[#4B5563] line-clamp-1">
                  {preset.prompt}
                </p>
              </button>
            ))}
          </div>

          {/* Crisp Cobalt Outline Photo Snap / Upload CTA */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPickPhoto}
              data-mobile-snap-photo-btn="true"
              className="flex-1 h-11 rounded-xl border border-[#2563EB] bg-[#EFF6FF]/60 active:bg-[#DBEAFE] text-[#2563EB] text-[13px] font-medium px-4 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M2.25 5.25C2.25 4.56 2.81 4 3.5 4H5.25L6.25 2.5H9.75L10.75 4H12.5C13.19 4 13.75 4.56 13.75 5.25V12C13.75 12.69 13.19 13.25 12.5 13.25H3.5C2.81 13.25 2.25 12.69 2.25 12V5.25Z"
                  stroke="currentColor"
                  strokeWidth="1.45"
                  strokeLinejoin="round"
                />
                <circle cx="8" cy="8.5" r="2.25" stroke="currentColor" strokeWidth="1.45" />
              </svg>
              <span>{mob.snapOrUploadPhoto}</span>
            </button>

            {activeSpec.id === "doc_briefing" ? (
              <button
                type="button"
                onClick={onOpenAttachSource}
                className="h-11 rounded-xl border border-[#E5E7EB] bg-white active:bg-[#F8F9FA] text-[#111827] text-xs font-medium px-3.5 inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                PDF / URL
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Pinned Mobile Bottom Composer Card (overflow-visible so + / Fast / Voice popovers open cleanly above) */}
      <div className="shrink-0 w-full relative z-20 overflow-visible">{composerSlot}</div>
    </div>
  );
}
