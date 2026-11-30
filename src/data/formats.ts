import type { CardFormat } from '../types';

const formatIcons = import.meta.glob<string>('../assets/art/formats/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
});
const pictures = import.meta.glob<string>('../assets/art/pictures/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
});

const fileName = (path: string) => path.slice(path.lastIndexOf('/') + 1, -'.webp'.length);
const ICONS = new Map(Object.entries(formatIcons).map(([p, url]) => [fileName(p), url]));
const PICTURES = new Map(Object.entries(pictures).map(([p, url]) => [fileName(p), url]));

export interface FormatMeta {
  label: string;
  /** 一行玩法說明，玩家不用讀規則就知道怎麼玩。 */
  rule: string;
  /** 圖示網址；看圖說話沒有圖示（圖片本身就是題目）。 */
  icon?: string;
}

export const FORMAT_META: Record<CardFormat, FormatMeta> = {
  story: { label: '說故事', rule: '講一個具體的某一次', icon: ICONS.get('story') },
  pick: { label: '選邊站', rule: '全場一起選，人少的先講', icon: ICONS.get('pick') },
  guess: { label: '猜猜看', rule: '猜在場某人的答案，或一起指', icon: ICONS.get('guess') },
  hot_take: { label: '熱評', rule: '說一個一定有人反對的看法', icon: ICONS.get('hot-take') },
  rank: { label: '打分', rule: '每人比 1–5 分再比較', icon: ICONS.get('rank') },
  spotlight: { label: '聚光燈', rule: '對在場某個人說一句話', icon: ICONS.get('spotlight') },
  truth: { label: '真心話', rule: '一個人誠實回答', icon: ICONS.get('truth') },
  picture: { label: '看圖說話', rule: '每人挑圖裡的一個，說為什麼' },
};

export const WILDCARD_ICON = ICONS.get('wildcard');

/** 看圖說話卡的圖片網址，以卡片 id 對照。 */
export function pictureFor(cardId: string): string | undefined {
  return PICTURES.get(cardId);
}
