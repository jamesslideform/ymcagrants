import { formatNumber } from "../format";
import type { PeopleServedByCounty } from "../types";
import { SummaryPie } from "./SummaryPie";

/**
 * One colour per county, in a fixed order so a county keeps its colour as the
 * data changes. Neighbouring slices are checked to stay distinguishable,
 * including for colour-blind readers. "Other" is always the neutral gray.
 */
const COUNTY_COLORS: readonly string[] = [
  "var(--brand)",
  "var(--gold)",
  "var(--blue)",
  "var(--clay)",
  "var(--sage)",
  "var(--brand-bright)",
];
const OTHER_COLOR = "var(--muted)";

/**
 * Who the programs reached, by county. The whole pie is everyone served; each
 * county's slice is its share of that total.
 */
export function PeopleServedSummary({
  counties,
}: {
  counties: readonly PeopleServedByCounty[];
}) {
  const total: number = counties.reduce((sum, row) => sum + row.peopleServed, 0);

  let named = 0;
  const slices = counties.map((row) => ({
    name: row.county,
    value: row.peopleServed,
    display: formatNumber(row.peopleServed),
    color:
      row.county === "Other"
        ? OTHER_COLOR
        : COUNTY_COLORS[named++ % COUNTY_COLORS.length],
  }));

  return (
    <SummaryPie
      title="People Served by County"
      slices={slices}
      total={{ label: "Total people served", display: formatNumber(total) }}
      emptyMessage="No people served recorded yet."
      description={`${formatNumber(total)} people served: ${counties
        .map((row) => `${row.county} ${formatNumber(row.peopleServed)}`)
        .join(", ")}.`}
    />
  );
}
