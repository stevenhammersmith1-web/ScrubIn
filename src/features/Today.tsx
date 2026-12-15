import { Page, Card } from '../components/ui';
import { useSettings, updateSettings } from '../app/settings';
import { parseLocalDate, rotationDay, TOTAL_DAYS, toIsoDate } from '../lib/rotation';
import { dayByNumber, topicById, oralById } from '../app/content';
import { href } from '../app/router';
import { EmailProgressButton } from '../components/EmailProgress';
import { CHECKPOINTS } from '../lib/progress';
import { getCheckpointsSent } from '../lib/records';

export function Today() {
  const s = useSettings();
  const start = s.startDate ? parseLocalDate(s.startDate) : null;

  if (!start) {
    return (
      <Page title="Welcome">
        <Card>
          <h2>Let's set up your rotation</h2>
          <p>Your name goes on the progress reports you send your preceptor. The start date lets the app count weekdays to show each day's plan.</p>
          <label class="field">
            Your name
            <input id="name" autocomplete="name" value={s.studentName} />
          </label>
          <label class="field">
            Rotation start date
            <input type="date" value={toIsoDate(new Date())} id="start" />
          </label>
          <button
            class="btn"
            onClick={() =>
              updateSettings({
                studentName: (document.getElementById('name') as HTMLInputElement).value.trim(),
                startDate: (document.getElementById('start') as HTMLInputElement).value || null,
              })
            }
          >
            Save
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
          <p>You've finished all {TOTAL_DAYS} days. Good luck on your school's exam. Keep reviewing missed questions in Quiz, and export your results from More.</p>
        </Card>
      </Page>
    );
  }

  const day = dayByNumber.get(n);
  // The latest checkpoint reached prompts the student to email progress until they've sent it.
  const checkpoint = [...CHECKPOINTS].reverse().find((c) => n >= c.day);
  const sentAt = checkpoint ? getCheckpointsSent()[checkpoint.id] : undefined;
  return (
    <Page title={`Day ${n} of ${TOTAL_DAYS}`}>
      {s.studentName && <p class="muted">Hi, {s.studentName.split(' ')[0]}.</p>}
      {checkpoint && !sentAt && (
        <Card class="card-accent">
          <h3>{checkpoint.label}: send your progress</h3>
          <p class="muted">Email your scores to your preceptor.</p>
          <EmailProgressButton checkpoint={checkpoint.label} checkpointId={checkpoint.id} />
        </Card>
      )}
      {day ? (
        <>
          <Card>
            <p class="eyebrow">Week {Math.ceil(n / 5)}</p>
            <h2>{day.title}</h2>
            <p class="muted">{day.focus}</p>
          </Card>
          {day.topicIds.length > 0 && (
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
          )}
          {day.figures && day.figures.length > 0 && (
            <Card>
              <h3>Diagrams</h3>
              <ul class="links">
                {day.figures.map((f) => (
                  <li><a href={href('day', day.day)}>{f.title}</a></li>
                ))}
              </ul>
            </Card>
          )}
          {day.quiz.todayCount + day.quiz.spiralCount > 0 && (
            <Card>
              <h3>Quiz</h3>
              <p class="muted">{day.quiz.todayCount} on today's topics + {day.quiz.spiralCount} spiral review.</p>
              <a class="btn" href={href('quiz', 'day', day.day)}>Start Day {day.day} quiz</a>
            </Card>
          )}
          {day.exam && (
            <Card class="card-accent">
              <h3>{day.exam.title}</h3>
              <p class="muted">{day.exam.questionCount} questions, timed at 1 minute each.</p>
              {day.exam.questionIds ? (
                <a class="btn" href={href('exam', day.exam.id)}>Start {day.exam.title}</a>
              ) : (
                <p class="muted small">This exam is written in a later phase.</p>
              )}
            </Card>
          )}
          {day.oralIds?.map((id) => (
            <Card>
              <h3>Mock oral</h3>
              <p>{oralById.get(id)?.title}</p>
              <a class="btn btn-secondary" href={href('oral', id)}>Open case</a>
            </Card>
          ))}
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
