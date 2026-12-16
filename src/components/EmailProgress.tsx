import { useState } from 'preact/hooks';
import { useSettings, updateSettings } from '../app/settings';
import { APP_NAME } from '../app/config';
import { categoryName, questionById } from '../app/content';
import { getAnswers, getSessions, markCheckpointSent } from '../lib/records';
import { getOralResults } from '../lib/orals';
import { progressEmail, summarize, mailtoUrl } from '../lib/progress';
import { parseLocalDate, rotationDay } from '../lib/rotation';

const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

/**
 * Opens the student's own email app with a progress summary addressed to the preceptor.
 * No backend: the student presses Send in their mail app.
 */
export function EmailProgressButton({ checkpoint, checkpointId, label = 'Email progress to preceptor' }: {
  checkpoint?: string; checkpointId?: string; label?: string;
}) {
  const s = useSettings();
  const [name, setName] = useState(s.studentName);
  const [email, setEmail] = useState(s.preceptorEmail);
  const ready = s.studentName.trim() && looksLikeEmail(s.preceptorEmail);

  if (!ready) {
    return (
      <div class="email-setup">
        <p class="muted">Add your name and your preceptor's email once, and you can send your progress in one tap.</p>
        <label class="field">Your name<input value={name} autocomplete="name" onInput={(e) => setName(e.currentTarget.value)} /></label>
        <label class="field">Preceptor email<input type="email" value={email} autocomplete="off" onInput={(e) => setEmail(e.currentTarget.value)} /></label>
        <button class="btn" disabled={!name.trim() || !looksLikeEmail(email)} onClick={() => updateSettings({ studentName: name.trim(), preceptorEmail: email.trim() })}>
          Save
        </button>
      </div>
    );
  }

  const send = () => {
    const start = s.startDate ? parseLocalDate(s.startDate) : null;
    const answers = getAnswers();
    const summary = summarize(answers, (id) => questionById.get(id)?.contentCategoryId, (id) => categoryName.get(id) ?? id);
    const { subject, body } = progressEmail(
      {
        studentName: s.studentName, school: s.school, startDate: s.startDate, rotationDay: start ? rotationDay(start, new Date()) : 0,
        answers, sessions: getSessions(), orals: getOralResults(), categoryName: (id) => categoryName.get(id) ?? id, appName: APP_NAME, now: new Date(),
      },
      summary,
      checkpoint,
    );
    if (checkpointId) markCheckpointSent(checkpointId);
    location.href = mailtoUrl(s.preceptorEmail, subject, body);
  };

  return (
    <>
      <button class="btn" onClick={send}>{label}</button>
      <p class="muted small">Opens your email app with the summary filled in. Check it, then press Send. To: {s.preceptorEmail}</p>
    </>
  );
}
