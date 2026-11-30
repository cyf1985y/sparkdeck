import { describe, expect, it } from 'vitest';
import { SEED_CARDS } from '../data/cards';
import type { Card, DeckCategory, DepthMode } from '../types';
import { selectPool } from './deck';
import { PREVIEW_WILDCARD_LIMIT, buildSetupPreview } from './setupPreview';

const ALL: DeckCategory[] = ['freshmen', 'friends', 'parents', 'couples', 'workplace'];
const preview = (decks: DeckCategory[], depthMode: DepthMode = 'progressive', includeWildcards = true, cards = SEED_CARDS) =>
  buildSetupPreview(cards, { depthMode, includeWildcards }, decks);

const wildcard = (id: string, depth: 1 | 2 | 3 = 1): Card => ({
  id,
  deckIds: ['friends'],
  depth,
  topic: '生活趣味',
  type: 'wildcard',
  prompt: `【功能卡｜任務${id}】內容${id}`,
  followUpPrompts: [],
});

describe('buildSetupPreview', () => {
  it('lists the same candidate wildcards as selectPool, in seed order', () => {
    for (const decks of [['friends'], ['parents'], ['freshmen', 'workplace'], ALL] as DeckCategory[][]) {
      const pool = selectPool(SEED_CARDS, { selectedDecks: decks, depthMode: 'mixed', includeWildcards: true });
      const p = preview(decks, 'mixed');
      expect(p.wildcardTotal).toBe(pool.wildcards.length);
      expect(p.wildcards.map((w) => w.id)).toEqual(pool.wildcards.slice(0, PREVIEW_WILDCARD_LIMIT).map((c) => c.id));
      expect(p.questionTotal).toBe(pool.questions.length);
    }
  });

  it('splits the wildcard title and body', () => {
    const w = preview(['friends']).wildcards[0];
    expect(w.title).not.toBe('功能卡');
    expect(w.body.startsWith('【')).toBe(false);
  });

  it('shows at most five wildcards but reports the total', () => {
    const cards = Array.from({ length: 8 }, (_, i) => wildcard(`w${i}`));
    const p = preview(['friends'], 'mixed', true, cards);
    expect(p.wildcards).toHaveLength(5);
    expect(p.wildcards.map((w) => w.id)).toEqual(['w0', 'w1', 'w2', 'w3', 'w4']);
    expect(p.wildcardTotal).toBe(8);
    expect(p.wildcards[0]).toMatchObject({ title: '任務w0', body: '內容w0' });
  });

  it('warmup only excludes wildcards deeper than Lv.1', () => {
    // 現行題庫的功能卡都是 Lv.1，改用自製卡驗證過濾規則。
    const cards = [wildcard('w1', 1), wildcard('w2', 2), wildcard('w3', 3)];
    const p = preview(['friends'], 'warmup_only', true, cards);
    expect(p.wildcards.map((w) => w.id)).toEqual(['w1']);
    expect(p.wildcardTotal).toBeLessThan(preview(['friends'], 'mixed', true, cards).wildcardTotal);
  });

  it('has no wildcards when they are turned off', () => {
    const p = preview(ALL, 'mixed', false);
    expect(p.wildcards).toEqual([]);
    expect(p.wildcardTotal).toBe(0);
    expect(p.samples.length).toBeGreaterThan(0);
  });

  it('only custom decks have no wildcards', () => {
    const custom: Card = { ...wildcard('c1'), id: 'custom-1', type: 'question', deckIds: ['custom'], prompt: '自訂題' };
    const p = preview(['custom'], 'mixed', true, [...SEED_CARDS, custom]);
    expect(p.wildcardTotal).toBe(0);
    expect(p.samples).toEqual([{ depth: 1, prompt: '自訂題' }]);
  });

  it('samples one question per depth that actually exists', () => {
    expect(preview(['friends'], 'progressive').samples.map((s) => s.depth)).toEqual([1, 2, 3]);
    expect(preview(['friends'], 'warmup_only').samples.map((s) => s.depth)).toEqual([1]);
    expect(preview(['friends'], 'deep_only').samples.map((s) => s.depth)).toEqual([2, 3]);
  });

  it('is empty when no deck is selected', () => {
    const p = preview([]);
    expect(p).toEqual({ wildcards: [], wildcardTotal: 0, samples: [], questionTotal: 0 });
  });
});
