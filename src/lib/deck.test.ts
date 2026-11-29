import { describe, expect, it } from 'vitest';
import { SEED_CARDS } from '../data/cards';
import type { Card, DeckCategory, DepthMode } from '../types';
import { buildDrawPile, mulberry32, selectPool, WILDCARD_GAP_MAX, WILDCARD_GAP_MIN } from './deck';

const byId = new Map(SEED_CARDS.map((c) => [c.id, c]));
const cardsOf = (ids: string[]): Card[] => ids.map((id) => byId.get(id)!);
const ALL: DeckCategory[] = ['freshmen', 'friends', 'parents', 'couples', 'workplace'];
const settings = (
  selectedDecks: DeckCategory[],
  depthMode: DepthMode,
  includeWildcards = true,
) => ({ selectedDecks, depthMode, includeWildcards });
const seeds = Array.from({ length: 50 }, (_, i) => i + 1);

describe('seed cards', () => {
  it('has 60 unique cards covering all five decks', () => {
    expect(SEED_CARDS).toHaveLength(60);
    expect(new Set(SEED_CARDS.map((c) => c.id)).size).toBe(60);
    for (const deck of ALL) {
      expect(SEED_CARDS.filter((c) => c.deckIds.includes(deck)).length).toBeGreaterThan(5);
    }
  });
});

describe('buildDrawPile', () => {
  it('never repeats a card, even when decks overlap', () => {
    for (const seed of seeds) {
      const pile = buildDrawPile(SEED_CARDS, settings(ALL, 'mixed'), mulberry32(seed));
      expect(new Set(pile).size).toBe(pile.length);
    }
  });

  it('only includes cards from the selected decks', () => {
    const pile = cardsOf(buildDrawPile(SEED_CARDS, settings(['parents'], 'mixed'), mulberry32(1)));
    expect(pile.length).toBeGreaterThan(0);
    expect(pile.every((c) => c.deckIds.includes('parents'))).toBe(true);
  });

  it('includes every eligible question card', () => {
    const { questions } = selectPool(SEED_CARDS, settings(ALL, 'mixed'));
    const pile = cardsOf(buildDrawPile(SEED_CARDS, settings(ALL, 'mixed'), mulberry32(3)));
    expect(pile.filter((c) => c.type === 'question')).toHaveLength(questions.length);
    expect(questions).toHaveLength(55);
  });

  it('warmup_only draws only Lv.1 and deep_only only Lv.2-3', () => {
    const warm = cardsOf(buildDrawPile(SEED_CARDS, settings(ALL, 'warmup_only'), mulberry32(2)));
    expect(warm.length).toBeGreaterThan(0);
    expect(warm.every((c) => c.depth === 1)).toBe(true);
    const deep = cardsOf(buildDrawPile(SEED_CARDS, settings(ALL, 'deep_only'), mulberry32(2)));
    expect(deep.filter((c) => c.type === 'question').every((c) => c.depth >= 2)).toBe(true);
  });

  it('progressive never goes back to a shallower question', () => {
    for (const seed of seeds) {
      const pile = cardsOf(buildDrawPile(SEED_CARDS, settings(ALL, 'progressive'), mulberry32(seed)));
      const depths = pile.filter((c) => c.type === 'question').map((c) => c.depth);
      expect(depths).toEqual([...depths].sort());
      expect(new Set(depths)).toEqual(new Set([1, 2, 3]));
      // 功能卡不比下一張問題卡深
      pile.forEach((c, i) => {
        if (c.type === 'wildcard') expect(c.depth).toBeLessThanOrEqual(pile[i + 1].depth);
      });
    }
  });

  it('spaces wildcards 5-8 questions apart and never ends on one', () => {
    for (const seed of seeds) {
      const pile = cardsOf(buildDrawPile(SEED_CARDS, settings(ALL, 'mixed'), mulberry32(seed)));
      expect(pile.some((c) => c.type === 'wildcard')).toBe(true);
      expect(pile.at(-1)!.type).toBe('question');
      let run = 0;
      for (const c of pile) {
        if (c.type === 'question') {
          run++;
          continue;
        }
        expect(run).toBeGreaterThanOrEqual(WILDCARD_GAP_MIN);
        expect(run).toBeLessThanOrEqual(WILDCARD_GAP_MAX);
        run = 0;
      }
    }
  });

  it('excludes wildcards when turned off', () => {
    const pile = cardsOf(buildDrawPile(SEED_CARDS, settings(ALL, 'mixed', false), mulberry32(5)));
    expect(pile.every((c) => c.type === 'question')).toBe(true);
  });

  it('returns an empty pile when nothing is selected', () => {
    expect(buildDrawPile(SEED_CARDS, settings([], 'mixed'))).toEqual([]);
  });
});
