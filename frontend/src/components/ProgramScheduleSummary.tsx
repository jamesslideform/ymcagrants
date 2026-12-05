import { formatDate, formatNumber } from "../format";
import type { IsoDate } from "../types";
import { SummaryPie } from "./SummaryPie";

const MS_PER_DAY = 86_400_000;

/** A "YYYY-MM-DD" date as a day count, so daylight saving can't skew the math. */
function dayNumber(date: IsoDate): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}

/** Today on the local calendar, as a day count. */
function todayDayNumber(): number {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / MS_PER_DAY;
}

function days(count: number): string {
  return `${formatNumber(count)} ${count === 1 ? "day" : "days"}`;
}

/**
 * How far through its run a program is. The whole pie is the days from its
 * start date to its end date; elapsed is the time up to today, and remaining
 * is the rest. Before the start nothing has elapsed; after the end nothing
 * remains.
 */
export function ProgramScheduleSummary({
  startDate,
  endDate,
}: {
  startDate: IsoDate | null;
  endDate: IsoDate | null;
}) {
  const total: number =
    startDate && endDate ? Math.max(0, dayNumber(endDate) - dayNumber(startDate)) : 0;
  const hasSchedule: boolean = total > 0;

  let elapsed = 0;
  let remaining = 0;
  if (hasSchedule) {
    elapsed = Math.min(Math.max(todayDayNumber() - dayNumber(startDate as IsoDate), 0), total);
    remaining = total - elapsed;
  }

  return (
    <SummaryPie
      title="Program Schedule"
      className="summary-pie--large"
      slices={
        hasSchedule
          ? [
              { name: "Time elapsed", value: elapsed, display: days(elapsed), color: "var(--brand)" },
              {
                name: "Time remaining",
                value: remaining,
                display: days(remaining),
                color: "var(--muted)",
              },
            ]
          : []
      }
      total={{ label: "Total duration", display: hasSchedule ? days(total) : "—" }}
      emptyMessage="Add a start date and end date to see the schedule."
      description={
        hasSchedule
          ? `Runs ${formatDate(startDate)} to ${formatDate(endDate)}: ${days(
              elapsed,
            )} elapsed, ${days(remaining)} remaining.`
          : "No schedule recorded."
      }
    />
  );
}
