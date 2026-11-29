import { Heart } from 'lucide-react';
import emptyFavorites from '../assets/art/empty-favorites.webp';
import { allCards } from '../data/cards';
import { useLibraryStore } from '../store/useLibraryStore';
import type { Card } from '../types';
import { btnGhost, DepthStars, PageHeader } from './ui';

export function FavoritesView({ onBack }: { onBack: () => void }) {
  const favorites = useLibraryStore((s) => s.favoriteCardIds);
  const customCards = useLibraryStore((s) => s.customCards);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const byId = new Map(allCards(customCards).map((c) => [c.id, c]));
  const cards = favorites.map((id) => byId.get(id)).filter((c): c is Card => !!c);

  return (
    <div className="flex h-full flex-col">
      <PageHeader title="收藏的題目" onBack={onBack} />
      {cards.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-10 text-center text-muted">
          <img src={emptyFavorites} alt="" aria-hidden="true" width={144} height={144} draggable={false} className="size-36" />
          <p>還沒有收藏。玩的時候遇到喜歡的題目，按愛心就會留在這裡。</p>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-4">
          {cards.map((card) => (
            <li key={card.id} className="rounded-2xl bg-card p-4 ring-1 ring-line">
              <div className="flex items-center justify-between">
                <DepthStars depth={card.depth} />
                <span className="text-xs font-medium text-muted">#{card.topic}</span>
              </div>
              <p className="mt-2 font-bold leading-relaxed">{card.prompt}</p>
              {card.followUpPrompts.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm text-muted">
                  {card.followUpPrompts.map((p) => (
                    <li key={p}>💬 {p}</li>
                  ))}
                </ul>
              )}
              <div className="mt-1 flex justify-end">
                <button type="button" className={btnGhost} onClick={() => toggleFavorite(card.id)}>
                  <Heart className="size-4 fill-lv3 text-lv3" aria-hidden="true" />
                  取消收藏
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
