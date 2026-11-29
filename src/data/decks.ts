import iconCouples from '../assets/art/deck-couples.webp';
import iconCustom from '../assets/art/deck-custom.webp';
import iconFreshmen from '../assets/art/deck-freshmen.webp';
import iconFriends from '../assets/art/deck-friends.webp';
import iconParents from '../assets/art/deck-parents.webp';
import iconWorkplace from '../assets/art/deck-workplace.webp';
import iconDeepNight from '../assets/art/preset-deep-night.webp';
import iconFamily from '../assets/art/preset-family.webp';
import iconIcebreaker from '../assets/art/preset-icebreaker.webp';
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
  { id: 'freshmen', name: '大學新生／迎新', audience: '宿營、室友、社團', emoji: '🎒', icon: iconFreshmen, color: '#1F8A7B' },
  { id: 'friends', name: '好友聚會／深聊', audience: '老朋友、出遊過夜', emoji: '🌙', icon: iconFriends, color: '#5350C9' },
  { id: 'parents', name: '家長／親子聚會', audience: '班級家長、親子社群', emoji: '🧸', icon: iconParents, color: '#B8741A' },
  { id: 'couples', name: '曖昧／情侶對談', audience: '約會對象、伴侶', emoji: '💞', icon: iconCouples, color: '#C73A62' },
  { id: 'workplace', name: '職場／Team Building', audience: '新同事、跨部門', emoji: '☕', icon: iconWorkplace, color: '#2F6FC4' },
];

export const CUSTOM_DECK: DeckMeta = {
  id: 'custom',
  name: '我的私房牌組',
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

export type PresetSettings = Pick<
  GameSettings,
  'depthMode' | 'timerSeconds' | 'maxPassesPerPlayer' | 'includeWildcards'
>;

export interface SetupPreset {
  id: 'icebreaker' | 'deep_night' | 'family';
  emoji: string;
  icon: string;
  name: string;
  settings: PresetSettings;
  /** 有值時套用並比對場合；沒有值的 Preset 不動也不看場合。 */
  decks?: DeckCategory[];
  /** 給螢幕閱讀器的補充說明。 */
  description?: string;
}

export const PRESETS: SetupPreset[] = [
  {
    id: 'icebreaker',
    emoji: '☕',
    icon: iconIcebreaker,
    name: '輕鬆破冰',
    settings: { depthMode: 'warmup_only', timerSeconds: 60, maxPassesPerPlayer: 2, includeWildcards: true },
  },
  {
    id: 'deep_night',
    emoji: '🌙',
    icon: iconDeepNight,
    name: '深度夜聊',
    settings: { depthMode: 'progressive', timerSeconds: null, maxPassesPerPlayer: 2, includeWildcards: true },
  },
  {
    id: 'family',
    emoji: '🧸',
    icon: iconFamily,
    name: '親子家庭局',
    settings: { depthMode: 'progressive', timerSeconds: 90, maxPassesPerPlayer: 3, includeWildcards: true },
    decks: ['parents'],
    description: '會改成只選家長／親子聚會',
  },
];

/** 套用 Preset 時要寫入的設定（一次寫入）。 */
export function presetPatch(preset: SetupPreset): Partial<GameSettings> {
  return preset.decks ? { ...preset.settings, selectedDecks: [...preset.decks] } : { ...preset.settings };
}

/** 目前設定是否符合 Preset；effective 為有效場合（見 effectiveDecks）。 */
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
  if (!preset.decks) return true;
  const want = new Set(preset.decks);
  const have = new Set(effective);
  return want.size === have.size && [...want].every((id) => have.has(id));
}
