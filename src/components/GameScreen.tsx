import { ArrowRight, Check, Heart, PartyPopper, RotateCcw, Shuffle, X } from 'lucide-react';
import { useState } from 'react';
import { cardLookup } from '../data/cards';
import { useGameStore } from '../store/useGameStore';
import { useLibraryStore } from '../store/useLibraryStore';
import type { GameSession } from '../types';
import { CardDeck } from './CardDeck';
import { PlayerBar } from './PlayerBar';
import { btnGhost, btnPrimary, btnSecondary, ConfirmDialog } from './ui';

export function GameScreen({ session }: { session: GameSession }) {
  const { reveal, answer, pass, resetDeck, endGame, setScreen } = useGameStore.getState();
  const customCards = useLibraryStore((s) => s.customCards);
  const favorites = useLibraryStore((s) => s.favoriteCardIds);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const [exitDirection, setExitDirection] = useState(1);
  const [confirm, setConfirm] = useState<'end' | 'reset' | null>(null);

  const card = session.currentCardId ? cardLookup(customCards)(session.currentCardId) : undefined;
  const player = session.players[session.currentPlayerIndex];
  const total = session.discardedIds.length + session.drawPileIds.length + (card ? 1 : 0);
  const position = session.discardedIds.length + (card ? 1 : 0);

  const next = (direction: number, action: () => void) => {
    setExitDirection(direction);
    action();
  };

  return (
    // 手機橫放（land）：左欄是卡片，右欄由上而下是頂列、輪到誰、按鈕。DOM 順序不變，只靠格線放位置。
    <div className="flex h-full flex-col land:grid land:grid-cols-[minmax(0,1fr)_17rem] land:grid-rows-[auto_auto_minmax(0,1fr)_auto] land:gap-x-1">
      <header className="flex items-center gap-2 px-2 pb-2 land:col-start-2 land:row-start-1 land:px-0">

        <button type="button" className={btnGhost} onClick={() => setConfirm('end')}>
          <X className="size-5" aria-hidden="true" />
          結束
        </button>
        <div className="flex-1 px-1">
          <div
            className="h-1.5 overflow-hidden rounded-full bg-line"
            role="progressbar"
            aria-label="牌堆進度"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={position}
          >
            <div
              className="h-full rounded-full bg-spark transition-[width] duration-300"
              style={{ width: `${total ? (position / total) * 100 : 100}%` }}
            />
          </div>
          <p className="mt-1 text-center text-xs font-medium tabular-nums text-muted">
            第 {position} 張，共 {total} 張
          </p>
        </div>
        <button type="button" className={btnGhost} onClick={() => setConfirm('reset')}>
          <RotateCcw className="size-4" aria-hidden="true" />
          重置
        </button>
      </header>

      {session.phase === 'finished' || !card ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center land:col-span-2 land:row-span-3 land:row-start-2 land:overflow-y-auto">

          <PartyPopper className="size-14 text-spark" aria-hidden="true" />
          <h2 className="text-2xl font-bold">牌堆抽完了</h2>
          <p className="text-muted">
            這一局聊了 {session.answeredCount} 題。想繼續的話，可以重新洗牌再來一輪，或回去換個情境。
          </p>
          <div className="mt-2 flex w-full flex-col gap-2">
            <button type="button" className={btnPrimary} onClick={resetDeck}>
              <Shuffle className="size-5" aria-hidden="true" />
              重新洗牌再一輪
            </button>
            <button type="button" className={btnSecondary} onClick={() => setScreen('favorites')}>
              <Heart className="size-5" aria-hidden="true" />
              看收藏的題目
            </button>
            <button type="button" className={btnSecondary} onClick={endGame}>
              換個情境
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="land:col-start-2 land:row-start-2">
            <PlayerBar session={session} />
          </div>
          <div className="flex min-h-0 flex-1 flex-col px-5 pb-6 land:col-start-1 land:row-span-4 land:row-start-1 land:px-3 land:pb-1">

            <CardDeck
              card={card}
              revealed={session.revealed}
              remaining={session.drawPileIds.length}
              delegateActive={session.delegateActive}
              pickActive={!!session.pickActive}
              exitDirection={exitDirection}
              onReveal={reveal}
              onSwipe={(direction) => next(direction, answer)}
            />
          </div>
          {/* 橫放時右欄窄：「已回答」排第一列滿寬，換牌與收藏在下一列。 */}
          <div className="flex gap-2 px-5 land:col-start-2 land:row-start-4 land:flex-wrap land:px-0 land:pr-2">

            {!session.revealed ? (
              <button type="button" className={`${btnPrimary} flex-1`} onClick={reveal}>
                翻牌
              </button>
            ) : card.type === 'wildcard' ? (
              <button type="button" className={`${btnPrimary} flex-1`} onClick={() => next(1, answer)}>
                繼續抽下一張
                <ArrowRight className="size-5" aria-hidden="true" />
              </button>
            ) : (
              <>
                {/* 窄螢幕：文字不換行、縮內距，360px 以下藏圖示讓字放得下。 */}
                <button
                  type="button"
                  className={`${btnSecondary} flex-1 px-3 whitespace-nowrap`}
                  disabled={player.passesRemaining <= 0}
                  onClick={() => next(-1, pass)}
                >
                  <Shuffle className="size-5 shrink-0 max-[359px]:hidden" aria-hidden="true" />
                  {player.passesRemaining > 0 ? `換一張 ×${player.passesRemaining}` : '換牌用完了'}
                </button>
                <button
                  type="button"
                  className={`${btnSecondary} w-13 px-0`}
                  aria-pressed={favorites.includes(card.id)}
                  aria-label="收藏這題"
                  onClick={() => toggleFavorite(card.id)}
                >
                  <Heart
                    className={`size-5 ${favorites.includes(card.id) ? 'fill-lv3 text-lv3' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  className={`${btnPrimary} flex-1 px-3 whitespace-nowrap land:order-first land:basis-full`}
                  onClick={() => next(1, answer)}
                >
                  <Check className="size-5 shrink-0 max-[359px]:hidden" aria-hidden="true" />
                  已回答
                </button>
              </>
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirm === 'end'}
        title="結束這一局？"
        body="已抽過的紀錄會清除，收藏的題目會保留。"
        confirmLabel="結束"
        cancelLabel="繼續玩"
        onConfirm={endGame}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'reset'}
        title="重置牌堆？"
        body="所有卡片重新洗牌，抽過的題目會再出現，每個人的換牌額度也會補滿。"
        confirmLabel="重置"
        onConfirm={resetDeck}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
