import { Link, useParams } from "react-router-dom";

import { api } from "../api/client";
import { CountyMap } from "../components/CountyMap";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { formatNumber } from "../format";
import { useApiResource } from "../hooks/useApiResource";
import type { ListResponse, Program, ProgramOutcome } from "../types";

/**
 * One outcome in detail. There's no single-outcome endpoint, so this loads the
 * outcome and program lists and picks out the ones it needs — fine at demo size.
 */
export function OutcomeDetailPage() {
  const { outcomeId } = useParams<{ outcomeId: string }>();

  const { data, error, isLoading } = useApiResource<ListResponse<ProgramOutcome>>(
    () => api.listProgramOutcomes(),
    [outcomeId],
  );
  // For the name of the program this outcome belongs to.
  const programs = useApiResource<ListResponse<Program>>(() => api.listPrograms());

  if (isLoading || programs.isLoading) {
    return <StateMessage title="Loading outcome…" />;
  }
  const loadError = error ?? programs.error;
  if (loadError) {
    return <ApiErrorMessage error={loadError} />;
  }

  const outcome: ProgramOutcome | undefined = data?.items.find(
    (item) => item.outcomeId === outcomeId,
  );
  if (!outcome) {
    return (
      <StateMessage title="No such outcome" tone="warning">
        <p>
          Nothing is stored under <code>{outcomeId}</code>.{" "}
          <Link to="/outcomes">Back to all outcomes</Link>.
        </p>
      </StateMessage>
    );
  }

  const program: Program | undefined = programs.data?.items.find(
    (item) => item.programId === outcome.programId,
  );

  return (
    <div className="stack">
      {/* Breadcrumb and title on the left; the logo beside them, level with the breadcrumb. */}
      <div className="outcome-detail__header">
        <div className="outcome-detail__heading">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link to="/outcomes">Outcomes</Link>
            <span aria-hidden="true"> / </span>
            {/* The initiative here opens the outcome's edit form. */}
            <Link to={`/outcomes/${outcome.outcomeId}/edit`} title="Edit this outcome">
              {outcome.initiative}
            </Link>
          </nav>
          <h1 className="page-head__title">{outcome.initiative}</h1>
          {program ? (
            <p className="page-head__subtitle">
              Initiative on behalf of{" "}
              <Link to={`/grants/${program.programId}`} className="outcome-detail__program-link">
                {program.name}
              </Link>
            </p>
          ) : null}
          <p className="page-head__subtitle">
            {formatNumber(outcome.peopleServed)} people served across{" "}
            {outcome.countyEntries.length}{" "}
            {outcome.countyEntries.length === 1 ? "county" : "counties"}
          </p>
        </div>
        <img
          className="outcome-detail__logo"
          src={outcome.logoUrl}
          alt={`${outcome.initiative} logo`}
        />
      </div>

      {/* The same map as the Outcomes page, shaded from this outcome's counties. */}
      <section className="panel">
        <CountyMap counties={outcome.countyEntries} />
      </section>

      {/* Description, goal, and result, one panel each. */}
      <OutcomeText title="Description" text={outcome.description} />
      <OutcomeText title="Goal" text={outcome.goal} />
      <OutcomeText title="Result" text={outcome.result} />
    </div>
  );
}

function OutcomeText({ title, text }: { title: string; text: string }) {
  return (
    <section className="panel">
      <h2 className="panel__title">{title}</h2>
      <p className="outcome-detail__text">{text}</p>
    </section>
  );
}
