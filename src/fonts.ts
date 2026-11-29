import '@fontsource/noto-sans-tc/400.css';
import '@fontsource/noto-sans-tc/500.css';
import '@fontsource/noto-sans-tc/700.css';

const FAMILY = '"Noto Sans TC"';
const WEIGHTS = [400, 500, 700];
const FONT_FILE = /\.woff2?$/;

/** 等 service worker 接管這個頁面；之後的字型請求才會進離線快取。 */
async function serviceWorkerInControl(): Promise<void> {
  await navigator.serviceWorker.ready;
  if (navigator.serviceWorker.controller) return;
  await new Promise<void>((resolve) =>
    navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }),
  );
}

/** App 內所有會顯示的非 ASCII 字元：打包後的主程式含全部介面文字與種子題庫。 */
async function appCharacters(): Promise<string> {
  const chars = new Set(document.body.innerText);
  const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src]');
  if (entry) {
    const source = await (await fetch(entry.src)).text();
    for (const ch of source) chars.add(ch);
  }
  return [...chars].filter((ch) => ch.charCodeAt(0) > 0x7f).join('');
}

/**
 * 第一次造訪就把 App 用得到的字型子集放進離線快取。
 * 字型切成上百個子集，這裡只載入實際用到的字所在的子集。
 */
export async function warmFontCache(): Promise<void> {
  if (!('serviceWorker' in navigator) || !('fonts' in document)) return;
  try {
    await serviceWorkerInControl();
    const text = await appCharacters();
    await Promise.all(WEIGHTS.map((w) => document.fonts.load(`${w} 16px ${FAMILY}`, text)));
    // service worker 接管前就載入的字型沒經過它，重新請求一次才會被快取（走 HTTP 快取，不重複下載）。
    const loaded = performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((url) => FONT_FILE.test(url));
    await Promise.all([...new Set(loaded)].map((url) => fetch(url).catch(() => undefined)));
  } catch {
    // 快取字型只是加分，失敗時維持原本用到才載入的行為。
  }
}
