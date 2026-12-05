import { Link, useNavigate } from "react-router-dom";

import { api } from "../api/client";
import { EMPTY_PROGRAM, ProgramForm } from "../components/ProgramForm";
import type { Program } from "../types";

/** Add a program through the v2 API, then land on its detail page. */
export function NewGrantPage() {
  const navigate = useNavigate();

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
        <ProgramForm
          initial={EMPTY_PROGRAM}
          submitLabel="Save Program"
          cancelTo="/grants"
          onSave={async (program) => {
            const created: Program = await api.createProgram(program);
            navigate(`/grants/${created.programId}`);
          }}
        />
      </section>
    </div>
  );
}
