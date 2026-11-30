import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { allCards, cardLookup } from '../data/cards';
import { ALL_DECKS, DEPTH_MODES, TIMER_OPTIONS } from '../data/decks';
import { buildDrawPile, shuffle } from '../lib/deck';
import type { Card, DraftPlayer, GameSession, GameSettings, Player, Screen } from '../types';
import { useLibraryStore } from './useLibraryStore';

export const DEFAULT_SETTINGS: GameSettings = {
  selectedDecks: ['friends'],
  depthMode: 'progressive',
  includeWildcards: true,
  timerSeconds: null,
  maxPassesPerPlayer: 2,
};

/** 名單上限，包含暫離的成員。 */
export const MAX_PLAYERS = 12;
export const MAX_PASSES = 5;
export const MAX_NAME_LENGTH = 12;
export const EXAMPLE_PLAYER_NAMES = ['阿明', '小美', '大雄', '怡君'];

export type AddPlayerResult = 'ok' | 'empty' | 'full' | 'duplicate';

/** 寫進 localStorage 的欄位。 */
export interface PersistedGame {
  screen: Screen;
  session: GameSession | null;
  draftSettings: GameSettings;
  draftPlayers: DraftPlayer[];
}

interface GameState extends PersistedGame {
  setScreen: (screen: Screen) => void;
  setDraftSettings: (patch: Partial<GameSettings>) => void;
  addDraftPlayer: (name: string) => AddPlayerResult;
  removeDraftPlayer: (id: string) => void;
  toggleDraftPlayerAway: (id: string) => void;
  /** 打亂整份名單（暫離者一起移動），回傳打亂前的 id 順序供復原。 */
  shuffleDraftPlayers: () => string[];
  /** 依 id 順序重排；不在清單裡的成員依原順序接在後面。 */
  setDraftPlayerOrder: (ids: string[]) => void;
  /** 名單為空時帶入範例成員。 */
  fillExamplePlayers: () => void;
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
    pickActive: !!next && previous?.wildcardEffect === 'next_card_pick_player',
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

export function newPlayerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** 在場成員依名單順序的暱稱，開局與畫面編號都用這一份。 */
export function presentNames(players: readonly DraftPlayer[]): string[] {
  return players.filter((p) => !p.away).map((p) => p.name);
}

// ---------- 持久化資料的正規化（不信任任何輸入、不拋例外） ----------

const SCREENS: Screen[] = ['setup', 'game', 'favorites', 'custom'];
const DECK_IDS = new Set<string>(ALL_DECKS.map((d) => d.id));
const DEPTH_MODE_IDS = new Set<string>(DEPTH_MODES.map((m) => m.id));
const TIMER_VALUES = TIMER_OPTIONS.map((o) => o.value);

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function normalizeSettings(raw: unknown): GameSettings {
  const out: GameSettings = { ...DEFAULT_SETTINGS, selectedDecks: [...DEFAULT_SETTINGS.selectedDecks] };
  if (!isRecord(raw)) return out;
  if (Array.isArray(raw.selectedDecks)) {
    const decks: GameSettings['selectedDecks'] = [];
    for (const id of raw.selectedDecks) {
      if (typeof id === 'string' && DECK_IDS.has(id) && !decks.includes(id as never)) {
        decks.push(id as GameSettings['selectedDecks'][number]);
      }
    }
    out.selectedDecks = decks;
  }
  // 設定頁不再提供「隨機混搭」：草稿中的 mixed 明確改為 progressive（不依賴預設值恰好相同）。
  // 只用於草稿；session.settings 不經過這裡，進行中的 mixed 對局原樣保留。
  if (raw.depthMode === 'mixed') {
    out.depthMode = 'progressive';
  } else if (typeof raw.depthMode === 'string' && DEPTH_MODE_IDS.has(raw.depthMode)) {
    out.depthMode = raw.depthMode as GameSettings['depthMode'];
  }
  if (typeof raw.includeWildcards === 'boolean') out.includeWildcards = raw.includeWildcards;
  if (TIMER_VALUES.includes(raw.timerSeconds as number | null)) {
    out.timerSeconds = raw.timerSeconds as number | null;
  }
  const passes = raw.maxPassesPerPlayer;
  if (typeof passes === 'number' && Number.isInteger(passes) && passes >= 0 && passes <= MAX_PASSES) {
    out.maxPassesPerPlayer = passes;
  }
  return out;
}

function normalizePlayers(raw: Record<string, unknown>): DraftPlayer[] {
  const out: DraftPlayer[] = [];
  const ids = new Set<string>();
  if (Array.isArray(raw.draftPlayers)) {
    for (const item of raw.draftPlayers) {
      if (out.length >= MAX_PLAYERS) break;
      if (!isRecord(item) || typeof item.name !== 'string') continue;
      const name = item.name.trim().slice(0, MAX_NAME_LENGTH);
      if (!name) continue;
      let id = typeof item.id === 'string' && item.id ? item.id : '';
      if (!id || ids.has(id)) id = newPlayerId();
      ids.add(id);
      out.push({ id, name, away: typeof item.away === 'boolean' ? item.away : false });
    }
    return out;
  }
  if (Array.isArray(raw.draftNames)) {
    for (const item of raw.draftNames) {
      if (out.length >= MAX_PLAYERS) break;
      if (typeof item !== 'string') continue;
      const name = item.trim().slice(0, MAX_NAME_LENGTH);
      if (name) out.push({ id: newPlayerId(), name, away: false });
    }
  }
  return out;
}

function isSession(raw: unknown): raw is GameSession {
  if (!isRecord(raw)) return false;
  const { players, currentPlayerIndex: idx } = raw;
  return (
    Array.isArray(players) &&
    players.length > 0 &&
    players.every(
      (p) => isRecord(p) && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.passesRemaining === 'number',
    ) &&
    typeof idx === 'number' &&
    Number.isInteger(idx) &&
    idx >= 0 &&
    idx < players.length &&
    Array.isArray(raw.drawPileIds) &&
    Array.isArray(raw.discardedIds) &&
    (raw.phase === 'playing' || raw.phase === 'finished') &&
    isRecord(raw.settings)
  );
}

function defaultPersisted(): PersistedGame {
  return { screen: 'setup', session: null, draftSettings: normalizeSettings(undefined), draftPlayers: [] };
}

/** 把任何來源的持久化資料整理成合法的 PersistedGame；session 通過形狀檢查就原樣保留。 */
export function normalizePersistedGame(raw: unknown): PersistedGame {
  try {
    if (!isRecord(raw)) return defaultPersisted();
    const session = isSession(raw.session) ? raw.session : null;
    let screen: Screen = SCREENS.includes(raw.screen as Screen) ? (raw.screen as Screen) : 'setup';
    if (screen === 'game' && !session) screen = 'setup';
    return {
      screen,
      session,
      draftSettings: normalizeSettings(raw.draftSettings),
      draftPlayers: normalizePlayers(raw),
    };
  } catch {
    return defaultPersisted();
  }
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      screen: 'setup',
      session: null,
      draftSettings: DEFAULT_SETTINGS,
      draftPlayers: [],
      setScreen: (screen) => set({ screen }),
      setDraftSettings: (patch) => set((s) => ({ draftSettings: { ...s.draftSettings, ...patch } })),

      addDraftPlayer: (input) => {
        const name = input.trim().slice(0, MAX_NAME_LENGTH);
        const players = get().draftPlayers;
        if (!name) return 'empty';
        if (players.length >= MAX_PLAYERS) return 'full';
        if (players.some((p) => p.name === name)) return 'duplicate';
        set({ draftPlayers: [...players, { id: newPlayerId(), name, away: false }] });
        return 'ok';
      },

      removeDraftPlayer: (id) => set((s) => ({ draftPlayers: s.draftPlayers.filter((p) => p.id !== id) })),

      toggleDraftPlayerAway: (id) =>
        set((s) => ({
          draftPlayers: s.draftPlayers.map((p) => (p.id === id ? { ...p, away: !p.away } : p)),
        })),

      shuffleDraftPlayers: () => {
        const players = get().draftPlayers;
        const before = players.map((p) => p.id);
        if (players.length < 2) return before;
        let next = shuffle(players);
        // 洗出原順序時重洗，最多 5 次；仍不保證一定改變。
        for (let i = 0; i < 4 && next.every((p, j) => p.id === before[j]); i++) next = shuffle(players);
        set({ draftPlayers: next });
        return before;
      },

      setDraftPlayerOrder: (ids) =>
        set((s) => {
          const byId = new Map(s.draftPlayers.map((p) => [p.id, p]));
          const ordered = ids.flatMap((id) => {
            const p = byId.get(id);
            if (!p) return [];
            byId.delete(id);
            return [p];
          });
          return { draftPlayers: [...ordered, ...byId.values()] };
        }),

      fillExamplePlayers: () => {
        if (get().draftPlayers.length > 0) return;
        set({ draftPlayers: EXAMPLE_PLAYER_NAMES.map((name) => ({ id: newPlayerId(), name, away: false })) });
      },

      startGame: () => {
        const { draftSettings, draftPlayers } = get();
        const custom = customCards();
        const settings = { ...draftSettings, selectedDecks: [...draftSettings.selectedDecks] };
        const base: GameSession = {
          settings,
          ...freshPlayers(presentNames(draftPlayers), settings.maxPassesPerPlayer),
          currentPlayerIndex: 0,
          drawPileIds: buildDrawPile(allCards(custom), settings),
          discardedIds: [],
          currentCardId: null,
          phase: 'playing',
          revealed: false,
          timerStartedAt: null,
          delegateActive: false,
          pickActive: false,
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
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: (s): PersistedGame => ({
        screen: s.screen,
        session: s.session,
        draftSettings: s.draftSettings,
        draftPlayers: s.draftPlayers,
      }),
      // 版本是數字且不等於 2 時呼叫（含 0 與 1）。回傳的是 state 本身。
      migrate: (persisted) => normalizePersistedGame(persisted),
      // 每次 rehydrate 都會經過：涵蓋缺版本、同版本但內容壞掉的資料。
      merge: (persisted, current) => {
        if (persisted === undefined || persisted === null) return current;
        return { ...current, ...normalizePersistedGame(persisted) };
      },
      onRehydrateStorage: () => (_state, error) => {
        if (error) console.warn('讀取上次的設定失敗，已改用預設值。', error);
      },
    },
  ),
);
