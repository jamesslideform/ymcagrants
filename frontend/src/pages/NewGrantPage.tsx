import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ApiError, api } from "../api/client";
import { Field } from "../components/Field";
import { ApiErrorMessage } from "../components/StateMessage";
import type { Grant, GrantInput } from "../types";

interface GrantFormState {
  name: string;
  funder: string;
  startDate: string;
  lengthMonths: string;
  amountRequested: string;
  amountReceived: string;
}

const EMPTY_FORM: GrantFormState = {
  name: "",
  funder: "",
  startDate: "",
  lengthMonths: "",
  amountRequested: "",
  amountReceived: "",
};

/** A blank input means "not known yet", which is a legal partial record. */
function optionalText(value: string): string | null {
  const trimmed: string = value.trim();
  return trimmed === "" ? null : trimmed;
}

function optionalNumber(value: string): number | null {
  const trimmed: string = value.trim();
  if (trimmed === "") {
    return null;
  }
  const parsed: number = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/*
 * Placeholders for fields the form no longer asks for. The backend and the
 * overview still use them, so the form fills them in. Temporary until the form
 * is redesigned.
 */

/** Status for every new program; it counts toward the overview's active totals. */
const DEFAULT_STATUS = "active";

/** "YYYY-MM-DD" on the local calendar, so an evening entry isn't dated tomorrow. */
function toLocalIsoDate(date: Date): string {
  const month: string = String(date.getMonth() + 1).padStart(2, "0");
  const day: string = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Report due date: six months from today. The day is clamped to the end of the
 * target month, so Aug 31 becomes Feb 28/29 rather than Mar 3.
 */
function reportDueDatePlaceholder(today: Date = new Date()): string {
  const targetMonth: number = today.getMonth() + 6;
  const lastDayOfTarget: number = new Date(today.getFullYear(), targetMonth + 1, 0).getDate();
  return toLocalIsoDate(
    new Date(today.getFullYear(), targetMonth, Math.min(today.getDate(), lastDayOfTarget)),
  );
}

function toGrantInput(form: GrantFormState): GrantInput {
  return {
    name: form.name.trim(),
    funder: form.funder.trim(),
    status: DEFAULT_STATUS,
    submissionDate: toLocalIsoDate(new Date()),
    startDate: optionalText(form.startDate),
    lengthMonths: optionalNumber(form.lengthMonths),
    dueDate: reportDueDatePlaceholder(),
    amountRequested: optionalText(form.amountRequested),
    amountReceived: optionalText(form.amountReceived),
  };
}

/** Add a grant, then land on its detail page. */
export function NewGrantPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<GrantFormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<ApiError | null>(null);

  function handleChange(name: string, value: string): void {
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setIsSaving(true);
    setSaveError(null);

    try {
      const created: Grant = await api.createGrant(toGrantInput(form));
      navigate(`/grants/${created.grantId}`);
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
        <Link to="/grants">Grants</Link>
        <span aria-hidden="true"> / </span>
        <span>New grant</span>
      </nav>

      <div className="page-head">
        <div>
          <h1 className="page-head__title">New Program</h1>
          <p className="page-head__subtitle">
            Only the name, funder, and status are required — fill in the rest as it
            arrives.
          </p>
        </div>
      </div>

      <section className="panel">
        <form onSubmit={handleSubmit}>
          <div className="field-grid field-grid--single">
            <Field
              label="Program Name"
              name="name"
              value={form.name}
              onChange={handleChange}
              required
              placeholder="Youth Development 2026"
            />
            <Field
              label="Funder"
              name="funder"
              value={form.funder}
              onChange={handleChange}
              required
              placeholder="United Way of Greater Knoxville"
            />
            <Field
              label="Start Date"
              name="startDate"
              type="date"
              value={form.startDate}
              onChange={handleChange}
            />
            <Field
              label="Program Duration"
              name="lengthMonths"
              type="number"
              value={form.lengthMonths}
              onChange={handleChange}
              placeholder="12"
              hint="Months"
            />
            <Field
              label="Amount Requested"
              name="amountRequested"
              value={form.amountRequested}
              onChange={handleChange}
              placeholder="50000.00"
            />
            <Field
              label="Amount Received"
              name="amountReceived"
              value={form.amountReceived}
              onChange={handleChange}
              placeholder="48000.00"
              hint="Leave blank until the award lands"
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="button button--primary" disabled={isSaving}>
              {isSaving ? "Saving…" : "Save Program"}
            </button>
            <Link className="button" to="/grants">
              Cancel
            </Link>
          </div>
        </form>

        {saveError ? <ApiErrorMessage error={saveError} /> : null}
      </section>
    </div>
  );
}
