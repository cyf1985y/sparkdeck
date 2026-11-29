// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameSession } from '../types';
import { DEFAULT_SETTINGS, normalizePersistedGame, useGameStore } from './useGameStore';

const KEY = 'sparkdeck-game';
const game = () => useGameStore.getState();

const SESSION: GameSession = {
  settings: { ...DEFAULT_SETTINGS, selectedDecks: ['friends'] },
  players: [
    { id: 'p1', name: '小安', passesRemaining: 1 },
    { id: 'p2', name: '阿哲', passesRemaining: 2 },
  ],
  anonymous: false,
  currentPlayerIndex: 1,
  drawPileIds: ['card-010', 'card-011'],
  discardedIds: ['card-001'],
  currentCardId: 'card-002',
  phase: 'playing',
  revealed: true,
  timerStartedAt: null,
  delegateActive: false,
  answeredCount: 1,
};

const OLD_STATE = {
  screen: 'game',
  session: SESSION,
  draftSettings: { ...DEFAULT_SETTINGS, depthMode: 'mixed', timerSeconds: 60 },
  draftNames: ['小安', '阿哲'],
};

function store(raw: string) {
  localStorage.setItem(KEY, raw);
}
const stored = () => JSON.parse(localStorage.getItem(KEY)!);

function reset() {
  localStorage.clear();
  useGameStore.setState({ screen: 'setup', session: null, draftSettings: DEFAULT_SETTINGS, draftPlayers: [] });
  localStorage.clear();
}

describe('normalizePersistedGame', () => {
  it('returns defaults for non-objects', () => {
    for (const raw of [undefined, null, 'x', 3, []]) {
      expect(normalizePersistedGame(raw)).toEqual({
        screen: 'setup',
        session: null,
        draftSettings: DEFAULT_SETTINGS,
        draftPlayers: [],
      });
    }
  });

  it('converts draftNames, keeping order', () => {
    const out = normalizePersistedGame(OLD_STATE);
    expect(out.draftPlayers.map((p) => [p.name, p.away])).toEqual([
      ['小安', false],
      ['阿哲', false],
    ]);
    expect(new Set(out.draftPlayers.map((p) => p.id)).size).toBe(2);
    expect(out.session).toEqual(SESSION);
    expect(out.screen).toBe('game');
    expect(out).not.toHaveProperty('draftNames');
  });

  it('falls back to an empty roster when draftNames is missing or not an array', () => {
    for (const draftNames of [undefined, null, '小安', { a: 1 }]) {
      const out = normalizePersistedGame({ ...OLD_STATE, draftNames });
      expect(out.draftPlayers).toEqual([]);
      expect(out.draftSettings.depthMode).toBe('progressive');
      expect(out.session).toEqual(SESSION);
    }
  });

  it('keeps only valid name strings, trimmed, truncated and capped at 12', () => {
    const draftNames = ['', '  ', 42, { name: 'x' }, null, ' 小美 ', '一二三四五六七八九十甲乙丙丁'];
    for (let i = 0; i < 15; i++) draftNames.push(`P${i}`);
    const out = normalizePersistedGame({ draftNames });
    expect(out.draftPlayers).toHaveLength(12);
    expect(out.draftPlayers[0].name).toBe('小美');
    expect(out.draftPlayers[1].name).toBe('一二三四五六七八九十甲乙');
  });

  it('keeps valid draftPlayers as they are, including away and an empty list', () => {
    const draftPlayers = [
      { id: 'x1', name: '阿明', away: true },
      { id: 'x2', name: '小美', away: false },
    ];
    expect(normalizePersistedGame({ draftPlayers, draftNames: ['舊資料'] }).draftPlayers).toEqual(draftPlayers);
    expect(normalizePersistedGame({ draftPlayers: [], draftNames: ['舊資料'] }).draftPlayers).toEqual([]);
  });

  it('repairs broken draftPlayers entries one by one', () => {
    const out = normalizePersistedGame({
      draftPlayers: [
        { id: 'x1', name: '阿明', away: 'yes' },
        { id: 'x1', name: '小美', away: true },
        { name: '  ' },
        { id: 3 },
        'bad',
        { name: '大雄' },
      ],
    });
    expect(out.draftPlayers.map((p) => [p.name, p.away])).toEqual([
      ['阿明', false],
      ['小美', true],
      ['大雄', false],
    ]);
    const ids = out.draftPlayers.map((p) => p.id);
    expect(ids[0]).toBe('x1');
    expect(new Set(ids).size).toBe(3);
  });

  it('repairs invalid settings field by field', () => {
    const out = normalizePersistedGame({
      draftSettings: {
        selectedDecks: ['parents', 'nope', 'parents', 7],
        depthMode: 'deep',
        includeWildcards: false,
        timerSeconds: 45,
        maxPassesPerPlayer: 9,
      },
    });
    expect(out.draftSettings).toEqual({
      ...DEFAULT_SETTINGS,
      selectedDecks: ['parents'],
      includeWildcards: false,
    });
  });

  it('drops a malformed session and leaves the game screen', () => {
    for (const session of [
      { ...SESSION, players: [] },
      { ...SESSION, currentPlayerIndex: 5 },
      { ...SESSION, phase: 'paused' },
      { ...SESSION, drawPileIds: null },
      'session',
    ]) {
      const out = normalizePersistedGame({ ...OLD_STATE, session });
      expect(out.session).toBeNull();
      expect(out.screen).toBe('setup');
    }
  });

  it('is idempotent', () => {
    const once = normalizePersistedGame(OLD_STATE);
    expect(normalizePersistedGame(once)).toEqual(once);
  });
});

describe('rehydrate from localStorage', () => {
  beforeEach(reset);
  afterEach(() => vi.restoreAllMocks());

  it('keeps defaults when nothing is stored', async () => {
    await useGameStore.persist.rehydrate();
    expect(game().draftPlayers).toEqual([]);
    expect(game().draftSettings).toEqual(DEFAULT_SETTINGS);
    expect(game().session).toBeNull();
  });

  for (const version of [1, 0]) {
    it(`migrates version ${version} data and writes it back as version 2`, async () => {
      store(JSON.stringify({ state: OLD_STATE, version }));
      await useGameStore.persist.rehydrate();
      expect(game().draftPlayers.map((p) => p.name)).toEqual(['小安', '阿哲']);
      expect(game().session).toEqual(SESSION);
      expect(game().screen).toBe('game');
      expect(game().draftSettings.timerSeconds).toBe(60);
      expect(typeof game().startGame).toBe('function');

      const saved = stored();
      expect(saved.version).toBe(2);
      expect(saved.state).not.toHaveProperty('draftNames');
      expect(Object.keys(saved.state).sort()).toEqual(['draftPlayers', 'draftSettings', 'screen', 'session']);

      // 再讀一次，id 與內容不變。
      const ids = game().draftPlayers.map((p) => p.id);
      await useGameStore.persist.rehydrate();
      expect(game().draftPlayers.map((p) => p.id)).toEqual(ids);
      expect(game().session).toEqual(SESSION);
    });
  }

  it('normalizes data without a version number', async () => {
    store(JSON.stringify({ state: OLD_STATE }));
    await useGameStore.persist.rehydrate();
    expect(game().draftPlayers.map((p) => p.name)).toEqual(['小安', '阿哲']);
    expect(game().session).toEqual(SESSION);
  });

  it('normalizes broken version 2 data', async () => {
    store(
      JSON.stringify({
        state: {
          screen: 'game',
          session: { broken: true },
          draftSettings: { depthMode: 'nope', maxPassesPerPlayer: 4 },
          draftPlayers: [{ id: 'a', name: '阿明', away: true }, { name: '' }],
        },
        version: 2,
      }),
    );
    await useGameStore.persist.rehydrate();
    expect(game().screen).toBe('setup');
    expect(game().session).toBeNull();
    expect(game().draftSettings).toEqual({ ...DEFAULT_SETTINGS, maxPassesPerPlayer: 4 });
    expect(game().draftPlayers).toEqual([{ id: 'a', name: '阿明', away: true }]);
  });

  it('keeps away state across a save and reload', async () => {
    game().fillExamplePlayers();
    game().toggleDraftPlayerAway(game().draftPlayers[1].id);
    const before = game().draftPlayers;
    useGameStore.setState({ draftPlayers: [] }, false);
    // setState 也會寫入 storage，所以重新寫回原本的資料再讀。
    store(JSON.stringify({ state: { ...stored().state, draftPlayers: before }, version: 2 }));
    await useGameStore.persist.rehydrate();
    expect(game().draftPlayers).toEqual(before);
  });

  describe('draft policy for the home redesign', () => {
    const MIXED_SESSION: GameSession = {
      ...SESSION,
      settings: { ...DEFAULT_SETTINGS, depthMode: 'mixed', selectedDecks: ['friends', 'workplace', 'couples'] },
    };
    const MIXED_STATE = {
      screen: 'game',
      session: MIXED_SESSION,
      draftSettings: { ...DEFAULT_SETTINGS, depthMode: 'mixed', selectedDecks: ['friends', 'workplace', 'couples'] },
      draftPlayers: [{ id: 'a', name: '阿明', away: false }],
    };
    const cases: [string, string][] = [
      ['version 0', JSON.stringify({ state: MIXED_STATE, version: 0 })],
      ['version 1', JSON.stringify({ state: MIXED_STATE, version: 1 })],
      ['version 2', JSON.stringify({ state: MIXED_STATE, version: 2 })],
      ['no version', JSON.stringify({ state: MIXED_STATE })],
    ];
    for (const [label, raw] of cases) {
      it(`${label}: only the draft depth becomes progressive; decks and session stay`, async () => {
        store(raw);
        await useGameStore.persist.rehydrate();
        expect(game().draftSettings.depthMode).toBe('progressive');
        expect(game().draftSettings.selectedDecks).toEqual(['friends', 'workplace', 'couples']);
        expect(game().session).toEqual(MIXED_SESSION);
        expect(game().session?.settings.depthMode).toBe('mixed');
      });
    }

    it('is idempotent', () => {
      const once = normalizePersistedGame(MIXED_STATE);
      expect(once.draftSettings.depthMode).toBe('progressive');
      expect(normalizePersistedGame(once)).toEqual(once);
    });
  });

  it('ignores a bare object without state', async () => {
    store(JSON.stringify({ draftNames: ['小安'] }));
    await useGameStore.persist.rehydrate();
    expect(game().draftPlayers).toEqual([]);
  });

  it('starts with defaults on invalid JSON without throwing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    store('{not json');
    await expect(useGameStore.persist.rehydrate()).resolves.not.toThrow();
    expect(game().draftPlayers).toEqual([]);
    expect(game().session).toBeNull();
    expect(warn).toHaveBeenCalled();
  });
});
