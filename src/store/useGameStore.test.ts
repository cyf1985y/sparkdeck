import { beforeEach, describe, expect, it } from 'vitest';
import { cardLookup } from '../data/cards';
import { DEFAULT_SETTINGS, useGameStore } from './useGameStore';

const lookup = cardLookup([]);
const game = () => useGameStore.getState();
const session = () => game().session!;
const current = () => lookup(session().currentCardId!)!;

function start(names: string[], patch = {}) {
  useGameStore.setState({
    session: null,
    draftNames: names,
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

  it('wildcards keep the turn; grant_pass adds a pass once; delegate flags the next card', () => {
    let sawGrant = false;
    let sawDelegate = false;
    for (let attempt = 0; attempt < 40 && !(sawGrant && sawDelegate); attempt++) {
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
      }
    }
    expect(sawGrant && sawDelegate).toBe(true);
    skipWildcards();
  });

  it('timer starts on reveal only when enabled', () => {
    game().reveal();
    expect(session().timerStartedAt).toBeNull();
    start(['A'], { includeWildcards: false, timerSeconds: 60 });
    expect(session().timerStartedAt).toBeNull();
    game().reveal();
    expect(session().timerStartedAt).toBeTypeOf('number');
  });
});
