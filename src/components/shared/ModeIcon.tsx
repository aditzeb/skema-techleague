import type { ProfileRoleId, SkemaTemplateId } from "../../types/skema";

/**
 * Crisp 1.5px stroke monochrome architectural SVG icons for Skema's 7 workspace modes.
 */
export function ModeIcon({
  mode,
  size = 15,
  className = "",
}: {
  readonly mode: SkemaTemplateId;
  readonly size?: number;
  readonly className?: string;
}) {
  switch (mode) {
    case "teaching_classroom":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect
            x="2"
            y="2.5"
            width="12"
            height="8.5"
            rx="1.2"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M5.25 13.5H10.75M8 11V13.5M4.75 6.25H8.75M4.75 8.5H7.25"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "photo_visual_lab":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect
            x="2"
            y="2.5"
            width="12"
            height="11"
            rx="1.4"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle cx="5.75" cy="6" r="1.15" fill="currentColor" />
          <path
            d="M2.5 11.25L6 7.8L8.8 10.5L10.8 8.6L13.5 11.25"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "study_math":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M12.5 3.25H4.25L8.25 8L4.25 12.75H12.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "system_design":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect x="2" y="2.5" width="4.5" height="4" rx="0.9" stroke="currentColor" strokeWidth="1.5" />
          <rect x="9.5" y="2.5" width="4.5" height="4" rx="0.9" stroke="currentColor" strokeWidth="1.5" />
          <rect x="5.75" y="9.75" width="4.5" height="4" rx="0.9" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M6.5 4.5H9.5M4.25 6.5V8.25H8V9.75M11.75 6.5V8.25H8"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "strategy_pitch":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M2.5 12.75H13.5M3.5 10L6.5 7L9 9.25L12.75 4.25"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10.25 4.25H12.75V6.75"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "doc_briefing":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M4 2.25H9.5L12.5 5.25V13.75H4V2.25Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M9.25 2.5V5.5H12.25M6 8H10.5M6 10.5H9.25"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "video_storyboard":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect
            x="2"
            y="3"
            width="12"
            height="10"
            rx="1.4"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M6.75 5.8L10.5 8L6.75 10.2V5.8Z"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

/**
 * Crisp 1.5px stroke monochrome SVG icons for the 8 "Who Are You?" identity choice chips.
 */
export function RoleChipIcon({
  role,
  size = 14,
  className = "",
}: {
  readonly role: ProfileRoleId;
  readonly size?: number;
  readonly className?: string;
}) {
  switch (role) {
    case "teacher_educator":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
          <rect x="2" y="2.5" width="12" height="8" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M5 13.5H11M8 10.5V13.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "university_student":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
          <path d="M8 3L14 6L8 9L2 6L8 3Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M4.25 7.4V11C4.25 11 5.8 12.5 8 12.5C10.2 12.5 11.75 11 11.75 11V7.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "high_school_student":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
          <path d="M3 3.25H7.25C7.66 3.25 8 3.59 8 4V12.75C8 12.75 6.8 12 3 12V3.25Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M13 3.25H8.75C8.34 3.25 8 3.59 8 4V12.75C8 12.75 9.2 12 13 12V3.25Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case "software_engineer":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
          <path d="M5.5 4.75L2.25 8L5.5 11.25M10.5 4.75L13.75 8L10.5 11.25M9 3.5L7 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "founder_product":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
          <path d="M8 2.25L13 5V11L8 13.75L3 11V5L8 2.25Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M8 8V13.5M8 8L13 5M8 8L3 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case "researcher_academic":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
          <circle cx="7" cy="7" r="4.25" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10.25 10.25L13.5 13.5M7 5V9M5 7H9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "content_creator":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
          <rect x="2" y="3.25" width="12" height="9.5" rx="1.4" stroke="currentColor" strokeWidth="1.5" />
          <path d="M6.75 5.8L10.25 8L6.75 10.2V5.8Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case "lifelong_learner":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10.25 5.75L8.9 8.9L5.75 10.25L7.1 7.1L10.25 5.75Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
  }
}
