import { useState } from 'preact/hooks';
import { useSettings, updateSettings } from '../app/settings';
import { APP_NAME } from '../app/config';
import { parseLocalDate, startDateNote } from '../lib/rotation';
import { mailtoUrl, startedEmail } from '../lib/progress';

const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

/**
 * First-time screen: name, school and rotation start date, then an optional email to the preceptor
 * saying the student has started. Shown once, after the disclaimer, on every route until finished.
 * No backend: details stay on this device, and the email goes from the student's own mail app.
 */
export function SetupGate() {
  const s = useSettings();
  const [step, setStep] = useState<'details' | 'email'>('details');
  const [name, setName] = useState(s.studentName);
  const [school, setSchool] = useState(s.school);
  const [start, setStart] = useState(s.startDate ?? '');
  const startDate = parseLocalDate(start);
  const ready = Boolean(name.trim() && school.trim() && startDate);
  const canEmail = looksLikeEmail(s.preceptorEmail);

  if (step === 'email') {
    const send = () => {
      const { subject, body } = startedEmail({ studentName: s.studentName, school: s.school, startDate: s.startDate ?? start, appName: APP_NAME });
      updateSettings({ setupDone: true });
      location.href = mailtoUrl(s.preceptorEmail, subject, body);
    };
    return (
      <div class="gate gate-setup" role="dialog" aria-modal="true" aria-labelledby="setup-title">
        <div class="gate-box">
          <h2 id="setup-title">Let your preceptor know you've started</h2>
          <p>This opens your email app with your name, school and start date filled in. Check it, then press Send.</p>
          <p class="muted small">To: {s.preceptorEmail}</p>
          <button class="btn" onClick={send}>Email my preceptor</button>
          <button class="btn btn-secondary" onClick={() => updateSettings({ setupDone: true })}>Skip for now</button>
        </div>
      </div>
    );
  }

  return (
    <div class="gate gate-setup" role="dialog" aria-modal="true" aria-labelledby="setup-title">
      <form
        class="gate-box"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready) return;
          updateSettings({ studentName: name.trim(), school: school.trim(), startDate: start, setupDone: !canEmail });
          if (canEmail) setStep('email');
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
          Saved on this phone. Your name, school and start date reach your preceptor only in emails you send from your own
          email app. You can change them later in More.
        </p>
        <button class="btn" type="submit" disabled={!ready}>Next</button>
      </form>
    </div>
  );
}
