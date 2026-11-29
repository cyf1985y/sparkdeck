import { describe, expect, it } from 'vitest';
import {
  decodeShare,
  encodeShare,
  exportJson,
  parseImportText,
  readShareHash,
  shareUrl,
  toCard,
} from './customDeck';
import type { CustomCardInput } from './customDeck';

const sample: CustomCardInput[] = [
  { prompt: '你最想去的夜市是哪一個？🍢', depth: 1, topic: '生活趣味', followUpPrompts: ['必點什麼？'] },
  { prompt: '最近一次對家人說謝謝是什麼時候？', depth: 3, topic: '家庭', followUpPrompts: [] },
];

describe('custom deck import/export', () => {
  it('round-trips through the export file format', () => {
    const { cards, skipped } = parseImportText(exportJson(sample.map((c) => toCard(c))));
    expect(cards).toEqual(sample);
    expect(skipped).toBe(0);
  });

  it('accepts a bare card array and repairs bad fields', () => {
    const { cards, skipped } = parseImportText(
      JSON.stringify([
        { prompt: '  有題目  ', depth: 9, topic: '不存在', followUpPrompts: ['a', '', 'b', 'c', 4] },
        { prompt: '   ' },
        'nope',
        { depth: 1 },
      ]),
    );
    expect(cards).toEqual([
      { prompt: '有題目', depth: 1, topic: '生活趣味', followUpPrompts: ['a', 'b'] },
    ]);
    expect(skipped).toBe(3);
  });

  it('rejects non-JSON and unrelated JSON', () => {
    expect(() => parseImportText('not json')).toThrow();
    expect(() => parseImportText('{"hello":1}')).toThrow();
  });

  it('forces imported cards into the custom deck as questions', () => {
    const card = toCard(sample[0]);
    expect(card.deckIds).toEqual(['custom']);
    expect(card.type).toBe('question');
    expect(card.id).toMatch(/^custom-/);
    expect(toCard(sample[0]).id).not.toBe(card.id);
  });
});

describe('share links', () => {
  it('round-trips cards through a URL hash', () => {
    const url = shareUrl(sample, 'https://example.test/app#old');
    const payload = readShareHash(new URL(url).hash);
    expect(payload).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeShare(payload!).cards).toEqual(sample);
  });

  it('rejects a corrupted payload', () => {
    expect(() => decodeShare('%%%')).toThrow();
    expect(() => decodeShare(encodeShare(sample).slice(0, 10))).toThrow();
    expect(readShareHash('#other')).toBeNull();
  });
});
