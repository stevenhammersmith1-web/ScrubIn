const TABS = [
  { id: 'today', label: 'Today', icon: '◎' },
  { id: 'curriculum', label: 'Curriculum', icon: '☰' },
  { id: 'quiz', label: 'Quiz', icon: '✎' },
  { id: 'orals', label: 'Orals', icon: '☊' },
  { id: 'more', label: 'More', icon: '⋯' },
];

// Which tab a sub-route belongs to.
const OWNER: Record<string, string> = { day: 'curriculum', topic: 'curriculum', oral: 'orals', instruments: 'more' };

export function TabBar({ route }: { route: string }) {
  const active = OWNER[route] ?? route;
  return (
    <nav class="tabbar" aria-label="Main">
      {TABS.map((t) => (
        <a href={`#/${t.id}`} class={active === t.id ? 'active' : ''} aria-current={active === t.id ? 'page' : undefined}>
          <span class="tab-icon" aria-hidden="true">
            {t.icon}
          </span>
          <span>{t.label}</span>
        </a>
      ))}
    </nav>
  );
}
