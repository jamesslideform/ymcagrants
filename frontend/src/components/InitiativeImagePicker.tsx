import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";

/** The image types and size the upload endpoint accepts. */
const ACCEPTED_TYPES: readonly string[] = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
const MAX_BYTES = 2 * 1024 * 1024;

/**
 * An optional initiative logo. Picking a file only previews it; the form
 * uploads it when the outcome is saved, so an abandoned form leaves nothing in
 * storage. Wrong types and files over 2 MB are turned away here, before upload.
 *
 * When editing, `currentUrl` is the outcome's saved logo: it's shown until a new
 * file is picked, and `onRemoveCurrent` (if given) switches it to the default.
 */
export function InitiativeImagePicker({
  file,
  onChange,
  currentUrl,
  onRemoveCurrent,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  currentUrl?: string;
  onRemoveCurrent?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // A local preview of the chosen file, released when it changes.
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url: string = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function handlePick(event: ChangeEvent<HTMLInputElement>): void {
    const picked: File | undefined = event.target.files?.[0];
    // Clear the input so picking the same file again still fires a change.
    event.target.value = "";
    if (!picked) {
      return;
    }
    if (!ACCEPTED_TYPES.includes(picked.type)) {
      setProblem("Use a PNG, JPEG, WebP, or SVG image.");
      return;
    }
    if (picked.size > MAX_BYTES) {
      setProblem("Images must be 2 MB or smaller.");
      return;
    }
    setProblem(null);
    onChange(picked);
  }

  return (
    <div className="image-picker">
      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        accept={ACCEPTED_TYPES.join(",")}
        onChange={handlePick}
        tabIndex={-1}
        aria-hidden="true"
      />

      {file && previewUrl ? (
        <>
          <img className="image-picker__preview" src={previewUrl} alt="" />
          <span className="image-picker__name" title={file.name}>
            {file.name}
          </span>
          <button type="button" className="link-button" onClick={() => onChange(null)}>
            Remove
          </button>
        </>
      ) : currentUrl ? (
        <>
          <img className="image-picker__preview" src={currentUrl} alt="" />
          <button type="button" className="button" onClick={() => inputRef.current?.click()}>
            Change Initiative Image
          </button>
          {onRemoveCurrent ? (
            <button type="button" className="link-button" onClick={onRemoveCurrent}>
              Remove
            </button>
          ) : null}
        </>
      ) : (
        <button type="button" className="button" onClick={() => inputRef.current?.click()}>
          Add initiative image
        </button>
      )}

      {problem ? (
        <span className="image-picker__problem" role="alert">
          {problem}
        </span>
      ) : (
        !file &&
        !currentUrl && (
          <span className="image-picker__hint">Optional · PNG, JPEG, WebP, or SVG · up to 2 MB</span>
        )
      )}
    </div>
  );
}
