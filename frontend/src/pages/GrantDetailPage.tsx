import { Link, useParams } from "react-router-dom";

import { api } from "../api/client";
import { FundingSummary } from "../components/FundingSummary";
import { OutcomeTable } from "../components/OutcomeTable";
import { PeopleServedSummary } from "../components/PeopleServedSummary";
import { ProgramScheduleSummary } from "../components/ProgramScheduleSummary";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { useApiResource } from "../hooks/useApiResource";
import { OUTCOME_TYPES } from "../placeholders/outcome-types";
import { PEOPLE_SERVED_BY_COUNTY } from "../placeholders/people-served-by-county";
import type { OutcomeType, ProgramWithOutcomes } from "../types";

/** The outcome rows every program shows for now, in this order. */
const SAMPLE_OUTCOMES: readonly OutcomeType[] = [
  "Strengthening Families",
  "Strengthening Community",
  "Financial Assistance",
].map((name) => {
  const match = OUTCOME_TYPES.find((entry) => entry.type === name);
  if (!match) {
    throw new Error(`No placeholder outcome type named "${name}"`);
  }
  return match;
});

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
        <span>{data.name}</span>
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
        {/* Placeholder until outcomes are recorded by county. */}
        <PeopleServedSummary counties={PEOPLE_SERVED_BY_COUNTY} />
        <ProgramScheduleSummary startDate={data.startDate} lengthMonths={data.durationMonths} />
      </section>

      {/* Static sample rows until outcomes record their own type and goal. */}
      <OutcomeTable outcomes={SAMPLE_OUTCOMES} />
    </div>
  );
}
