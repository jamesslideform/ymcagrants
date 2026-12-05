import { Link, useNavigate, useParams } from "react-router-dom";

import { api } from "../api/client";
import { OutcomeForm } from "../components/OutcomeForm";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { useApiResource } from "../hooks/useApiResource";
import type { ListResponse, Program } from "../types";

/**
 * Record an outcome. Reached either standalone or from a program, in which
 * case the program is already chosen.
 */
export function NewOutcomePage() {
  const { grantId } = useParams<{ grantId: string }>();
  const navigate = useNavigate();

  const programs = useApiResource<ListResponse<Program>>(() => api.listPrograms(), []);

  const isGrantFixed: boolean = grantId !== undefined;
  const programOptions = (programs.data?.items ?? []).map((program) => ({
    value: program.programId,
    label: program.name,
  }));

  return (
    <div className="stack stack--narrow">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        {isGrantFixed ? (
          <>
            <Link to={`/grants/${grantId}`}>Program</Link>
            <span aria-hidden="true"> / </span>
          </>
        ) : (
          <>
            <Link to="/outcomes">Outcomes</Link>
            <span aria-hidden="true"> / </span>
          </>
        )}
        <span>Record outcome</span>
      </nav>

      <div className="page-head">
        <div>
          <h1 className="page-head__title">Record an outcome</h1>
          <p className="page-head__subtitle">
            Counts and categories only — never a client&apos;s name or case detail.
          </p>
        </div>
      </div>

      <section className="panel">
        {programs.error ? <ApiErrorMessage error={programs.error} /> : null}
        {programs.isLoading ? <StateMessage title="Loading programs…" /> : null}

        <OutcomeForm
          initial={{
            // The route says /grants/:grantId; the id is a v2 programId.
            programId: grantId ?? "",
            initiative: "",
            countyEntries: [],
            description: "",
            goal: "",
            result: "",
          }}
          programOptions={programOptions}
          programHint={isGrantFixed ? "Pre-filled from the program you came from" : undefined}
          submitLabel="Save outcome"
          cancelTo={isGrantFixed ? `/grants/${grantId}` : "/outcomes"}
          onSave={async (outcome) => {
            await api.createProgramOutcome(outcome);
            navigate(`/grants/${outcome.programId}`);
          }}
        />
      </section>
    </div>
  );
}
