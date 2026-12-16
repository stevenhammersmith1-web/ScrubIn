import { Page, Card, Disclaimer } from '../components/ui';
import { useSettings, updateSettings, reloadSettings, type Settings } from '../app/settings';
import { exportAll, importAll, resetAll } from '../lib/storage';
import { instruments, blueprint } from '../app/content';
import { href } from '../app/router';
import { EmailProgressButton } from '../components/EmailProgress';
import { APP_NAME } from '../app/config';

function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function More() {
  const s = useSettings();
  return (
    <Page title="More">
      <Card>
        <h2>Settings</h2>
        <label class="field">
          Your name
          <input value={s.studentName} autocomplete="name" onChange={(e) => updateSettings({ studentName: e.currentTarget.value.trim() })} />
        </label>
        <label class="field">
          Your PA school
          <input value={s.school} autocomplete="organization" onChange={(e) => updateSettings({ school: e.currentTarget.value.trim() })} />
        </label>
        <label class="field">
          Preceptor email
          <input type="email" value={s.preceptorEmail} onChange={(e) => updateSettings({ preceptorEmail: e.currentTarget.value.trim() })} />
        </label>
        <label class="field">
          Rotation start date
          <input type="date" value={s.startDate ?? ''} onChange={(e) => updateSettings({ startDate: e.currentTarget.value || null })} />
        </label>
        <label class="field">
          Theme
          <select value={s.theme} onChange={(e) => updateSettings({ theme: e.currentTarget.value as Settings['theme'] })}>
            <option value="system">Match device</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <label class="field">
          Text size
          <select value={s.textSize} onChange={(e) => updateSettings({ textSize: e.currentTarget.value as Settings['textSize'] })}>
            <option value="normal">Normal</option>
            <option value="large">Large</option>
            <option value="larger">Larger</option>
          </select>
        </label>
      </Card>

      <Card>
        <h2>Instruments and sutures</h2>
        <p class="muted">{instruments.length} instruments with drawings, flashcards, and a suture and knot guide.</p>
        <div class="row">
          <a class="btn" href={href('instruments')}>Instrument library</a>
          <a class="btn btn-secondary" href={href('flashcards')}>Flashcards</a>
        </div>
        <a class="btn btn-secondary" href={href('sutures')}>Sutures and knots</a>
      </Card>

      <Card>
        <h2>Send progress</h2>
        <p class="muted">Emails your name, quiz, exam and mock oral scores, and % correct by system. The app also reminds you at the end of each week.</p>
        <EmailProgressButton />
      </Card>

      <Card>
        <h2>Your data</h2>
        <p class="muted">Progress is stored only on this device. Export it to send to your preceptor or move to a new phone.</p>
        <button class="btn" onClick={() => download(`scrub-in-progress-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(exportAll(), null, 2))}>
          Export progress (JSON)
        </button>
        <label class="btn btn-secondary file-btn">
          Import progress
          <input
            type="file"
            accept="application/json,.json"
            onChange={async (e) => {
              const f = e.currentTarget.files?.[0];
              if (!f) return;
              try {
                const r = importAll(JSON.parse(await f.text()));
                if (r.ok) reloadSettings();
                alert(r.ok ? 'Progress imported.' : r.error);
              } catch {
                alert('That file could not be read.');
              }
            }}
          />
        </label>
        <button
          class="btn btn-danger"
          onClick={() => {
            if (confirm('Erase all progress and settings on this device? This cannot be undone.')) {
              resetAll();
              reloadSettings();
            }
          }}
        >
          Reset everything
        </button>
      </Card>

      <Card>
        <h2>Disclaimer</h2>
        <Disclaimer />
      </Card>

      <Card>
        <h2>About and sources</h2>
        <p>
          {APP_NAME} is a study companion for PA students on a 4-week General Surgery rotation. Questions map to the{' '}
          {blueprint.source.title} (effective {blueprint.source.effective}). All text is original; clinical facts are
          verified against UpToDate by a practicing surgical PA. UpToDate is linked, never copied. No login, tracking or
          analytics.
        </p>
      </Card>
    </Page>
  );
}
