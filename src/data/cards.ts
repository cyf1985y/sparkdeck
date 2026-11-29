import type { Card, WildcardEffect } from '../types';
import seed from './seedCards.json';

/** 種子題庫不改檔，需要程式配合的功能卡效果在這裡以 id 對照。 */
const WILDCARD_EFFECTS: Record<string, WildcardEffect> = {
  'card-051': 'next_card_delegate',
  'card-055': 'grant_pass',
};

export const SEED_CARDS: Card[] = (seed as Card[]).map((c) =>
  WILDCARD_EFFECTS[c.id] ? { ...c, wildcardEffect: WILDCARD_EFFECTS[c.id] } : c,
);

export function allCards(custom: Card[]): Card[] {
  return [...SEED_CARDS, ...custom];
}

export function cardLookup(custom: Card[]): (id: string) => Card | undefined {
  const map = new Map(allCards(custom).map((c) => [c.id, c]));
  return (id) => map.get(id);
}

/** 功能卡題目開頭的【功能卡｜名稱】拆成標題與內文。 */
export function splitWildcard(prompt: string): { title: string; body: string } {
  const m = prompt.match(/^【功能卡｜(.+?)】\s*(.*)$/s);
  return m ? { title: m[1], body: m[2] } : { title: '功能卡', body: prompt };
}
