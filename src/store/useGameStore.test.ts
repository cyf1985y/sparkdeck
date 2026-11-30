import { beforeEach, describe, expect, it } from 'vitest';
import { cardLookup } from '../data/cards';
import type { DraftPlayer } from '../types';
import { DEFAULT_SETTINGS, useGameStore } from './useGameStore';

const lookup = cardLookup([]);
const game = () => useGameStore.getState();
const session = () => game().session!;
const current = () => lookup(session().currentCardId!)!;
const draft = (names: string[]): DraftPlayer[] => names.map((name, i) => ({ id: `d${i}`, name, away: false }));

function start(names: string[], patch = {}) {
  useGameStore.setState({
    session: null,
    draftPlayers: draft(names),
    draftSettings: { ...DEFAULT_SETTINGS, selectedDecks: ['friends', 'workplace'], ...patch },
  });
  game().startGame();
}

/** 把目前的功能卡翻完跳過，停在下一張問題卡（未翻開）。 */
function skipWildcards() {
  while (session().phase === 'playing' && current().type === 'wildcard') {
    game().reveal();
    game().answer();
  }
}

describe('game store', () => {
  beforeEach(() => start(['小安', '阿哲', 'Mia'], { includeWildcards: false }));

  it('starts on a face-down card with full passes', () => {
    expect(game().screen).toBe('game');
    expect(session().revealed).toBe(false);
    expect(session().players.map((p) => p.passesRemaining)).toEqual([2, 2, 2]);
    expect(session().currentCardId).not.toBeNull();
  });

  it('ignores answer and pass until the card is revealed', () => {
    const id = session().currentCardId;
    game().answer();
    game().pass();
    expect(session().currentCardId).toBe(id);
  });

  it('answer rotates players and never repeats a card', () => {
    const seen = new Set<string>();
    const turns: number[] = [];
    while (session().phase === 'playing') {
      expect(seen.has(session().currentCardId!)).toBe(false);
      seen.add(session().currentCardId!);
      turns.push(session().currentPlayerIndex);
      game().reveal();
      game().answer();
    }
    expect(turns.slice(0, 5)).toEqual([0, 1, 2, 0, 1]);
    expect(session().currentCardId).toBeNull();
    expect(session().answeredCount).toBe(seen.size);
    expect(session().discardedIds).toHaveLength(seen.size);
  });

  it('pass spends one pass, keeps the same player, and stops at zero', () => {
    for (const left of [1, 0]) {
      const id = session().currentCardId;
      game().reveal();
      game().pass();
      expect(session().currentCardId).not.toBe(id);
      expect(session().currentPlayerIndex).toBe(0);
      expect(session().players[0].passesRemaining).toBe(left);
    }
    const id = session().currentCardId;
    game().reveal();
    game().pass();
    expect(session().currentCardId).toBe(id);
    expect(session().players[1].passesRemaining).toBe(2);
  });

  it('shares one pass pool when no names are given', () => {
    start([]);
    expect(session().anonymous).toBe(true);
    expect(session().players).toHaveLength(1);
  });

  it('resetDeck reshuffles, clears history and refills passes', () => {
    game().reveal();
    game().pass();
    game().reveal();
    game().answer();
    game().resetDeck();
    expect(session().discardedIds).toEqual([]);
    expect(session().players[0].passesRemaining).toBe(2);
    expect(session().currentPlayerIndex).toBe(0);
    expect(session().phase).toBe('playing');
  });

  it('wildcards keep the turn; grant_pass adds a pass once; delegate and pick flag the next card', () => {
    let sawGrant = false;
    let sawDelegate = false;
    let sawPick = false;
    for (let attempt = 0; attempt < 40 && !(sawGrant && sawDelegate && sawPick); attempt++) {
      start(['A', 'B'], { selectedDecks: ['friends'], depthMode: 'mixed' });
      while (session().phase === 'playing') {
        const card = current();
        const before = session();
        game().reveal();
        game().reveal(); // 重複翻牌不應重複加 Pass
        if (card.wildcardEffect === 'grant_pass') {
          sawGrant = true;
          expect(session().players[before.currentPlayerIndex].passesRemaining).toBe(
            before.players[before.currentPlayerIndex].passesRemaining + 1,
          );
        }
        game().answer();
        if (card.type === 'wildcard') {
          expect(session().currentPlayerIndex).toBe(before.currentPlayerIndex);
          expect(session().answeredCount).toBe(before.answeredCount);
        }
        if (card.wildcardEffect === 'next_card_delegate') {
          sawDelegate = true;
          expect(session().delegateActive).toBe(true);
        } else {
          expect(session().delegateActive).toBe(false);
        }
        if (card.wildcardEffect === 'next_card_pick_player') {
          sawPick = true;
          expect(session().pickActive).toBe(true);
        } else {
          expect(session().pickActive).toBe(false);
        }
      }
    }
    expect(sawGrant && sawDelegate && sawPick).toBe(true);
    skipWildcards();
  });

  it('leaves away players out of the rotation, in roster order', () => {
    useGameStore.setState({
      session: null,
      draftPlayers: [
        { id: 'a', name: '阿明', away: false },
        { id: 'b', name: '小美', away: true },
        { id: 'c', name: '大雄', away: false },
      ],
      draftSettings: { ...DEFAULT_SETTINGS, selectedDecks: ['friends'], includeWildcards: false },
    });
    game().startGame();
    expect(session().anonymous).toBe(false);
    expect(session().players.map((p) => p.name)).toEqual(['阿明', '大雄']);
    expect(session().currentPlayerIndex).toBe(0);
    // 草稿名單不因開局而改變。
    expect(game().draftPlayers.find((p) => p.id === 'b')?.away).toBe(true);
  });

  it('treats an all-away roster as anonymous', () => {
    useGameStore.setState({
      session: null,
      draftPlayers: [
        { id: 'a', name: '阿明', away: true },
        { id: 'b', name: '小美', away: true },
      ],
    });
    game().startGame();
    expect(session().anonymous).toBe(true);
    expect(session().players).toHaveLength(1);
  });

  it('editing the draft roster does not touch the running session', () => {
    const before = session();
    game().toggleDraftPlayerAway('d0');
    game().removeDraftPlayer('d1');
    game().addDraftPlayer('新來的');
    expect(session()).toBe(before);
  });
});

describe('draft roster', () => {
  beforeEach(() => useGameStore.setState({ draftPlayers: [] }));
  const names = () => game().draftPlayers.map((p) => p.name);

  it('trims, truncates and rejects empty or duplicate names', () => {
    expect(game().addDraftPlayer('  小美  ')).toBe('ok');
    expect(game().addDraftPlayer('   ')).toBe('empty');
    expect(game().addDraftPlayer('小美')).toBe('duplicate');
    expect(game().addDraftPlayer('一二三四五六七八九十甲乙丙')).toBe('ok');
    expect(names()).toEqual(['小美', '一二三四五六七八九十甲乙']);
  });

  it('gives every player a unique stable id', () => {
    game().fillExamplePlayers();
    const ids = game().draftPlayers.map((p) => p.id);
    expect(new Set(ids).size).toBe(4);
    game().toggleDraftPlayerAway(ids[1]);
    expect(game().draftPlayers.map((p) => p.id)).toEqual(ids);
  });

  it('counts away players toward the 12-player limit', () => {
    for (let i = 1; i <= 12; i++) expect(game().addDraftPlayer(`P${i}`)).toBe('ok');
    for (const p of game().draftPlayers) game().toggleDraftPlayerAway(p.id);
    expect(game().addDraftPlayer('P13')).toBe('full');
    expect(game().draftPlayers).toHaveLength(12);
  });

  it('fills the example only when the roster is empty', () => {
    game().fillExamplePlayers();
    expect(names()).toEqual(['阿明', '小美', '大雄', '怡君']);
    game().removeDraftPlayer(game().draftPlayers[0].id);
    game().fillExamplePlayers();
    expect(names()).toEqual(['小美', '大雄', '怡君']);
  });

  it('toggling away keeps the position', () => {
    game().fillExamplePlayers();
    const id = game().draftPlayers[1].id;
    game().toggleDraftPlayerAway(id);
    game().toggleDraftPlayerAway(id);
    expect(names()).toEqual(['阿明', '小美', '大雄', '怡君']);
    expect(game().draftPlayers[1].away).toBe(false);
  });

  it('shuffle keeps the same members with their away state, and can be undone', () => {
    game().fillExamplePlayers();
    game().toggleDraftPlayerAway(game().draftPlayers[2].id);
    const original = game().draftPlayers;
    const before = game().shuffleDraftPlayers();
    expect(before).toEqual(original.map((p) => p.id));
    const after = game().draftPlayers;
    expect([...after].sort((a, b) => a.id.localeCompare(b.id))).toEqual(
      [...original].sort((a, b) => a.id.localeCompare(b.id)),
    );
    game().setDraftPlayerOrder(before);
    expect(game().draftPlayers).toEqual(original);
  });

  it('setDraftPlayerOrder ignores unknown ids and keeps unlisted players', () => {
    game().fillExamplePlayers();
    const [a, b, c, d] = game().draftPlayers.map((p) => p.id);
    game().setDraftPlayerOrder([c, 'ghost', a]);
    expect(game().draftPlayers.map((p) => p.id)).toEqual([c, a, b, d]);
  });
});

describe('legacy mixed sessions', () => {
  it('can be continued and reset as mixed with three decks', () => {
    const decks = ['friends', 'workplace', 'couples'] as const;
    start(['A', 'B'], { selectedDecks: [...decks], depthMode: 'mixed' });
    // 首頁改版後設定頁不會產生這種 session，但舊資料可能有；store 不應改動它。
    expect(session().settings.depthMode).toBe('mixed');
    const before = session().answeredCount;
    skipWildcards();
    game().reveal();
    game().answer();
    expect(session().answeredCount).toBe(before + 1);
    game().resetDeck();
    expect(session().settings.depthMode).toBe('mixed');
    expect(session().settings.selectedDecks).toEqual([...decks]);
    expect(session().phase).toBe('playing');
    expect(session().discardedIds).toEqual([]);
  });
});

describe('game store timers', () => {
  beforeEach(() => start(['小安', '阿哲', 'Mia'], { includeWildcards: false }));

  it('timer starts on reveal only when enabled', () => {
    game().reveal();
    expect(session().timerStartedAt).toBeNull();
    start(['A'], { includeWildcards: false, timerSeconds: 60 });
    expect(session().timerStartedAt).toBeNull();
    game().reveal();
    expect(session().timerStartedAt).toBeTypeOf('number');
  });
});
