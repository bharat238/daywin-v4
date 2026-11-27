import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';
import { initNative } from './lib/native/boot';

initNative();
createRoot(document.getElementById('root')!).render(<App />);
