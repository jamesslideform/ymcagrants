import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";

import { ApiError, api } from "../api/client";
import { formatNumber } from "../format";
import { EAST_TENNESSEE } from "../geo/east-tennessee";
import type { CountyEntry, ProgramOutcomeInput } from "../types";
import { Field, SelectField, TextAreaField } from "./Field";
import type { SelectOption } from "./Field";
import { InitiativeImagePicker } from "./InitiativeImagePicker";
import { ApiErrorMessage } from "./StateMessage";

/** The logo an outcome gets when it has none of its own. */
const DEFAULT_LOGO_URL = "/brand/ymca-mark-purple.svg";

const COUNTY_OPTIONS = EAST_TENNESSEE.map((county) => ({ value: county, label: county }));

/** What the form starts with: empty for a new outcome, current values for an edit. */
export interface OutcomeFormValues {
  programId: string;
  initiative: string;
  countyEntries: CountyEntry[];
  description: string;
  goal: string;
  result: string;
}

interface FormState {
  programId: string;
  initiative: string;
  county: string;
  peopleServed: string;
  descriptionOfFunding: string;
  goal: string;
  result: string;
}

/** The file as a base64 data: URL, the form the upload endpoint takes. */
function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the image."));
    reader.readAsDataURL(file);
  });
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
  entries: readonly CountyEntry[],
  county: string,
  peopleServed: number,
): CountyEntry[] {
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
 * The outcome form, shared by Record and Edit so the two can't drift apart.
 * Every field is required. An image picked here is uploaded only on save.
 *
 * Editing adds `currentLogoUrl`: the logo is kept unless the user changes it
 * (a new upload) or removes it (back to the default), and only then is a
 * logoUrl sent.
 */
export function OutcomeForm({
  initial,
  programOptions,
  programLocked = false,
  programHint,
  currentLogoUrl,
  submitLabel,
  cancelTo,
  onSave,
  locked = false,
}: {
  initial: OutcomeFormValues;
  programOptions: readonly SelectOption[];
  /** Shown but not changeable — editing can't move an outcome yet. */
  programLocked?: boolean;
  programHint?: string;
  /** Editing only: the outcome's saved logo. */
  currentLogoUrl?: string;
  submitLabel: string;
  cancelTo: string;
  /** Saves the outcome; the page decides where to go afterwards. */
  onSave: (outcome: ProgramOutcomeInput) => Promise<void>;
  /** Everything disabled — e.g. while the page deletes this outcome. */
  locked?: boolean;
}) {
  const [form, setForm] = useState<FormState>({
    programId: initial.programId,
    initiative: initial.initiative,
    county: "",
    peopleServed: "",
    descriptionOfFunding: initial.description,
    goal: initial.goal,
    result: initial.result,
  });
  const [entries, setEntries] = useState<CountyEntry[]>(initial.countyEntries);
  const [imageFile, setImageFile] = useState<File | null>(null);
  // Editing: the logo as it stands, which Remove switches to the default.
  const [logoUrl, setLogoUrl] = useState<string | undefined>(currentLogoUrl);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<ApiError | null>(null);

  const pendingCount: number | null = parseWholeNumber(form.peopleServed);
  const canAddCounty: boolean = form.county !== "" && pendingCount !== null;
  const totalServed: number = entries.reduce((sum, entry) => sum + entry.peopleServed, 0);

  // Every field has to be filled before an outcome can be saved.
  const canSave: boolean =
    form.programId !== "" &&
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

    // The backend works out the total from countyEntries.
    const outcome: ProgramOutcomeInput = {
      programId: form.programId,
      initiative: form.initiative.trim(),
      description: form.descriptionOfFunding.trim(),
      goal: form.goal.trim(),
      result: form.result.trim(),
      countyEntries: entries,
    };

    try {
      if (imageFile) {
        // A new image: upload it, then save its URL with the outcome.
        const uploaded = await api.uploadInitiativeImage({
          fileName: imageFile.name,
          contentType: imageFile.type,
          data: await readAsDataUrl(imageFile),
        });
        outcome.logoUrl = uploaded.logoUrl;
      } else if (logoUrl !== currentLogoUrl) {
        // Editing, and the saved image was removed: send the default.
        outcome.logoUrl = logoUrl;
      }
      // Otherwise no logoUrl: a new outcome gets the default, an edit keeps its logo.
      await onSave(outcome);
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
          <div className="field-grid outcome-form__row">
            <SelectField
              label="Program"
              name="programId"
              value={form.programId}
              options={programOptions}
              onChange={handleChange}
              required
              disabled={programLocked}
              placeholder="Select a program…"
              hint={programHint}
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

          {/* Image on the left; save and cancel at the right end. */}
          <div className="form-actions form-actions--split">
            <InitiativeImagePicker
              file={imageFile}
              onChange={setImageFile}
              currentUrl={logoUrl}
              onRemoveCurrent={
                logoUrl !== undefined && logoUrl !== DEFAULT_LOGO_URL
                  ? () => setLogoUrl(DEFAULT_LOGO_URL)
                  : undefined
              }
            />
            <div className="form-actions__end">
              <button
                type="submit"
                className="button button--primary"
                disabled={!canSave || isSaving}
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
          </div>
        </fieldset>
      </form>

      {saveError ? <ApiErrorMessage error={saveError} /> : null}
    </>
  );
}
