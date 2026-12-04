import { Link } from "react-router-dom";

import { api } from "../api/client";
import { CountyMap } from "../components/CountyMap";
import { OutcomeTable } from "../components/OutcomeTable";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { formatNumber } from "../format";
import { useApiResource } from "../hooks/useApiResource";
import { countyTotals, toOutcomeRows } from "../outcome-totals";
import type { ListResponse, PeopleServedByCounty, ProgramOutcome } from "../types";

/** People served across East Tennessee by county, and every outcome recorded. */
export function OutcomesPage() {
  const { data, error, isLoading } = useApiResource<ListResponse<ProgramOutcome>>(() =>
    api.listProgramOutcomes(),
  );

  if (isLoading) {
    return <StateMessage title="Loading outcomes…" />;
  }
  if (error) {
    return <ApiErrorMessage error={error} />;
  }
  if (!data) {
    return <StateMessage title="No data yet" />;
  }

  // Most recently entered first.
  const outcomes: ProgramOutcome[] = [...data.items].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  const counties: PeopleServedByCounty[] = countyTotals(outcomes);
  const totalServed: number = counties.reduce((sum, row) => sum + row.peopleServed, 0);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-head__title">Outcomes</h1>
          <p className="page-head__subtitle">
            {formatNumber(totalServed)} people served across {counties.length}{" "}
            {counties.length === 1 ? "county" : "counties"}
          </p>
        </div>
        <div className="page-head__actions">
          <Link className="button button--primary" to="/outcomes/new">
            Record outcome
          </Link>
        </div>
      </div>

      <section className="panel">
        <CountyMap counties={counties} />
      </section>

      <OutcomeTable
        title="All records"
        outcomes={toOutcomeRows(outcomes).map((row, index) => ({
          ...row,
          href: `/outcomes/${outcomes[index].outcomeId}`,
        }))}
      />
    </div>
  );
}
