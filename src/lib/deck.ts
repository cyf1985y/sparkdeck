import type { Card, DepthLevel, DepthMode, GameSettings } from '../types';

export type Rng = () => number;

/** 可設定種子的亂數，測試用。 */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function depthAllowed(mode: DepthMode, depth: DepthLevel): boolean {
  if (mode === 'warmup_only') return depth === 1;
  if (mode === 'deep_only') return depth >= 2;
  return true;
}

/** 依所選牌組與深度模式挑出可用的問題卡與功能卡（已去重）。 */
export function selectPool(
  cards: readonly Card[],
  settings: Pick<GameSettings, 'selectedDecks' | 'depthMode' | 'includeWildcards'>,
): { questions: Card[]; wildcards: Card[] } {
  const seen = new Set<string>();
  const pool = cards.filter((c) => {
    if (seen.has(c.id)) return false;
    if (!c.deckIds.some((d) => settings.selectedDecks.includes(d))) return false;
    seen.add(c.id);
    return true;
  });
  const questions = pool.filter(
    (c) => c.type === 'question' && depthAllowed(settings.depthMode, c.depth),
  );
  // 功能卡的深度只在「純暖身」時過濾，避免暖身局出現較重的功能卡。
  const wildcards = settings.includeWildcards
    ? pool.filter(
        (c) => c.type === 'wildcard' && (settings.depthMode !== 'warmup_only' || c.depth === 1),
      )
    : [];
  return { questions, wildcards };
}

export const WILDCARD_GAP_MIN = 5;
export const WILDCARD_GAP_MAX = 8;

/**
 * 建立本局牌堆（卡片 id 的順序）。
 * - progressive：Lv.1 → Lv.2 → Lv.3 分段，段內洗牌。
 * - 每隔 5–8 張問題卡插入一張功能卡；功能卡後面一定還有問題卡。
 */
export function buildDrawPile(
  cards: readonly Card[],
  settings: Pick<GameSettings, 'selectedDecks' | 'depthMode' | 'includeWildcards'>,
  rng: Rng = Math.random,
): string[] {
  const { questions, wildcards } = selectPool(cards, settings);

  let ordered: Card[];
  if (settings.depthMode === 'progressive') {
    ordered = ([1, 2, 3] as DepthLevel[]).flatMap((lv) =>
      shuffle(questions.filter((c) => c.depth === lv), rng),
    );
  } else {
    ordered = shuffle(questions, rng);
  }

  const remaining = shuffle(wildcards, rng);
  const nextGap = () =>
    WILDCARD_GAP_MIN + Math.floor(rng() * (WILDCARD_GAP_MAX - WILDCARD_GAP_MIN + 1));

  const pile: string[] = [];
  let untilWildcard = nextGap();
  ordered.forEach((q, i) => {
    pile.push(q.id);
    untilWildcard--;
    const next = ordered[i + 1];
    if (untilWildcard > 0 || !next || remaining.length === 0) return;
    // 漸進模式下，功能卡的深度不超過接下來那張問題卡。
    const idx =
      settings.depthMode === 'progressive'
        ? remaining.findIndex((w) => w.depth <= next.depth)
        : 0;
    if (idx === -1) return; // 這個位置沒有合適的功能卡，下一張再試
    pile.push(remaining.splice(idx, 1)[0].id);
    untilWildcard = nextGap();
  });
  return pile;
}
