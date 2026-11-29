import { TOPIC_TAGS } from '../types';
import type { Card, DepthLevel, TopicTag } from '../types';

export const MAX_PROMPT_LENGTH = 200;
export const MAX_FOLLOW_UPS = 2;
export const EXPORT_FORMAT = 'sparkdeck-custom-deck';

export interface CustomCardInput {
  prompt: string;
  depth: DepthLevel;
  topic: TopicTag;
  followUpPrompts: string[];
}

export function newCustomId(): string {
  const uuid =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `custom-${uuid}`;
}

function cleanFollowUps(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim().slice(0, MAX_PROMPT_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_FOLLOW_UPS);
}

/** 把一筆不可信的資料整理成自訂問題卡；題目無效時回傳 null。 */
export function normalizeInput(raw: unknown): CustomCardInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.prompt !== 'string') return null;
  const prompt = r.prompt.trim().slice(0, MAX_PROMPT_LENGTH);
  if (!prompt) return null;
  const depth = ([1, 2, 3] as unknown[]).includes(r.depth) ? (r.depth as DepthLevel) : 1;
  const topic = (TOPIC_TAGS as readonly unknown[]).includes(r.topic)
    ? (r.topic as TopicTag)
    : '生活趣味';
  return { prompt, depth, topic, followUpPrompts: cleanFollowUps(r.followUpPrompts) };
}

export function toCard(input: CustomCardInput, id: string = newCustomId()): Card {
  return { id, deckIds: ['custom'], type: 'question', ...input };
}

export interface ParseResult {
  cards: CustomCardInput[];
  skipped: number;
}

/** 解析匯入的資料：接受卡片陣列，或 { cards: [...] } 的匯出檔格式。 */
export function parseImport(data: unknown): ParseResult {
  const list = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as { cards?: unknown }).cards)
      ? (data as { cards: unknown[] }).cards
      : null;
  if (!list) throw new Error('找不到卡片資料，請確認這是聊點什麼匯出的 JSON 檔。');
  const cards: CustomCardInput[] = [];
  let skipped = 0;
  for (const item of list) {
    const card = normalizeInput(item);
    if (card) cards.push(card);
    else skipped++;
  }
  return { cards, skipped };
}

export function parseImportText(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('這不是有效的 JSON 檔。');
  }
  return parseImport(data);
}

export function exportJson(cards: readonly Card[]): string {
  return JSON.stringify(
    {
      format: EXPORT_FORMAT,
      version: 1,
      cards: cards.map(({ prompt, depth, topic, followUpPrompts }) => ({
        prompt,
        depth,
        topic,
        followUpPrompts,
      })),
    },
    null,
    2,
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
}

/** 分享連結用的精簡編碼：[題目, 深度, 主題索引, 追問...]。 */
export function encodeShare(cards: readonly CustomCardInput[]): string {
  const compact = cards.map((c) => [
    c.prompt,
    c.depth,
    TOPIC_TAGS.indexOf(c.topic),
    ...c.followUpPrompts,
  ]);
  return toBase64Url(new TextEncoder().encode(JSON.stringify(compact)));
}

export function decodeShare(payload: string): ParseResult {
  let compact: unknown;
  try {
    compact = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
  } catch {
    throw new Error('分享連結已損壞或不完整。');
  }
  if (!Array.isArray(compact)) throw new Error('分享連結已損壞或不完整。');
  return parseImport(
    compact.map((row) =>
      Array.isArray(row)
        ? {
            prompt: row[0],
            depth: row[1],
            topic: TOPIC_TAGS[row[2] as number],
            followUpPrompts: row.slice(3),
          }
        : null,
    ),
  );
}

export const SHARE_HASH_PREFIX = '#import=';

export function shareUrl(cards: readonly CustomCardInput[], base: string): string {
  return `${base.split('#')[0]}${SHARE_HASH_PREFIX}${encodeShare(cards)}`;
}

export function readShareHash(hash: string): string | null {
  return hash.startsWith(SHARE_HASH_PREFIX) ? hash.slice(SHARE_HASH_PREFIX.length) : null;
}
