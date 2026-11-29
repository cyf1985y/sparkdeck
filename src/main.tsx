import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// 中文字型的 @font-face 很大，延後載入，不擋住第一次畫面。
void import('./fonts').then(({ warmFontCache }) => warmFontCache());
