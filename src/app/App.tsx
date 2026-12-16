import { useRoute } from './router';
import { useSettings, updateSettings } from './settings';
import { TabBar } from '../components/TabBar';
import { Disclaimer } from '../components/ui';
import { Today } from '../features/Today';
import { Curriculum, DayPage, TopicPage } from '../features/Curriculum';
import { Quiz } from '../features/Quiz';
import { Orals, OralRunner } from '../features/Orals';
import { More } from '../features/More';
import { ExamPage } from '../features/Exam';
import { Instruments, InstrumentPage, Flashcards, Sutures } from '../features/Instruments';
import { PreCaseList, PreCasePage } from '../features/PreCase';
import { NightCaseList, NightCasePage } from '../features/NightCases';
import { SetupGate } from '../components/Setup';

function Screen({ route }: { route: string[] }) {
  const [name, arg] = route;
  switch (name) {
    case 'curriculum': return <Curriculum />;
    case 'day': return <DayPage n={Number(arg)} />;
    case 'topic': return <TopicPage id={arg} />;
    case 'quiz': return <Quiz day={arg === 'day' ? Number(route[2]) : undefined} />;
    case 'exam': return <ExamPage id={arg} />;
    case 'orals': return <Orals />;
    case 'oral': return <OralRunner id={arg} />;
    case 'more': return <More />;
    case 'instruments': return <Instruments />;
    case 'instrument': return <InstrumentPage id={arg} />;
    case 'flashcards': return <Flashcards />;
    case 'sutures': return <Sutures />;
    case 'cases': return <PreCaseList />;
    case 'case': return <PreCasePage id={arg} />;
    case 'night': return arg ? <NightCasePage key={arg} id={arg} /> : <NightCaseList />;
    default: return <Today />;
  }
}

export function App() {
  const route = useRoute();
  const s = useSettings();
  return (
    <>
      {!s.disclaimerAccepted && (
        <div class="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
          <div class="gate-box">
            <h2 id="gate-title">Before you start</h2>
            <Disclaimer />
            <button class="btn" onClick={() => updateSettings({ disclaimerAccepted: true })}>I understand</button>
          </div>
        </div>
      )}
      {s.disclaimerAccepted && !s.setupDone && <SetupGate />}
      <Screen route={route} />
      <TabBar route={route[0]} />
    </>
  );
}
