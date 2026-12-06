import '@xyflow/react/dist/base.css';
import './styles/app.css';
import './styles/phase3.css';
import './styles/phase4.css';
import './styles/release.css';
import './styles/tint.css';
import './styles/blocking.css';
import { APP_ENV, IS_TEST, NAMES } from './env';
import { checkEnvironment } from './envGuard';

// Kontrola izolace prostředí PŘED čímkoli jiným: když selže, aplikace se nenačte
// (neotevře databázi, nesáhne na localStorage).
const problem = checkEnvironment(APP_ENV, NAMES, location.hostname);
const root = document.getElementById('root')!;
if (IS_TEST) {
  document.documentElement.dataset.env = 'test';
  if (!document.title.startsWith('[TEST]')) document.title = `[TEST] ${document.title}`;
}

if (problem) {
  console.error('[mapa] kontrola prostředí selhala:', problem);
  root.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'env-error';
  const h = document.createElement('h1');
  h.textContent = 'Aplikaci nelze spustit';
  const p = document.createElement('p');
  p.textContent = `${problem} Aby nedošlo k poškození dat, aplikace se nespustila. Nahlaste to prosím správci.`;
  box.append(h, p);
  root.append(box);
} else {
  void Promise.all([import('react'), import('react-dom/client'), import('./App'), import('./app/today'), import('./app/updates')]).then(
    ([{ StrictMode, createElement }, { createRoot }, { App }, { startTodayClock }, { watchForUpdates }]) => {
      watchForUpdates();
      startTodayClock();
      createRoot(root).render(createElement(StrictMode, null, createElement(App)));
    },
  );
}
