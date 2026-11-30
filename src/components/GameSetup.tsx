import {
  ArrowUp,
  Check,
  ChevronRight,
  Eye,
  Heart,
  Minus,
  PenLine,
  Play,
  Plus,
  Shuffle,
  Sparkles,
  Undo2,
  UserPlus,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { allCards } from '../data/cards';
import {
  CUSTOM_DECK,
  DECKS,
  MAX_SELECTED_DECKS,
  PRESETS,
  SETUP_DEPTH_OPTIONS,
  TIMER_OPTIONS,
  deckMeta,
  matchesPreset,
  presetPatch,
  setupDecks,
} from '../data/decks';
import { selectPool } from '../lib/deck';
import { buildSetupPreview } from '../lib/setupPreview';
import { MAX_NAME_LENGTH, MAX_PASSES, MAX_PLAYERS, useGameStore } from '../store/useGameStore';
import { useLibraryStore } from '../store/useLibraryStore';
import type { DeckCategory, DraftPlayer, GameSettings } from '../types';
import { SetupPreviewDialog } from './SetupPreviewDialog';
import {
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

const DECK_LIMIT_MESSAGE = `已選 ${MAX_SELECTED_DECKS} 個，先取消一個`;

/** 收合列摘要，例如「3 人輪流、1 人暫離 · 每人可換 2 張 · 限時 60 秒 · 含功能卡」。 */
function advancedSummary(settings: GameSettings, players: readonly DraftPlayer[]): string[] {
  const present = players.filter((p) => !p.away).length;
  const away = players.length - present;
  const people =
    players.length === 0
      ? '不記名'
      : present === 0
        ? '全員暫離'
        : away > 0
          ? `${present} 人輪流、${away} 人暫離`
          : `${present} 人輪流`;
  const n = settings.maxPassesPerPlayer;
  const passes = n === 0 ? '不能換牌' : present > 0 ? `每人可換 ${n} 張` : `全場可換 ${n} 張`;
  const timer = settings.timerSeconds ? `限時 ${settings.timerSeconds} 秒` : '不限時';
  const wild = settings.includeWildcards ? '含功能卡' : '不含功能卡';
  return [people, passes, timer, wild];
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
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [deckLimitMessage, setDeckLimitMessage] = useState('');
  /** 打亂前的順序；名單之後有任何變更就失效。 */
  const [undo, setUndo] = useState<{ before: string[]; key: string } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const advancedToggleRef = useRef<HTMLButtonElement>(null);
  const chipRefs = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<string | null>(null);

  const hasCustom = customCards.length > 0;
  const decks = hasCustom ? [...DECKS, CUSTOM_DECK] : DECKS;
  const selected = setupDecks(settings.selectedDecks, hasCustom);
  const atDeckLimit = selected.length >= MAX_SELECTED_DECKS;
  const cards = useMemo(() => allCards(customCards), [customCards]);
  const pool = selectPool(cards, { ...settings, selectedDecks: selected });
  const count = pool.questions.length;
  const preview = buildSetupPreview(cards, settings, selected);
  const depthOption = SETUP_DEPTH_OPTIONS.find((o) => o.id === settings.depthMode);

  const full = players.length >= MAX_PLAYERS;
  const presentCount = players.filter((p) => !p.away).length;
  const showUndo = undo !== null && undo.key === rosterKey(players);

  // 題數動畫：首次載入不播放，之後題數真的改變才播放（記錄上一個值的寫法）。
  const [prevCount, setPrevCount] = useState(count);
  const [countChanged, setCountChanged] = useState(false);
  if (count !== prevCount) {
    setPrevCount(count);
    setCountChanged(true);
  }
  const animateCount = countChanged && !reduceMotion;

  // 刪除成員後移動焦點；目標已不在畫面上時改聚焦收合列。
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    const el = target === 'input' ? inputRef.current : chipRefs.current.get(target);
    (el?.isConnected && !el.closest('[inert]') ? el : advancedToggleRef.current)?.focus();
  }, [players]);

  const toggleDeck = (id: DeckCategory) => {
    const on = selected.includes(id);
    // 被阻擋的膠囊只有 aria-disabled，事件照常進來，所以在這裡擋（滑鼠、Enter、Space 都走這裡）。
    if (!on && atDeckLimit) {
      setDeckLimitMessage(DECK_LIMIT_MESSAGE);
      return;
    }
    setDeckLimitMessage('');
    setDraftSettings({ selectedDecks: on ? selected.filter((d) => d !== id) : [...selected, id] });
  };

  const toggleAdvanced = () => {
    if (advancedOpen) setNameError('');
    setAdvancedOpen(!advancedOpen);
  };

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

  const appliedPreset = PRESETS.find((p) => matchesPreset(p, settings, selected));
  const selectedNames = selected.map((id) => deckMeta(id).name);
  const deckGroupRef = useRef<HTMLDivElement>(null);

  /** 還沒選場合時，底部按鈕帶使用者回到場合區並聚焦第一個膠囊。 */
  const goToDecks = () => {
    const group = deckGroupRef.current;
    group?.scrollIntoView?.({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    group?.querySelector('button')?.focus({ preventScroll: true });
  };

  const resumable = session?.phase === 'playing';
  const statusText =
    selected.length === 0 ? '先選一個場合' : count === 0 ? '這個組合沒有題目' : `共 ${count} 題`;
  const headerBtn = `${btnGhost} min-w-11 max-[359px]:px-2`;

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-1 px-5 pb-3">
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-2xl font-bold whitespace-nowrap">
            <Sparkles className="size-6 shrink-0 text-spark" aria-hidden="true" />
            聊點什麼
          </h1>
          {/* 窄於 360px 時縮小一級，避免斷出孤字。 */}
          <p className="text-sm text-muted max-[359px]:text-xs">一支手機傳著玩的話題卡</p>
        </div>
        <button type="button" className={headerBtn} onClick={() => setScreen('favorites')}>
          <Heart className="size-4" aria-hidden="true" />
          收藏
        </button>
        <button type="button" className={headerBtn} onClick={() => setScreen('custom')}>
          <PenLine className="size-4" aria-hidden="true" />
          自訂
        </button>
      </header>

      {/* relative：讓 sr-only（絕對定位）的元素留在捲動區內，不撐高整個文件。 */}
      <div className="relative min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pb-6" data-testid="setup-scroll">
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
            快速選一組
          </h2>
          <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="setup-presets">
            {PRESETS.map((preset) => {
              const on = matchesPreset(preset, settings, selected);
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${preset.name}，${preset.subtitle}`}
                  aria-describedby={`preset-desc-${preset.id}`}
                  onClick={() => {
                    setDeckLimitMessage('');
                    setDraftSettings(presetPatch(preset));
                  }}
                  className={`${selectableClass(on)} flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 px-1.5 py-2 text-center`}
                >
                  <img src={preset.icon} alt="" aria-hidden="true" width={28} height={28} draggable={false} className="size-7" />
                  <span className="text-sm leading-tight font-bold">{preset.name}</span>
                  <span className="text-xs leading-tight text-muted">{preset.subtitle}</span>
                </button>
              );
            })}
          </div>
          {/* 說明放在按鈕外，才不會被算進按鈕的可存取名稱。 */}
          {PRESETS.map((p) => (
            <span key={p.id} id={`preset-desc-${p.id}`} className="sr-only">
              套用後場合改為：{p.decks.map((id) => deckMeta(id).name).join('、')}
            </span>
          ))}
          {/* 目前設定剛好等於某個組合時，明確說出套用了什麼；手動改動後就消失。 */}
          <p data-testid="setup-preset-applied" className="mt-2 min-h-5 text-xs text-setup-accent-text">
            {appliedPreset && (
              <>
                <Check className="mr-1 inline size-3.5 align-[-2px]" strokeWidth={3} aria-hidden="true" />
                已套用「{appliedPreset.name}」：
                {appliedPreset.decks.map((id) => deckMeta(id).name).join(' + ')}・
                {SETUP_DEPTH_OPTIONS.find((o) => o.id === appliedPreset.settings.depthMode)?.short}
              </>
            )}
          </p>
        </section>

        <section aria-labelledby="setup-decks">
          <div className="mb-2 flex items-baseline gap-2">
            <h2 id="setup-decks" className="text-sm font-bold text-muted">
              今天跟誰聊？
            </h2>
            <span id="setup-deck-limit-hint" className="text-xs text-muted">
              最多 {MAX_SELECTED_DECKS} 個
            </span>
            <span
              data-testid="setup-deck-counter"
              aria-hidden="true"
              className={`ml-auto rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                atDeckLimit ? 'bg-spark text-white' : 'bg-line/70 text-muted'
              }`}
            >
              已選 {selected.length}/{MAX_SELECTED_DECKS}
            </span>
          </div>
          <div
            ref={deckGroupRef}
            className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3"
            role="group"
            aria-labelledby="setup-decks"
          >
            {decks.map((deck) => {
              const on = selected.includes(deck.id);
              const blocked = !on && atDeckLimit;
              return (
                <button
                  key={deck.id}
                  type="button"
                  aria-pressed={on}
                  aria-disabled={blocked || undefined}
                  aria-describedby={blocked ? 'setup-deck-limit-hint' : undefined}
                  onClick={() => toggleDeck(deck.id)}
                  // 邊框固定 2px，選中只換顏色；勾選徽章絕對定位，不佔寬度，選取前後不換列。
                  // 選滿時其餘膠囊改虛線邊框、淡底，一眼看出「現在點不了」。
                  className={`relative flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-full border-2 px-2 text-sm transition duration-150 active:scale-[0.98] ${
                    on
                      ? 'border-spark bg-setup-selected font-bold'
                      : blocked
                        ? 'border-dashed border-line bg-paper text-muted'
                        : 'border-line bg-card'
                  }`}
                >
                  <img
                    src={deck.icon}
                    alt=""
                    aria-hidden="true"
                    width={24}
                    height={24}
                    draggable={false}
                    // 水彩圖示在 18px 糊成色塊，24px 才認得出；375px 下牌組名稱不會被截斷。
                    className={`size-6 shrink-0 ${blocked ? 'opacity-60' : ''}`}
                  />
                  <span className="min-w-0 truncate whitespace-nowrap">{deck.name}</span>
                  {on && (
                    // 選中（含套用組合）時勾勾彈出一下，讓人看到「真的幫你選好了」。
                    // 0.85 → 1.05 → 1，約 180ms，像卡榫扣上；減少動態效果時只淡入。
                    <motion.span
                      aria-hidden="true"
                      data-testid="deck-check"
                      initial={reduceMotion ? { opacity: 0 } : { scale: 0.85, opacity: 0 }}
                      animate={reduceMotion ? { opacity: 1 } : { scale: [0.85, 1.05, 1], opacity: 1 }}
                      transition={{ duration: 0.18, ease: 'easeOut', times: [0, 0.6, 1] }}
                      className="absolute -top-1.5 -right-1 flex size-4 items-center justify-center rounded-full bg-spark text-white ring-2 ring-paper"
                    >
                      <Check className="size-3" strokeWidth={3.5} />
                    </motion.span>
                  )}
                </button>
              );
            })}
          </div>
          {/* 看得到的已選清單；點到第三個時同一行改成提醒。 */}
          <p
            data-testid="setup-deck-selection"
            aria-hidden="true"
            className={`mt-2 min-h-5 text-xs ${deckLimitMessage ? 'font-bold text-setup-accent-text' : 'text-muted'}`}
          >
            {deckLimitMessage ||
              (selected.length === 0
                ? '還沒選，點一個開始'
                : `已選：${selectedNames.join('、')}${atDeckLimit ? '（已滿，要換請先取消一個）' : ''}`)}
          </p>
          <p id="setup-deck-limit-status" role="status" className="sr-only">
            {deckLimitMessage}
          </p>
        </section>

        <section aria-labelledby="setup-depth">
          {/* 說明跟著標題同一行，隨選項切換；不再是控制器下方孤立的一行小字。 */}
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h2 id="setup-depth" className="text-sm font-bold text-muted">
              想聊到什麼程度？
            </h2>
            {depthOption && (
              <motion.p
                key={depthOption.id}
                id="setup-depth-hint"
                data-testid="setup-depth-hint"
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="truncate text-[13px] font-medium text-setup-accent-text"
              >
                {depthOption.hint}
              </motion.p>
            )}
          </div>
          <div className="grid grid-cols-3 rounded-xl bg-line/70 p-1" role="group" aria-labelledby="setup-depth">
            {SETUP_DEPTH_OPTIONS.map((opt) => {
              const on = settings.depthMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={on}
                  aria-describedby={on ? 'setup-depth-hint' : undefined}
                  onClick={() => setDraftSettings({ depthMode: opt.id })}
                  className={`relative min-h-11 rounded-lg text-sm whitespace-nowrap transition-colors duration-150 ${
                    on ? 'font-bold text-setup-accent-text' : 'font-medium text-muted'
                  }`}
                >
                  {/* 選取滑塊：白底卡片 + 暖橘細框，切換時平滑橫移（減少動態效果時直接跳位）。 */}
                  {on && (
                    <motion.span
                      layoutId="setup-depth-indicator"
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-card shadow-sm ring-1 ring-spark/45"
                      transition={reduceMotion ? { duration: 0 } : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                  <span className="relative">{opt.short}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <button
            ref={advancedToggleRef}
            type="button"
            aria-expanded={advancedOpen}
            aria-controls="setup-advanced"
            aria-label="進階控場與名單（選填）"
            aria-describedby="setup-advanced-summary"
            onClick={toggleAdvanced}
            className="flex min-h-14 w-full items-start gap-2 rounded-2xl border-2 border-line bg-card px-3 py-2 text-left"
          >
            <ChevronRight
              className={`mt-0.5 size-5 shrink-0 text-muted transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${advancedOpen ? 'rotate-90' : ''}`}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">進階控場與名單（選填）</span>
              <span id="setup-advanced-summary" className="block text-xs leading-relaxed text-muted">
                {/* 每一項連同分隔號不斷行，換行時「·」不會跑到行首。 */}
                {advancedSummary(settings, players).map((part, i, all) => (
                  <span key={i}>
                    {i > 0 && ' '}
                    <span className="whitespace-nowrap">{i < all.length - 1 ? `${part} ·` : part}</span>
                  </span>
                ))}
              </span>
            </span>
          </button>

          {/* 容器一直存在（給 aria-controls）；內容展開收合時高度加淡入淡出，版面不會瞬間跳動。 */}
          {/* 收合後退場動畫期間內容還在 DOM，inert 讓它不能被聚焦或點到。 */}
          <div id="setup-advanced" inert={!advancedOpen}>
            <AnimatePresence initial={false}>
            {advancedOpen && (
              <motion.div
                key="advanced"
                data-testid="setup-advanced-body"
                initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                animate={reduceMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
              <div className="space-y-5 pt-4">
                <section aria-labelledby="setup-players">
                  <h3 id="setup-players" className={sectionTitle}>
                    誰在場
                  </h3>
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
                    <button
                      type="submit"
                      className={`${btnSecondary} min-h-11 shrink-0`}
                      disabled={!nameInput.trim() || full}
                    >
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
                                aria-label={p.away ? `移除 ${p.name}，暫離` : `移除 ${num} 號 ${p.name}`}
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
                        {presentCount === 0 ? '全員暫離，開局時全場共用換牌額度' : '點名字可切換暫離'}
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
                      <p className="flex-1 text-xs text-muted">填了會輪流點名</p>
                      <button type="button" className={smallBtn} onClick={fillExamplePlayers}>
                        <UserPlus className="size-4" aria-hidden="true" />
                        帶入 4 人範例
                      </button>
                    </div>
                  )}
                </section>

                <section aria-label="控場規則" className="space-y-1">
                  <div className={ruleRow}>
                    <p className="flex-1 font-medium">可換牌</p>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className={`${btnSecondary} min-h-11 w-11 px-0`}
                        aria-label="減少可換牌張數"
                        disabled={settings.maxPassesPerPlayer <= 0}
                        onClick={() => setDraftSettings({ maxPassesPerPlayer: settings.maxPassesPerPlayer - 1 })}
                      >
                        <Minus className="size-4" aria-hidden="true" />
                      </button>
                      <span className="w-12 text-center font-bold tabular-nums" aria-live="polite">
                        {settings.maxPassesPerPlayer} 張
                      </span>
                      <button
                        type="button"
                        className={`${btnSecondary} min-h-11 w-11 px-0`}
                        aria-label="增加可換牌張數"
                        disabled={settings.maxPassesPerPlayer >= MAX_PASSES}
                        onClick={() => setDraftSettings({ maxPassesPerPlayer: settings.maxPassesPerPlayer + 1 })}
                      >
                        <Plus className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className={ruleRow}>
                    <p className="flex-1 font-medium whitespace-nowrap">限時作答</p>
                    <div className="flex rounded-xl bg-line/70 p-1" role="group" aria-label="限時作答">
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

                  {/* 固定單列不換行，開關固定靠右。 */}
                  <div className="flex min-h-12 items-center gap-x-2">
                    <label htmlFor="setup-wildcards" className="font-medium whitespace-nowrap">
                      混入功能卡
                    </label>
                    <button
                      type="button"
                      aria-label="預覽功能卡與題目"
                      className={`${btnGhost} min-w-11 shrink-0 px-2 whitespace-nowrap text-setup-accent-text`}
                      onClick={() => setPreviewOpen(true)}
                    >
                      <Eye className="size-4" aria-hidden="true" />
                      預覽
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
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </section>
      </div>

      <div className="relative border-t border-line bg-paper px-5 pt-3" data-testid="setup-start-bar">
        {selected.length === 0 ? (
          // 還沒選場合：不是灰掉的停用鈕，而是虛線引導鈕，點了帶回場合區。
          <button
            type="button"
            data-testid="setup-start-empty"
            aria-describedby="setup-start-empty-hint"
            className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-spark bg-card px-5 text-base font-bold text-setup-accent-text transition active:scale-[0.98]"
            onClick={goToDecks}
          >
            <ArrowUp className="size-5" aria-hidden="true" />
            先選一個場合
            <span id="setup-start-empty-hint" className="sr-only">
              ，按下會回到場合選項
            </span>
          </button>
        ) : (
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
          {count === 0 ? (
            '這個組合沒有題目'
          ) : (
            <>
              {/* 主行動放大；題數退成次要標籤，用細分隔線隔開，不再搶眼。 */}
              <span className="text-lg">開始聊</span>{' '}
              <span
                data-testid="setup-count-badge"
                className="border-l border-white/40 pl-2.5 text-sm font-medium text-white/85"
              >
                共 <CountNumber value={count} animate={animateCount} /> 題
              </span>
            </>
          )}
        </button>
        )}
        <p id="setup-count-status" role="status" className="sr-only">
          {statusText}
        </p>
      </div>

      <SetupPreviewDialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        preview={preview}
        hasDecks={selected.length > 0}
        includeWildcards={settings.includeWildcards}
        fallbackFocus={advancedToggleRef}
      />
    </div>
  );
}
