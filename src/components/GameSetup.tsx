import { Eye, Heart, Minus, PenLine, Play, Plus, Shuffle, Sparkles, Undo2, UserPlus, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { allCards } from '../data/cards';
import {
  CUSTOM_DECK,
  DECKS,
  DEPTH_MODES,
  PRESETS,
  TIMER_OPTIONS,
  effectiveDecks,
  matchesPreset,
  presetPatch,
} from '../data/decks';
import { selectPool } from '../lib/deck';
import { buildSetupPreview } from '../lib/setupPreview';
import { MAX_NAME_LENGTH, MAX_PASSES, MAX_PLAYERS, useGameStore } from '../store/useGameStore';
import { useLibraryStore } from '../store/useLibraryStore';
import type { DeckCategory, DraftPlayer, GameSettings } from '../types';
import { SetupPreviewDialog } from './SetupPreviewDialog';
import {
  CheckCircle,
  btnGhost,
  btnPrimary,
  btnSecondary,
  selectableBase,
  selectableOff,
  selectableOn,
  setupFieldClass,
} from './ui';

const selectableClass = (on: boolean) => `${selectableBase} ${on ? selectableOn : selectableOff}`;

/** 在場者依名單順序從 1 編號，暫離者為 null。 */
function numberPlayers(players: readonly DraftPlayer[]): { player: DraftPlayer; num: number | null }[] {
  let n = 0;
  return players.map((player) => ({ player, num: player.away ? null : ++n }));
}

const sectionTitle = 'mb-2 text-sm font-bold text-muted';
const ruleRow = 'flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2';
const smallBtn = `${btnSecondary} min-h-11 px-3 text-sm`;

/** 底部摘要列的各項，例如「2 個場合 · 漸進深聊 · 60 秒/題 · 含互動卡 · 每人換牌 2 次 · 4 人輪流」。 */
function setupSummary(settings: GameSettings, deckCount: number, presentCount: number): string[] {
  if (deckCount === 0) return ['先選一個場合'];
  const depth = DEPTH_MODES.find((m) => m.id === settings.depthMode)?.name ?? '';
  const timer = settings.timerSeconds ? `${settings.timerSeconds} 秒/題` : '不限時';
  const wild = settings.includeWildcards ? '含互動卡' : '不含互動卡';
  const n = settings.maxPassesPerPlayer;
  const passes = n === 0 ? '不能換牌' : presentCount > 0 ? `每人換牌 ${n} 次` : `全場共用換牌 ${n} 次`;
  const parts = [`${deckCount} 個場合`, depth, timer, wild, passes];
  if (presentCount > 0) parts.push(`${presentCount} 人輪流`);
  return parts;
}

/** 題數數字：值改變時縮放回彈一次；首次載入與減少動態效果時不播放。 */
function CountNumber({ value, animate }: { value: number; animate: boolean }) {
  return (
    <motion.span
      key={value}
      className="inline-block tabular-nums"
      data-animate={animate}
      initial={animate ? { scale: 1.35 } : false}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 18, duration: 0.25 }}
    >
      {value}
    </motion.span>
  );
}

const rosterKey = (players: readonly DraftPlayer[]) => players.map((p) => `${p.id}${p.away ? '!' : ''}`).join(',');

export function GameSetup() {
  const settings = useGameStore((s) => s.draftSettings);
  const players = useGameStore((s) => s.draftPlayers);
  const session = useGameStore((s) => s.session);
  const {
    setDraftSettings,
    addDraftPlayer,
    removeDraftPlayer,
    toggleDraftPlayerAway,
    shuffleDraftPlayers,
    setDraftPlayerOrder,
    fillExamplePlayers,
    startGame,
    setScreen,
  } = useGameStore.getState();
  const customCards = useLibraryStore((s) => s.customCards);
  const reduceMotion = useReducedMotion();

  const [nameInput, setNameInput] = useState('');
  const [nameError, setNameError] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  /** 打亂前的順序；名單之後有任何變更就失效。 */
  const [undo, setUndo] = useState<{ before: string[]; key: string } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const chipRefs = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<string | null>(null);

  const hasCustom = customCards.length > 0;
  const decks = hasCustom ? [...DECKS, CUSTOM_DECK] : DECKS;
  const selected = effectiveDecks(settings.selectedDecks, hasCustom);
  const cards = useMemo(() => allCards(customCards), [customCards]);
  const pool = selectPool(cards, { ...settings, selectedDecks: selected });
  const count = pool.questions.length;
  const preview = buildSetupPreview(cards, settings, selected);

  const presentCount = players.filter((p) => !p.away).length;
  const full = players.length >= MAX_PLAYERS;
  const showUndo = undo !== null && undo.key === rosterKey(players);

  // 題數動畫：首次載入不播放，之後題數真的改變才播放（記錄上一個值的寫法）。
  const [prevCount, setPrevCount] = useState(count);
  const [countChanged, setCountChanged] = useState(false);
  if (count !== prevCount) {
    setPrevCount(count);
    setCountChanged(true);
  }
  const animateCount = countChanged && !reduceMotion;

  // 刪除成員後移動焦點。
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    if (target === 'input') inputRef.current?.focus();
    else chipRefs.current.get(target)?.focus();
  }, [players]);

  const toggleDeck = (id: DeckCategory) =>
    setDraftSettings({
      selectedDecks: selected.includes(id) ? selected.filter((d) => d !== id) : [...selected, id],
    });

  const addName = (e: FormEvent) => {
    e.preventDefault();
    const name = nameInput.trim().slice(0, MAX_NAME_LENGTH);
    const result = addDraftPlayer(nameInput);
    if (result === 'ok') {
      setNameInput('');
      setNameError('');
    } else if (result === 'duplicate') {
      setNameError(`名單裡已經有${name}了`);
    } else if (result === 'full') {
      setNameError(`最多 ${MAX_PLAYERS} 人`);
    }
  };

  // 中文輸入法選字時的 Enter 不送出。
  const onNameKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault();
  };

  const removePlayer = (index: number) => {
    const next = players[index + 1] ?? players[index - 1];
    pendingFocus.current = next ? next.id : 'input';
    removeDraftPlayer(players[index].id);
  };

  const shufflePlayers = () => {
    const before = shuffleDraftPlayers();
    setUndo({ before, key: rosterKey(useGameStore.getState().draftPlayers) });
  };

  const undoShuffle = () => {
    if (!undo) return;
    setDraftPlayerOrder(undo.before);
    setUndo(null);
  };

  const resumable = session?.phase === 'playing';
  const statusText =
    selected.length === 0 ? '先選一個場合' : count === 0 ? '這個組合沒有題目' : `共 ${count} 題`;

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

      {/* relative：讓 sr-only（絕對定位）的元素留在捲動區內，不撐高整個文件。 */}
      <div className="relative min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pb-6">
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

        <section aria-labelledby="setup-presets">
          <h2 id="setup-presets" className={sectionTitle}>
            快速套用
          </h2>
          <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="setup-presets">
            {PRESETS.map((preset) => {
              const on = matchesPreset(preset, settings, selected);
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={on}
                  aria-describedby={preset.description ? `preset-desc-${preset.id}` : undefined}
                  onClick={() => setDraftSettings(presetPatch(preset))}
                  className={`${selectableClass(on)} flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 px-1.5 py-2 text-center`}
                >
                  <span className="text-xl leading-none" aria-hidden="true">
                    {preset.emoji}
                  </span>
                  <span className="text-sm leading-tight font-bold">{preset.name}</span>
                </button>
              );
            })}
          </div>
          {PRESETS.filter((p) => p.description).map((p) => (
            <span key={p.id} id={`preset-desc-${p.id}`} className="sr-only">
              {p.description}
            </span>
          ))}
        </section>

        <section aria-labelledby="setup-decks">
          <h2 id="setup-decks" className={sectionTitle}>
            今天是什麼場合？（可複選）
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {decks.map((deck) => {
              const on = selected.includes(deck.id);
              return (
                <button
                  key={deck.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleDeck(deck.id)}
                  // emoji 與勾選圓圈在上排，名稱獨佔下排的完整寬度，窄螢幕也不會斷在詞中間。
                  className={`${selectableClass(on)} flex min-h-16 min-w-0 flex-col items-start gap-1 px-2.5 py-2`}
                >
                  <span className="text-lg leading-none" aria-hidden="true">
                    {deck.emoji}
                  </span>
                  <span className="w-full min-w-0">
                    <span className="block text-sm leading-snug font-bold break-words">{deck.name}</span>
                    <span className="block truncate text-xs text-muted">{deck.audience}</span>
                  </span>
                  <CheckCircle on={on} className="absolute top-2 right-2" />
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="setup-depth">
          <h2 id="setup-depth" className={sectionTitle}>
            想聊多深？
          </h2>
          <div className="grid grid-cols-2 gap-2" role="group" aria-labelledby="setup-depth">
            {DEPTH_MODES.map((mode) => {
              const on = settings.depthMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDraftSettings({ depthMode: mode.id })}
                  className={`${selectableClass(on)} min-h-16 min-w-0 px-3 py-2`}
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
              ref={inputRef}
              className={setupFieldClass}
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                if (nameError) setNameError('');
              }}
              onKeyDown={onNameKeyDown}
              placeholder="輸入暱稱後按 Enter，例如：阿明、小美"
              aria-label="玩家暱稱"
              aria-describedby="setup-name-hint"
              maxLength={MAX_NAME_LENGTH}
              enterKeyHint="done"
              disabled={full}
            />
            <button type="submit" className={`${btnSecondary} min-h-11 shrink-0`} disabled={!nameInput.trim() || full}>
              <Plus className="size-4" aria-hidden="true" />
              加入
            </button>
          </form>
          <p id="setup-name-hint" className="mt-1 text-xs text-setup-accent-text empty:hidden" role="alert">
            {nameError || (full ? `最多 ${MAX_PLAYERS} 人` : '')}
          </p>

          {players.length > 0 ? (
            <>
              <ul className="mt-2 flex flex-wrap gap-2">
                {numberPlayers(players).map(({ player: p, num }, i) => {
                  const label = p.away ? `${p.name}，暫離` : `${num} 號 ${p.name}`;
                  return (
                    <li
                      key={p.id}
                      className={`inline-flex max-w-full items-center rounded-full border-2 ${
                        p.away ? 'border-dashed border-muted bg-paper' : 'border-line bg-card'
                      }`}
                    >
                      <button
                        ref={(el) => {
                          if (el) chipRefs.current.set(p.id, el);
                          else chipRefs.current.delete(p.id);
                        }}
                        type="button"
                        aria-pressed={!p.away}
                        aria-label={label}
                        onClick={() => {
                          toggleDraftPlayerAway(p.id);
                        }}
                        className="inline-flex min-h-11 min-w-11 items-center gap-1.5 rounded-full pl-2 text-sm font-medium"
                      >
                        {num !== null && (
                          <span
                            aria-hidden="true"
                            className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white tabular-nums"
                          >
                            {num}
                          </span>
                        )}
                        <span aria-hidden="true" className="max-w-[8rem] truncate">
                          {p.name}
                        </span>
                        {p.away && (
                          <span aria-hidden="true" className="text-xs text-muted">
                            暫離
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={p.away ? `移除 ${p.name}（暫離）` : `移除 ${num} 號 ${p.name}`}
                        onClick={() => removePlayer(i)}
                        className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted"
                      >
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-xs text-muted">
                {presentCount === 0
                  ? '全員暫離，開局時全場共用換牌額度'
                  : '點名字可切換暫離，暫離的人不會被點到。'}
              </p>
              {players.length >= 2 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className={smallBtn} onClick={shufflePlayers}>
                    <Shuffle className="size-4" aria-hidden="true" />
                    隨機打亂順序
                  </button>
                  {showUndo && (
                    <button type="button" className={smallBtn} onClick={undoShuffle}>
                      <Undo2 className="size-4" aria-hidden="true" />
                      復原
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="flex-1 text-xs text-muted">填了會自動輪流點名，每個人各有自己的換牌額度。</p>
              <button type="button" className={smallBtn} onClick={fillExamplePlayers}>
                <UserPlus className="size-4" aria-hidden="true" />
                帶入 4 人範例
              </button>
            </div>
          )}
        </section>

        <section aria-labelledby="setup-rules" className="space-y-1">
          <h2 id="setup-rules" className={sectionTitle}>
            控場規則
          </h2>
          <div className={ruleRow}>
            <p className="flex-1 font-medium">換牌額度</p>
            <div className="flex items-center gap-1">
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
          </div>

          <div className={ruleRow}>
            <p className="flex-1 font-medium whitespace-nowrap">每題計時</p>
            <div className="flex rounded-xl bg-line/70 p-1" role="group" aria-label="每題計時">
              {TIMER_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  aria-pressed={settings.timerSeconds === opt.value}
                  onClick={() => setDraftSettings({ timerSeconds: opt.value })}
                  className={`min-h-11 rounded-lg px-3 text-sm font-medium whitespace-nowrap ${
                    settings.timerSeconds === opt.value ? 'bg-card shadow-sm' : 'text-muted'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 內容固定（約 240px），不換行，開關固定靠右。 */}
          <div className="flex min-h-12 items-center gap-x-2">
            <label htmlFor="setup-wildcards" className="font-medium whitespace-nowrap">
              穿插功能卡
            </label>
            <button
              type="button"
              className={`${btnGhost} min-w-11 shrink-0 px-2 whitespace-nowrap text-setup-accent-text`}
              onClick={() => setPreviewOpen(true)}
            >
              <Eye className="size-4" aria-hidden="true" />
              預覽任務
            </button>
            <label className="ml-auto flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-end">
              <input
                id="setup-wildcards"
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
          </div>
        </section>
      </div>

      <div className="relative border-t border-line bg-paper px-5 pt-3">
        <button
          type="button"
          className={`${btnPrimary} w-full`}
          disabled={count === 0}
          onClick={() => {
            setDraftSettings({ selectedDecks: selected });
            startGame();
          }}
        >
          <Play className="size-5" aria-hidden="true" />
          {selected.length === 0 ? (
            '先選一個場合'
          ) : count === 0 ? (
            '這個組合沒有題目'
          ) : (
            <span>
              開始聊，共 <CountNumber value={count} animate={animateCount} /> 題
            </span>
          )}
        </button>
        <p className="mt-1.5 text-center text-xs leading-relaxed text-balance text-muted" data-testid="setup-summary">
          {/* 每一項連同分隔號不斷行，換行時「·」不會跑到行首。 */}
          {setupSummary(settings, selected.length, presentCount).map((part, i, all) => (
            <span key={part}>
              {i > 0 && ' '}
              <span className="whitespace-nowrap">{i < all.length - 1 ? `${part} ·` : part}</span>
            </span>
          ))}
        </p>
        <p role="status" className="sr-only">
          {statusText}
        </p>
      </div>

      <SetupPreviewDialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        preview={preview}
        hasDecks={selected.length > 0}
        includeWildcards={settings.includeWildcards}
      />
    </div>
  );
}
