import { Link, useParams } from "react-router-dom";

import { api } from "../api/client";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { useApiResource } from "../hooks/useApiResource";
import type { ListResponse, ProgramOutcome } from "../types";

/**
 * One outcome in detail. There's no single-outcome endpoint, so this loads the
 * outcome list and picks out the one in the URL — fine at demo size.
 */
export function OutcomeDetailPage() {
  const { outcomeId } = useParams<{ outcomeId: string }>();

  const { data, error, isLoading } = useApiResource<ListResponse<ProgramOutcome>>(
    () => api.listProgramOutcomes(),
    [outcomeId],
  );

  if (isLoading) {
    return <StateMessage title="Loading outcome…" />;
  }
  if (error) {
    return <ApiErrorMessage error={error} />;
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

  return (
    <div className="stack">
      {/* Breadcrumb and title on the left; the logo beside them, level with the breadcrumb. */}
      <div className="outcome-detail__header">
        <div className="outcome-detail__heading">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link to="/outcomes">Outcomes</Link>
            <span aria-hidden="true"> / </span>
            <span>{outcome.initiative}</span>
          </nav>
          <h1 className="page-head__title">{outcome.initiative}</h1>
        </div>
        <img
          className="outcome-detail__logo"
          src={outcome.logoUrl}
          alt={`${outcome.initiative} logo`}
        />
      </div>
    </div>
  );
}
