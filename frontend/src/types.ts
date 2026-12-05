/**
 * Domain types, mirroring docs/api-contract.md.
 *
 * When the contract changes, change it here in the same pull request.
 */

/** Money crosses the wire as a decimal string so nothing rounds in transit. */
export type DecimalString = string;

/** Calendar date, "YYYY-MM-DD". */
export type IsoDate = string;

/** Where a grant sits in its lifecycle. Drives the overview breakdown. */
export type GrantStatus =
  | "prospect"
  | "submitted"
  | "active"
  | "closed"
  | "declined";

export const GRANT_STATUSES: readonly GrantStatus[] = [
  "prospect",
  "submitted",
  "active",
  "closed",
  "declined",
];

export const GRANT_STATUS_LABELS: Readonly<Record<GrantStatus, string>> = {
  prospect: "Prospect",
  submitted: "Submitted",
  active: "Active",
  closed: "Closed",
  declined: "Declined",
};

/** A grant as the form submits it and the API returns it. */
export interface Grant {
  grantId: string;
  name: string;
  funder: string;
  status: GrantStatus;
  submissionDate: IsoDate | null;
  startDate: IsoDate | null;
  lengthMonths: number | null;
  dueDate: IsoDate | null;
  amountRequested: DecimalString | null;
  amountReceived: DecimalString | null;
  createdAt: string;
}

/** What POST /api/grants accepts. Only name, funder, and status are required. */
export interface GrantInput {
  name: string;
  funder: string;
  status: GrantStatus;
  submissionDate?: IsoDate | null;
  startDate?: IsoDate | null;
  lengthMonths?: number | null;
  dueDate?: IsoDate | null;
  amountRequested?: DecimalString | null;
  amountReceived?: DecimalString | null;
}

/**
 * One outcome recorded against a grant.
 *
 * Every field describes a group in a zip code, never an individual:
 * `socialStatus` is a category and `peopleServed` is a count.
 */
export interface Outcome {
  outcomeId: string;
  grantId: string;
  peopleServed: number | null;
  socialStatus: string | null;
  zipCode: string;
  descriptionOfFunding: string | null;
  result: string | null;
  createdAt: string;
}

/** What POST /api/outcomes accepts. grantId and zipCode are required. */
export interface OutcomeInput {
  grantId: string;
  zipCode: string;
  peopleServed?: number | null;
  socialStatus?: string | null;
  descriptionOfFunding?: string | null;
  result?: string | null;
}

/** A grant with the outcomes reported against it. */
export interface GrantWithOutcomes extends Grant {
  outcomes: Outcome[];
}

// ---------------------------------------------------------------------------
// v2 API (/api/v2). "Program" replaces "grant"; these sit beside the grant
// types until every page has moved over.
// ---------------------------------------------------------------------------

/** A program as the v2 API returns it. */
export interface Program {
  programId: string;
  name: string;
  funder: string;
  startDate: IsoDate;
  /** When the program ends, "YYYY-MM-DD" — always after startDate. */
  endDate: IsoDate;
  amountRequested: DecimalString;
  amountReceived: DecimalString;
  createdAt: string;
}

/** What POST /api/v2/programs accepts. Every field is required. */
export type ProgramInput = Omit<Program, "programId" | "createdAt">;

/** People served in one county, as one line of an outcome. */
export interface CountyEntry {
  county: string;
  peopleServed: number;
}

/** An outcome as the v2 API will return it. Every field is filled. */
export interface ProgramOutcome {
  outcomeId: string;
  programId: string;
  initiative: string;
  logoUrl: string;
  description: string;
  goal: string;
  result: string;
  countyEntries: CountyEntry[];
  /** Total of countyEntries, worked out by the backend. */
  peopleServed: number;
  createdAt: string;
}

/**
 * What POST /api/v2/outcomes accepts. The backend works out the total people
 * served from countyEntries, and a missing logo becomes the placeholder.
 */
export type ProgramOutcomeInput = Omit<
  ProgramOutcome,
  "outcomeId" | "logoUrl" | "peopleServed" | "createdAt"
> & { logoUrl?: string };

/** GET /api/v2/programs/:programId: the program and its outcomes. */
export interface ProgramWithOutcomes extends Program {
  outcomes: ProgramOutcome[];
}

/**
 * People served in one county. Not in the API contract yet — the overview's
 * People Served chart reads it from src/placeholders until the backend
 * records outcomes by county.
 */
export interface PeopleServedByCounty {
  county: string;
  peopleServed: number;
}

/**
 * What kind of outcome a record reports, with a complete set of sample values.
 * Not in the API contract yet — the program detail page reads these from
 * src/placeholders until outcomes record their own type and goal.
 */
export interface OutcomeType {
  type: string;
  /** Path to the type's logo. Local for now; a cloud storage URL later. */
  logo: string;
  description: string;
  goal: string;
  result: string;
}

/** One row of the outcomes-by-zip rollup. */
export interface OutcomesByZip {
  zipCode: string;
  peopleServed: number | null;
  outcomeCount: number;
  /** Distinct grants contributing to this zip. */
  grantCount: number;
}

/** How many grants sit in one status, and what they're worth. */
export interface GrantStatusCount {
  status: GrantStatus;
  count: number;
  amountRequested: DecimalString;
  amountReceived: DecimalString;
}

/** A reporting deadline, flattened for the overview list. */
export interface UpcomingDeadline {
  grantId: string;
  name: string;
  funder: string;
  dueDate: IsoDate;
  /** Negative when the date has already passed. */
  daysUntilDue: number;
}

/** Everything the overview page needs, in one request. */
export interface OverviewSummary {
  grantCount: number;
  activeGrantCount: number;
  totalRequested: DecimalString;
  totalReceived: DecimalString;
  statusCounts: GrantStatusCount[];
  peopleServedTotal: number;
  outcomeCount: number;
  zipCount: number;
  topZips: OutcomesByZip[];
  upcomingDeadlines: UpcomingDeadline[];
  recentGrants: Grant[];
}

/** Every list endpoint answers with this shape, so paging can be added later. */
export interface ListResponse<T> {
  items: T[];
  total: number;
}
