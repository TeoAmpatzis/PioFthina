import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './shell/ErrorBoundary';
import { redirectLegacyLink } from './lib/routes';
import { afterFirstPaint } from './lib/paint';
import './index.css';

// v2 component catalogue (/_preview): development builds only. `import.meta.env.DEV` is false in
// production, so the bundler drops this branch and the catalogue's chunk is never built.
const Preview = import.meta.env.DEV && location.pathname === '/_preview' ? lazy(() => import('./preview/Preview')) : null;

// Old v1 links ("/#ram?type=ddr5", shared builds "/#builder?cpu=…") become real addresses before anything renders.
redirectLegacyLink();

// The inline script in index.html set data-theme before first paint; this makes the device choice follow the device (a chunk of its own, after the first paint).
afterFirstPaint(() => void import('./lib/theme').then((m) => m.initTheme()));

// Tells a tab left open on an old build that a new one is live (a chunk of its own, after the first paint; production only).
if (import.meta.env.PROD) afterFirstPaint(() => void import('./shell/UpdateNotice').then((m) => m.initUpdates()));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {Preview ? (
      <Suspense fallback={null}>
        <Preview />
      </Suspense>
    ) : (
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    )}
  </StrictMode>,
);
