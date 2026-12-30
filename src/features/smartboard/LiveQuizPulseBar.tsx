import type {
  QuizPulseResponseRecord,
  QuizPulseSummary,
} from "../../lib/skemaApi";
import { useLanguage } from "../../lib/i18n";

interface LiveQuizPulseBarProps {
  readonly summary: QuizPulseSummary;
  readonly hideNamesOnScreen: boolean;
  readonly responses?: readonly QuizPulseResponseRecord[];
  readonly canManage?: boolean;
  readonly compact?: boolean;
  readonly onToggleHideNames?: () => void;
  readonly onEndQuiz?: () => void;
}

/**
 * Calm Swiss architectural Live Class Quiz Pulse summary bar for Smartboard /screen
 * and Phone Remote /remote. Defaults to hiding individual student names on the big screen.
 */
export function LiveQuizPulseBar({
  summary,
  hideNamesOnScreen,
  responses,
  canManage = false,
  compact = false,
  onToggleHideNames,
  onEndQuiz,
}: LiveQuizPulseBarProps) {
  const { t } = useLanguage();
  const qp = t.quizPulse;
  const total = summary.totalResponses;

  return (
    <div
      data-live-quiz-pulse-bar="true"
      className={`border border-[#2563EB]/35 bg-[#FAF9F6] ${
        compact ? "rounded-lg px-3 py-2.5 space-y-2" : "px-4 py-2.5 space-y-2"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 border border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]">
            {qp.liveBadge}
          </span>
          <span className="text-xs font-semibold text-[#111827] tabular-nums">
            {total} {qp.studentsAnswered}
          </span>
          {total > 0 ? (
            <span className="font-mono text-[11px] text-[#4B5563] tabular-nums">
              {qp.avgLabel} {summary.avgScore.toFixed(1)} / {summary.questionCount}
            </span>
          ) : (
            <span className="font-mono text-[11px] text-[#6B7280]">{qp.waitingResponses}</span>
          )}
        </div>

        {canManage ? (
          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleHideNames ? (
              <button
                type="button"
                onClick={onToggleHideNames}
                aria-pressed={hideNamesOnScreen}
                className={`px-2 py-1 rounded border font-mono text-[10px] transition-colors cursor-pointer ${
                  hideNamesOnScreen
                    ? "border-[#111827] bg-[#111827] text-white"
                    : "border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827]"
                }`}
              >
                {hideNamesOnScreen ? qp.namesHiddenOnScreen : qp.namesVisibleOnScreen}
              </button>
            ) : null}
            {onEndQuiz ? (
              <button
                type="button"
                onClick={onEndQuiz}
                className="px-2 py-1 rounded border border-[#E5E7EB] hover:border-[#DC2626] bg-white text-[10.5px] font-medium text-[#4B5563] hover:text-[#DC2626] cursor-pointer"
              >
                {qp.endLiveQuiz}
              </button>
            ) : null}
          </div>
        ) : (
          <span className="font-mono text-[10px] text-[#6B7280]">
            {qp.namesHiddenOnScreen}
          </span>
        )}
      </div>

      {/* Per-Question Accuracy Breakdown */}
      {summary.questionCount > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {summary.perQuestionCorrect.map((correctCount, idx) => {
            const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
            const needsReview = total >= 2 && pct < 60;
            return (
              <div
                key={idx}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border font-mono text-[10.5px] tabular-nums ${
                  needsReview
                    ? "border-[#DC2626]/40 bg-[#FEF2F2] text-[#B91C1C]"
                    : "border-[#E5E7EB] bg-white text-[#111827]"
                }`}
              >
                <span>Q{idx + 1}:</span>
                <span className="font-semibold">{total > 0 ? `${pct}%` : "—"}</span>
                {needsReview ? (
                  <span className="text-[9.5px] uppercase tracking-wider">
                    · {qp.needsReview}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Teacher-Private Individual Student Roster (NEVER rendered on unauthenticated Smartboard) */}
      {canManage && !hideNamesOnScreen && responses && responses.length > 0 ? (
        <div className="pt-2 border-t border-[#E5E7EB] max-h-36 overflow-y-auto space-y-1">
          {responses.slice(0, 25).map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between text-[11px] font-mono text-[#374151]"
            >
              <span className="truncate">{r.nickname}</span>
              <span className="shrink-0 tabular-nums font-semibold text-[#111827]">
                {r.score} / {summary.questionCount}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
