import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ApiError, api } from "../api/client";
import { OutcomeForm } from "../components/OutcomeForm";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { useApiResource } from "../hooks/useApiResource";
import type { ListResponse, Program, ProgramOutcome } from "../types";

/**
 * Edit an outcome with the same form used to record one, filled in with its
 * current values. Picking a different program moves the outcome to it; the
 * logo is kept unless it's changed or removed. Saving returns to the outcome's
 * page.
 *
 * Deleting is here too: confirmed first, then everything on the page is locked
 * until it finishes, and it returns to the Outcomes page.
 */
export function EditOutcomePage() {
  const { outcomeId } = useParams<{ outcomeId: string }>();
  const navigate = useNavigate();

  // No single-outcome endpoint: pick it out of the list, as the detail page does.
  const outcomes = useApiResource<ListResponse<ProgramOutcome>>(
    () => api.listProgramOutcomes(),
    [outcomeId],
  );
  const programs = useApiResource<ListResponse<Program>>(() => api.listPrograms(), []);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<ApiError | null>(null);

  if (outcomes.isLoading || programs.isLoading) {
    return <StateMessage title="Loading outcome…" />;
  }
  const loadError = outcomes.error ?? programs.error;
  if (loadError) {
    return <ApiErrorMessage error={loadError} />;
  }

  const outcome: ProgramOutcome | undefined = outcomes.data?.items.find(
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

  const programOptions = (programs.data?.items ?? []).map((program) => ({
    value: program.programId,
    label: program.name,
  }));
  const outcomePath = `/outcomes/${outcome.outcomeId}`;
  const found: ProgramOutcome = outcome;

  async function handleDelete(): Promise<void> {
    if (!window.confirm("Delete this outcome? This can't be undone.")) {
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteProgramOutcome(found.outcomeId, found.programId);
      navigate("/outcomes");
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
          <Link to="/outcomes">Outcomes</Link>
          <span aria-hidden="true"> / </span>
          <Link to={outcomePath}>{outcome.initiative}</Link>
          <span aria-hidden="true"> / </span>
          <span>Edit</span>
        </nav>
        <span className="edit-head__status" role="status">
          {isDeleting ? "Deleting outcome…" : ""}
        </span>
      </div>

      <div>
        <h1 className="page-head__title">Edit outcome</h1>
        {/* The subtitle on the left; Delete on the same line, at the right edge. */}
        <div className="edit-head__row edit-head__row--subtitle">
          <p className="page-head__subtitle">
            Counts and categories only — never a client&apos;s name or case detail.
          </p>
          <button
            type="button"
            className="button button--danger"
            onClick={handleDelete}
            disabled={isDeleting}
          >
            Delete outcome
          </button>
        </div>
        {deleteError ? <ApiErrorMessage error={deleteError} /> : null}
      </div>

      <section className="panel">
        <OutcomeForm
          initial={{
            programId: outcome.programId,
            initiative: outcome.initiative,
            countyEntries: outcome.countyEntries,
            description: outcome.description,
            goal: outcome.goal,
            result: outcome.result,
          }}
          programOptions={programOptions}
          currentLogoUrl={outcome.logoUrl}
          submitLabel="Save changes"
          cancelTo={outcomePath}
          locked={isDeleting}
          onSave={async (changes) => {
            // Sends the program it's under now, so a new choice moves it.
            await api.updateProgramOutcome(outcome.outcomeId, changes, outcome.programId);
            navigate(outcomePath);
          }}
        />
      </section>
    </div>
  );
}
