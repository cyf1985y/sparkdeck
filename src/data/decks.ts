import iconCouples from '../assets/art/deck-couples.webp';
import iconCustom from '../assets/art/deck-custom.webp';
import iconFreshmen from '../assets/art/deck-freshmen.webp';
import iconFriends from '../assets/art/deck-friends.webp';
import iconParents from '../assets/art/deck-parents.webp';
import iconWorkplace from '../assets/art/deck-workplace.webp';
import iconDeepNight from '../assets/art/preset-deep-night.webp';
import iconIcebreaker from '../assets/art/preset-icebreaker.webp';
import iconLively from '../assets/art/preset-lively.webp';
import type { DeckCategory, DepthLevel, DepthMode, GameSettings } from '../types';

export interface DeckMeta {
  id: DeckCategory;
  name: string;
  audience: string;
  emoji: string;
  /** 插畫圖示（WebP，96x96），設定頁顯示用。 */
  icon: string;
  color: string;
}

export const DECKS: DeckMeta[] = [
  { id: 'freshmen', name: '初識破冰', audience: '宿營、室友、社團', emoji: '🎒', icon: iconFreshmen, color: '#1F8A7B' },
  { id: 'friends', name: '好友深聊', audience: '老朋友、出遊過夜', emoji: '🌙', icon: iconFriends, color: '#5350C9' },
  { id: 'parents', name: '親子家長', audience: '班級家長、親子社群', emoji: '🧸', icon: iconParents, color: '#B8741A' },
  { id: 'couples', name: '曖昧升溫', audience: '約會對象、伴侶', emoji: '💞', icon: iconCouples, color: '#C73A62' },
  { id: 'workplace', name: '職場同事', audience: '新同事、跨部門', emoji: '☕', icon: iconWorkplace, color: '#2F6FC4' },
];

export const CUSTOM_DECK: DeckMeta = {
  id: 'custom',
  name: '我的題目',
  audience: '你自己寫的題目',
  emoji: '✍️',
  icon: iconCustom,
  color: '#5F5750',
};

export const ALL_DECKS: DeckMeta[] = [...DECKS, CUSTOM_DECK];

export function deckMeta(id: DeckCategory): DeckMeta {
  return ALL_DECKS.find((d) => d.id === id) ?? CUSTOM_DECK;
}

export const DEPTH_LABEL: Record<DepthLevel, string> = {
  1: '暖身破冰',
  2: '經驗交流',
  3: '深層共鳴',
};

export const DEPTH_COLOR: Record<DepthLevel, string> = {
  1: 'var(--color-lv1)',
  2: 'var(--color-lv2)',
  3: 'var(--color-lv3)',
};

export const DEPTH_MODES: { id: DepthMode; name: string; hint: string }[] = [
  { id: 'progressive', name: '漸進深聊', hint: '從暖身一路聊到深層' },
  { id: 'warmup_only', name: '純暖身', hint: '只抽輕鬆的 Lv.1' },
  { id: 'mixed', name: '隨機混搭', hint: '三種深度打散' },
  { id: 'deep_only', name: '直接深聊', hint: '只抽 Lv.2 與 Lv.3' },
];

/** 設定頁的深度分段控制：只有三段，「隨機混搭」只保留在底層與進行中的舊對局。 */
export const SETUP_DEPTH_OPTIONS: { id: DepthMode; short: string; hint: string }[] = [
  { id: 'warmup_only', short: '輕鬆', hint: '輕鬆好接話' },
  { id: 'progressive', short: '漸進', hint: '從日常聊到想法' },
  { id: 'deep_only', short: '深聊', hint: '少客套多真心' },
];

export const TIMER_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: '不限時' },
  { value: 60, label: '60 秒' },
  { value: 90, label: '90 秒' },
];

/**
 * 設定頁實際生效的場合：去掉目前不可選的 id（例如自訂題庫清空後殘留的 custom），
 * 保留原順序並去重。題數、Preset 比對、預覽與開局都用這一份。
 */
export function effectiveDecks(selected: readonly DeckCategory[], hasCustom: boolean): DeckCategory[] {
  const available = new Set<DeckCategory>(DECKS.map((d) => d.id));
  if (hasCustom) available.add('custom');
  const out: DeckCategory[] = [];
  for (const id of selected) {
    if (available.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

export const MAX_SELECTED_DECKS = 2;

/**
 * 首頁使用的場合：先依 effectiveDecks 過濾不可用的 id，再取前 2 個。
 * 選中狀態、上限、題數、Preset 比對、預覽與開局都用這一份；截斷只在首頁做，不在 store 做。
 */
export function setupDecks(selected: readonly DeckCategory[], hasCustom: boolean): DeckCategory[] {
  return effectiveDecks(selected, hasCustom).slice(0, MAX_SELECTED_DECKS);
}

export type PresetSettings = Pick<
  GameSettings,
  'depthMode' | 'timerSeconds' | 'maxPassesPerPlayer' | 'includeWildcards'
>;

export interface SetupPreset {
  id: 'icebreaker' | 'deep_talk' | 'lively';
  icon: string;
  name: string;
  subtitle: string;
  settings: PresetSettings;
  /** 套用時寫入、比對時以集合比較；最多 MAX_SELECTED_DECKS 個。 */
  decks: DeckCategory[];
}

export const PRESETS: SetupPreset[] = [
  {
    id: 'icebreaker',
    icon: iconIcebreaker,
    name: '破冰暖身',
    subtitle: '輕鬆聊',
    settings: { depthMode: 'warmup_only', timerSeconds: null, maxPassesPerPlayer: 2, includeWildcards: true },
    decks: ['freshmen', 'workplace'],
  },
  {
    id: 'deep_talk',
    icon: iconDeepNight,
    name: '朋友深聊',
    subtitle: '慢慢走心',
    settings: { depthMode: 'progressive', timerSeconds: null, maxPassesPerPlayer: 2, includeWildcards: true },
    decks: ['friends'],
  },
  {
    id: 'lively',
    icon: iconLively,
    name: '熱鬧開聊',
    subtitle: '節奏快一點',
    settings: { depthMode: 'progressive', timerSeconds: 60, maxPassesPerPlayer: 1, includeWildcards: true },
    decks: ['freshmen', 'friends'],
  },
];

/** 套用 Preset 時要寫入的設定（一次寫入，含場合）。 */
export function presetPatch(preset: SetupPreset): Partial<GameSettings> {
  return { ...preset.settings, selectedDecks: [...preset.decks] };
}

/** 目前設定是否符合 Preset；effective 為首頁的有效場合（見 setupDecks），以集合比較。 */
export function matchesPreset(
  preset: SetupPreset,
  settings: GameSettings,
  effective: readonly DeckCategory[],
): boolean {
  const s = preset.settings;
  const rulesMatch =
    settings.depthMode === s.depthMode &&
    settings.timerSeconds === s.timerSeconds &&
    settings.maxPassesPerPlayer === s.maxPassesPerPlayer &&
    settings.includeWildcards === s.includeWildcards;
  if (!rulesMatch) return false;
  const want = new Set(preset.decks);
  const have = new Set(effective);
  return want.size === have.size && [...want].every((id) => have.has(id));
}
