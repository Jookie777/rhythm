import { installChineseValidation } from './data/formMessages';
import { createRoot } from 'react-dom/client';
import App from './App';
import { boot } from './data/store';
import './styles.css';
import './fieldguide.css';
import './workspace.css';
import './notebook.css';
installChineseValidation();
void boot();
createRoot(document.getElementById('root')!).render(<App />);
if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
