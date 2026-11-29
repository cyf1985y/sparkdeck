import { Download, Link2, Pencil, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import emptyCustom from '../assets/art/empty-custom.webp';
import { DEPTH_LABEL } from '../data/decks';
import { exportJson, MAX_PROMPT_LENGTH, parseImportText, shareUrl } from '../lib/customDeck';
import { useLibraryStore } from '../store/useLibraryStore';
import { TOPIC_TAGS } from '../types';
import type { DepthLevel, TopicTag } from '../types';
import { btnGhost, btnPrimary, btnSecondary, ConfirmDialog, DepthLamps, fieldClass, PageHeader } from './ui';

const emptyForm = { prompt: '', depth: 1 as DepthLevel, topic: '生活趣味' as TopicTag, followUps: ['', ''] };

export function CustomDeckView({ onBack, notice }: { onBack: () => void; notice?: string }) {
  const cards = useLibraryStore((s) => s.customCards);
  const { addCustomCard, updateCustomCard, removeCustomCard, importCustomCards } = useLibraryStore.getState();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState(notice ?? '');
  const [shareLink, setShareLink] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input = {
      prompt: form.prompt.trim(),
      depth: form.depth,
      topic: form.topic,
      followUpPrompts: form.followUps.map((f) => f.trim()).filter(Boolean),
    };
    if (!input.prompt) return;
    if (editingId) {
      updateCustomCard(editingId, input);
      setMessage('已儲存修改。');
    } else {
      addCustomCard(input);
      setMessage('已加入你的私房牌組。');
    }
    setForm(emptyForm);
    setEditingId(null);
  };

  const startEdit = (id: string) => {
    const card = cards.find((c) => c.id === id);
    if (!card) return;
    setEditingId(id);
    setForm({
      prompt: card.prompt,
      depth: card.depth,
      topic: card.topic,
      followUps: [card.followUpPrompts[0] ?? '', card.followUpPrompts[1] ?? ''],
    });
    formRef.current?.scrollIntoView({ block: 'start' });
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportJson(cards)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sparkdeck-custom-deck.json';
    a.click();
    URL.revokeObjectURL(url);
    setMessage(`已匯出 ${cards.length} 張題目。`);
  };

  const importFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { cards: parsed, skipped } = parseImportText(await file.text());
      const added = importCustomCards(parsed);
      const duplicates = parsed.length - added;
      setMessage(
        `匯入了 ${added} 張題目` +
          (duplicates ? `，${duplicates} 張重複已略過` : '') +
          (skipped ? `，${skipped} 筆格式不符已略過` : '') +
          '。',
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '匯入失敗。');
    }
  };

  const share = async () => {
    const url = shareUrl(cards, window.location.href);
    setShareLink(url);
    try {
      await navigator.clipboard.writeText(url);
      setMessage('分享連結已複製，對方打開就能匯入這些題目。');
    } catch {
      setMessage('無法自動複製，請長按下方連結手動複製。');
    }
  };

  return (
    <div className="flex h-full flex-col">
      <PageHeader title="我的私房牌組" onBack={onBack} />
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pb-4">
        <form ref={formRef} onSubmit={submit} className="space-y-3 rounded-2xl bg-card p-4 ring-1 ring-line">
          <h2 className="font-bold">{editingId ? '修改題目' : '新增一張問題卡'}</h2>
          <label className="block">
            <span className="mb-1 flex justify-between text-sm font-medium">
              題目
              <span className="font-normal text-muted tabular-nums">
                {form.prompt.length}/{MAX_PROMPT_LENGTH}
              </span>
            </span>
            <textarea
              className={`${fieldClass} min-h-24 resize-none`}
              value={form.prompt}
              maxLength={MAX_PROMPT_LENGTH}
              required
              placeholder="例如：你最想帶大家去吃的一家店是哪裡？"
              onChange={(e) => setForm({ ...form, prompt: e.target.value })}
            />
          </label>

          <fieldset>
            <legend className="mb-1 text-sm font-medium">深度</legend>
            <div className="grid grid-cols-3 gap-2">
              {([1, 2, 3] as DepthLevel[]).map((lv) => (
                <button
                  key={lv}
                  type="button"
                  aria-pressed={form.depth === lv}
                  onClick={() => setForm({ ...form, depth: lv })}
                  className={`min-h-11 rounded-xl border-2 text-sm font-medium ${
                    form.depth === lv ? 'border-spark bg-spark-soft' : 'border-line bg-card'
                  }`}
                >
                  Lv.{lv} {DEPTH_LABEL[lv]}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="mb-1 block text-sm font-medium">主題</span>
            <select
              className={fieldClass}
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value as TopicTag })}
            >
              {TOPIC_TAGS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>

          {form.followUps.map((value, i) => (
            <label key={i} className="block">
              <span className="mb-1 block text-sm font-medium">追問提示 {i + 1}（選填）</span>
              <input
                className={fieldClass}
                value={value}
                maxLength={MAX_PROMPT_LENGTH}
                placeholder={i === 0 ? '聽眾可以怎麼接著問？' : ''}
                onChange={(e) =>
                  setForm({ ...form, followUps: form.followUps.map((f, j) => (j === i ? e.target.value : f)) })
                }
              />
            </label>
          ))}

          <div className="flex gap-2">
            {editingId && (
              <button
                type="button"
                className={`${btnSecondary} flex-1`}
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyForm);
                }}
              >
                取消
              </button>
            )}
            <button type="submit" className={`${btnPrimary} flex-1`} disabled={!form.prompt.trim()}>
              {editingId ? '儲存修改' : '加入牌組'}
            </button>
          </div>
        </form>

        <div className="grid grid-cols-3 gap-2">
          <button type="button" className={`${btnSecondary} px-2 text-sm`} disabled={!cards.length} onClick={download}>
            <Download className="size-4" aria-hidden="true" />
            匯出
          </button>
          <button type="button" className={`${btnSecondary} px-2 text-sm`} onClick={() => fileRef.current?.click()}>
            <Upload className="size-4" aria-hidden="true" />
            匯入
          </button>
          <button type="button" className={`${btnSecondary} px-2 text-sm`} disabled={!cards.length} onClick={share}>
            <Link2 className="size-4" aria-hidden="true" />
            分享連結
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="匯入 JSON 檔"
            onChange={importFile}
          />
        </div>

        <p role="status" className="min-h-5 text-sm font-medium text-spark">
          {message}
        </p>
        {shareLink && (
          <input
            className={`${fieldClass} text-sm`}
            readOnly
            value={shareLink}
            aria-label="分享連結"
            onFocus={(e) => e.target.select()}
          />
        )}

        <section aria-labelledby="custom-list">
          <h2 id="custom-list" className="mb-2 text-sm font-bold text-muted">
            已有 {cards.length} 張
          </h2>
          {cards.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-2 text-center">
              <img src={emptyCustom} alt="" aria-hidden="true" width={112} height={112} draggable={false} className="size-28" />
              <p className="text-sm text-muted">還沒有自己的題目。新增之後，開局時就能選「我的私房牌組」。</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {cards.map((card) => (
                <li key={card.id} className="rounded-2xl bg-card p-4 ring-1 ring-line">
                  <div className="flex items-center justify-between">
                    <DepthLamps depth={card.depth} />
                    <span className="text-xs font-medium text-muted">#{card.topic}</span>
                  </div>
                  <p className="mt-2 font-bold leading-relaxed">{card.prompt}</p>
                  {card.followUpPrompts.map((p) => (
                    <p key={p} className="mt-1 text-sm text-muted">
                      💬 {p}
                    </p>
                  ))}
                  <div className="mt-1 flex justify-end">
                    <button type="button" className={btnGhost} onClick={() => startEdit(card.id)}>
                      <Pencil className="size-4" aria-hidden="true" />
                      修改
                    </button>
                    <button type="button" className={btnGhost} onClick={() => setDeletingId(card.id)}>
                      <Trash2 className="size-4" aria-hidden="true" />
                      刪除
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={deletingId !== null}
        title="刪除這張題目？"
        body={cards.find((c) => c.id === deletingId)?.prompt}
        confirmLabel="刪除"
        onConfirm={() => {
          if (deletingId) removeCustomCard(deletingId);
          if (deletingId === editingId) {
            setEditingId(null);
            setForm(emptyForm);
          }
          setMessage('已刪除。');
        }}
        onClose={() => setDeletingId(null)}
      />
    </div>
  );
}
