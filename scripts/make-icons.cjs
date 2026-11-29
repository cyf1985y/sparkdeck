// 從 SVG 產生 PWA 用的 PNG icon：node scripts/make-icons.cjs
const { chromium } = require('playwright');
const path = require('node:path');

const art = (scale) => `<g transform="translate(256 256) scale(${scale}) translate(-256 -256) rotate(-8 256 256)">
  <rect x="150" y="104" width="212" height="304" rx="30" fill="#FFFDF8"/>
  <path d="M256 176l22 58 58 22-58 22-22 58-22-58-58-22 58-22z" fill="#C8401B"/></g>`;
const svg = (radius, scale) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%"><rect width="512" height="512" rx="${radius}" fill="#C8401B"/>${art(scale)}</svg>`;

const targets = [
  { file: 'icon-192.png', size: 192, radius: 112, scale: 1 },
  { file: 'icon-512.png', size: 512, radius: 112, scale: 1 },
  { file: 'icon-maskable-512.png', size: 512, radius: 0, scale: 0.78 },
  { file: 'apple-touch-icon.png', size: 180, radius: 0, scale: 0.9 },
];

(async () => {
  const browser = await chromium.launch();
  for (const t of targets) {
    const page = await browser.newPage({ viewport: { width: t.size, height: t.size } });
    await page.setContent(`<body style="margin:0;background:transparent">${svg(t.radius, t.scale)}</body>`);
    await page.screenshot({ path: path.join(__dirname, '../public', t.file), omitBackground: true });
    await page.close();
  }
  await browser.close();
})();
