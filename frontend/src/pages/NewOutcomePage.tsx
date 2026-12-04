import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ApiError, api } from "../api/client";
import { Field, SelectField, TextAreaField } from "../components/Field";
import { ApiErrorMessage, StateMessage } from "../components/StateMessage";
import { formatNumber } from "../format";
import { EAST_TENNESSEE } from "../geo/east-tennessee";
import { useApiResource } from "../hooks/useApiResource";
import type { Grant, ListResponse, OutcomeInput, PeopleServedByCounty } from "../types";

/*
 * What the current backend can store, and what it can't yet.
 *
 * The backend keeps one outcome with one people-served count and requires a
 * zip code; it has no county breakdown or goal. Until the new backend lands,
 * the form saves the sum of the county entries, sends a fixed zip code, and
 * keeps the county breakdown and goal on screen only.
 */

/** Sent with every outcome so the backend's zip-code check passes. */
const DEFAULT_ZIP_CODE = "37902";

const COUNTY_OPTIONS = EAST_TENNESSEE.map((county) => ({ value: county, label: county }));

interface OutcomeFormState {
  grantId: string;
  initiative: string;
  county: string;
  peopleServed: string;
  descriptionOfFunding: string;
  goal: string;
  result: string;
}

/** A positive whole number, typed as text: "412" yes; "4.5", "-3", "0" no. */
function parseWholeNumber(value: string): number | null {
  const trimmed: string = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const parsed: number = Number(trimmed);
  return parsed > 0 && Number.isSafeInteger(parsed) ? parsed : null;
}

/** Adding a county that's already listed adds to its existing line. */
function addEntry(
  entries: readonly PeopleServedByCounty[],
  county: string,
  peopleServed: number,
): PeopleServedByCounty[] {
  const existing = entries.find((entry) => entry.county === county);
  if (!existing) {
    return [...entries, { county, peopleServed }];
  }
  return entries.map((entry) =>
    entry.county === county
      ? { county, peopleServed: entry.peopleServed + peopleServed }
      : entry,
  );
}

/**
 * Record an outcome. Reached either standalone or from a program, in which
 * case the program is already chosen.
 */
export function NewOutcomePage() {
  const { grantId } = useParams<{ grantId: string }>();
  const navigate = useNavigate();

  const grants = useApiResource<ListResponse<Grant>>(() => api.listGrants(), []);

  const [form, setForm] = useState<OutcomeFormState>({
    grantId: grantId ?? "",
    initiative: "",
    county: "",
    peopleServed: "",
    descriptionOfFunding: "",
    goal: "",
    result: "",
  });
  const [entries, setEntries] = useState<PeopleServedByCounty[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<ApiError | null>(null);

  const isGrantFixed: boolean = grantId !== undefined;
  const grantOptions = (grants.data?.items ?? []).map((grant) => ({
    value: grant.grantId,
    label: `${grant.name} · ${grant.funder}`,
  }));

  const pendingCount: number | null = parseWholeNumber(form.peopleServed);
  const canAddCounty: boolean = form.county !== "" && pendingCount !== null;
  const totalServed: number = entries.reduce((sum, entry) => sum + entry.peopleServed, 0);

  // Every field has to be filled before an outcome can be saved.
  const canSave: boolean =
    form.grantId !== "" &&
    form.initiative.trim() !== "" &&
    entries.length > 0 &&
    form.descriptionOfFunding.trim() !== "" &&
    form.goal.trim() !== "" &&
    form.result.trim() !== "";

  function handleChange(name: string, value: string): void {
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  function handleAddCounty(): void {
    if (!canAddCounty || pendingCount === null) {
      return;
    }
    setEntries((previous) => addEntry(previous, form.county, pendingCount));
    setForm((previous) => ({ ...previous, county: "", peopleServed: "" }));
  }

  function handleRemoveCounty(county: string): void {
    setEntries((previous) => previous.filter((entry) => entry.county !== county));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!canSave) {
      return;
    }
    setIsSaving(true);
    setSaveError(null);

    const outcome: OutcomeInput = {
      grantId: form.grantId,
      zipCode: DEFAULT_ZIP_CODE,
      peopleServed: totalServed,
      descriptionOfFunding: form.descriptionOfFunding.trim(),
      result: form.result.trim(),
    };

    try {
      await api.createOutcome(outcome);
      navigate(`/grants/${form.grantId}`);
    } catch (caught) {
      setSaveError(
        caught instanceof ApiError
          ? caught
          : new ApiError(0, "unknown_error", String(caught)),
      );
      setIsSaving(false);
    }
  }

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
        {grants.error ? <ApiErrorMessage error={grants.error} /> : null}
        {grants.isLoading ? <StateMessage title="Loading programs…" /> : null}

        <form onSubmit={handleSubmit}>
          <div className="field-grid outcome-form__row">
            <SelectField
              label="Program"
              name="grantId"
              value={form.grantId}
              options={grantOptions}
              onChange={handleChange}
              required
              placeholder="Select a program…"
              hint={isGrantFixed ? "Pre-filled from the program you came from" : undefined}
            />
            <Field
              label="Initiative"
              name="initiative"
              value={form.initiative}
              onChange={handleChange}
              required
              placeholder="Financial Assistance"
            />
          </div>

          <div className="field-grid outcome-form__row">
            <SelectField
              label="County"
              name="county"
              value={form.county}
              options={COUNTY_OPTIONS}
              onChange={handleChange}
              placeholder="Select a county…"
            />
            <Field
              label="People served"
              name="peopleServed"
              type="number"
              value={form.peopleServed}
              onChange={handleChange}
              placeholder="412"
              hint="Whole numbers only"
            />
          </div>

          <div className="outcome-form__add">
            <button
              type="button"
              className="button"
              disabled={!canAddCounty}
              onClick={handleAddCounty}
            >
              Add county and People Served
            </button>
          </div>

          {entries.length > 0 ? (
            <div className="outcome-form__entries">
              <h2 className="panel__title">County Entries</h2>
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">County</th>
                    <th scope="col">People served</th>
                    <th scope="col">
                      <span className="visually-hidden">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry.county}>
                      <td>{entry.county}</td>
                      <td>{formatNumber(entry.peopleServed)}</td>
                      <td className="outcome-form__remove-cell">
                        <button
                          type="button"
                          className="link-button"
                          onClick={() => handleRemoveCounty(entry.county)}
                          aria-label={`Remove ${entry.county}`}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Total</th>
                    <td>{formatNumber(totalServed)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : null}

          <div className="field-grid field-grid--full outcome-form__details">
            <TextAreaField
              label="Description of funding"
              name="descriptionOfFunding"
              value={form.descriptionOfFunding}
              onChange={handleChange}
              required
              placeholder="After-school programming at the downtown branch"
            />
            <TextAreaField
              label="Goal"
              name="goal"
              value={form.goal}
              onChange={handleChange}
              required
              rows={2}
              placeholder="Serve 350 youth by the third quarter"
            />
            <TextAreaField
              label="Result"
              name="result"
              value={form.result}
              onChange={handleChange}
              required
              placeholder="Met the target of 350 by the third quarter"
            />
          </div>

          <div className="form-actions">
            <button
              type="submit"
              className="button button--primary"
              disabled={!canSave || isSaving}
            >
              {isSaving ? "Saving…" : "Save outcome"}
            </button>
            <Link className="button" to={isGrantFixed ? `/grants/${grantId}` : "/outcomes"}>
              Cancel
            </Link>
          </div>
        </form>

        {saveError ? <ApiErrorMessage error={saveError} /> : null}
      </section>
    </div>
  );
}
