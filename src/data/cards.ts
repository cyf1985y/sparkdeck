import type { Card, WildcardEffect } from '../types';
import legacy from './legacyCards.json';
import seed from './seedCards.json';

/** 目前的題庫；功能卡效果直接寫在題庫的 wildcardEffect 欄位。 */
export const SEED_CARDS: Card[] = seed as Card[];

/** 舊版效果以 id 對照（舊題庫檔不改）。 */
const LEGACY_EFFECTS: Record<string, WildcardEffect> = {
  'card-051': 'next_card_delegate',
  'card-055': 'grant_pass',
};

/**
 * 換題庫前的 60 題。不再進牌堆，只用來查 id：
 * 舊收藏仍看得到內容，換版當下進行中的那一局也能繼續抽完。
 */
export const LEGACY_CARDS: Card[] = (legacy as Card[]).map((c) =>
  LEGACY_EFFECTS[c.id] ? { ...c, wildcardEffect: LEGACY_EFFECTS[c.id] } : c,
);

/** 會進牌堆的卡：目前題庫加自訂題。 */
export function allCards(custom: Card[]): Card[] {
  return [...SEED_CARDS, ...custom];
}

/** 依 id 查卡，包含舊題庫。 */
export function cardLookup(custom: Card[]): (id: string) => Card | undefined {
  const map = new Map([...LEGACY_CARDS, ...allCards(custom)].map((c) => [c.id, c]));
  return (id) => map.get(id);
}

/** 功能卡題目開頭的【功能卡｜名稱】拆成標題與內文。 */
export function splitWildcard(prompt: string): { title: string; body: string } {
  const m = prompt.match(/^【功能卡｜(.+?)】\s*(.*)$/s);
  return m ? { title: m[1], body: m[2] } : { title: '功能卡', body: prompt };
}
