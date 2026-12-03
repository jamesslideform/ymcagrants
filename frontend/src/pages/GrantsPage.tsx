import { Link, useSearchParams } from "react-router-dom";

import { api } from "../api/client";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { formatMoney, formatNumber } from "../format";
import { useApiResource } from "../hooks/useApiResource";
import type { Grant, ListResponse, Outcome } from "../types";

/** People served per program, summed from the outcomes recorded against it. */
function totalServedByProgram(outcomes: readonly Outcome[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const outcome of outcomes) {
    totals.set(
      outcome.grantId,
      (totals.get(outcome.grantId) ?? 0) + (outcome.peopleServed ?? 0),
    );
  }
  return totals;
}

/**
 * Every program, searchable by name or funder. The search lives in the URL so
 * a filtered view can be bookmarked or pasted into a message.
 */
export function GrantsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query: string = searchParams.get("q") ?? "";

  const { data, error, isLoading } = useApiResource<ListResponse<Grant>>(
    () => api.listGrants({ q: query === "" ? undefined : query }),
    [query],
  );
  // Loaded once: the search narrows programs, not what each has served.
  const outcomes = useApiResource<ListResponse<Outcome>>(() => api.listOutcomes());
  const totalServed: Map<string, number> = totalServedByProgram(outcomes.data?.items ?? []);

  function setParam(key: string, value: string): void {
    const next = new URLSearchParams(searchParams);
    if (value === "") {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-head__title">Programs</h1>
        </div>
        <div className="page-head__actions">
          <Link className="button button--primary" to="/grants/new">
            Add Program
          </Link>
        </div>
      </div>

      <div className="toolbar">
        <input
          type="search"
          className="field__input field__input--search"
          placeholder="Search name or funder…"
          aria-label="Search programs"
          value={query}
          onChange={(event) => setParam("q", event.target.value)}
        />
      </div>

      {isLoading ? <StateMessage title="Loading programs…" /> : null}
      {error ? <ApiErrorMessage error={error} /> : null}

      {data && data.items.length === 0 ? (
        <StateMessage title="No programs match">
          <p>Clear the search, or add the first program.</p>
        </StateMessage>
      ) : null}

      {data && data.items.length > 0 ? (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Program</th>
              <th scope="col">Amount Requested</th>
              <th scope="col">Amount Received</th>
              <th scope="col">Total Served</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((grant) => (
              <tr key={grant.grantId}>
                <td>
                  <Link to={`/grants/${grant.grantId}`} className="table__primary">
                    {grant.name}
                  </Link>
                  {grant.funder ? (
                    <span className="table__secondary">Supported by {grant.funder}</span>
                  ) : null}
                </td>
                <td>{formatMoney(grant.amountRequested)}</td>
                <td>{formatMoney(grant.amountReceived)}</td>
                <td>
                  {outcomes.data
                    ? formatNumber(totalServed.get(grant.grantId) ?? 0)
                    : outcomes.error
                      ? "—"
                      : "…"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}
