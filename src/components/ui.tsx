import { ChevronLeft } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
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

/** 深度指示燈：亮到目前等級。 */
export function DepthLamps({ depth, showLabel = true }: { depth: DepthLevel; showLabel?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`深度 Lv.${depth} ${DEPTH_LABEL[depth]}`}>
      <span className="flex gap-1" aria-hidden="true">
        {([1, 2, 3] as DepthLevel[]).map((lv) => (
          <span
            key={lv}
            className="size-2.5 rounded-full"
            style={{ background: lv <= depth ? DEPTH_COLOR[depth] : 'var(--color-line)' }}
          />
        ))}
      </span>
      {showLabel && (
        <span className="text-xs font-bold" style={{ color: DEPTH_COLOR[depth] }} aria-hidden="true">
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
