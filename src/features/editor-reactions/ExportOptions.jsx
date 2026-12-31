import css from "./reactions.module.css";

/** Two choices in the export dialog. Without reactions there is nothing to choose. */
export default function ExportOptions({ reactions }) {
  const { list, options, setOptions } = reactions;
  if (!list.length) return null;
  return (
    <div className={css.options}>
      <label className="check"><input type="checkbox" checked={options.include} onChange={(e) => setOptions({ ...options, include: e.target.checked })} />Include reactions ({list.length})</label>
      <label className="check"><input type="checkbox" checked={options.include && options.sounds} disabled={!options.include} onChange={(e) => setOptions({ ...options, sounds: e.target.checked })} />Include reaction sounds</label>
    </div>
  );
}
