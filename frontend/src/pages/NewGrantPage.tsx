import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ApiError, api } from "../api/client";
import { Field } from "../components/Field";
import { ApiErrorMessage } from "../components/StateMessage";
import type { Program, ProgramInput } from "../types";

interface ProgramFormState {
  name: string;
  funder: string;
  startDate: string;
  durationMonths: string;
  amountRequested: string;
  amountReceived: string;
}

const EMPTY_FORM: ProgramFormState = {
  name: "",
  funder: "",
  startDate: "",
  durationMonths: "",
  amountRequested: "",
  amountReceived: "",
};

/**
 * Every field is required. The form only checks that nothing is blank; the
 * API checks the formats (a real date, whole months, money like "50000.00")
 * and its message is shown if one is off.
 */
function isComplete(form: ProgramFormState): boolean {
  return Object.values(form).every((value) => value.trim() !== "");
}

function toProgramInput(form: ProgramFormState): ProgramInput {
  return {
    name: form.name.trim(),
    funder: form.funder.trim(),
    startDate: form.startDate,
    durationMonths: Number(form.durationMonths.trim()),
    amountRequested: form.amountRequested.trim(),
    amountReceived: form.amountReceived.trim(),
  };
}

/** Add a program through the v2 API, then land on its detail page. */
export function NewGrantPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<ProgramFormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<ApiError | null>(null);

  function handleChange(name: string, value: string): void {
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!isComplete(form)) {
      return;
    }
    setIsSaving(true);
    setSaveError(null);

    try {
      const created: Program = await api.createProgram(toProgramInput(form));
      navigate(`/grants/${created.programId}`);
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
        <Link to="/grants">Programs</Link>
        <span aria-hidden="true"> / </span>
        <span>New Program</span>
      </nav>

      <div className="page-head">
        <div>
          <h1 className="page-head__title">New Program</h1>
          <p className="page-head__subtitle">
            All fields are required.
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
              required
              name="startDate"
              type="date"
              value={form.startDate}
              onChange={handleChange}
            />
            <Field
              label="Program Duration"
              name="durationMonths"
              type="number"
              required
              value={form.durationMonths}
              onChange={handleChange}
              placeholder="12"
              hint="Months"
            />
            <Field
              label="Amount Requested"
              required
              name="amountRequested"
              value={form.amountRequested}
              onChange={handleChange}
              placeholder="50000.00"
            />
            <Field
              label="Amount Received"
              required
              name="amountReceived"
              value={form.amountReceived}
              onChange={handleChange}
              placeholder="48000.00"
              hint="Enter 0 until the award lands"
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="button button--primary" disabled={!isComplete(form) || isSaving}>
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
