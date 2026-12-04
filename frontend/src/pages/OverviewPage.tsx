import { Link } from "react-router-dom";

import { api } from "../api/client";
import { FundingSummary } from "../components/FundingSummary";
import { PeopleServedSummary } from "../components/PeopleServedSummary";
import { ProgramFundingList } from "../components/ProgramFundingList";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { useApiResource } from "../hooks/useApiResource";
import { peopleServedByCounty } from "../outcome-totals";
import type { DecimalString, ListResponse, Program, ProgramOutcome } from "../types";

/** Adds money in whole cents, so totals don't pick up floating-point drift. */
function sumMoney(values: readonly DecimalString[]): DecimalString {
  const cents: number = values.reduce((sum, value) => sum + Math.round(Number(value) * 100), 0);
  return (cents / 100).toFixed(2);
}

/**
 * Kelly's landing page: where the money is, who it reached, and how far each
 * program is toward the funding it asked for.
 */
export function OverviewPage() {
  // Every program from the v2 API, newest first. The funding totals and the
  // Programs bars are both worked out from this one list.
  const { data, error, isLoading } = useApiResource<ListResponse<Program>>(() =>
    api.listPrograms(),
  );
  // Every outcome, added up by county for the People Served pie.
  const outcomes = useApiResource<ListResponse<ProgramOutcome>>(() =>
    api.listProgramOutcomes(),
  );

  if (isLoading || outcomes.isLoading) {
    return <StateMessage title="Loading the overview…" />;
  }
  const loadError = error ?? outcomes.error;
  if (loadError) {
    return <ApiErrorMessage error={loadError} />;
  }
  if (!data || !outcomes.data) {
    return <StateMessage title="No data yet" />;
  }

  const programs: readonly Program[] = data.items;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-head__title">Overview</h1>
          <p className="page-head__subtitle">
            {programs.length} {programs.length === 1 ? "program" : "programs"} tracked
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
          totalRequested={sumMoney(programs.map((program) => program.amountRequested))}
          totalReceived={sumMoney(programs.map((program) => program.amountReceived))}
        />
        <PeopleServedSummary counties={peopleServedByCounty(outcomes.data.items)} />
      </section>

      <section className="panel">
        <div className="panel__head">
          <h2 className="panel__title">Programs</h2>
          <Link className="panel__link" to="/grants">
            All Programs
          </Link>
        </div>
        <ProgramFundingList programs={programs} />
      </section>
    </div>
  );
}
