import { Page, Card } from '../components/ui';
import { useSettings, updateSettings } from '../app/settings';
import { parseLocalDate, rotationDay, TOTAL_DAYS, toIsoDate } from '../lib/rotation';
import { dayByNumber, topicById } from '../app/content';
import { href } from '../app/router';

export function Today() {
  const s = useSettings();
  const start = s.startDate ? parseLocalDate(s.startDate) : null;

  if (!start) {
    return (
      <Page title="Welcome">
        <Card>
          <h2>When does your rotation start?</h2>
          <p>Pick your first day. The app counts weekdays from it to show each day's plan.</p>
          <label class="field">
            Start date
            <input type="date" value={toIsoDate(new Date())} id="start" />
          </label>
          <button class="btn" onClick={() => updateSettings({ startDate: (document.getElementById('start') as HTMLInputElement).value })}>
            Save start date
          </button>
        </Card>
      </Page>
    );
  }

  const n = rotationDay(start, new Date());
  if (n === 0) {
    return (
      <Page title="Not started yet">
        <Card>
          <p>Your rotation starts on <strong>{start.toLocaleDateString()}</strong>. Browse the curriculum to get ahead.</p>
          <a class="btn" href={href('day', 1)}>Preview Day 1</a>
        </Card>
      </Page>
    );
  }
  if (n > TOTAL_DAYS) {
    return (
      <Page title="Rotation complete">
        <Card>
          <p>You've finished all {TOTAL_DAYS} days. Keep reviewing missed questions in Quiz, and export your results from More.</p>
        </Card>
      </Page>
    );
  }

  const day = dayByNumber.get(n);
  return (
    <Page title={`Day ${n} of ${TOTAL_DAYS}`}>
      {day ? (
        <>
          <Card>
            <p class="eyebrow">Week {Math.ceil(n / 5)}</p>
            <h2>{day.title}</h2>
            <p class="muted">{day.focus}</p>
          </Card>
          <Card>
            <h3>Read (~{day.readingMinutes} min)</h3>
            {day.topicIds.length ? (
              <ul class="links">
                {day.topicIds.map((id) => (
                  <li><a href={href('topic', id)}>{topicById.get(id)?.title ?? id}</a></li>
                ))}
              </ul>
            ) : (
              <p class="muted">Readings for this day arrive with its content phase.</p>
            )}
          </Card>
          <Card>
            <h3>Quiz</h3>
            <p class="muted">{day.quiz.todayCount} on today's topics + {day.quiz.spiralCount} spiral review.</p>
            <a class="btn" href={href('quiz')}>Go to Quiz</a>
          </Card>
          {day.exam && (
            <Card class="card-accent">
              <h3>{day.exam.title}</h3>
              <p class="muted">{day.exam.questionCount} questions. Exam mode arrives in Phase 7.</p>
            </Card>
          )}
          {day.verifyTask && (
            <Card>
              <h3>Verify one fact in UpToDate</h3>
              <p>{day.verifyTask}</p>
            </Card>
          )}
        </>
      ) : (
        <Card><p>No plan for this day yet.</p></Card>
      )}
    </Page>
  );
}
