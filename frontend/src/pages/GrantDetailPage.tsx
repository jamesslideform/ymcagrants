import { Link, useParams } from "react-router-dom";

import { api } from "../api/client";
import { FundingSummary } from "../components/FundingSummary";
import { OutcomeTable } from "../components/OutcomeTable";
import { PeopleServedSummary } from "../components/PeopleServedSummary";
import { ProgramScheduleSummary } from "../components/ProgramScheduleSummary";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { useApiResource } from "../hooks/useApiResource";
import { peopleServedByCounty, toOutcomeRows } from "../outcome-totals";
import type { ProgramWithOutcomes } from "../types";

/** One program: its funding, reach, and schedule, and every outcome recorded against it. */
export function GrantDetailPage() {
  const { grantId } = useParams<{ grantId: string }>();

  // The route still says /grants/:grantId; the id is a v2 programId.
  const { data, error, isLoading } = useApiResource<ProgramWithOutcomes>(
    () => api.getProgram(grantId ?? ""),
    [grantId],
  );

  if (isLoading) {
    return <StateMessage title="Loading grant…" />;
  }
  if (error) {
    return error.isNotFound ? (
      <StateMessage title="No such grant" tone="warning">
        <p>
          Nothing is stored under <code>{grantId}</code>.{" "}
          <Link to="/grants">Back to all grants</Link>.
        </p>
      </StateMessage>
    ) : (
      <ApiErrorMessage error={error} />
    );
  }
  if (!data) {
    return <StateMessage title="No grant data" />;
  }

  return (
    <div className="stack">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/grants">Programs</Link>
        <span aria-hidden="true"> / </span>
        {/* The program name here opens the program's edit form. */}
        <Link to={`/grants/${data.programId}/edit`} title="Edit this program">
          {data.name}
        </Link>
      </nav>

      <div className="page-head">
        <div>
          <h1 className="page-head__title">{data.name}</h1>
          <p className="page-head__subtitle">
            Supported by {data.funder}
          </p>
        </div>
        <div className="page-head__actions">
          <Link
            className="button button--primary"
            to={`/grants/${data.programId}/outcomes/new`}
          >
            Record outcome
          </Link>
        </div>
      </div>

      {/* Funding, people served, and schedule, side by side. */}
      <section className="detail-charts">
        <FundingSummary
          totalRequested={data.amountRequested}
          totalReceived={data.amountReceived}
        />
        <PeopleServedSummary counties={peopleServedByCounty(data.outcomes)} />
        <ProgramScheduleSummary startDate={data.startDate} lengthMonths={data.durationMonths} />
      </section>

      <OutcomeTable
        outcomes={toOutcomeRows(data.outcomes).map((row, index) => ({
          ...row,
          href: `/outcomes/${data.outcomes[index].outcomeId}`,
        }))}
      />
    </div>
  );
}
