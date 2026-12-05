import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ApiError, api } from "../api/client";
import { ProgramForm } from "../components/ProgramForm";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { useApiResource } from "../hooks/useApiResource";
import type { ProgramWithOutcomes } from "../types";

/**
 * Edit a program with the same form used to create one, filled in with its
 * current values. Saving returns to the program's page.
 *
 * Deleting is here too, but only for a program with no outcomes: otherwise the
 * button is disabled and says why on hover. A delete is confirmed first, then
 * everything on the page is locked until it finishes, and it returns to the
 * Programs page.
 */

const HAS_OUTCOMES_HINT = "A program must have no outcomes to be deleted.";
export function EditProgramPage() {
  // The route says /grants/:grantId; the id is a v2 programId.
  const { grantId } = useParams<{ grantId: string }>();
  const navigate = useNavigate();
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<ApiError | null>(null);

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
  const program: ProgramWithOutcomes = data;
  const hasOutcomes: boolean = program.outcomes.length > 0;

  async function handleDelete(): Promise<void> {
    if (hasOutcomes || !window.confirm("Delete this program? This can't be undone.")) {
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteProgram(program.programId);
      navigate("/grants");
    } catch (caught) {
      setDeleteError(
        caught instanceof ApiError
          ? caught
          : new ApiError(0, "unknown_error", String(caught)),
      );
      setIsDeleting(false);
    }
  }

  return (
    <div className="stack stack--narrow">
      {/* Breadcrumb on the left; while deleting, a status on the right. */}
      <div className="edit-head__row">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link to="/grants">Programs</Link>
          <span aria-hidden="true"> / </span>
          <Link to={programPath}>{data.name}</Link>
          <span aria-hidden="true"> / </span>
          <span>Edit</span>
        </nav>
        <span className="edit-head__status" role="status">
          {isDeleting ? "Deleting program…" : ""}
        </span>
      </div>

      <div>
        <h1 className="page-head__title">Edit program</h1>
        {/* The subtitle on the left; Delete on the same line, at the right edge. */}
        <div className="edit-head__row edit-head__row--subtitle">
          <p className="page-head__subtitle">All fields are required.</p>
          {/*
            A disabled button can't show its own tooltip in every browser, so the
            hint sits on a wrapper around it.
          */}
          <span
            className="disabled-hint"
            title={hasOutcomes ? HAS_OUTCOMES_HINT : undefined}
          >
            <button
              type="button"
              className="button button--danger"
              onClick={handleDelete}
              disabled={hasOutcomes || isDeleting}
              aria-describedby={hasOutcomes ? "delete-program-hint" : undefined}
            >
              Delete program
            </button>
          </span>
          {hasOutcomes ? (
            <span id="delete-program-hint" className="visually-hidden">
              {HAS_OUTCOMES_HINT}
            </span>
          ) : null}
        </div>
        {deleteError ? <ApiErrorMessage error={deleteError} /> : null}
      </div>

      <section className="panel">
        <ProgramForm
          initial={{
            name: data.name,
            funder: data.funder,
            startDate: data.startDate,
            endDate: data.endDate,
            amountRequested: data.amountRequested,
            amountReceived: data.amountReceived,
          }}
          submitLabel="Save changes"
          cancelTo={programPath}
          locked={isDeleting}
          onSave={async (program) => {
            await api.updateProgram(data.programId, program);
            navigate(programPath);
          }}
        />
      </section>
    </div>
  );
}
