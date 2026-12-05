/**
 * Typed client for the API in docs/api-contract.md, plus the v2 program calls.
 *
 * Unset VITE_API_BASE_URL means "/api", which is either the Vite dev proxy to
 * the real backend or the stub in src/mocks, depending on VITE_API_MODE.
 */

import type {
  Grant,
  GrantInput,
  GrantStatus,
  GrantWithOutcomes,
  ListResponse,
  Outcome,
  OutcomeInput,
  OutcomesByZip,
  OverviewSummary,
  Program,
  ProgramInput,
  ProgramOutcome,
  ProgramOutcomeInput,
  ProgramWithOutcomes,
} from "../types";

const baseUrl: string = import.meta.env.VITE_API_BASE_URL ?? "/api";

/** The error shape every endpoint returns on failure. */
export interface ApiErrorBody {
  error: { code: string; message: string };
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }

  /** True when the API couldn't be reached at all. */
  get isUnreachable(): boolean {
    return this.status === 0;
  }

  /** True when the record asked for doesn't exist. */
  get isNotFound(): boolean {
    return this.status === 404;
  }
}

type QueryValue = string | number | boolean | undefined | null;

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const queryString = search.toString();
  return `${baseUrl}${path}${queryString ? `?${queryString}` : ""}`;
}

async function request<T>(
  path: string,
  options: { method?: string; query?: Record<string, QueryValue>; body?: unknown } = {},
): Promise<T> {
  const { method = "GET", query, body } = options;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      0,
      "network_unreachable",
      "Could not reach the API. Is the backend running on localhost:3000?",
    );
  }

  if (!response.ok) {
    const fallback = `Request failed with status ${response.status}`;
    let code = "unknown_error";
    let message = fallback;
    try {
      const parsed = (await response.json()) as Partial<ApiErrorBody>;
      code = parsed.error?.code ?? code;
      message = parsed.error?.message ?? fallback;
    } catch {
      // A non-JSON error body is still an error; keep the fallback message.
    }
    throw new ApiError(response.status, code, message);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export interface GrantFilters {
  status?: GrantStatus;
  /** Free text across name and funder. */
  q?: string;
}

export const api = {
  /** Everything the overview page needs, in one request. */
  getOverview(): Promise<OverviewSummary> {
    return request<OverviewSummary>("/overview");
  },

  listGrants(filters: GrantFilters = {}): Promise<ListResponse<Grant>> {
    return request<ListResponse<Grant>>("/grants", { query: { ...filters } });
  },

  getGrant(grantId: string): Promise<GrantWithOutcomes> {
    return request<GrantWithOutcomes>(`/grants/${grantId}`);
  },

  createGrant(grant: GrantInput): Promise<Grant> {
    return request<Grant>("/grants", { method: "POST", body: grant });
  },

  listOutcomes(filters: { grantId?: string; zipCode?: string } = {}): Promise<
    ListResponse<Outcome>
  > {
    return request<ListResponse<Outcome>>("/outcomes", { query: { ...filters } });
  },

  createOutcome(outcome: OutcomeInput): Promise<Outcome> {
    return request<Outcome>("/outcomes", { method: "POST", body: outcome });
  },

  getOutcomesByZip(): Promise<ListResponse<OutcomesByZip>> {
    return request<ListResponse<OutcomesByZip>>("/outcomes/by-zip");
  },

  // v2 (/api/v2) — programs replace grants. Live API only: the stub doesn't
  // answer these paths.

  /** Every program, newest first. `q` searches name and funder. */
  listPrograms(filters: { q?: string } = {}): Promise<ListResponse<Program>> {
    return request<ListResponse<Program>>("/v2/programs", { query: { ...filters } });
  },

  getProgram(programId: string): Promise<ProgramWithOutcomes> {
    return request<ProgramWithOutcomes>(`/v2/programs/${programId}`);
  },

  createProgram(program: ProgramInput): Promise<Program> {
    return request<Program>("/v2/programs", { method: "POST", body: program });
  },

  /** Every outcome, newest first; `programId` narrows it to one program. */
  listProgramOutcomes(
    filters: { programId?: string } = {},
  ): Promise<ListResponse<ProgramOutcome>> {
    return request<ListResponse<ProgramOutcome>>("/v2/outcomes", { query: { ...filters } });
  },

  /** Edit a program. Same body as creating one; every field is required. */
  updateProgram(programId: string, program: ProgramInput): Promise<Program> {
    return request<Program>(`/v2/programs/${programId}`, { method: "PUT", body: program });
  },

  /**
   * Delete a program, permanently. The API refuses (409) while the program
   * still has outcomes. Resolves with nothing (the API answers 204).
   */
  deleteProgram(programId: string): Promise<void> {
    return request<void>(`/v2/programs/${programId}`, { method: "DELETE" });
  },

  /** Record an outcome against a program. Every field is required. */
  createProgramOutcome(outcome: ProgramOutcomeInput): Promise<ProgramOutcome> {
    return request<ProgramOutcome>("/v2/outcomes", { method: "POST", body: outcome });
  },

  /**
   * Edit an outcome. Same body as recording one; its programId is the program
   * the outcome should belong to, and `currentProgramId` is the one it belongs
   * to now — when they differ, the outcome moves. Leave logoUrl out to keep the
   * current logo.
   */
  updateProgramOutcome(
    outcomeId: string,
    outcome: ProgramOutcomeInput,
    currentProgramId: string,
  ): Promise<ProgramOutcome> {
    return request<ProgramOutcome>(`/v2/outcomes/${outcomeId}`, {
      method: "PUT",
      query: { programId: currentProgramId },
      body: outcome,
    });
  },

  /**
   * Delete an outcome, permanently. Outcomes are stored under their program,
   * so the request names it. Resolves with nothing (the API answers 204).
   */
  deleteProgramOutcome(outcomeId: string, programId: string): Promise<void> {
    return request<void>(`/v2/outcomes/${outcomeId}`, {
      method: "DELETE",
      query: { programId },
    });
  },

  /**
   * Upload an initiative logo to S3 through the API. `data` is the image as
   * base64 (a data: URL is fine). Returns the CloudFront URL to save as logoUrl.
   */
  uploadInitiativeImage(image: {
    fileName: string;
    contentType: string;
    data: string;
  }): Promise<{ logoUrl: string }> {
    return request<{ logoUrl: string }>("/v2/images", { method: "POST", body: image });
  },
};
