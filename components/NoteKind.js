import { noteKinds } from '../lib/record-kinds.js';
export default function NoteKind({ id, value, onChange }) {
  return (
    <div>
      <label className="select-label" htmlFor={id}>
        メモの種類
      </label>
      <select id={id} value={value || 'unknown'} onChange={(e) => onChange(e.target.value)}>
        {Object.entries(noteKinds).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      <p className="subtle">本人の発言も、裏付けが取れた事実という意味ではありません。</p>
    </div>
  );
}
