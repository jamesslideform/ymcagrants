import { Link, useNavigate, useParams } from "react-router-dom";

import { api } from "../api/client";
import { ProgramForm } from "../components/ProgramForm";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { useApiResource } from "../hooks/useApiResource";
import type { ProgramWithOutcomes } from "../types";

/**
 * Edit a program with the same form used to create one, filled in with its
 * current values. Saving returns to the program's page.
 */
export function EditProgramPage() {
  // The route says /grants/:grantId; the id is a v2 programId.
  const { grantId } = useParams<{ grantId: string }>();
  const navigate = useNavigate();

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
          <p className="page-head__subtitle">All fields are required.</p>
        </div>
      </div>

      <section className="panel">
        <ProgramForm
          initial={{
            name: data.name,
            funder: data.funder,
            startDate: data.startDate,
            durationMonths: data.durationMonths,
            amountRequested: data.amountRequested,
            amountReceived: data.amountReceived,
          }}
          submitLabel="Save changes"
          cancelTo={programPath}
          onSave={async (program) => {
            await api.updateProgram(data.programId, program);
            navigate(programPath);
          }}
        />
      </section>
    </div>
  );
}
