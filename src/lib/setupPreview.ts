import { splitWildcard } from '../data/cards';
import type { Card, DeckCategory, DepthLevel, GameSettings } from '../types';
import { selectPool } from './deck';

export const PREVIEW_WILDCARD_LIMIT = 5;

export interface SetupPreview {
  /** 依題庫原順序取前幾張候選功能卡（結果穩定，不隨機）。 */
  wildcards: { id: string; title: string; body: string }[];
  wildcardTotal: number;
  /** 候選問題中實際存在的深度，各取第一題。 */
  samples: { depth: DepthLevel; prompt: string }[];
  questionTotal: number;
}

/** 設定頁「預覽任務」的內容：只列候選卡，實際抽到哪幾張由洗牌決定。 */
export function buildSetupPreview(
  cards: readonly Card[],
  settings: Pick<GameSettings, 'depthMode' | 'includeWildcards'>,
  effective: DeckCategory[],
): SetupPreview {
  const { questions, wildcards } = selectPool(cards, { ...settings, selectedDecks: effective });
  const samples: SetupPreview['samples'] = [];
  for (const depth of [1, 2, 3] as DepthLevel[]) {
    const q = questions.find((c) => c.depth === depth);
    if (q) samples.push({ depth, prompt: q.prompt });
  }
  return {
    wildcards: wildcards.slice(0, PREVIEW_WILDCARD_LIMIT).map((c) => ({ id: c.id, ...splitWildcard(c.prompt) })),
    wildcardTotal: wildcards.length,
    samples,
    questionTotal: questions.length,
  };
}
