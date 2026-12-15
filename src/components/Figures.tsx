import type { Figure } from '../../schemas/index.ts';
import { figureSvg } from '../app/content';
import { Card } from './ui';

/** Original teaching diagrams for a curriculum day (content/figures/*.svg), each credited to the work it adapts. */
export function Figures({ figures }: { figures: Figure[] }) {
  return (
    <>
      {figures.map((f) => {
        const svg = figureSvg(f.svg);
        return (
          <Card class="figure-card">
            <h3 id={f.id}>{f.title}</h3>
            {svg && <figure class="figure-svg" role="img" aria-label={f.alt} dangerouslySetInnerHTML={{ __html: svg }} />}
            <p>{f.caption}</p>
            <p class="muted small">Original diagram for Scrub In. Based on: {f.sourceRefs.join('; ')}.</p>
          </Card>
        );
      })}
    </>
  );
}
