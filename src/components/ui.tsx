import { Check, ChevronLeft, Star, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { DEPTH_COLOR, DEPTH_LABEL } from '../data/decks';
import type { DepthLevel } from '../types';

export const btnPrimary =
  'inline-flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-spark px-5 text-base font-bold text-white shadow-sm transition active:scale-[0.98] disabled:bg-line disabled:text-muted disabled:shadow-none';
export const btnSecondary =
  'inline-flex min-h-13 items-center justify-center gap-2 rounded-2xl border border-line bg-card px-4 text-base font-medium text-ink transition active:scale-[0.98] disabled:text-muted/60';
export const btnGhost =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-medium text-ink transition active:bg-line/60';
export const fieldClass =
  'w-full rounded-xl border border-line bg-card px-3 py-2.5 text-base text-ink placeholder:text-muted/70';
/** 設定頁的輸入框：placeholder 用完整的 muted 色以達到對比要求，其他頁面不變。 */
export const setupFieldClass =
  'w-full rounded-xl border border-line bg-card px-3 py-2.5 text-base text-ink placeholder:text-muted';

/** 設定頁統一的選取樣式（場合、深度、Presets）：base 加上 on 或 off。 */
export const selectableBase = 'relative rounded-2xl border-2 text-left transition active:scale-[0.99]';
export const selectableOn = 'border-spark bg-setup-selected';
export const selectableOff = 'border-line bg-card';

/** 選取圓圈：選中為實心橘紅加白勾，未選中為空心（邊框用 muted 以達 3:1）。 */
export function CheckCircle({ on, className = '' }: { on: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-5 items-center justify-center rounded-full border-2 ${
        on ? 'border-spark bg-spark text-white' : 'border-muted bg-transparent'
      } ${className}`}
    >
      {on && <Check className="size-3.5" strokeWidth={3.5} />}
    </span>
  );
}

/** 深度星等：三顆星，亮到目前等級（★☆☆、★★☆、★★★）。 */
export function DepthStars({ depth, showLabel = true }: { depth: DepthLevel; showLabel?: boolean }) {
  return (
    <span role="img" className="inline-flex items-center gap-1.5" aria-label={`深度 Lv.${depth} ${DEPTH_LABEL[depth]}`}>
      <span className="flex gap-0.5" aria-hidden="true">
        {([1, 2, 3] as DepthLevel[]).map((lv) => {
          const lit = lv <= depth;
          return (
            <Star
              key={lv}
              className="size-3.5"
              strokeWidth={2.25}
              data-lit={lit}
              style={{
                color: lit ? DEPTH_COLOR[depth] : 'var(--color-line)',
                fill: lit ? DEPTH_COLOR[depth] : 'transparent',
              }}
            />
          );
        })}
      </span>
      {showLabel && (
        // 文字一律 muted：Lv.1／Lv.2 的等級色在卡片底色上對比不到 4.5:1，等級色只留給星星。
        <span className="text-xs font-bold text-muted" aria-hidden="true">
          Lv.{depth} {DEPTH_LABEL[depth]}
        </span>
      )}
    </span>
  );
}

export function PageHeader({ title, onBack, right }: { title: string; onBack: () => void; right?: ReactNode }) {
  return (
    <header className="flex items-center gap-1 px-2 pb-2">
      <button type="button" className={btnGhost} onClick={onBack}>
        <ChevronLeft className="size-5" aria-hidden="true" />
        返回
      </button>
      <h1 className="flex-1 text-center text-lg font-bold">{title}</h1>
      <div className="flex min-w-18 justify-end">{right}</div>
    </header>
  );
}

interface InfoDialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** 開啟前的元素已不在畫面上時，關閉後改聚焦這個元素。 */
  fallbackFocus?: RefObject<HTMLElement | null>;
}

/**
 * 只有內容與關閉按鈕的對話框。開啟時焦點移到關閉按鈕，
 * 關閉（Esc 或按鈕）後把焦點還給開啟前的元素；該元素已被移除時改用 fallbackFocus。
 */
export function InfoDialog({ open, title, onClose, children, fallbackFocus }: InfoDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      closeRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => {
        onClose();
        const target = returnFocus.current;
        returnFocus.current = null;
        // 觸發元素已卸載，或正在收合退場（inert）時，改用備援焦點。
        if (target?.isConnected && !target.closest('[inert]')) target.focus();
        else fallbackFocus?.current?.focus();
      }}
      className="m-auto w-[min(24rem,calc(100vw-2rem))] max-h-[min(40rem,calc(100dvh-2rem))] flex-col rounded-3xl bg-card p-0 text-ink shadow-xl backdrop:bg-ink/50 open:flex"
    >
      <div className="flex items-center gap-2 border-b border-line py-2 pr-2 pl-5">
        <h2 id={titleId} className="flex-1 text-lg font-bold">
          {title}
        </h2>
        <button
          ref={closeRef}
          type="button"
          className={`${btnGhost} size-11 px-0`}
          aria-label="關閉"
          onClick={() => ref.current?.close()}
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-5">{children}</div>
    </dialog>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel = '取消',
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(22rem,calc(100vw-2rem))] rounded-3xl bg-card p-6 text-ink shadow-xl backdrop:bg-ink/50"
    >
      <h2 className="text-lg font-bold">{title}</h2>
      {body && <div className="mt-2 text-sm leading-relaxed text-muted">{body}</div>}
      <div className="mt-5 flex gap-2">
        <button type="button" className={`${btnSecondary} flex-1`} onClick={onClose}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`${btnPrimary} flex-1`}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
