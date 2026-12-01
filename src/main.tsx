import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Application root element was not found.');
}

createRoot(rootElement).render(<App />);

// Keep the static HTML splash visible until React has had its first paint.
// It is removed only on initial startup, never during in-app navigation.
const startupSplash = document.getElementById('aw-startup-splash');
if (startupSplash) {
  const removeStartupSplash = () => {
    startupSplash.classList.add('aw-startup-leaving');
    const cleanup = () => startupSplash.remove();
    startupSplash.addEventListener('transitionend', cleanup, { once: true });
    window.setTimeout(cleanup, 360);
  };

  requestAnimationFrame(() => {
    requestAnimationFrame(removeStartupSplash);
  });
}
