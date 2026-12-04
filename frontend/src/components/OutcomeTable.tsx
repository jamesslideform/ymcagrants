import type { OutcomeType } from "../types";

/**
 * One row per outcome: logo, type, description, goal, and result, under a
 * heading for each column. Every field is always filled.
 */
export function OutcomeTable({
  outcomes,
  title = "Outcomes",
}: {
  outcomes: readonly OutcomeType[];
  title?: string;
}) {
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
          {outcomes.map((outcome) => (
            <tr key={outcome.type}>
              <td className="outcome-table__logo-cell">
                {/* Decorative: the type is named in the next cell. */}
                <img className="outcome-table__logo" src={outcome.logo} alt="" />
              </td>
              <th scope="row" className="outcome-table__type">
                {outcome.type}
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
