import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../store/useGameStore';
import type { GameSettings } from '../types';
import { PRESETS, effectiveDecks, matchesPreset, presetPatch } from './decks';

const preset = (id: string) => PRESETS.find((p) => p.id === id)!;
const apply = (base: GameSettings, id: string): GameSettings => ({ ...base, ...presetPatch(preset(id)) });

describe('effectiveDecks', () => {
  it('drops custom when there are no custom cards, keeps order and removes duplicates', () => {
    expect(effectiveDecks(['parents', 'custom', 'friends', 'parents'], false)).toEqual(['parents', 'friends']);
    expect(effectiveDecks(['custom', 'friends'], true)).toEqual(['custom', 'friends']);
  });
});

describe('presets', () => {
  it('match the spec table', () => {
    expect(PRESETS.map((p) => p.name)).toEqual(['輕鬆破冰', '深度夜聊', '親子家庭局']);
    expect(preset('icebreaker').settings).toEqual({
      depthMode: 'warmup_only',
      timerSeconds: 60,
      maxPassesPerPlayer: 2,
      includeWildcards: true,
    });
    expect(preset('deep_night').settings).toEqual({
      depthMode: 'progressive',
      timerSeconds: null,
      maxPassesPerPlayer: 2,
      includeWildcards: true,
    });
    expect(presetPatch(preset('family'))).toEqual({
      depthMode: 'progressive',
      timerSeconds: 90,
      maxPassesPerPlayer: 3,
      includeWildcards: true,
      selectedDecks: ['parents'],
    });
  });

  it('only the family preset changes the decks', () => {
    const base = { ...DEFAULT_SETTINGS, selectedDecks: ['friends', 'workplace'] } as GameSettings;
    expect(apply(base, 'icebreaker').selectedDecks).toEqual(['friends', 'workplace']);
    expect(apply(base, 'family').selectedDecks).toEqual(['parents']);
  });

  it('default settings match deep_night only', () => {
    const eff = effectiveDecks(DEFAULT_SETTINGS.selectedDecks, false);
    expect(PRESETS.filter((p) => matchesPreset(p, DEFAULT_SETTINGS, eff)).map((p) => p.id)).toEqual(['deep_night']);
  });

  it('the first two presets ignore decks', () => {
    const s = apply(DEFAULT_SETTINGS, 'icebreaker');
    expect(matchesPreset(preset('icebreaker'), s, ['friends'])).toBe(true);
    expect(matchesPreset(preset('icebreaker'), s, ['couples', 'parents'])).toBe(true);
    expect(matchesPreset(preset('icebreaker'), s, [])).toBe(true);
  });

  it('unmatches when a rule changes and rematches when changed back', () => {
    const s = apply(DEFAULT_SETTINGS, 'icebreaker');
    expect(matchesPreset(preset('icebreaker'), { ...s, timerSeconds: 90 }, ['friends'])).toBe(false);
    expect(matchesPreset(preset('icebreaker'), { ...s, maxPassesPerPlayer: 3 }, ['friends'])).toBe(false);
    expect(matchesPreset(preset('icebreaker'), { ...s, includeWildcards: false }, ['friends'])).toBe(false);
    expect(matchesPreset(preset('icebreaker'), { ...s, timerSeconds: 60 }, ['friends'])).toBe(true);
  });

  it('family requires the effective decks to be exactly {parents}', () => {
    const s = apply(DEFAULT_SETTINGS, 'family');
    const family = preset('family');
    expect(matchesPreset(family, s, ['parents'])).toBe(true);
    expect(matchesPreset(family, s, ['parents', 'friends'])).toBe(false);
    expect(matchesPreset(family, s, [])).toBe(false);
    // 自訂題庫清空後殘留的 custom 不算數。
    expect(matchesPreset(family, s, effectiveDecks(['parents', 'custom'], false))).toBe(true);
    expect(matchesPreset(family, s, effectiveDecks(['parents', 'custom'], true))).toBe(false);
  });
});
