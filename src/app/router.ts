import { useEffect, useState } from 'preact/hooks';

// Hash routing works on GitHub Pages (no server rewrites) and in the single-file build.
// Routes: #/today  #/curriculum  #/day/6  #/topic/appendicitis  #/quiz  #/quiz/day/<n>  #/exam/<id>  #/orals  #/oral/<id>  #/more  #/instruments  #/instrument/<id>  #/flashcards  #/sutures  #/cases  #/case/<id>  #/night  #/night/<id>
export function useRoute(): string[] {
  const read = () => (location.hash.replace(/^#\/?/, '') || 'today').split('/').map(decodeURIComponent);
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return route;
}

export const href = (...parts: (string | number)[]) => '#/' + parts.map((p) => encodeURIComponent(String(p))).join('/');
