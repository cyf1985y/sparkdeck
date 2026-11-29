# 聊點什麼 SparkDeck

零下載、零註冊的繁中破冰話題卡 PWA。一支手機放在桌上或傳著玩（Pass-and-Play）。

## 功能

- 5 個情境牌組可複選，內建 60 張繁中卡片（55 張問題卡、5 張功能卡）
- 四種深度模式：漸進深聊（Lv.1 → Lv.3）、純暖身、隨機混搭、直接深聊
- 玩家輪流點名、每人獨立的「換一張」額度、軟性計時器、追問提示、收藏
- 本局不重複出題，重新整理後進度保留（`localStorage`）
- 自訂私房牌組：新增、修改、JSON 匯出入、分享連結
- 可加入主畫面，離線可玩

## 開發

```bash
npm install
npm run dev
npm test
npm run build
```

## 結構

- `src/data/seedCards.json`：種子題庫
- `src/lib/deck.ts`：建牌堆、漸進排序、功能卡穿插
- `src/lib/customDeck.ts`：自訂題驗證、匯出入、分享連結編碼
- `src/store/`：遊戲狀態與收藏／自訂題庫（Zustand persist）
- `src/components/`：設定、抽卡、收藏、自訂題庫畫面
- `scripts/make-icons.cjs`：重新產生 PWA icon
