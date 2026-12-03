import { Link, useSearchParams } from "react-router-dom";

import { api } from "../api/client";
import { CountyMap } from "../components/CountyMap";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { formatNumber } from "../format";
import { useApiResource } from "../hooks/useApiResource";
import { PEOPLE_SERVED_BY_COUNTY } from "../placeholders/people-served-by-county";
import type { ListResponse, Outcome, OutcomesByZip } from "../types";

/**
 * People served by county on a map, with the raw records underneath.
 *
 * Clicking a record's zip filters the list to that zip; the filter lives in the
 * URL so a filtered view can be shared, matching the programs list.
 */
export function OutcomesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedZip: string = searchParams.get("zip") ?? "";

  const byZip = useApiResource<ListResponse<OutcomesByZip>>(
    () => api.getOutcomesByZip(),
    [],
  );
  const outcomes = useApiResource<ListResponse<Outcome>>(
    () => api.listOutcomes(selectedZip === "" ? {} : { zipCode: selectedZip }),
    [selectedZip],
  );

  const totalPeopleServed: number = (byZip.data?.items ?? []).reduce(
    (sum, row) => sum + (row.peopleServed ?? 0),
    0,
  );

  /** Clicking the zip already selected clears the filter. */
  function toggleZip(zipCode: string): void {
    const next = new URLSearchParams(searchParams);
    if (selectedZip === zipCode) {
      next.delete("zip");
    } else {
      next.set("zip", zipCode);
    }
    setSearchParams(next, { replace: true });
  }

  function clearZip(): void {
    const next = new URLSearchParams(searchParams);
    next.delete("zip");
    setSearchParams(next, { replace: true });
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-head__title">Outcomes</h1>
          <p className="page-head__subtitle">
            {formatNumber(totalPeopleServed)} people served across{" "}
            {byZip.data?.items.length ?? 0} zip codes
          </p>
        </div>
        <div className="page-head__actions">
          <Link className="button button--primary" to="/outcomes/new">
            Record outcome
          </Link>
        </div>
      </div>

      {/* Placeholder counts until outcomes are recorded by county. */}
      <section className="panel">
        <CountyMap counties={PEOPLE_SERVED_BY_COUNTY} />
      </section>

      <section className="panel">
        <div className="panel__head">
          <h2 className="panel__title">
            All records
            {outcomes.data ? (
              <span className="muted muted--inline">
                {outcomes.data.total} shown
              </span>
            ) : null}
          </h2>
          {selectedZip !== "" ? (
            <button type="button" className="chip chip--selected" onClick={clearZip}>
              Zip {selectedZip} ✕
            </button>
          ) : null}
        </div>

        {outcomes.isLoading ? <StateMessage title="Loading outcomes…" /> : null}
        {outcomes.error ? <ApiErrorMessage error={outcomes.error} /> : null}

        {outcomes.data && outcomes.data.items.length === 0 ? (
          <StateMessage title={`No outcomes in ${selectedZip || "any zip"}`}>
            <p>
              {selectedZip === "" ? (
                "Record one and it shows up here."
              ) : (
                <button type="button" className="link-button" onClick={clearZip}>
                  Show every zip
                </button>
              )}
            </p>
          </StateMessage>
        ) : null}

        {outcomes.data && outcomes.data.items.length > 0 ? (
          <ul className="record-list">
            {outcomes.data.items.map((outcome) => (
              <li
                key={outcome.outcomeId}
                className="record-list__item record-list__item--block"
              >
                <div className="record-list__row">
                  <span className="record-list__title">
                    {formatNumber(outcome.peopleServed)} people served
                  </span>
                  <button
                    type="button"
                    className="pill pill--button"
                    aria-pressed={outcome.zipCode === selectedZip}
                    onClick={() => toggleZip(outcome.zipCode)}
                  >
                    {outcome.zipCode}
                  </button>
                  {outcome.socialStatus ? (
                    <span className="pill pill--quiet">{outcome.socialStatus}</span>
                  ) : null}
                  <Link className="record-list__link" to={`/grants/${outcome.grantId}`}>
                    View grant
                  </Link>
                </div>
                {outcome.result ? (
                  <p className="record-list__body">{outcome.result}</p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
