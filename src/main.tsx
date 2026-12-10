import { render } from 'preact';
import { App } from './app/App';
import { applyToDocument } from './app/settings';
import './styles/app.css';

applyToDocument();
render(<App />, document.getElementById('app')!);

// Offline support. The single-file build has no service worker.
if (!import.meta.env.VITE_SINGLE_FILE && import.meta.env.PROD) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}
