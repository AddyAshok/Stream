import { useEffect, useState } from "react";
import "./editor.css";
import { deleteProject, listProjects, saveProject } from "./engine/db.js";
import { createProject, projectLength } from "./engine/model.js";
import { MODES } from "./engine/presets.js";
import { formatTime } from "./engine/time.js";

/** Saved video projects of this browser. */
export default function ProjectList() {
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState("");
  const load = () => listProjects().then(setProjects, (err) => setError(`Projects could not be read: ${err.message}`));
  useEffect(() => {
    load();
  }, []);

  async function create(mode) {
    try {
      const project = createProject("New video", mode);
      await saveProject(project);
      window.location.assign(`?edit=${project.id}`);
    } catch (err) {
      setError(`The project could not be created: ${err.message}`);
    }
  }
  async function remove(project) {
    if (!window.confirm(`Delete "${project.name}" and its media from this browser? Files you downloaded stay.`)) return;
    await deleteProject(project.id).catch((err) => setError(err.message));
    load();
  }

  return (
    <main className="setup">
      <div className="setup-card project-list">
        <p className="app-title">Video editor</p>
        <h1>Your projects</h1>
        {error && <p className="error-text" role="alert">{error}</p>}
        {projects?.length === 0 && <p className="hint">No projects yet. They appear here after a recorded call, or when you start one below.</p>}
        <ul className="media-list">
          {projects?.map((p) => (
            <li key={p.id}>
              <strong>{p.name}</strong>
              <span className="hint">{MODES[p.mode]}, {formatTime(projectLength(p))}, {new Date(p.updatedAt).toLocaleString()}</span>
              <span className="setting-row"><a className="btn small" href={`?edit=${p.id}`}>Open</a><button className="btn small" type="button" aria-label={`Delete ${p.name}`} onClick={() => remove(p)}>Delete</button></span>
            </li>
          ))}
        </ul>
        <button className="btn primary" type="button" onClick={() => create("youtube")}>New YouTube video</button>
        <button className="btn primary" type="button" onClick={() => create("instagram")}>New Instagram video</button>
        <a className="btn" href={window.location.pathname}>Back to interviews</a>
        <p className="hint">Projects are kept only in this browser on this computer. Clearing the browser data deletes them.</p>
      </div>
    </main>
  );
}
