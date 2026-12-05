import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";

import { ApiError } from "../api/client";
import type { ProgramInput } from "../types";
import { Field } from "./Field";
import { ApiErrorMessage } from "./StateMessage";

interface ProgramFormState {
  name: string;
  funder: string;
  startDate: string;
  endDate: string;
  amountRequested: string;
  amountReceived: string;
}

/** An empty form, for a new program. */
export const EMPTY_PROGRAM: ProgramInput = {
  name: "",
  funder: "",
  startDate: "",
  endDate: "",
  amountRequested: "",
  amountReceived: "",
};

/**
 * Every field is required. The form only checks that nothing is blank; the
 * API checks the rest (real dates, the end after the start, money like
 * "50000.00") and its message is shown if something is off.
 */
function isComplete(form: ProgramFormState): boolean {
  return Object.values(form).every((value) => value.trim() !== "");
}

function toProgramInput(form: ProgramFormState): ProgramInput {
  return {
    name: form.name.trim(),
    funder: form.funder.trim(),
    startDate: form.startDate,
    endDate: form.endDate,
    amountRequested: form.amountRequested.trim(),
    amountReceived: form.amountReceived.trim(),
  };
}

/** A saved program as form text. */
function toFormState(program: ProgramInput): ProgramFormState {
  return {
    name: program.name,
    funder: program.funder,
    startDate: program.startDate,
    endDate: program.endDate,
    amountRequested: program.amountRequested,
    amountReceived: program.amountReceived,
  };
}

/**
 * The program form, shared by New and Edit so the two can't drift apart.
 * Starts from `initial`: empty for a new program, current values for an edit.
 */
export function ProgramForm({
  initial,
  submitLabel,
  cancelTo,
  onSave,
  locked = false,
}: {
  initial: ProgramInput;
  submitLabel: string;
  cancelTo: string;
  /** Saves the program; the page decides where to go afterwards. */
  onSave: (program: ProgramInput) => Promise<void>;
  /** Everything disabled — e.g. while the page deletes this program. */
  locked?: boolean;
}) {
  const [form, setForm] = useState<ProgramFormState>(() => toFormState(initial));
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
      await onSave(toProgramInput(form));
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
    <>
      <form onSubmit={handleSubmit}>
        {/* A disabled fieldset disables every field and button inside it at once. */}
        <fieldset className="form-fieldset" disabled={locked}>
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
              label="End Date"
              required
              name="endDate"
              type="date"
              value={form.endDate}
              onChange={handleChange}
              hint="After the start date"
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
            <button
              type="submit"
              className="button button--primary"
              disabled={!isComplete(form) || isSaving}
            >
              {isSaving ? "Saving…" : submitLabel}
            </button>
            {locked ? (
              <span className="button button--disabled" aria-disabled="true">
                Cancel
              </span>
            ) : (
              <Link className="button" to={cancelTo}>
                Cancel
              </Link>
            )}
          </div>
        </fieldset>
      </form>

      {saveError ? <ApiErrorMessage error={saveError} /> : null}
    </>
  );
}
