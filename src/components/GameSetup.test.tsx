// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, useGameStore } from '../store/useGameStore';
import { useLibraryStore } from '../store/useLibraryStore';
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
const status = () => screen.getByRole('status').textContent;

describe('GameSetup presets', () => {
  it('starts with 深度夜聊 selected', () => {
    render(<GameSetup />);
    expect(pressed(/深度夜聊/)).toBe('true');
    expect(pressed(/輕鬆破冰/)).toBe('false');
    expect(pressed(/親子家庭局/)).toBe('false');
  });

  it('names the family preset plainly and describes the deck change', () => {
    render(<GameSetup />);
    const family = screen.getByRole('button', { name: '親子家庭局' });
    const desc = document.getElementById(family.getAttribute('aria-describedby')!);
    expect(desc?.textContent).toBe('會改成只選家長／親子聚會');
  });

  it('applies the family preset and tracks whether settings still match', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await user.click(screen.getByRole('button', { name: /親子家庭局/ }));
    expect(pressed(/親子家庭局/)).toBe('true');
    expect(pressed(/深度夜聊/)).toBe('false');
    expect(pressed(/^漸進深聊/)).toBe('true');
    expect(pressed('90 秒')).toBe('true');
    expect(pressed(/家長／親子聚會/)).toBe('true');
    expect(pressed(/好友聚會／深聊/)).toBe('false');
    expect(screen.getByText('3 次')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '60 秒' }));
    expect(pressed(/親子家庭局/)).toBe('false');
    await user.click(screen.getByRole('button', { name: '90 秒' }));
    expect(pressed(/親子家庭局/)).toBe('true');

    // 多選一個場合就不再是親子局。
    await user.click(screen.getByRole('button', { name: /好友聚會／深聊/ }));
    expect(pressed(/親子家庭局/)).toBe('false');
  });

  it('first two presets ignore deck changes', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await user.click(screen.getByRole('button', { name: /輕鬆破冰/ }));
    expect(pressed(/輕鬆破冰/)).toBe('true');
    expect(pressed(/^純暖身/)).toBe('true');
    await user.click(screen.getByRole('button', { name: /曖昧／情侶對談/ }));
    expect(pressed(/輕鬆破冰/)).toBe('true');
  });
});

describe('GameSetup roster', () => {
  it('shows the empty state with placeholder and example button', () => {
    render(<GameSetup />);
    const input = screen.getByRole('textbox', { name: '玩家暱稱' });
    expect(input.getAttribute('placeholder')).toBe('輸入暱稱後按 Enter，例如：阿明、小美');
    expect(screen.getByRole('button', { name: /帶入 4 人範例/ })).toBeTruthy();
  });

  it('adds names with Enter and rejects duplicates', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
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
    await user.click(screen.getByRole('button', { name: /帶入 4 人範例/ }));
    const xiaomei = screen.getByRole('button', { name: '2 號 小美' });
    expect(xiaomei.getAttribute('aria-pressed')).toBe('true');
    await user.click(xiaomei);
    expect(screen.getByRole('button', { name: '小美，暫離' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('button', { name: '2 號 大雄' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '移除 小美（暫離）' })).toBeTruthy();
    expect(screen.getByTestId('setup-summary').textContent).toContain('3 人輪流');
  });

  it('shows the all-away hint', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await user.click(screen.getByRole('button', { name: /帶入 4 人範例/ }));
    for (const name of ['1 號 阿明', '1 號 小美', '1 號 大雄', '1 號 怡君']) {
      await user.click(screen.getByRole('button', { name }));
    }
    expect(screen.getByText('全員暫離，開局時全場共用換牌額度')).toBeTruthy();
    expect(screen.getByTestId('setup-summary').textContent).toContain('全場共用換牌 2 次');
  });

  it('moves focus after removing a player', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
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
});

describe('GameSetup count feedback', () => {
  it('updates the status only when the question count changes', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    const initial = status();
    expect(initial).toMatch(/^共 \d+ 題$/);
    await user.click(screen.getByRole('button', { name: /^隨機混搭/ }));
    expect(status()).toBe(initial);
    await user.click(screen.getByRole('button', { name: /職場／Team Building/ }));
    expect(status()).not.toBe(initial);
    await user.click(screen.getByRole('button', { name: /職場／Team Building/ }));
    await user.click(screen.getByRole('button', { name: /好友聚會／深聊/ }));
    expect(status()).toBe('先選一個場合');
    expect(screen.getByTestId('setup-summary').textContent).toBe('先選一個場合');
  });

  it('does not animate on first render, animates on change', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    const number = () => screen.getByRole('button', { name: /開始聊/ }).querySelector('[data-animate]')!;
    expect(number().getAttribute('data-animate')).toBe('false');
    await user.click(screen.getByRole('button', { name: /職場／Team Building/ }));
    expect(number().getAttribute('data-animate')).toBe('true');
  });

  it('keeps focus on the start button while the count animates', async () => {
    render(<GameSetup />);
    const start = screen.getByRole('button', { name: /開始聊/ });
    start.focus();
    await act(() => {
      useGameStore.getState().setDraftSettings({ selectedDecks: ['friends', 'workplace'] });
    });
    const number = start.querySelector('[data-animate]')!;
    expect(number.getAttribute('data-animate')).toBe('true');
    expect(screen.getByRole('button', { name: /開始聊/ })).toBe(start);
    expect(document.activeElement).toBe(start);
  });

  it('does not animate with reduced motion', async () => {
    setReducedMotion(true);
    const user = userEvent.setup();
    render(<GameSetup />);
    await user.click(screen.getByRole('button', { name: /職場／Team Building/ }));
    const number = screen.getByRole('button', { name: /開始聊/ }).querySelector('[data-animate]')!;
    expect(number.getAttribute('data-animate')).toBe('false');
  });

  it('summarizes the settings', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    expect(screen.getByTestId('setup-summary').textContent).toBe(
      '1 個場合 · 漸進深聊 · 不限時 · 含互動卡 · 全場共用換牌 2 次',
    );
    await user.click(screen.getByRole('button', { name: '60 秒' }));
    await user.click(screen.getByRole('switch', { name: '穿插功能卡' }));
    await user.click(screen.getByRole('button', { name: /帶入 4 人範例/ }));
    expect(screen.getByTestId('setup-summary').textContent).toBe(
      '1 個場合 · 漸進深聊 · 60 秒/題 · 不含互動卡 · 每人換牌 2 次 · 4 人輪流',
    );
  });
});

describe('GameSetup preview dialog', () => {
  const dialog = () => document.querySelector('dialog')!;

  it('opens with focus on close and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    const trigger = screen.getByRole('button', { name: /預覽任務/ });
    await user.click(trigger);
    expect(dialog().hasAttribute('open')).toBe(true);
    const close = within(dialog()).getByRole('button', { name: '關閉' });
    expect(document.activeElement).toBe(close);
    expect(within(dialog()).getByText('此設定可能出現的互動任務')).toBeTruthy();
    await user.click(close);
    expect(dialog().hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it('shows the empty states', async () => {
    const user = userEvent.setup();
    render(<GameSetup />);
    await user.click(screen.getByRole('switch', { name: '穿插功能卡' }));
    await user.click(screen.getByRole('button', { name: /預覽任務/ }));
    expect(within(dialog()).getByText('目前未啟用互動卡')).toBeTruthy();
    await act(() => {
      useGameStore.getState().setDraftSettings({ selectedDecks: [] });
    });
    expect(within(dialog()).getByText('先選一個場合，就能看到會出現哪些任務')).toBeTruthy();
    await act(() => {
      useGameStore.getState().setDraftSettings({ selectedDecks: ['friends'], includeWildcards: true });
      useLibraryStore.setState({
        customCards: [
          {
            id: 'custom-1',
            deckIds: ['custom'],
            depth: 1,
            topic: '生活趣味',
            type: 'question',
            prompt: '自訂題',
            followUpPrompts: [],
          },
        ],
      });
      useGameStore.getState().setDraftSettings({ selectedDecks: ['custom'] });
    });
    expect(within(dialog()).getByText('這個組合沒有互動任務')).toBeTruthy();
    await act(() => {
      useGameStore.getState().setDraftSettings({ selectedDecks: ['friends'], depthMode: 'warmup_only' });
    });
    expect(within(dialog()).queryByText('這個組合沒有題目')).toBeNull();
  });
});
