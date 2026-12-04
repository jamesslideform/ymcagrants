import { Link, useSearchParams } from "react-router-dom";

import { api } from "../api/client";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { formatMoney, formatNumber } from "../format";
import { useApiResource } from "../hooks/useApiResource";
import { peopleServedByProgram } from "../outcome-totals";
import type { ListResponse, Program, ProgramOutcome } from "../types";

/**
 * Every program, searchable by name or funder. The search lives in the URL so
 * a filtered view can be bookmarked or pasted into a message.
 */
export function GrantsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query: string = searchParams.get("q") ?? "";

  const { data, error, isLoading } = useApiResource<ListResponse<Program>>(
    () => api.listPrograms({ q: query === "" ? undefined : query }),
    [query],
  );
  // Loaded once: the search narrows programs, not what each has served.
  const outcomes = useApiResource<ListResponse<ProgramOutcome>>(() =>
    api.listProgramOutcomes(),
  );
  const totalServed: Map<string, number> = peopleServedByProgram(outcomes.data?.items ?? []);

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
            {data.items.map((program) => (
              <tr key={program.programId}>
                <td>
                  <Link to={`/grants/${program.programId}`} className="table__primary">
                    {program.name}
                  </Link>
                  <span className="table__secondary">Supported by {program.funder}</span>
                </td>
                <td>{formatMoney(program.amountRequested)}</td>
                <td>{formatMoney(program.amountReceived)}</td>
                <td>
                  {outcomes.data
                    ? formatNumber(totalServed.get(program.programId) ?? 0)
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
