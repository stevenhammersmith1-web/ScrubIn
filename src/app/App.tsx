import { useRoute } from './router';
import { useSettings, updateSettings } from './settings';
import { TabBar } from '../components/TabBar';
import { Disclaimer } from '../components/ui';
import { Today } from '../features/Today';
import { Curriculum, DayPage, TopicPage } from '../features/Curriculum';
import { Quiz } from '../features/Quiz';
import { Orals, OralRunner } from '../features/Orals';
import { More, Instruments } from '../features/More';

function Screen({ route }: { route: string[] }) {
  const [name, arg] = route;
  switch (name) {
    case 'curriculum': return <Curriculum />;
    case 'day': return <DayPage n={Number(arg)} />;
    case 'topic': return <TopicPage id={arg} />;
    case 'quiz': return <Quiz />;
    case 'orals': return <Orals />;
    case 'oral': return <OralRunner id={arg} />;
    case 'more': return <More />;
    case 'instruments': return <Instruments />;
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
      <Screen route={route} />
      <TabBar route={route[0]} />
    </>
  );
}
