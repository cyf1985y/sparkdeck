export type DeckCategory =
  | 'freshmen'
  | 'friends'
  | 'parents'
  | 'couples'
  | 'workplace'
  | 'custom';

export type DepthLevel = 1 | 2 | 3; // 1: 暖身, 2: 交流, 3: 深層

export const TOPIC_TAGS = [
  '人生觀',
  '家庭',
  '感情處理',
  '面對方法',
  '生活趣味',
  '人際關係',
] as const;

export type TopicTag = (typeof TOPIC_TAGS)[number];

export type CardType = 'question' | 'wildcard';

/** 功能卡中需要程式配合的效果；其餘功能卡只顯示文字。 */
export type WildcardEffect = 'grant_pass' | 'next_card_delegate';

export interface Card {
  id: string;
  deckIds: DeckCategory[];
  depth: DepthLevel;
  topic: TopicTag;
  type: CardType;
  prompt: string;
  followUpPrompts: string[]; // 1-2 個防句點追問提示
  wildcardEffect?: WildcardEffect;
}

export interface Player {
  id: string;
  name: string;
  passesRemaining: number;
}

/** 設定頁的成員草稿：陣列順序就是輪流順序。 */
export interface DraftPlayer {
  /** 穩定 id，建立時產生，之後不變；與局內的玩家 id 無關。 */
  id: string;
  /** 已 trim，1 到 12 字。 */
  name: string;
  away: boolean;
}

export type DepthMode ='progressive' | 'warmup_only' | 'deep_only' | 'mixed';

export interface GameSettings {
  selectedDecks: DeckCategory[];
  depthMode: DepthMode;
  includeWildcards: boolean;
  timerSeconds: number | null; // null 代表不限時
  maxPassesPerPlayer: number;
}

export interface GameSession {
  settings: GameSettings;
  players: Player[];
  /** 沒輸入玩家名單時為 true：全場共用一組 Pass 額度，不顯示點名。 */
  anonymous: boolean;
  currentPlayerIndex: number;
  drawPileIds: string[];
  discardedIds: string[];
  currentCardId: string | null;
  phase: 'playing' | 'finished';
  revealed: boolean;
  timerStartedAt: number | null;
  /** 上一張是「指定同行」功能卡：這一題要先指定別人回答。 */
  delegateActive: boolean;
  answeredCount: number;
}

export type Screen = 'setup' | 'game' | 'favorites' | 'custom';
