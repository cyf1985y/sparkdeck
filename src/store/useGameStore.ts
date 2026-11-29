import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { allCards, cardLookup } from '../data/cards';
import { buildDrawPile } from '../lib/deck';
import type { Card, GameSession, GameSettings, Player, Screen } from '../types';
import { useLibraryStore } from './useLibraryStore';

export const DEFAULT_SETTINGS: GameSettings = {
  selectedDecks: ['friends'],
  depthMode: 'progressive',
  includeWildcards: true,
  timerSeconds: null,
  maxPassesPerPlayer: 2,
};

export const MAX_PLAYERS = 12;
export const MAX_PASSES = 5;

interface GameState {
  screen: Screen;
  session: GameSession | null;
  draftSettings: GameSettings;
  draftNames: string[];
  setScreen: (screen: Screen) => void;
  setDraftSettings: (patch: Partial<GameSettings>) => void;
  setDraftNames: (names: string[]) => void;
  startGame: () => void;
  reveal: () => void;
  /** 已回答（功能卡則是「繼續」）：換下一張，問題卡會輪到下一位玩家。 */
  answer: () => void;
  /** 換一張：扣目前玩家一次 Pass，不換人。 */
  pass: () => void;
  /** 重置牌堆：重新洗牌、清空已抽紀錄，Pass 額度補滿。 */
  resetDeck: () => void;
  endGame: () => void;
}

const customCards = () => useLibraryStore.getState().customCards;

/** 從牌堆抽下一張；略過已不存在的卡（例如被刪掉的自訂題）。 */
function draw(session: GameSession, lookup: (id: string) => Card | undefined): GameSession {
  const previous = session.currentCardId ? lookup(session.currentCardId) : undefined;
  const pile = [...session.drawPileIds];
  let next: string | null = null;
  while (pile.length) {
    const id = pile.shift()!;
    if (lookup(id)) {
      next = id;
      break;
    }
  }
  return {
    ...session,
    drawPileIds: pile,
    currentCardId: next,
    phase: next ? 'playing' : 'finished',
    revealed: false,
    timerStartedAt: null,
    delegateActive: !!next && previous?.wildcardEffect === 'next_card_delegate',
  };
}

function freshPlayers(names: string[], passes: number): { players: Player[]; anonymous: boolean } {
  const cleaned = names.map((n) => n.trim()).filter(Boolean).slice(0, MAX_PLAYERS);
  if (cleaned.length === 0) {
    return { players: [{ id: 'everyone', name: '全場', passesRemaining: passes }], anonymous: true };
  }
  return {
    players: cleaned.map((name, i) => ({ id: `p${i + 1}`, name, passesRemaining: passes })),
    anonymous: false,
  };
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      screen: 'setup',
      session: null,
      draftSettings: DEFAULT_SETTINGS,
      draftNames: [],
      setScreen: (screen) => set({ screen }),
      setDraftSettings: (patch) => set((s) => ({ draftSettings: { ...s.draftSettings, ...patch } })),
      setDraftNames: (draftNames) => set({ draftNames }),

      startGame: () => {
        const { draftSettings, draftNames } = get();
        const custom = customCards();
        const settings = { ...draftSettings, selectedDecks: [...draftSettings.selectedDecks] };
        const base: GameSession = {
          settings,
          ...freshPlayers(draftNames, settings.maxPassesPerPlayer),
          currentPlayerIndex: 0,
          drawPileIds: buildDrawPile(allCards(custom), settings),
          discardedIds: [],
          currentCardId: null,
          phase: 'playing',
          revealed: false,
          timerStartedAt: null,
          delegateActive: false,
          answeredCount: 0,
        };
        set({ session: draw(base, cardLookup(custom)), screen: 'game' });
      },

      reveal: () => {
        const { session } = get();
        if (!session?.currentCardId || session.revealed) return;
        const card = cardLookup(customCards())(session.currentCardId);
        let players = session.players;
        if (card?.wildcardEffect === 'grant_pass') {
          players = players.map((p, i) =>
            i === session.currentPlayerIndex ? { ...p, passesRemaining: p.passesRemaining + 1 } : p,
          );
        }
        set({
          session: {
            ...session,
            players,
            revealed: true,
            timerStartedAt:
              card?.type === 'question' && session.settings.timerSeconds ? Date.now() : null,
          },
        });
      },

      answer: () => {
        const { session } = get();
        if (!session?.currentCardId || !session.revealed) return;
        const lookup = cardLookup(customCards());
        const isQuestion = lookup(session.currentCardId)?.type !== 'wildcard';
        set({
          session: draw(
            {
              ...session,
              discardedIds: [...session.discardedIds, session.currentCardId],
              answeredCount: session.answeredCount + (isQuestion ? 1 : 0),
              currentPlayerIndex: isQuestion
                ? (session.currentPlayerIndex + 1) % session.players.length
                : session.currentPlayerIndex,
            },
            lookup,
          ),
        });
      },

      pass: () => {
        const { session } = get();
        if (!session?.currentCardId || !session.revealed) return;
        const lookup = cardLookup(customCards());
        if (lookup(session.currentCardId)?.type === 'wildcard') return;
        const player = session.players[session.currentPlayerIndex];
        if (player.passesRemaining <= 0) return;
        set({
          session: draw(
            {
              ...session,
              players: session.players.map((p) =>
                p.id === player.id ? { ...p, passesRemaining: p.passesRemaining - 1 } : p,
              ),
              discardedIds: [...session.discardedIds, session.currentCardId],
            },
            lookup,
          ),
        });
      },

      resetDeck: () => {
        const { session } = get();
        if (!session) return;
        const custom = customCards();
        set({
          session: draw(
            {
              ...session,
              players: session.players.map((p) => ({
                ...p,
                passesRemaining: session.settings.maxPassesPerPlayer,
              })),
              currentPlayerIndex: 0,
              drawPileIds: buildDrawPile(allCards(custom), session.settings),
              discardedIds: [],
              currentCardId: null,
              answeredCount: 0,
            },
            cardLookup(custom),
          ),
        });
      },

      endGame: () => set({ session: null, screen: 'setup' }),
    }),
    {
      name: 'sparkdeck-game',
      version: 1,
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
