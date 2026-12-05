import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

window.addEventListener(
  'error',
  (event) => {
    const src = event.filename || '';
    const stack = event.error?.stack || '';
    if (src.startsWith('chrome-extension://') || stack.includes('chrome-extension://')) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true
);

createRoot(document.getElementById('root')!).render(<App />);
