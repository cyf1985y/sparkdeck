import { useState } from 'react';
import { CustomDeckView } from './components/CustomDeckView';
import { FavoritesView } from './components/FavoritesView';
import { GameScreen } from './components/GameScreen';
import { GameSetup } from './components/GameSetup';
import { ConfirmDialog } from './components/ui';
import { decodeShare, readShareHash } from './lib/customDeck';
import type { CustomCardInput } from './lib/customDeck';
import { useGameStore } from './store/useGameStore';
import { useLibraryStore } from './store/useLibraryStore';

interface PendingImport {
  cards: CustomCardInput[];
  error?: string;
}

/** 開啟分享連結（#import=...）時，先解析出待匯入的題目。 */
function readPendingImport(): PendingImport | null {
  const payload = readShareHash(window.location.hash);
  if (!payload) return null;
  try {
    return { cards: decodeShare(payload).cards };
  } catch (err) {
    return { cards: [], error: err instanceof Error ? err.message : '分享連結無法讀取。' };
  }
}

function clearHash() {
  history.replaceState(null, '', window.location.pathname + window.location.search);
}

export default function App() {
  const screen = useGameStore((s) => s.screen);
  const session = useGameStore((s) => s.session);
  const setScreen = useGameStore((s) => s.setScreen);
  const [pendingImport, setPendingImport] = useState(readPendingImport);
  const [notice, setNotice] = useState('');

  const back = () => setScreen(session ? 'game' : 'setup');
  const current = screen === 'game' && !session ? 'setup' : screen;
  const canImport = !!pendingImport && pendingImport.cards.length > 0;

  return (
    // 寬又高的螢幕收成置中的手機寬卡片，避免內容在大畫面上散開、視線跳動。
    // 手機橫放（land）時用滿寬度，左右留出瀏海的安全區。
    <div className="framed:flex framed:h-dvh framed:items-center framed:justify-center framed:bg-paper-wide framed:p-4">
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] framed:h-full framed:max-h-[860px] framed:overflow-hidden framed:rounded-[28px] framed:border framed:border-line framed:bg-paper framed:pt-4 framed:pb-4 framed:shadow-xl land:max-w-4xl land:pt-[max(0.5rem,env(safe-area-inset-top))] land:pr-[env(safe-area-inset-right)] land:pb-[max(0.5rem,env(safe-area-inset-bottom))] land:pl-[env(safe-area-inset-left)]">
      <main className="min-h-0 flex-1">
        {current === 'setup' && <GameSetup />}
        {current === 'game' && session && <GameScreen session={session} />}
        {current === 'favorites' && <FavoritesView onBack={back} />}
        {current === 'custom' && <CustomDeckView key={notice} onBack={() => setScreen('setup')} notice={notice} />}
      </main>

      <ConfirmDialog
        open={pendingImport !== null}
        title={canImport ? `匯入 ${pendingImport.cards.length} 張分享的題目？` : '這個分享連結打不開'}
        body={
          canImport ? (
            <>
              <p>題目會加進你的私房牌組，只存在這支手機上。</p>
              <p className="mt-2 text-ink">「{pendingImport.cards[0].prompt}」{pendingImport.cards.length > 1 && '等'}</p>
            </>
          ) : (
            (pendingImport?.error ?? '連結裡沒有可用的題目。')
          )
        }
        confirmLabel={canImport ? '匯入' : '知道了'}
        cancelLabel={canImport ? '不用了' : '關閉'}
        onConfirm={() => {
          if (!canImport) return;
          const added = useLibraryStore.getState().importCustomCards(pendingImport.cards);
          setNotice(added ? `已匯入 ${added} 張分享的題目。` : '這些題目你都已經有了。');
          setScreen('custom');
        }}
        onClose={() => {
          clearHash();
          setPendingImport(null);
        }}
      />
    </div>
    </div>
  );
}
