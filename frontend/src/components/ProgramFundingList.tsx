import { formatMoney } from "../format";
import type { DecimalString, Grant } from "../types";

interface ProgramFunding {
  /** How much of the bar to fill, 0–100. */
  fillPercent: number;
  /** Beside the name: "92%", "<1%", "(Fully Funded)", or nothing. */
  label: string | null;
  /** More came in than was asked for. */
  isOverFunded: boolean;
}

/** Money as whole cents, so comparisons can't drift. A missing amount is $0. */
function toCents(value: DecimalString | null): number {
  const parsed: number = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}

/**
 * Received against requested, for one program.
 *
 * - Nothing requested: there's no share to show, so an empty bar and no label.
 * - Nothing received: an empty bar and no label.
 * - Received at least what was requested: a full bar and "(Fully Funded)";
 *   more than requested also turns the bar green.
 * - Otherwise the share, floored so 100% only ever means fully funded, and
 *   "<1%" when money has started coming in but floors to zero.
 */
function programFunding(grant: Grant): ProgramFunding {
  const requested: number = toCents(grant.amountRequested);
  const received: number = toCents(grant.amountReceived);

  if (requested <= 0 || received <= 0) {
    return { fillPercent: 0, label: null, isOverFunded: false };
  }
  if (received >= requested) {
    return {
      fillPercent: 100,
      label: "(Fully Funded)",
      isOverFunded: received > requested,
    };
  }

  const percent: number = (received / requested) * 100;
  const floored: number = Math.floor(percent);
  return {
    fillPercent: percent,
    label: floored < 1 ? "<1%" : `${floored}%`,
    isOverFunded: false,
  };
}

/** One bar per program: how much of what it asked for has come in. */
export function ProgramFundingList({ programs }: { programs: readonly Grant[] }) {
  if (programs.length === 0) {
    return <p className="muted">No programs yet.</p>;
  }

  return (
    <ul className="bar-list">
      {programs.map((program) => {
        const funding: ProgramFunding = programFunding(program);
        return (
          <li key={program.grantId} className="bar-list__item">
            <div className="bar-list__header">
              <span className="bar-list__label">{program.name}</span>
              {funding.label ? (
                <span className="bar-list__value">{funding.label}</span>
              ) : null}
            </div>
            <div className="bar bar--track">
              {funding.fillPercent > 0 ? (
                <div
                  className={
                    funding.isOverFunded
                      ? "bar__fill bar__fill--over-funded"
                      : "bar__fill bar__fill--funded"
                  }
                  style={{ width: `${funding.fillPercent}%` }}
                />
              ) : null}
            </div>
            <p className="bar-list__caption">
              {formatMoney(program.amountReceived ?? "0")} received.{" "}
              {formatMoney(program.amountRequested ?? "0")} requested.
            </p>
          </li>
        );
      })}
    </ul>
  );
}
