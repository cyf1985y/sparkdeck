import type { RefObject } from 'react';
import { DEPTH_LABEL } from '../data/decks';
import type { SetupPreview } from '../lib/setupPreview';
import { InfoDialog } from './ui';

interface SetupPreviewDialogProps {
  open: boolean;
  onClose: () => void;
  preview: SetupPreview;
  hasDecks: boolean;
  includeWildcards: boolean;
  fallbackFocus?: RefObject<HTMLElement | null>;
}

const subTitle = 'text-sm font-bold text-ink';
const emptyText = 'mt-1 text-sm text-muted';

export function SetupPreviewDialog({
  open,
  onClose,
  preview,
  hasDecks,
  includeWildcards,
  fallbackFocus,
}: SetupPreviewDialogProps) {
  return (
    <InfoDialog open={open} title="預覽任務" onClose={onClose} fallbackFocus={fallbackFocus}>
      {!hasDecks ? (
        <p className="text-sm text-muted">先選一個場合，就能看到會出現哪些任務</p>
      ) : (
        <div className="space-y-5">
          <section aria-labelledby="preview-wildcards">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <h3 id="preview-wildcards" className={subTitle}>
                此設定可能出現的互動任務
              </h3>
              {includeWildcards && preview.wildcardTotal > 0 && (
                <span className="text-xs text-muted">
                  顯示 {preview.wildcards.length} 張，共 {preview.wildcardTotal} 張
                </span>
              )}
            </div>
            {!includeWildcards ? (
              <p className={emptyText}>目前未啟用互動卡</p>
            ) : preview.wildcardTotal === 0 ? (
              <p className={emptyText}>這個組合沒有互動任務</p>
            ) : (
              <>
                <ul className="mt-2 space-y-2">
                  {preview.wildcards.map((w) => (
                    <li key={w.id} className="rounded-xl bg-paper px-3 py-2">
                      <p className="text-sm font-bold">{w.title}</p>
                      <p className="text-sm leading-relaxed text-muted">{w.body}</p>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted">每 5 到 8 題插入一張，實際會抽到哪幾張由洗牌決定。</p>
              </>
            )}
          </section>

          <section aria-labelledby="preview-samples">
            <h3 id="preview-samples" className={subTitle}>
              題目範例
            </h3>
            {preview.samples.length === 0 ? (
              <p className={emptyText}>這個組合沒有題目</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {preview.samples.map((s) => (
                  <li key={s.depth} className="rounded-xl bg-paper px-3 py-2">
                    <p className="text-xs font-bold text-muted">
                      Lv.{s.depth} {DEPTH_LABEL[s.depth]}
                    </p>
                    <p className="text-sm leading-relaxed">{s.prompt}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </InfoDialog>
  );
}
