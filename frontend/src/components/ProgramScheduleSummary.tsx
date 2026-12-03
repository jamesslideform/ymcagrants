import { formatDate, formatNumber } from "../format";
import type { IsoDate } from "../types";
import { SummaryPie } from "./SummaryPie";

const MS_PER_DAY = 86_400_000;

/** A "YYYY-MM-DD" date as a day count, so daylight saving can't skew the math. */
function toDayNumber(year: number, monthIndex: number, day: number): number {
  return Date.UTC(year, monthIndex, day) / MS_PER_DAY;
}

/**
 * The day the program ends: start plus its duration in months. The day is
 * clamped to the end of the target month, so Aug 31 + 6 months is Feb 28/29.
 */
function endDayNumber(start: IsoDate, lengthMonths: number): number {
  const [year, month, day] = start.split("-").map(Number);
  const targetMonth: number = month - 1 + lengthMonths;
  const lastDay: number = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
  return toDayNumber(year, targetMonth, Math.min(day, lastDay));
}

/** Today on the local calendar, as a day count. */
function todayDayNumber(): number {
  const now = new Date();
  return toDayNumber(now.getFullYear(), now.getMonth(), now.getDate());
}

function days(count: number): string {
  return `${formatNumber(count)} ${count === 1 ? "day" : "days"}`;
}

function months(count: number): string {
  return `${formatNumber(count)} ${count === 1 ? "month" : "months"}`;
}

/**
 * How far through its run a program is. The whole pie is the program's length,
 * from its start date; elapsed is the time up to today, and remaining is the
 * rest. Before the start nothing has elapsed; after the end nothing remains.
 */
export function ProgramScheduleSummary({
  startDate,
  lengthMonths,
}: {
  startDate: IsoDate | null;
  lengthMonths: number | null;
}) {
  const hasSchedule: boolean = startDate !== null && lengthMonths !== null && lengthMonths > 0;

  let elapsed = 0;
  let remaining = 0;
  if (hasSchedule) {
    const [year, month, day] = (startDate as IsoDate).split("-").map(Number);
    const start: number = toDayNumber(year, month - 1, day);
    const total: number = endDayNumber(startDate as IsoDate, lengthMonths as number) - start;
    elapsed = Math.min(Math.max(todayDayNumber() - start, 0), total);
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
      total={{
        label: "Total duration",
        display: lengthMonths ? months(lengthMonths) : "—",
      }}
      emptyMessage="Add a start date and duration to see the schedule."
      description={
        hasSchedule
          ? `Started ${formatDate(startDate)}, runs ${months(lengthMonths as number)}: ${days(
              elapsed,
            )} elapsed, ${days(remaining)} remaining.`
          : "No schedule recorded."
      }
    />
  );
}
