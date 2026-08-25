import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { installDebugBridge } from '@/game/debugBridge';
import './index.css';

/* Block gestures that would otherwise scroll or zoom the page mid-race. */
function lockViewport() {
  const prevent = (event: Event) => event.preventDefault();
  document.addEventListener('gesturestart', prevent);
  document.addEventListener('dblclick', prevent);
  document.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches.length > 1) event.preventDefault();
    },
    { passive: false },
  );
  document.addEventListener('contextmenu', (event) => {
    // Long-press on the touch pedals should not open the context menu.
    if ((event.target as HTMLElement | null)?.closest('canvas, button')) event.preventDefault();
  });
}

lockViewport();
installDebugBridge();

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
