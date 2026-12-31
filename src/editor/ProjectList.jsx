import { useEffect, useState } from "react";
import "./editor.css";
import { deleteProject, listProjects, saveProject } from "./engine/db.js";
import { createProject, projectLength } from "./engine/model.js";
import { MODES } from "./engine/presets.js";
import { formatTime } from "./engine/time.js";
import { STR } from "../strings.js";

/** Saved video projects of this browser. */
export default function ProjectList() {
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState("");
  const load = () => listProjects().then(setProjects, (err) => setError(STR.projectList.projectsCouldNotBeRead(err.message)));
  useEffect(() => {
    load();
  }, []);

  async function create(mode) {
    try {
      const project = createProject(STR.projectList.newVideo, mode);
      await saveProject(project);
      window.location.assign(`?edit=${project.id}`);
    } catch (err) {
      setError(STR.projectList.theProjectCouldNotBe(err.message));
    }
  }
  async function remove(project) {
    if (!window.confirm(STR.projectList.deleteAndItsMediaFrom(project.name))) return;
    await deleteProject(project.id).catch((err) => setError(err.message));
    load();
  }

  return (
    <main className="setup">
      <div className="setup-card project-list">
        <p className="app-title">{STR.common.videoEditor}</p>
        <h1>{STR.projectList.yourProjects}</h1>
        {error && <p className="error-text" role="alert">{error}</p>}
        {projects?.length === 0 && <p className="hint">{STR.projectList.noProjectsYetTheyAppear}</p>}
        <ul className="media-list">
          {projects?.map((p) => (
            <li key={p.id}>
              <strong>{p.name}</strong>
              <span className="hint">{MODES[p.mode]}, {formatTime(projectLength(p))}, {new Date(p.updatedAt).toLocaleString()}</span>
              <span className="setting-row"><a className="btn small" href={`?edit=${p.id}`}>{STR.projectList.open}</a><button className="btn small" type="button" aria-label={STR.common.deleteLabel2(p.name)} onClick={() => remove(p)}>{STR.common.deleteLabel}</button></span>
            </li>
          ))}
        </ul>
        <button className="btn primary" type="button" onClick={() => create("youtube")}>{STR.projectList.newYoutubeVideo}</button>
        <button className="btn primary" type="button" onClick={() => create("instagram")}>{STR.projectList.newInstagramVideo}</button>
        <a className="btn" href={window.location.pathname}>{STR.projectList.backToInterviews}</a>
        <p className="hint">{STR.projectList.projectsAreKeptOnlyIn}</p>
      </div>
    </main>
  );
}
