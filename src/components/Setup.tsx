import { useState } from 'preact/hooks';
import { useSettings, updateSettings } from '../app/settings';
import { parseLocalDate, startDateNote } from '../lib/rotation';

/**
 * First-time screen: name, school and rotation start date. Shown once, after the disclaimer,
 * on every route until it's filled in. Everything stays on this device (no backend).
 */
export function SetupGate() {
  const s = useSettings();
  const [name, setName] = useState(s.studentName);
  const [school, setSchool] = useState(s.school);
  const [start, setStart] = useState(s.startDate ?? '');
  const startDate = parseLocalDate(start);
  const ready = Boolean(name.trim() && school.trim() && startDate);

  return (
    <div class="gate gate-setup" role="dialog" aria-modal="true" aria-labelledby="setup-title">
      <form
        class="gate-box"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) updateSettings({ studentName: name.trim(), school: school.trim(), startDate: start, setupDone: true });
        }}
      >
        <h2 id="setup-title">Welcome to your surgery rotation</h2>
        <p class="muted">Three quick things so the app can show the right day's plan.</p>
        <label class="field">
          Your name
          <input value={name} maxLength={80} autocomplete="name" required onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        <label class="field">
          Your PA school
          <input value={school} maxLength={120} autocomplete="organization" required onInput={(e) => setSchool(e.currentTarget.value)} />
        </label>
        <label class="field">
          First day of your rotation
          <input type="date" value={start} required onInput={(e) => setStart(e.currentTarget.value)} />
        </label>
        {startDate && <p class="small">{startDateNote(startDate, new Date())}</p>}
        <p class="muted small">
          Saved only on this phone. Your name and school go on the progress emails you send your preceptor. You can change
          them later in More.
        </p>
        <button class="btn" type="submit" disabled={!ready}>Start</button>
      </form>
    </div>
  );
}
