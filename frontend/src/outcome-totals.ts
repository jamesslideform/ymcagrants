/**
 * Turns v2 outcomes into what the charts and tables draw. Shared by every page
 * that shows outcomes, so they all add things up the same way.
 */

import type { OutcomeType, PeopleServedByCounty, ProgramOutcome } from "./types";

/** More slices than this and a pie stops being readable; the rest become "Other". */
const MAX_NAMED_COUNTIES = 6;

/**
 * People served in every county across the given outcomes, largest first.
 * The map uses this; it has a place for every county, so nothing is grouped.
 */
export function countyTotals(outcomes: readonly ProgramOutcome[]): PeopleServedByCounty[] {
  const totals = new Map<string, number>();
  for (const outcome of outcomes) {
    for (const entry of outcome.countyEntries) {
      totals.set(entry.county, (totals.get(entry.county) ?? 0) + entry.peopleServed);
    }
  }
  return [...totals]
    .map(([county, peopleServed]) => ({ county, peopleServed }))
    .sort((a, b) => b.peopleServed - a.peopleServed);
}

/**
 * The same totals for a pie: the six largest counties by name, and the
 * remainder as one "Other" slice.
 */
export function peopleServedByCounty(
  outcomes: readonly ProgramOutcome[],
): PeopleServedByCounty[] {
  const sorted: PeopleServedByCounty[] = countyTotals(outcomes);

  if (sorted.length <= MAX_NAMED_COUNTIES) {
    return sorted;
  }
  const rest: number = sorted
    .slice(MAX_NAMED_COUNTIES)
    .reduce((sum, row) => sum + row.peopleServed, 0);
  return [...sorted.slice(0, MAX_NAMED_COUNTIES), { county: "Other", peopleServed: rest }];
}

/** Total people served per program, keyed by programId. */
export function peopleServedByProgram(
  outcomes: readonly ProgramOutcome[],
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const outcome of outcomes) {
    totals.set(outcome.programId, (totals.get(outcome.programId) ?? 0) + outcome.peopleServed);
  }
  return totals;
}

/** One Outcomes-table row per outcome: initiative, logo, description, goal, result. */
export function toOutcomeRows(outcomes: readonly ProgramOutcome[]): OutcomeType[] {
  return outcomes.map((outcome) => ({
    type: outcome.initiative,
    logo: outcome.logoUrl,
    description: outcome.description,
    goal: outcome.goal,
    result: outcome.result,
  }));
}
