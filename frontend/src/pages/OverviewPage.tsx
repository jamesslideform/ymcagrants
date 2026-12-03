import { Link } from "react-router-dom";

import { api } from "../api/client";
import { FundingSummary } from "../components/FundingSummary";
import { PeopleServedSummary } from "../components/PeopleServedSummary";
import { ProgramFundingList } from "../components/ProgramFundingList";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { useApiResource } from "../hooks/useApiResource";
import { PEOPLE_SERVED_BY_COUNTY } from "../placeholders/people-served-by-county";
import type { Grant, ListResponse, OverviewSummary } from "../types";

/**
 * Kelly's landing page: where the money is, who it reached, and how far each
 * program is toward the funding it asked for.
 */
export function OverviewPage() {
  const { data, error, isLoading } = useApiResource<OverviewSummary>(() =>
    api.getOverview(),
  );
  // Every program, newest first — the same list the Programs page shows.
  const programs = useApiResource<ListResponse<Grant>>(() => api.listGrants());

  if (isLoading) {
    return <StateMessage title="Loading the overview…" />;
  }
  if (error) {
    return <ApiErrorMessage error={error} />;
  }
  if (!data) {
    return <StateMessage title="No data yet" />;
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-head__title">Overview</h1>
          <p className="page-head__subtitle">
            {data.grantCount} grants tracked · {data.outcomeCount} outcomes recorded
          </p>
        </div>
        <div className="page-head__actions">
          <Link className="button button--primary" to="/grants/new">
            Add Funding
          </Link>
          <Link className="button" to="/outcomes/new">
            Record outcome
          </Link>
        </div>
      </div>

      <section className="tile-row">
        <FundingSummary
          totalRequested={data.totalRequested}
          totalReceived={data.totalReceived}
        />
        <PeopleServedSummary counties={PEOPLE_SERVED_BY_COUNTY} />
      </section>

      <section className="panel">
        <div className="panel__head">
          <h2 className="panel__title">Programs</h2>
          <Link className="panel__link" to="/grants">
            All Programs
          </Link>
        </div>
        {programs.isLoading ? <StateMessage title="Loading programs…" /> : null}
        {programs.error ? <ApiErrorMessage error={programs.error} /> : null}
        {programs.data ? <ProgramFundingList programs={programs.data.items} /> : null}
      </section>
    </div>
  );
}
