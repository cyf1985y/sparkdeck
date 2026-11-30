import { Sparkles, UserPlus } from 'lucide-react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import sparkleArt from '../assets/art/card-back-sparkle.webp';
import { splitWildcard } from '../data/cards';
import { FORMAT_META, pictureFor, WILDCARD_ICON } from '../data/formats';
import type { Card } from '../types';
import { FollowUpDrawer } from './FollowUpDrawer';
import { DepthStars } from './ui';

interface CardDeckProps {
  card: Card;
  revealed: boolean;
  /** 牌堆裡還剩幾張（不含目前這張），用來畫底下的層疊。 */
  remaining: number;
  delegateActive: boolean;
  pickActive: boolean;
  /** 卡片飛出的方向：1 往右、-1 往左。 */
  exitDirection: number;
  onReveal: () => void;
  onSwipe: (direction: number) => void;
}

const SWIPE_DISTANCE = 110;
const SWIPE_VELOCITY = 600;

function promptSize(text: string): string {
  if (text.length <= 36) return 'text-2xl leading-snug';
  if (text.length <= 64) return 'text-xl leading-normal';
  return 'text-lg leading-relaxed';
}

export function CardDeck(props: CardDeckProps) {
  const { card, remaining, exitDirection } = props;
  return (
    <div className="relative min-h-0 flex-1 [perspective:1400px]">
      {remaining > 1 && (
        <div className="absolute inset-0 translate-y-4 scale-[0.9] rounded-[2rem] bg-card/50 ring-1 ring-line" />
      )}
      {remaining > 0 && (
        <div className="absolute inset-0 translate-y-2 scale-[0.95] rounded-[2rem] bg-card/80 ring-1 ring-line" />
      )}
      <AnimatePresence custom={exitDirection} initial={false}>
        <SwipeCard key={card.id} {...props} />
      </AnimatePresence>
    </div>
  );
}

function SwipeCard({ card, revealed, delegateActive, pickActive, exitDirection, onReveal, onSwipe }: CardDeckProps) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-12, 12]);
  const isWildcard = card.type === 'wildcard';
  const wildcard = isWildcard ? splitWildcard(card.prompt) : null;
  const format = !isWildcard && card.format ? FORMAT_META[card.format] : null;
  const picture = card.format === 'picture' ? pictureFor(card.id) : undefined;

  return (
    <motion.div
      className="absolute inset-0"
      style={{ x, rotate }}
      custom={exitDirection}
      variants={{
        enter: reduce ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 },
        center: { opacity: 1, scale: 1, y: 0 },
        exit: (dir: number) =>
          reduce
            ? { opacity: 0, transition: { duration: 0.15 } }
            : { x: dir * 460, rotate: dir * 18, opacity: 0, transition: { duration: 0.28 } },
      }}
      initial="enter"
      animate="center"
      exit="exit"
      drag={revealed ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={(_, info) => {
        if (Math.abs(info.offset.x) > SWIPE_DISTANCE || Math.abs(info.velocity.x) > SWIPE_VELOCITY) {
          onSwipe(info.offset.x >= 0 ? 1 : -1);
        }
      }}
    >
      <motion.div
        className="relative size-full [transform-style:preserve-3d]"
        initial={false}
        animate={{ rotateY: revealed ? 180 : 0 }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 24 }}
      >
        {/* 背面 */}
        <button
          type="button"
          onClick={onReveal}
          tabIndex={revealed ? -1 : 0}
          aria-hidden={revealed}
          aria-label="翻牌"
          className="card-back absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[2rem] text-white shadow-lg [backface-visibility:hidden]"
        >
          <img src={sparkleArt} alt="" aria-hidden="true" width={44} height={44} draggable={false} className="size-11" />
          <span className="text-3xl font-bold tracking-widest">聊點什麼</span>
          <span className="rounded-full bg-white/20 px-4 py-1.5 text-sm font-medium">點一下翻牌</span>
        </button>

        {/* 正面 */}
        <article
          inert={!revealed}
          className={`absolute inset-0 flex flex-col gap-3 overflow-hidden rounded-[2rem] p-5 shadow-lg ring-1 [backface-visibility:hidden] [transform:rotateY(180deg)] ${
            isWildcard ? 'bg-ink text-paper ring-ink' : 'bg-card text-ink ring-line'
          }`}
        >
          {isWildcard ? (
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-lv1">
                {WILDCARD_ICON ? (
                  <img src={WILDCARD_ICON} alt="" aria-hidden="true" width={36} height={36} draggable={false} className="size-9" />
                ) : (
                  <Sparkles className="size-4" aria-hidden="true" />
                )}
                功能卡
              </span>
              <span className="text-xs font-medium text-paper/70">改變玩法的特殊卡</span>
            </div>
          ) : format ? (
            <div data-testid="card-format">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-bold">
                  {format.icon && (
                    <img src={format.icon} alt="" aria-hidden="true" width={36} height={36} draggable={false} className="size-9" />
                  )}
                  {format.label}
                </span>
                <DepthStars depth={card.depth} />
              </div>
              <p className="mt-1 flex justify-between gap-2 text-xs text-muted">
                <span>{format.rule}</span>
                <span className="shrink-0 font-medium">#{card.topic}</span>
              </p>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <DepthStars depth={card.depth} />
              <span className="text-xs font-medium text-muted">#{card.topic}</span>
            </div>
          )}

          {delegateActive && !isWildcard && (
            <p className="flex items-start gap-2 rounded-2xl bg-spark-soft px-3.5 py-2.5 text-sm font-medium text-spark">
              <UserPlus className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              指定同行：唸完題目後，先指定一位玩家回答，你再回答。
            </p>
          )}
          {pickActive && !isWildcard && (
            <p className="flex items-start gap-2 rounded-2xl bg-spark-soft px-3.5 py-2.5 text-sm font-medium text-spark">
              <UserPlus className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              指定點名：這題由剛才抽到功能卡的人指定誰回答。
            </p>
          )}

          <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto">
            {wildcard ? (
              <>
                <h2 className="text-3xl font-bold text-lv1">{wildcard.title}</h2>
                <p className="mt-3 text-lg leading-relaxed">{wildcard.body}</p>
              </>
            ) : picture ? (
              <>
                <img
                  src={picture}
                  alt={card.image ?? ''}
                  width={900}
                  height={600}
                  draggable={false}
                  className="aspect-[3/2] w-full shrink-0 rounded-2xl object-contain"
                />
                <h2 className="mt-3 text-xl leading-snug font-bold">{card.prompt}</h2>
              </>
            ) : (
              <h2 className={`font-bold ${promptSize(card.prompt)}`}>{card.prompt}</h2>
            )}
          </div>

          <FollowUpDrawer prompts={card.followUpPrompts} dark={isWildcard} />
        </article>
      </motion.div>
    </motion.div>
  );
}
