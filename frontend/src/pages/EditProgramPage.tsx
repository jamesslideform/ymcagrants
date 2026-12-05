import { Link, useParams } from "react-router-dom";

import { api } from "../api/client";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { useApiResource } from "../hooks/useApiResource";
import type { ProgramWithOutcomes } from "../types";

/** Edit a program. The form comes next; this loads the program it will edit. */
export function EditProgramPage() {
  // The route says /grants/:grantId; the id is a v2 programId.
  const { grantId } = useParams<{ grantId: string }>();

  const { data, error, isLoading } = useApiResource<ProgramWithOutcomes>(
    () => api.getProgram(grantId ?? ""),
    [grantId],
  );

  if (isLoading) {
    return <StateMessage title="Loading program…" />;
  }
  if (error) {
    return error.isNotFound ? (
      <StateMessage title="No such program" tone="warning">
        <p>
          Nothing is stored under <code>{grantId}</code>.{" "}
          <Link to="/grants">Back to all programs</Link>.
        </p>
      </StateMessage>
    ) : (
      <ApiErrorMessage error={error} />
    );
  }
  if (!data) {
    return <StateMessage title="No program data" />;
  }

  const programPath = `/grants/${data.programId}`;

  return (
    <div className="stack stack--narrow">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/grants">Programs</Link>
        <span aria-hidden="true"> / </span>
        <Link to={programPath}>{data.name}</Link>
        <span aria-hidden="true"> / </span>
        <span>Edit</span>
      </nav>

      <div className="page-head">
        <div>
          <h1 className="page-head__title">Edit program</h1>
        </div>
      </div>
    </div>
  );
}
