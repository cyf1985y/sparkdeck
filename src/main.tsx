import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* 系統開啟減少動態效果時，motion 的位移／縮放／版面動畫一律直接到位，只留透明度。 */}
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
);

// 中文字型的 @font-face 很大，延後載入，不擋住第一次畫面。
void import('./fonts').then(({ warmFontCache }) => warmFontCache());
