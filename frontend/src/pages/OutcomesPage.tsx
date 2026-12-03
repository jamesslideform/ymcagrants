import { Link } from "react-router-dom";

import { api } from "../api/client";
import { CountyMap } from "../components/CountyMap";
import { formatNumber } from "../format";
import { useApiResource } from "../hooks/useApiResource";
import { PEOPLE_SERVED_BY_COUNTY } from "../placeholders/people-served-by-county";
import type { ListResponse, OutcomesByZip } from "../types";

/** People served across East Tennessee, by county, on a map. */
export function OutcomesPage() {
  const byZip = useApiResource<ListResponse<OutcomesByZip>>(
    () => api.getOutcomesByZip(),
    [],
  );
  const totalPeopleServed: number = (byZip.data?.items ?? []).reduce(
    (sum, row) => sum + (row.peopleServed ?? 0),
    0,
  );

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
    </div>
  );
}
