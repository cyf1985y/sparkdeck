import { Check, Heart, Minus, PenLine, Play, Plus, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { allCards } from '../data/cards';
import { CUSTOM_DECK, DECKS, DEPTH_MODES, TIMER_OPTIONS } from '../data/decks';
import { selectPool } from '../lib/deck';
import { MAX_PASSES, MAX_PLAYERS, useGameStore } from '../store/useGameStore';
import { useLibraryStore } from '../store/useLibraryStore';
import type { DeckCategory } from '../types';
import { btnGhost, btnPrimary, btnSecondary, fieldClass } from './ui';

const sectionTitle = 'mb-2 text-sm font-bold text-muted';

export function GameSetup() {
  const settings = useGameStore((s) => s.draftSettings);
  const names = useGameStore((s) => s.draftNames);
  const session = useGameStore((s) => s.session);
  const { setDraftSettings, setDraftNames, startGame, setScreen } = useGameStore.getState();
  const customCards = useLibraryStore((s) => s.customCards);
  const [nameInput, setNameInput] = useState('');

  const decks = customCards.length > 0 ? [...DECKS, CUSTOM_DECK] : DECKS;
  // 自訂牌組被清空後，之前勾選的 custom 不應再算數。
  const selected = settings.selectedDecks.filter((id) => decks.some((d) => d.id === id));
  const pool = selectPool(allCards(customCards), { ...settings, selectedDecks: selected });

  const toggleDeck = (id: DeckCategory) =>
    setDraftSettings({
      selectedDecks: selected.includes(id) ? selected.filter((d) => d !== id) : [...selected, id],
    });

  const addName = (e: FormEvent) => {
    e.preventDefault();
    const name = nameInput.trim().slice(0, 12);
    if (!name || names.length >= MAX_PLAYERS) return;
    setDraftNames([...names, name]);
    setNameInput('');
  };

  const resumable = session?.phase === 'playing';

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-1 px-5 pb-3">
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Sparkles className="size-6 text-spark" aria-hidden="true" />
            聊點什麼
          </h1>
          <p className="text-sm text-muted">一支手機傳著玩的破冰話題卡</p>
        </div>
        <button type="button" className={btnGhost} onClick={() => setScreen('favorites')}>
          <Heart className="size-4" aria-hidden="true" />
          收藏
        </button>
        <button type="button" className={btnGhost} onClick={() => setScreen('custom')}>
          <PenLine className="size-4" aria-hidden="true" />
          自訂
        </button>
      </header>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pb-6">
        {resumable && (
          <div className="flex items-center gap-3 rounded-2xl bg-spark-soft p-3 pl-4">
            <p className="flex-1 text-sm font-medium">
              上一局還沒結束，牌堆還剩 {session.drawPileIds.length + 1} 張。
            </p>
            <button type="button" className={`${btnSecondary} min-h-11`} onClick={() => setScreen('game')}>
              繼續
            </button>
          </div>
        )}

        <section aria-labelledby="setup-decks">
          <h2 id="setup-decks" className={sectionTitle}>
            今天是什麼場合？（可複選）
          </h2>
          <div className="space-y-2">
            {decks.map((deck) => {
              const on = selected.includes(deck.id);
              return (
                <button
                  key={deck.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleDeck(deck.id)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 bg-card px-3.5 text-left transition active:scale-[0.99]"
                  style={{
                    borderColor: on ? deck.color : 'var(--color-line)',
                    background: on ? `color-mix(in srgb, ${deck.color} 9%, var(--color-card))` : undefined,
                  }}
                >
                  <span className="text-2xl" aria-hidden="true">
                    {deck.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{deck.name}</span>
                    <span className="block truncate text-xs text-muted">{deck.audience}</span>
                  </span>
                  <span
                    className="flex size-6 items-center justify-center rounded-full border-2 text-white"
                    style={{
                      borderColor: on ? deck.color : 'var(--color-line)',
                      background: on ? deck.color : 'transparent',
                    }}
                    aria-hidden="true"
                  >
                    {on && <Check className="size-4" strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="setup-depth">
          <h2 id="setup-depth" className={sectionTitle}>
            想聊多深？
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {DEPTH_MODES.map((mode) => {
              const on = settings.depthMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDraftSettings({ depthMode: mode.id })}
                  className={`min-h-16 rounded-2xl border-2 px-3 py-2 text-left transition active:scale-[0.99] ${
                    on ? 'border-spark bg-spark-soft' : 'border-line bg-card'
                  }`}
                >
                  <span className="block font-bold">{mode.name}</span>
                  <span className="block text-xs text-muted">{mode.hint}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="setup-players">
          <h2 id="setup-players" className={sectionTitle}>
            誰在場？（可以不填）
          </h2>
          <form onSubmit={addName} className="flex gap-2">
            <input
              className={fieldClass}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="輸入暱稱"
              aria-label="玩家暱稱"
              maxLength={12}
              enterKeyHint="done"
              disabled={names.length >= MAX_PLAYERS}
            />
            <button type="submit" className={`${btnSecondary} min-h-11 shrink-0`} disabled={!nameInput.trim()}>
              <Plus className="size-4" aria-hidden="true" />
              加入
            </button>
          </form>
          {names.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-2">
              {names.map((name, i) => (
                <li key={`${name}-${i}`}>
                  <button
                    type="button"
                    onClick={() => setDraftNames(names.filter((_, j) => j !== i))}
                    aria-label={`移除 ${name}`}
                    className="inline-flex min-h-9 items-center gap-1 rounded-full bg-card pr-2 pl-3 text-sm font-medium ring-1 ring-line"
                  >
                    {name}
                    <X className="size-4 text-muted" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-muted">填了會自動輪流點名，每個人各有自己的換牌額度。</p>
          )}
        </section>

        <section aria-labelledby="setup-rules" className="space-y-3">
          <h2 id="setup-rules" className={sectionTitle}>
            控場規則
          </h2>
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <p className="font-medium">換一張額度</p>
              <p className="text-xs text-muted">抽到不想答的題目可以跳過</p>
            </div>
            <button
              type="button"
              className={`${btnSecondary} min-h-11 w-11 px-0`}
              aria-label="減少換牌次數"
              disabled={settings.maxPassesPerPlayer <= 0}
              onClick={() => setDraftSettings({ maxPassesPerPlayer: settings.maxPassesPerPlayer - 1 })}
            >
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <span className="w-12 text-center font-bold tabular-nums" aria-live="polite">
              {settings.maxPassesPerPlayer} 次
            </span>
            <button
              type="button"
              className={`${btnSecondary} min-h-11 w-11 px-0`}
              aria-label="增加換牌次數"
              disabled={settings.maxPassesPerPlayer >= MAX_PASSES}
              onClick={() => setDraftSettings({ maxPassesPerPlayer: settings.maxPassesPerPlayer + 1 })}
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <p className="flex-1 font-medium">每題計時</p>
            <div className="flex rounded-xl bg-line/70 p-1" role="group" aria-label="每題計時">
              {TIMER_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  aria-pressed={settings.timerSeconds === opt.value}
                  onClick={() => setDraftSettings({ timerSeconds: opt.value })}
                  className={`min-h-9 rounded-lg px-3 text-sm font-medium ${
                    settings.timerSeconds === opt.value ? 'bg-card shadow-sm' : 'text-muted'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex min-h-11 items-center gap-3">
            <span className="flex-1">
              <span className="block font-medium">穿插功能卡</span>
              <span className="block text-xs text-muted">每 5 到 8 題出現一張互動小任務</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              className="peer sr-only"
              checked={settings.includeWildcards}
              onChange={(e) => setDraftSettings({ includeWildcards: e.target.checked })}
            />
            <span
              aria-hidden="true"
              className="relative h-7 w-12 rounded-full bg-line transition peer-checked:bg-spark peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-spark after:absolute after:top-0.5 after:left-0.5 after:size-6 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5"
            />
          </label>
        </section>
      </div>

      <div className="border-t border-line bg-paper px-5 pt-3">
        <button
          type="button"
          className={`${btnPrimary} w-full`}
          disabled={pool.questions.length === 0}
          onClick={() => {
            setDraftSettings({ selectedDecks: selected });
            startGame();
          }}
        >
          <Play className="size-5" aria-hidden="true" />
          {selected.length === 0
            ? '先選一個場合'
            : pool.questions.length === 0
              ? '這個組合沒有題目'
              : `開始聊，共 ${pool.questions.length} 題`}
        </button>
      </div>
    </div>
  );
}
