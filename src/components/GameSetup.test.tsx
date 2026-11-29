// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, useGameStore } from '../store/useGameStore';
import { useLibraryStore } from '../store/useLibraryStore';
import type { Card } from '../types';
import { GameSetup } from './GameSetup';

// ---- jsdom 缺少的瀏覽器 API ----
let reduceMotion = false;
const motionListeners: ((e: { matches: boolean }) => void)[] = [];

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      get matches() {
        return query.includes('reduced-motion') ? reduceMotion : false;
      },
      media: query,
      onchange: null,
      addEventListener: (_: string, cb: (e: { matches: boolean }) => void) => motionListeners.push(cb),
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
  const proto = HTMLDialogElement.prototype;
  proto.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  proto.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

function setReducedMotion(value: boolean) {
  reduceMotion = value;
  for (const cb of motionListeners) cb({ matches: value });
}

beforeEach(() => {
  localStorage.clear();
  useLibraryStore.setState({ customCards: [] });
  useGameStore.setState({ screen: 'setup', session: null, draftSettings: DEFAULT_SETTINGS, draftPlayers: [] });
  setReducedMotion(false);
});
afterEach(cleanup);

const pressed = (name: string | RegExp) => screen.getByRole('button', { name }).getAttribute('aria-pressed');
const byId = (id: string) => document.getElementById(id)!;
const countStatus = () => byId('setup-count-status').textContent;
const limitStatus = () => byId('setup-deck-limit-status').textContent;
const deck = (name: string) => screen.getByRole('button', { name });
const advancedToggle = () => screen.getByRole('button', { name: '進階控場與名單（選填）' });
const summary = () => byId(advancedToggle().getAttribute('aria-describedby')!).textContent;
const draft = () => useGameStore.getState().draftSettings;

async function expand(user: ReturnType<typeof userEvent.setup>) {
  if (advancedToggle().getAttribute('aria-expanded') !== 'true') await user.click(advancedToggle());
}

const customCard = (depth: 1 | 2 | 3): Card => ({
  id: `custom-${depth}`,
  deckIds: ['custom'],
  depth,
  topic: '生活趣味',
  type: 'question',
  prompt: '自訂題',
  followUpPrompts: [],
});

describe('GameSetup presets', () => {
  it('starts with 朋友深聊 selected and names each preset with its subtitle', () => {
    render(<GameSetup />);
    expect(pressed('朋友深聊，慢慢走心')).toBe('true');
    expect(pressed('破冰暖身，輕鬆聊')).toBe('false');
    expect(pressed('熱鬧開聊，節奏快一點')).toBe('false');
    const desc = (name: string) => byId(deck(name).getAttribute('aria-describedby')!).textContent;
    expect(desc('破冰暖身，輕鬆聊')).toBe('套用後場合改為：初識破冰、職場同事');
    expect(desc('朋友深聊，慢慢走心')).toBe('套用後場合改為：好友深聊');
    expect(desc('熱鬧開聊，節奏快一點')).toBe('套用後場合改為：初識破冰、好友深聊');
  });

  it('applies 熱鬧開聊 without starting or touching the roster', async () => {
    const user = userEvent.setup();
    useGameStore.setState({ draftPlayers: [{ id: 'p1', name: '阿明', away: false }] });
    render(<GameSetup />);
    await user.click(deck('熱鬧開聊，節奏快一點'));
    expect(pressed('熱鬧開聊，節奏快一點')).toBe('true');
    expect(pressed('朋友深聊，慢慢走心')).toBe('false');
    expect(pressed('初識破冰')).toBe('true');
    expect(pressed('好友深聊')).toBe('true');
    expect(pressed('漸進')).toBe('true');
    expect(draft()).toMatchObject({ timerSeconds: 60, maxPassesPerPlayer: 1, includeWildcards: true });
    expect(useGameStore.getState().screen).toBe('setup');
    expect(useGameStore.getState().session).toBeNull();
    expect(useGameStore.getState().draftPlayers).toEqual([{ id: 'p1', name: '阿明', away: false }]);
  });

  it('applies 破冰暖身 and tracks deck and rule changes', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await user.click(deck('破冰暖身，輕鬆聊'));
    expect(pressed('輕鬆')).toBe('true');
    expect(pressed('初識破冰')).toBe('true');
    expect(pressed('職場同事')).toBe('true');
    expect(pressed('好友深聊')).toBe('false');

    await user.click(deck('職場同事'));
    expect(pressed('破冰暖身，輕鬆聊')).toBe('false');
    await user.click(deck('職場同事'));
    expect(pressed('破冰暖身，輕鬆聊')).toBe('true');

    await user.click(screen.getByRole('button', { name: '漸進' }));
    expect(pressed('破冰暖身，輕鬆聊')).toBe('false');
    await user.click(screen.getByRole('button', { name: '輕鬆' }));
    expect(pressed('破冰暖身，輕鬆聊')).toBe('true');
  });

  it('says which preset is applied and drops it after a manual change', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    const applied = () => screen.getByTestId('setup-preset-applied').textContent;
    await user.click(deck('破冰暖身，輕鬆聊'));
    expect(applied()).toBe('已套用「破冰暖身」：初識破冰 + 職場同事・輕鬆');
    await user.click(screen.getByRole('button', { name: '深聊' }));
    expect(applied()).toBe('');
  });
});

describe('GameSetup deck limit', () => {
  it('uses the new short names and hides the audience line', () => {
    render(<GameSetup />);
    for (const name of ['初識破冰', '好友深聊', '親子家長', '曖昧升溫', '職場同事']) expect(deck(name)).toBeTruthy();
    expect(screen.queryByText('宿營、室友、社團')).toBeNull();
    expect(screen.queryByRole('button', { name: '我的題目' })).toBeNull();
  });

  it('blocks a third deck by click, Enter and Space', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await user.click(deck('初識破冰'));
    expect(draft().selectedDecks).toEqual(['friends', 'freshmen']);
    const third = deck('曖昧升溫');
    expect(third.getAttribute('aria-disabled')).toBe('true');
    expect(third.getAttribute('aria-describedby')).toBe('setup-deck-limit-hint');
    expect(byId('setup-deck-limit-hint').textContent).toBe('最多 2 個');
    expect(deck('初識破冰').hasAttribute('aria-disabled')).toBe(false);

    await user.click(third);
    expect(draft().selectedDecks).toEqual(['friends', 'freshmen']);
    expect(limitStatus()).toBe('已選 2 個，先取消一個');

    await user.click(deck('好友深聊'));
    expect(limitStatus()).toBe('');
    await user.click(deck('好友深聊'));

    third.focus();
    await user.keyboard('{Enter}');
    expect(draft().selectedDecks).toEqual(['freshmen', 'friends']);
    expect(limitStatus()).toBe('已選 2 個，先取消一個');
    await user.keyboard(' ');
    expect(draft().selectedDecks).toEqual(['freshmen', 'friends']);
    expect(pressed('曖昧升溫')).toBe('false');
  });

  it('shows the selected decks, a 2/2 counter and a visible limit message', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    const selection = () => screen.getByTestId('setup-deck-selection').textContent;
    const counter = () => screen.getByTestId('setup-deck-counter').textContent;
    await user.click(deck('初識破冰'));
    expect(counter()).toBe('已選 2/2');
    expect(selection()).toBe('已選：好友深聊、初識破冰（已滿，要換請先取消一個）');
    expect(deck('曖昧升溫').className).toContain('border-dashed');
    await user.click(deck('曖昧升溫'));
    expect(selection()).toBe('已選 2 個，先取消一個');
    await user.click(deck('好友深聊'));
    expect(counter()).toBe('已選 1/2');
    expect(selection()).toBe('已選：初識破冰');
    expect(deck('曖昧升溫').className).not.toContain('border-dashed');
    await user.click(deck('初識破冰'));
    expect(selection()).toBe('還沒選，點一個開始');
  });

  it('clears the limit message when a preset is applied', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await user.click(deck('初識破冰'));
    await user.click(deck('曖昧升溫'));
    expect(limitStatus()).toBe('已選 2 個，先取消一個');
    await user.click(deck('朋友深聊，慢慢走心'));
    expect(limitStatus()).toBe('');
  });

  it('marks only selected pills with a check badge', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await user.click(deck('初識破冰'));
    expect(deck('初識破冰').querySelector('[data-testid="deck-check"]')).not.toBeNull();
    expect(deck('好友深聊').querySelector('[data-testid="deck-check"]')).not.toBeNull();
    expect(deck('職場同事').querySelector('[data-testid="deck-check"]')).toBeNull();
  });

  it('does not count a leftover custom deck', () => {
    useGameStore.setState({ draftSettings: { ...DEFAULT_SETTINGS, selectedDecks: ['custom', 'friends', 'workplace'] } });
    render(<GameSetup />);
    expect(pressed('好友深聊')).toBe('true');
    expect(pressed('職場同事')).toBe('true');
    expect(deck('初識破冰').getAttribute('aria-disabled')).toBe('true');
  });

  it('counts 我的題目 toward the limit', async () => {
    const user = userEvent.setup();
    useLibraryStore.setState({ customCards: [customCard(1)] });
    render(<GameSetup />);
    await user.click(deck('我的題目'));
    expect(deck('初識破冰').getAttribute('aria-disabled')).toBe('true');
  });

  it('shows only the first two of an oversized draft and writes them back on start', async () => {
    const user = userEvent.setup();
    useGameStore.setState({
      draftSettings: { ...DEFAULT_SETTINGS, selectedDecks: ['friends', 'workplace', 'couples'] },
    });
    render(<GameSetup />);
    expect(pressed('好友深聊')).toBe('true');
    expect(pressed('職場同事')).toBe('true');
    expect(pressed('曖昧升溫')).toBe('false');
    expect(deck('曖昧升溫').getAttribute('aria-disabled')).toBe('true');
    await user.click(screen.getByRole('button', { name: /^開始聊/ }));
    expect(draft().selectedDecks).toEqual(['friends', 'workplace']);
    expect(useGameStore.getState().session?.settings.selectedDecks).toEqual(['friends', 'workplace']);
  });
});

describe('GameSetup depth', () => {
  it('maps three segments and keeps exactly one pressed', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    const group = screen.getByRole('group', { name: '想聊到什麼程度？' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['輕鬆', '漸進', '深聊']);
    const pressedCount = () => buttons.filter((b) => b.getAttribute('aria-pressed') === 'true').length;
    expect(pressedCount()).toBe(1);

    const expectations = [
      ['輕鬆', 'warmup_only', '輕鬆好接話'],
      ['漸進', 'progressive', '從日常聊到想法'],
      ['深聊', 'deep_only', '少客套多真心'],
    ] as const;
    for (const [label, mode, hint] of expectations) {
      const btn = within(group).getByRole('button', { name: label });
      await user.click(btn);
      await user.click(btn);
      expect(draft().depthMode).toBe(mode);
      expect(btn.getAttribute('aria-pressed')).toBe('true');
      expect(pressedCount()).toBe(1);
      expect(btn.getAttribute('aria-describedby')).toBe('setup-depth-hint');
      expect(byId('setup-depth-hint').textContent).toBe(hint);
      for (const other of buttons.filter((b) => b !== btn)) expect(other.hasAttribute('aria-describedby')).toBe(false);
    }
    expect(screen.queryByText(/隨機混搭/)).toBeNull();
  });
});

describe('GameSetup advanced section', () => {
  it('starts collapsed with a fixed name and an empty controlled container', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    const toggle = advancedToggle();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe('setup-advanced');
    expect(byId('setup-advanced').childElementCount).toBe(0);
    expect(screen.queryByRole('textbox', { name: '玩家暱稱' })).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    await user.click(toggle);
    expect(advancedToggle()).toBe(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('textbox', { name: '玩家暱稱' })).toBeTruthy();
  });

  it('summarizes people, passes, timer and wildcards', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    expect(summary()).toBe('不記名 · 全場可換 2 張 · 不限時 · 含功能卡');
    await expand(user);
    await user.click(screen.getByRole('button', { name: '60 秒' }));
    await user.click(screen.getByRole('switch', { name: '混入功能卡' }));
    await user.click(screen.getByRole('button', { name: /帶入 4 人範例/ }));
    expect(summary()).toBe('4 人輪流 · 每人可換 2 張 · 限時 60 秒 · 不含功能卡');
    await user.click(screen.getByRole('button', { name: '2 號 小美' }));
    expect(summary()).toBe('3 人輪流、1 人暫離 · 每人可換 2 張 · 限時 60 秒 · 不含功能卡');
    for (const name of ['1 號 阿明', '1 號 大雄', '1 號 怡君']) await user.click(screen.getByRole('button', { name }));
    expect(summary()).toBe('全員暫離 · 全場可換 2 張 · 限時 60 秒 · 不含功能卡');
    await user.click(screen.getByRole('button', { name: '減少可換牌張數' }));
    await user.click(screen.getByRole('button', { name: '減少可換牌張數' }));
    expect(screen.getByText('0 張')).toBeTruthy();
    expect(summary()).toBe('全員暫離 · 不能換牌 · 限時 60 秒 · 不含功能卡');
    expect(advancedToggle()).toBeTruthy();
  });

  it('keeps the unsent name and undo across collapse, but clears the error', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await expand(user);
    await user.click(screen.getByRole('button', { name: /帶入 4 人範例/ }));
    await user.click(screen.getByRole('button', { name: /隨機打亂順序/ }));
    await user.type(screen.getByRole('textbox', { name: '玩家暱稱' }), '小美{Enter}');
    expect(screen.getByRole('alert').textContent).toBe('名單裡已經有小美了');
    await user.click(advancedToggle());
    await user.click(advancedToggle());
    expect((screen.getByRole('textbox', { name: '玩家暱稱' }) as HTMLInputElement).value).toBe('小美');
    expect(screen.getByRole('alert').textContent).toBe('');
    expect(screen.getByRole('button', { name: /復原/ })).toBeTruthy();
  });

  it('falls back to the toggle when the focus target is gone after a removal', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await expand(user);
    await user.click(screen.getByRole('button', { name: /帶入 4 人範例/ }));
    const remove = screen.getByRole('button', { name: '移除 1 號 阿明' });
    await act(() => {
      remove.click();
      advancedToggle().click();
    });
    expect(document.activeElement).toBe(advancedToggle());
  });
});

describe('GameSetup roster (expanded)', () => {
  it('shows the empty state with placeholder and example button', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await expand(user);
    const input = screen.getByRole('textbox', { name: '玩家暱稱' });
    expect(input.getAttribute('placeholder')).toBe('輸入暱稱後按 Enter，例如：阿明、小美');
    expect(screen.getByText('填了會輪流點名')).toBeTruthy();
    expect(screen.getByRole('button', { name: /帶入 4 人範例/ })).toBeTruthy();
  });

  it('adds names with Enter and rejects duplicates', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await expand(user);
    const input = screen.getByRole('textbox', { name: '玩家暱稱' });
    await user.type(input, '小美{Enter}');
    expect(screen.getByRole('button', { name: '1 號 小美' })).toBeTruthy();
    await user.type(input, '小美{Enter}');
    expect(screen.getByRole('alert').textContent).toBe('名單裡已經有小美了');
    expect(screen.getAllByRole('button', { name: /小美/ }).filter((b) => b.hasAttribute('aria-pressed'))).toHaveLength(1);
  });

  it('toggles away and renumbers present players', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await expand(user);
    await user.click(screen.getByRole('button', { name: /帶入 4 人範例/ }));
    expect(screen.getByText('點名字可切換暫離')).toBeTruthy();
    const xiaomei = screen.getByRole('button', { name: '2 號 小美' });
    expect(xiaomei.getAttribute('aria-pressed')).toBe('true');
    await user.click(xiaomei);
    expect(screen.getByRole('button', { name: '小美，暫離' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('button', { name: '2 號 大雄' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '移除 小美，暫離' })).toBeTruthy();
  });

  it('shows the all-away hint', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await expand(user);
    await user.click(screen.getByRole('button', { name: /帶入 4 人範例/ }));
    for (const name of ['1 號 阿明', '1 號 小美', '1 號 大雄', '1 號 怡君']) {
      await user.click(screen.getByRole('button', { name }));
    }
    expect(screen.getByText('全員暫離，開局時全場共用換牌額度')).toBeTruthy();
  });

  it('moves focus after removing a player', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await expand(user);
    await user.click(screen.getByRole('button', { name: /帶入 4 人範例/ }));
    await user.click(screen.getByRole('button', { name: '移除 1 號 阿明' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '1 號 小美' }));
    await user.click(screen.getByRole('button', { name: '移除 3 號 怡君' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '2 號 大雄' }));
    await user.click(screen.getByRole('button', { name: '移除 2 號 大雄' }));
    await user.click(screen.getByRole('button', { name: '移除 1 號 小美' }));
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: '玩家暱稱' }));
  });

  it('offers undo after shuffling until the roster changes', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await expand(user);
    await user.click(screen.getByRole('button', { name: /帶入 4 人範例/ }));
    const before = useGameStore.getState().draftPlayers.map((p) => p.id);
    await user.click(screen.getByRole('button', { name: /隨機打亂順序/ }));
    await user.click(screen.getByRole('button', { name: /復原/ }));
    expect(useGameStore.getState().draftPlayers.map((p) => p.id)).toEqual(before);
    expect(screen.queryByRole('button', { name: /復原/ })).toBeNull();

    await user.click(screen.getByRole('button', { name: /隨機打亂順序/ }));
    await user.click(screen.getByRole('button', { name: /^1 號/ }));
    expect(screen.queryByRole('button', { name: /復原/ })).toBeNull();
  });

  it('renames the pass stepper and timer group', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await expand(user);
    expect(screen.getByText('可換牌')).toBeTruthy();
    expect(screen.getByText('2 張').getAttribute('aria-live')).toBe('polite');
    await user.click(screen.getByRole('button', { name: '增加可換牌張數' }));
    expect(screen.getByText('3 張')).toBeTruthy();
    expect(screen.getByRole('group', { name: '限時作答' })).toBeTruthy();
  });
});

describe('GameSetup start button and count', () => {
  const start = () => screen.getByRole('button', { name: /^(開始聊|先選一個場合|這個組合沒有題目)/ });

  it('shows 開始聊 with a 共 N 題 badge', () => {
    render(<GameSetup />);
    expect(start().textContent).toMatch(/^開始聊 共 \d+ 題$/);
    expect(screen.getByRole('button', { name: /^開始聊 共 \d+ 題$/ })).toBe(start());
    expect(screen.getByTestId('setup-count-badge').textContent).toMatch(/^共 \d+ 題$/);
    expect(countStatus()).toMatch(/^共 \d+ 題$/);
  });

  it('updates the status only when the question count changes', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    const initial = countStatus();
    await expand(user);
    await user.click(screen.getByRole('button', { name: '60 秒' }));
    await user.click(screen.getByRole('switch', { name: '混入功能卡' }));
    expect(countStatus()).toBe(initial);
    expect(screen.getByTestId('setup-count-badge').querySelector('[data-animate]')!.getAttribute('data-animate')).toBe(
      'false',
    );
    await user.click(deck('職場同事'));
    expect(countStatus()).not.toBe(initial);
    await user.click(deck('職場同事'));
    await user.click(deck('好友深聊'));
    expect(countStatus()).toBe('先選一個場合');
    expect(start().textContent).toContain('先選一個場合');
    expect(start().hasAttribute('disabled')).toBe(false);
    expect(start()).toBe(screen.getByTestId('setup-start-empty'));
    expect(screen.queryByTestId('setup-count-badge')).toBeNull();
    // 引導鈕把焦點帶回第一個場合膠囊，而且不會開局。
    await user.click(start());
    expect(document.activeElement).toBe(deck('初識破冰'));
    expect(useGameStore.getState().session).toBeNull();
  });

  it('disables the button when the combination has no questions', async () => {
    useLibraryStore.setState({ customCards: [customCard(3)] });
    useGameStore.setState({
      draftSettings: { ...DEFAULT_SETTINGS, selectedDecks: ['custom'], depthMode: 'warmup_only' },
    });
    render(<GameSetup />);
    expect(start().textContent).toBe('這個組合沒有題目');
    expect(start().hasAttribute('disabled')).toBe(true);
    expect(screen.queryByTestId('setup-count-badge')).toBeNull();
    expect(countStatus()).toBe('這個組合沒有題目');
  });

  it('does not animate on first render, animates on change', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    const number = () => start().querySelector('[data-animate]')!;
    expect(number().getAttribute('data-animate')).toBe('false');
    await user.click(deck('職場同事'));
    expect(number().getAttribute('data-animate')).toBe('true');
  });

  it('keeps focus on the start button while the count animates', async () => {
    render(<GameSetup />);
    const button = start();
    button.focus();
    await act(() => {
      useGameStore.getState().setDraftSettings({ selectedDecks: ['friends', 'workplace'] });
    });
    expect(button.querySelector('[data-animate]')!.getAttribute('data-animate')).toBe('true');
    expect(start()).toBe(button);
    expect(document.activeElement).toBe(button);
  });

  it('does not animate with reduced motion', async () => {
    setReducedMotion(true);
    const user = userEvent.setup();
    render(<GameSetup />);
    await user.click(deck('職場同事'));
    expect(start().querySelector('[data-animate]')!.getAttribute('data-animate')).toBe('false');
  });
});

describe('GameSetup copy', () => {
  const visibleText = () => {
    const clone = document.body.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.sr-only, dialog:not([open])').forEach((el) => el.remove());
    return clone.textContent ?? '';
  };

  it('uses the new copy and only one pair of brackets', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    for (const state of ['collapsed', 'expanded']) {
      if (state === 'expanded') {
        await expand(user);
        await user.click(screen.getByRole('button', { name: /帶入 4 人範例/ }));
      }
      const text = visibleText();
      expect(text.match(/[（()）]/g)).toEqual(['（', '）']);
      expect(text).toContain('進階控場與名單（選填）');
      expect(text).not.toContain('（可複選）');
      expect(text).not.toContain('（可以不填）');
    }
    const text = visibleText();
    for (const s of ['一支手機傳著玩的話題卡', '快速選一組', '今天跟誰聊？', '想聊到什麼程度？', '誰在場', '混入功能卡', '限時作答']) {
      expect(text).toContain(s);
    }
    expect(text).not.toContain('破冰話題卡');
  });
});

describe('GameSetup preview dialog', () => {
  const dialog = () => document.querySelector('dialog')!;

  it('opens with focus on close and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await expand(user);
    const trigger = screen.getByRole('button', { name: '預覽功能卡與題目' });
    expect(trigger.textContent).toBe('預覽');
    await user.click(trigger);
    expect(dialog().hasAttribute('open')).toBe(true);
    const close = within(dialog()).getByRole('button', { name: '關閉' });
    expect(document.activeElement).toBe(close);
    expect(within(dialog()).getByText('此設定可能出現的互動任務')).toBeTruthy();
    await user.click(close);
    expect(dialog().hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it('returns focus to the advanced toggle when the trigger is gone', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await expand(user);
    await user.click(screen.getByRole('button', { name: '預覽功能卡與題目' }));
    // jsdom 不會阻擋 modal 背後的點擊，用來模擬觸發按鈕被卸載。
    await act(() => advancedToggle().click());
    // 收合退場動畫結束後才卸載；期間已是 inert。
    expect(byId('setup-advanced').hasAttribute('inert')).toBe(true);
    await waitFor(() => expect(screen.queryByRole('button', { name: '預覽功能卡與題目' })).toBeNull());
    await user.click(within(dialog()).getByRole('button', { name: '關閉' }));
    expect(document.activeElement).toBe(advancedToggle());
  });

  it('shows the empty states', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await expand(user);
    await user.click(screen.getByRole('switch', { name: '混入功能卡' }));
    await user.click(screen.getByRole('button', { name: '預覽功能卡與題目' }));
    expect(within(dialog()).getByText('目前未啟用互動卡')).toBeTruthy();
    await act(() => {
      useGameStore.getState().setDraftSettings({ selectedDecks: [] });
    });
    expect(within(dialog()).getByText('先選一個場合，就能看到會出現哪些任務')).toBeTruthy();
    await act(() => {
      useGameStore.getState().setDraftSettings({ selectedDecks: ['friends'], includeWildcards: true });
      useLibraryStore.setState({ customCards: [customCard(1)] });
      useGameStore.getState().setDraftSettings({ selectedDecks: ['custom'] });
    });
    expect(within(dialog()).getByText('這個組合沒有互動任務')).toBeTruthy();
    await act(() => {
      useGameStore.getState().setDraftSettings({ selectedDecks: ['friends'], depthMode: 'warmup_only' });
    });
    expect(within(dialog()).queryByText('這個組合沒有題目')).toBeNull();
  });
});
