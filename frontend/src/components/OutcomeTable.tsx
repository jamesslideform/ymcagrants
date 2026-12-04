import { Link } from "react-router-dom";

import type { OutcomeType } from "../types";

/** A table row, optionally linking its initiative to the outcome's own page. */
export interface OutcomeRow extends OutcomeType {
  href?: string;
}

/**
 * One row per outcome: logo, type, description, goal, and result, under a
 * heading for each column. Every field is always filled.
 */
export function OutcomeTable({
  outcomes,
  title = "Outcomes",
  emptyMessage = "No outcomes recorded yet.",
}: {
  outcomes: readonly OutcomeRow[];
  title?: string;
  /** Shown instead of the table when there are no outcomes. */
  emptyMessage?: string;
}) {
  if (outcomes.length === 0) {
    return (
      <section className="panel">
        <h2 className="panel__title">{title}</h2>
        <p className="muted">{emptyMessage}</p>
      </section>
    );
  }

  return (
    <section className="panel">
      <h2 className="panel__title">{title}</h2>
      <table className="table outcome-table">
        <thead>
          <tr>
            <th scope="col">
              {/* The logo column needs no visible heading; screen readers still get one. */}
              <span className="visually-hidden">Logo</span>
            </th>
            <th scope="col">Initiative</th>
            <th scope="col">Description</th>
            <th scope="col">Goal</th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        <tbody>
          {/* Position as key: two outcomes can share an initiative. */}
          {outcomes.map((outcome, index) => (
            <tr key={index}>
              <td className="outcome-table__logo-cell">
                {/* Decorative: the type is named in the next cell. */}
                <img className="outcome-table__logo" src={outcome.logo} alt="" />
              </td>
              <th scope="row" className="outcome-table__type">
                {outcome.href ? (
                  <Link to={outcome.href} className="table__primary">
                    {outcome.type}
                  </Link>
                ) : (
                  outcome.type
                )}
              </th>
              <td>{outcome.description}</td>
              <td>{outcome.goal}</td>
              <td>{outcome.result}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
