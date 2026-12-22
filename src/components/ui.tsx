import type { ComponentChildren } from 'preact';
import type { Verification } from '../../schemas/index.ts';
import { uptodateLink } from '../app/config';

export function Page({ title, back, children }: { title: string; back?: string; children: ComponentChildren }) {
  return (
    <main class="page">
      <header class="page-head">
        {back && (
          <a class="back" href={back} aria-label="Back">
            ‹
          </a>
        )}
        <h1>{title}</h1>
      </header>
      {children}
    </main>
  );
}

export function Card({ children, class: cls = '' }: { children: ComponentChildren; class?: string }) {
  return <section class={`card ${cls}`}>{children}</section>;
}

/** "Content under review" badge on anything not yet verified (CLAUDE.md §7.4). */
export function ReviewBadge({ v }: { v: Verification }) {
  if (v.status === 'verified') return null;
  return (
    <span class={`badge ${v.status === 'flagged' ? 'badge-flag' : ''}`} title={`Status: ${v.status}`}>
      {v.status === 'flagged' ? 'Flagged by reviewer' : 'Content under review'}
    </span>
  );
}

export function UpToDateButton({ query }: { query: string }) {
  return (
    <a class="btn btn-secondary" href={uptodateLink(query)} target="_blank" rel="noopener noreferrer">
      Open in UpToDate ↗
    </a>
  );
}

export function List({ items }: { items: string[] }) {
  return (
    <ul class="bullets">
      {items.map((t) => (
        <li>{t}</li>
      ))}
    </ul>
  );
}

export function Disclaimer() {
  return (
    <p class="disclaimer">
      <strong>Educational use only.</strong> This app is not clinical decision support. Follow your preceptor and your
      institution's protocols. Never enter patient information. Content is checked against UpToDate by your preceptor; anything
      marked "under review" has not been checked yet.
    </p>
  );
}
