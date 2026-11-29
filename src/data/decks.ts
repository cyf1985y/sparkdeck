import type { DeckCategory, DepthLevel, DepthMode } from '../types';

export interface DeckMeta {
  id: DeckCategory;
  name: string;
  audience: string;
  emoji: string;
  color: string;
}

export const DECKS: DeckMeta[] = [
  { id: 'freshmen', name: '大學新生／迎新', audience: '宿營、室友、社團', emoji: '🎒', color: '#1F8A7B' },
  { id: 'friends', name: '好友聚會／深聊', audience: '老朋友、出遊過夜', emoji: '🌙', color: '#5350C9' },
  { id: 'parents', name: '家長／親子聚會', audience: '班級家長、親子社群', emoji: '🧸', color: '#B8741A' },
  { id: 'couples', name: '曖昧／情侶對談', audience: '約會對象、伴侶', emoji: '💞', color: '#C73A62' },
  { id: 'workplace', name: '職場／Team Building', audience: '新同事、跨部門', emoji: '☕', color: '#2F6FC4' },
];

export const CUSTOM_DECK: DeckMeta = {
  id: 'custom',
  name: '我的私房牌組',
  audience: '你自己寫的題目',
  emoji: '✍️',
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
