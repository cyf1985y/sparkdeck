import { describe, expect, it } from 'vitest';
import { allCards } from './cards';
import { selectPool } from '../lib/deck';
import { DEFAULT_SETTINGS } from '../store/useGameStore';
import type { GameSettings } from '../types';
import {
  DEPTH_MODES,
  MAX_SELECTED_DECKS,
  PRESETS,
  SETUP_DEPTH_OPTIONS,
  effectiveDecks,
  matchesPreset,
  presetPatch,
  setupDecks,
} from './decks';

const preset = (id: string) => PRESETS.find((p) => p.id === id)!;
const apply = (base: GameSettings, id: string): GameSettings => ({ ...base, ...presetPatch(preset(id)) });

describe('effectiveDecks', () => {
  it('drops custom when there are no custom cards, keeps order and removes duplicates', () => {
    expect(effectiveDecks(['parents', 'custom', 'friends', 'parents'], false)).toEqual(['parents', 'friends']);
    expect(effectiveDecks(['custom', 'friends'], true)).toEqual(['custom', 'friends']);
  });
});

describe('setupDecks', () => {
  it('filters unavailable decks before truncating to two', () => {
    expect(MAX_SELECTED_DECKS).toBe(2);
    expect(setupDecks(['custom', 'friends', 'workplace'], false)).toEqual(['friends', 'workplace']);
    expect(setupDecks(['custom', 'friends', 'workplace'], true)).toEqual(['custom', 'friends']);
    expect(setupDecks(['friends', 'friends', 'couples', 'parents'], false)).toEqual(['friends', 'couples']);
    expect(setupDecks([], false)).toEqual([]);
  });
});

describe('depth options', () => {
  it('setup shows three segments while DEPTH_MODES keeps mixed', () => {
    expect(SETUP_DEPTH_OPTIONS.map((o) => [o.id, o.short, o.hint])).toEqual([
      ['warmup_only', '輕鬆', '輕鬆好接話'],
      ['progressive', '漸進', '從日常聊到想法'],
      ['deep_only', '深聊', '少客套多真心'],
    ]);
    expect(DEPTH_MODES.map((m) => m.id)).toContain('mixed');
  });
});

describe('presets', () => {
  it('match the spec table', () => {
    expect(PRESETS.map((p) => [p.id, p.name, p.subtitle])).toEqual([
      ['icebreaker', '破冰暖身', '輕鬆聊'],
      ['deep_talk', '朋友深聊', '慢慢走心'],
      ['lively', '熱鬧開聊', '節奏快一點'],
    ]);
    expect(presetPatch(preset('icebreaker'))).toEqual({
      depthMode: 'warmup_only',
      timerSeconds: null,
      maxPassesPerPlayer: 2,
      includeWildcards: true,
      selectedDecks: ['freshmen', 'workplace'],
    });
    expect(presetPatch(preset('deep_talk'))).toEqual({
      depthMode: 'progressive',
      timerSeconds: null,
      maxPassesPerPlayer: 2,
      includeWildcards: true,
      selectedDecks: ['friends'],
    });
    expect(presetPatch(preset('lively'))).toEqual({
      depthMode: 'progressive',
      timerSeconds: 60,
      maxPassesPerPlayer: 1,
      includeWildcards: true,
      selectedDecks: ['freshmen', 'friends'],
    });
    for (const p of PRESETS) expect(p.decks.length).toBeLessThanOrEqual(MAX_SELECTED_DECKS);
  });

  it('have the question counts from the spec', () => {
    const cards = allCards([]);
    const counts = PRESETS.map((p) => selectPool(cards, apply(DEFAULT_SETTINGS, p.id)).questions.length);
    expect(counts).toEqual([10, 36, 43]);
  });

  it('every preset replaces the decks', () => {
    const base = { ...DEFAULT_SETTINGS, selectedDecks: ['parents', 'couples'] } as GameSettings;
    expect(apply(base, 'icebreaker').selectedDecks).toEqual(['freshmen', 'workplace']);
    expect(apply(base, 'deep_talk').selectedDecks).toEqual(['friends']);
    expect(apply(base, 'lively').selectedDecks).toEqual(['freshmen', 'friends']);
  });

  it('default settings match deep_talk only', () => {
    const eff = setupDecks(DEFAULT_SETTINGS.selectedDecks, false);
    expect(PRESETS.filter((p) => matchesPreset(p, DEFAULT_SETTINGS, eff)).map((p) => p.id)).toEqual(['deep_talk']);
  });

  it('compares decks as a set', () => {
    const s = apply(DEFAULT_SETTINGS, 'icebreaker');
    const ice = preset('icebreaker');
    expect(matchesPreset(ice, s, ['freshmen', 'workplace'])).toBe(true);
    expect(matchesPreset(ice, s, ['workplace', 'freshmen'])).toBe(true);
    expect(matchesPreset(ice, s, ['freshmen'])).toBe(false);
    expect(matchesPreset(ice, s, ['freshmen', 'friends'])).toBe(false);
    expect(matchesPreset(ice, s, [])).toBe(false);
    // 自訂題庫清空後殘留的 custom 不算數。
    expect(matchesPreset(ice, s, setupDecks(['custom', 'freshmen', 'workplace'], false))).toBe(true);
    expect(matchesPreset(ice, s, setupDecks(['custom', 'freshmen'], true))).toBe(false);
  });

  it('unmatches when a rule changes and rematches when changed back', () => {
    const s = apply(DEFAULT_SETTINGS, 'lively');
    const lively = preset('lively');
    const decks = ['freshmen', 'friends'] as const;
    expect(matchesPreset(lively, { ...s, timerSeconds: 90 }, decks)).toBe(false);
    expect(matchesPreset(lively, { ...s, maxPassesPerPlayer: 2 }, decks)).toBe(false);
    expect(matchesPreset(lively, { ...s, includeWildcards: false }, decks)).toBe(false);
    expect(matchesPreset(lively, { ...s, depthMode: 'deep_only' }, decks)).toBe(false);
    expect(matchesPreset(lively, { ...s, timerSeconds: 60 }, decks)).toBe(true);
  });
});
