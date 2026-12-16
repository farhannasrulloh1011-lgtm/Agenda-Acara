// tests/test-entry.jsx — entry yang dibundle esbuild lalu dievaluasi di jsdom
import { createRoot } from 'react-dom/client';
import App from '../src/App.jsx';

createRoot(document.getElementById('root')).render(<App />);
