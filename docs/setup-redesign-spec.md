# 設定頁改版規格

- 專案：聊點什麼 SparkDeck（`cyf1985y/sparkdeck`，線上版 https://sparkdeck-delta.vercel.app/ ）
- 基準 commit：`9657d7e`（審核時 HEAD 為 `2703c53`，兩者只差本文件）
- 狀態：**已審核（有條件通過，必改項目已全數併入本版）**。已在 `feat/setup-redesign` 分支實作，待驗收後合併。實作中依實測調整的地方已直接寫回本文（3.1、3.2、3.3、3.5）。
- 範圍：只改「開局設定頁」。抽卡、收藏、自訂題庫頁不在本次範圍，且視覺不得因本次改動而改變。

## 0. 審核紀錄

| 項目 | 內容 |
| :--- | :--- |
| 審核者 | Codex CLI（`codex exec`，唯讀沙箱，靜態審核） |
| 日期 | 2026-11-29 |
| 結論 | **有條件通過**。方向可行，但資料遷移、成員身分、Preset 比對、預覽語意、無障礙與驗收條件須先補齊。 |
| 處理方式 | 7 項必改全數採納並寫入本版；3 項「建議但非必要」也一併採納。 |

必改項目與對應章節：

| # | 必改項目 | 本版位置 |
| :- | :--- | :--- |
| 1 | 完整持久化契約：舊版本、缺版本、同版壞資料、正規化、merge、partialize、例外處理、session 保留 | 3.6.3 |
| 2 | 成員身分與順序契約：穩定 id、重複暱稱、上限含暫離者、打亂範圍、編號與開局投影 | 3.6.1、3.6.2 |
| 3 | Preset 比對：親子局精確等於 `{parents}`，前兩組忽略場合，改回符合時重新選中 | 3.4 |
| 4 | 預覽語意：候選卡不保證抽到，補功能卡關閉、深度、自訂牌組、零任務狀態與標題解析 | 3.7 |
| 5 | 無障礙與窄螢幕：焦點、live region、觸控範圍、對話框、換行，以及原本的 Preset 橫捲矛盾 | 3.3、3.4、3.6.4、3.7、第 5 節 |
| 6 | 跨頁影響：新色限定於設定頁，補齊修改檔案清單 | 3.1、第 7 節 |
| 7 | 可測的驗收與高度目標：消除動畫、Preset、橫捲矛盾，列明遷移測試與瀏覽器驗證方式 | 第 4、6、8 節 |

採納的建議項目：打亂後可「復原」（3.6.2）、預覽標示「顯示幾張／共幾張」與範例深度（3.7）、暫離與全場共用額度的提示（3.3、3.6.4）。

## 1. 背景

設定頁收到一份 8 點的 UX 回饋，分成三類：狀態回饋與視覺層級、版面精簡、聚會現場互動。
本文件逐點對照現況，列出要改什麼、怎麼改、怎麼驗收。

## 2. 回饋與現況對照

| # | 回饋 | 現況（commit `9657d7e`） | 結論 |
| :- | :--- | :--- | :--- |
| 1 | 選取狀態對比不足 | 已有 2px 邊框與勾選圓圈，但每個牌組用自己的顏色，底色只混入 9%（`GameSetup.tsx:87`、`:100`） | 要改，統一成橘紅選取樣式 |
| 2 | 題數缺乏即時回饋 | 按鈕文字會更新題數，但沒有動態，也沒有設定摘要（`GameSetup.tsx:253`） | 要改 |
| 3a | 出現「模糊／情侶對談」字樣 | `src/data/decks.ts:15` 寫的是「曖昧／情侶對談」，程式碼中沒有「模糊」 | 不改字。來源無法從程式碼判定，若再出現請提供截圖與版本以便追查 |
| 3b | 成員預設值 `摸魚`、`a`、`b`、`c` | 預設為空陣列（`useGameStore.ts:80`），名單會存入 `localStorage`；畫面上的名字是該瀏覽器先前保存的資料，無法從程式碼得知是誰輸入 | 預設值不改；強化既有 placeholder（現為「輸入暱稱」），並新增範例帶入 |
| 4a | 場合卡片太高 | 單欄，每張最小高度 56px（`min-h-14`），五張含間距至少 312px，加區塊標題約 340px | 要改為雙欄 |
| 4b | 深度改 2x2 | **已經是 2x2 網格**（`GameSetup.tsx:120`） | 只套用新的選取樣式 |
| 5 | 規則區有選擇壓力 | 三個控制項已各自一列，但換牌額度與功能卡各帶一行說明；沒有預設組合可一鍵套用 | 新增 Presets，刪除各列說明並收緊列高 |
| 6 | 成員名單看不出順序，不能暫離 | 標籤沒有順序編號，整顆只能點擊刪除 | 要改 |
| 7 | 不知道功能卡內容 | 只有一行說明文字 | 要加預覽彈窗 |
| 8 | 開始按鈕可及性 | 啟動列位於捲動區之外、固定在版面底部（flex 分區，不是 `position: fixed`）；按鈕最小高度 52px | 維持此結構，補上摘要列後重新量測 |

## 3. 變更規格

### 3.0 共用規則：有效場合

設定頁的題數、Preset 比對、預覽與開局，一律使用同一份「有效場合」：

```ts
// src/data/decks.ts
export function effectiveDecks(selected: DeckCategory[], hasCustom: boolean): DeckCategory[];
```

- 過濾掉不在目前可選清單裡的 id（自訂題庫清空後殘留的 `custom`），保留原順序並去重。
- 取代 `GameSetup.tsx:24` 目前的內嵌過濾邏輯，行為不變。

### 3.1 統一的選取樣式（回饋 1、4b）

適用於場合卡片、深度模式、Presets 三處。

- 選中：底色 `#FFF1EC`、2px 實心邊框 `#C8401B`、右上角實心橘紅圓圈加白色勾選圖示。
- 未選中：白底 `#FFFDF8`、2px 邊框 `#E4D9C8`；場合卡片右上角為空心圓圈，邊框色用 `--color-muted`（`#6F6258`），使狀態指示對比達 3:1；深度與 Presets 不顯示圓圈。
- **新增**設定頁專屬 token `--color-setup-selected: #FFF1EC`。**不修改** `--color-spark-soft`：它也用在遊戲頁的「指定同行」提示（`CardDeck.tsx:120`）與自訂題庫的深度選項（`CustomDeckView.tsx:130`）。
- 樣式字串放在 `ui.tsx`，只由設定頁使用。
- 牌組各自的顏色（`DeckMeta.color`）在設定頁不再使用，欄位保留。
- 所有選項維持 `aria-pressed`，不能只靠顏色區分狀態。
- 對比要求：文字對背景至少 4.5:1；選取邊框、勾選圓圈等狀態指示至少 3:1。輸入框 placeholder 改用 `text-muted`（不再是 `text-muted/70`）。
- 設定頁的橘紅小字（成員名單錯誤提示、「預覽任務」按鈕）改用新增的 `--color-setup-accent-text: #A8320F`：`#C8401B` 在紙色背景上只有 4.37:1，未達文字的 4.5:1，新色為 5.8:1。選取邊框與勾選圓圈屬於狀態指示，維持 `#C8401B`。

### 3.2 場合改為雙欄緊湊卡片（回饋 4a）

- `grid-cols-2`，卡片最小高度 64px，高度隨內容自然增加。
- 卡片內排列：上排為 emoji（18px），勾選圓圈以絕對定位放在右上角；下排為名稱與副標，佔滿卡片寬度（`min-w-0`）。
  - 實測調整：原本「emoji 在左、文字在右」的排法，在 360 到 389px 寬時名稱會斷在詞中間（例如「大學新生／迎 / 新」），320px 下更會斷成三行；改為上下排後，320px 起名稱除「職場／Team Building」外都是一行。
- 名稱：14px 粗體，**不截斷**，允許自然換行（`職場／Team Building` 在 390px 以下預期換兩行）。
- 副標：12px，單行截斷。截斷只是視覺效果，完整文字仍在 DOM 中，可存取名稱完整。
- 維持可複選。有自訂題目時「我的私房牌組」為第 6 張，排在第三列右欄。
- 高度以第 4 節的量測目標為準，不再寫死數字。

### 3.3 題數動態與設定摘要（回饋 2）

**題數動畫**

- 只對按鈕中的**題數數字**元素做動畫，不重建按鈕本身，避免焦點遺失。
- 觸發條件：題數**實際改變**。首次載入不播放。設定改了但題數沒變（例如 `漸進深聊` ↔ `隨機混搭`，兩者題目集合相同）不播放。
- 動畫：縮放 1.35 倍回到 1 倍，約 250ms。連續快速改變時以最後一次為準（重新開始動畫）。
- 使用專案既有的 `motion` 套件與 `useReducedMotion()`（參考 `CardDeck.tsx:47`）；減少動態效果時不播放。

**可見摘要列**

- 按鈕下方一行 12px 摘要，置中，窄螢幕允許換成兩行。每一項連同後面的「·」不斷行，換行只發生在項目之間，「·」不會出現在行首。
- 格式：`{場合數} 個場合 · {深度} · {計時} · {功能卡} · {額度} · {人數}`，例如：
  `2 個場合 · 漸進深聊 · 60 秒/題 · 含互動卡 · 每人換牌 2 次 · 4 人輪流`
  - 計時：不限時顯示「不限時」，否則顯示「N 秒/題」。
  - 功能卡：開啟顯示「含互動卡」，關閉顯示「不含互動卡」。
  - 額度：有在場成員時顯示「每人換牌 N 次」，沒有時顯示「全場共用換牌 N 次」；N 為 0 時顯示「不能換牌」。
  - 人數：有在場成員時顯示「N 人輪流」，沒有時省略。
  - 沒選任何場合時，摘要列只顯示「先選一個場合」。
- 摘要列本身**不設** `aria-live`。

**螢幕閱讀器播報**

全頁只保留兩個 live region，避免同一動作被重複播報：

1. 題數狀態：一個視覺隱藏的 `role="status"`（polite），內容為 `共 N 題`、`先選一個場合` 或 `這個組合沒有題目`。只有內容改變時才會播報，所以改深度但題數不變時不播。Preset 以一次 store 更新套用，只會播報一次。
2. 換牌額度 Stepper 的數值：保留現有做法（`GameSetup.tsx:200`），因為額度改變不影響題數，不會與第 1 個重複。

其餘選項的狀態變化由各按鈕的 `aria-pressed` 傳達。

### 3.4 快速套用組 Presets（回饋 5）

放在頁面最上方（「繼續上一局」提示之下），**三等分網格**一列三顆，**不橫向捲動**。按鈕內容為 emoji 加名稱，名稱可換兩行。

| Preset | 深度 | 計時 | 換牌額度 | 功能卡 | 場合 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| ☕ 輕鬆破冰 | 純暖身 | 60 秒 | 2 | 開 | 不變動 |
| 🌙 深度夜聊 | 漸進深聊 | 不限時 | 2 | 開 | 不變動 |
| 🧸 親子家庭局 | 漸進深聊 | 90 秒 | 3 | 開 | 改為只選「家長／親子聚會」 |

**資料與函式**（`src/data/decks.ts`，純資料加純函式）

```ts
export interface SetupPreset {
  id: 'icebreaker' | 'deep_night' | 'family';
  emoji: string;
  name: string;
  settings: Pick<GameSettings, 'depthMode' | 'timerSeconds' | 'maxPassesPerPlayer' | 'includeWildcards'>;
  decks?: DeckCategory[]; // 有值時套用並比對場合
}
export const PRESETS: SetupPreset[];
export function matchesPreset(preset: SetupPreset, settings: GameSettings, effective: DeckCategory[]): boolean;
```

**套用**

- 一次 `setDraftSettings(patch)` 寫入所有欄位，不分多次呼叫，避免中間狀態與重複播報。
- 不動成員名單。

**比對（決定按鈕是否顯示選中）**

- 「輕鬆破冰」「深度夜聊」：只比對深度、計時、額度、功能卡四項，**忽略場合與成員**。
- 「親子家庭局」：四項相符，且**有效場合**（3.0）集合恰好等於 `{parents}`。例如原始值為 `['parents', 'custom']` 而自訂題庫已清空時，有效場合為 `['parents']`，視為相符。
- 選中狀態完全由比對結果推導，不另外記錄「目前套用哪個」：設定不再相符時自動取消選中，手動改回相符值時重新選中。
- 預設設定（`DEFAULT_SETTINGS`）與「深度夜聊」相符，因此全新使用者一進來就會看到它被選中，這是預期行為。

**無障礙**

- 三顆按鈕放在 `role="group"`、`aria-label="快速套用"` 中，各自使用 `aria-pressed`。
- 「親子家庭局」的可存取描述（`aria-describedby`）說明「會改成只選家長／親子聚會」，讓使用者知道套用會替換場合。

### 3.5 規則區精簡（回饋 5）

- 三個控制項各一列，**最小**高度 48px，左側標題、右側控制元件；寬度不足時控制元件換到標題下一行（`flex-wrap`），不擠壓。
- 移除各列的說明副標；額度是每人或全場共用，改由摘要列（3.3）說明。
- 換牌額度：`−` 數字 `+` 的 Stepper，範圍 0 到 5，`−`、`+` 各 44x44px（沿用現有）。
- 每題計時：Pill 三選一（不限時、60 秒、90 秒），每顆最小高度 44px（現為 36px，須調高），群組保留 `role="group"` 與 `aria-label="每題計時"`。
- 穿插功能卡：一列依序為標題、「預覽任務」、開關。標題是 `<label for>`，開關的視覺軌道包在另一個 `<label>` 內，兩者都指向同一個 `role="switch"` 的 checkbox，點標題或開關都能切換，可存取名稱為「穿插功能卡」。「預覽任務」是**獨立的** `<button type="button">`，不在任何 label 內，最小 44x44px，不會誤觸開關。這一列內容固定（約 240px），不換行，開關以 `ml-auto` 固定靠右。
- **不做摺疊**。理由：加上 Presets 並精簡後只剩三列，摺疊反而多一次點擊，也會把「預覽任務」藏起來。

### 3.6 成員名單（回饋 3b、6）

#### 3.6.1 資料結構與身分

```ts
// src/types/index.ts
export interface DraftPlayer {
  id: string;     // 穩定 id，建立時產生，之後不變
  name: string;   // 已 trim，1 到 12 字
  away: boolean;
}
```

- `useGameStore` 的 `draftNames: string[]` 改為 `draftPlayers: DraftPlayer[]`；`setDraftNames` 移除，改為下列 action：

| Action | 行為 |
| :--- | :--- |
| `addDraftPlayer(name)` | trim 後截到 12 字；空字串、名單已滿或暱稱重複時不加入，回傳失敗原因 |
| `removeDraftPlayer(id)` | 依 id 刪除 |
| `toggleDraftPlayerAway(id)` | 依 id 切換在場／暫離，位置不變 |
| `shuffleDraftPlayers()` | 打亂整份名單，回傳打亂前的順序供復原 |
| `setDraftPlayerOrder(ids)` | 依 id 陣列重排，用於復原 |
| `fillExamplePlayers()` | 名單為空時帶入 `阿明、小美、大雄、怡君` |

- id 由 `crypto.randomUUID()` 產生，不支援時退回時間戳加亂數。React key 一律用 id。
- **重複暱稱**：新增時，若 trim 後與名單中某人完全相同，不加入，輸入框下方顯示「名單裡已經有 {name} 了」。從舊資料遷移來的重複名字保留不刪（id 不同即可區分）。
- **上限**：`MAX_PLAYERS = 12` 計算**全部成員，包含暫離者**。已滿時輸入框停用並顯示「最多 12 人」。

#### 3.6.2 順序、編號與開局

- `draftPlayers` 陣列順序就是輪流順序。
- **順序編號**只給在場者，從 1 連續編號（依陣列順序，跳過暫離者）。暫離者不顯示編號。
- 切換暫離不移動位置，恢復在場時回到原位，編號重新計算。
- **打亂**：名單有 2 人以上時顯示「隨機打亂順序」。打亂整份名單（暫離者也一起移動，`away` 跟著人走），使用現有的 `shuffle()`（`lib/deck.ts:17`）。結果與原順序相同時重洗，最多 5 次，因此不保證一定改變。
- **復原**：打亂後在按鈕旁顯示「復原」，點擊回到打亂前的順序。名單有任何其他變更、或離開設定頁後，復原按鈕消失。復原狀態只存在元件內，不持久化。
- **開局投影**：`startGame()` 取 `draftPlayers.filter(p => !p.away).map(p => p.name)` 傳給現有的 `freshPlayers()`，`freshPlayers()` 本身不改。因此開局玩家順序與畫面編號一致，編號 1 就是 `currentPlayerIndex = 0` 的第一位。
- 局內玩家 id（`p1`、`p2`…）仍由 `freshPlayers()` 每局產生，與 `DraftPlayer.id` 無關，也不回寫草稿名單。
- **全員暫離**（或名單為空）：視同沒填名單，開局為全場共用換牌額度。全員暫離時名單下方顯示提示「全員暫離，開局時全場共用換牌額度」。
- 修改草稿名單**不影響**已存在的 `session`。設定頁的「繼續」沿用原本的對局；重新開局才套用新名單。

#### 3.6.3 持久化與遷移

**持久化欄位**：以 `partialize` 明確只寫出 `screen`、`session`、`draftSettings`、`draftPlayers`（action 函式與 `draftNames` 不寫出）。`partialize` 只管寫出，讀入的驗證由下列 `migrate` 與 `merge` 負責。

**版本**：persist `version` 由 1 升到 2。

**正規化函式**（純函式，export 供測試）：

```ts
export function normalizePersistedGame(raw: unknown): PersistedGame;
```

逐欄驗證，不信任任何輸入，**不拋例外**：

| 欄位 | 規則 |
| :--- | :--- |
| 整體 | `raw` 不是物件時，回傳全部預設值 |
| `screen` | 必須是 `setup`、`game`、`favorites`、`custom` 之一，否則為 `setup` |
| `draftSettings` | 以 `DEFAULT_SETTINGS` 為底，逐欄採用合法值：`selectedDecks` 為已知牌組 id 的陣列（去重）；`depthMode` 為四種之一；`includeWildcards` 為布林；`timerSeconds` 為 `null`、60 或 90；`maxPassesPerPlayer` 為 0 到 5 的整數。不合法的欄位回到預設值，其他欄位保留 |
| `draftPlayers` | 若為陣列：逐筆採用 `name` 為字串且 trim 後非空的項目，`name` 截到 12 字，`away` 非布林時為 `false`，`id` 不是非空字串或重複時重新產生；最多保留 12 筆。合法的空陣列視為有效 |
| `draftPlayers` 不存在或不是陣列 | 改讀 `draftNames`：若為陣列，只取字串項目，trim 後丟棄空值，轉成 `{ id: 新 id, name, away: false }`，最多 12 筆；否則為空陣列 |
| `session` | 做形狀檢查：是物件、`players` 為非空陣列、`currentPlayerIndex` 在範圍內、`drawPileIds` 與 `discardedIds` 為陣列、`phase` 為 `playing` 或 `finished`、`settings` 為物件。通過就**原樣保留**，不重建、不呼叫 `freshPlayers()`；不通過則為 `null`，此時若 `screen` 為 `game` 則改為 `setup` |
| 其他欄位 | 丟棄（包含舊的 `draftNames`） |

**與 zustand persist 的接法**（鎖定 5.1.0，行為以第 8 節的 rehydrate 測試實測為準）：

- `migrate(persisted, version)`：只要版本是數字且不等於 2 就會被呼叫（包含 0 與 1，判斷時不得寫成 `if (version)`）。回傳 `normalizePersistedGame(persisted)`。回傳值是 **state 本身**，不是 `{ state, version }`。
- `merge(persisted, current)`：**每次** rehydrate 都會經過，涵蓋缺版本與同為版本 2 但內容壞掉的情況。回傳 `{ ...current, ...normalizePersistedGame(persisted) }`，保留 `current` 中的 action 函式；`draftSettings` 由正規化函式補齊，不依賴頂層淺合併。
- `migrate` 與 `merge` 內部以 `try/catch` 包住，任何意外都退回預設值，不讓例外傳到 zustand。
- `onRehydrateStorage` 只記錄錯誤（`console.warn`），不中斷畫面。

**無法復原的情況**：`localStorage` 內容不是合法 JSON 時，zustand 讀取階段即失敗，畫面以預設值啟動，下一次寫入會覆蓋原值。這個 key 只存設定草稿與進行中的對局，收藏與自訂題庫存在另一個 key（`useLibraryStore`），不受影響。

**新舊分頁並存**：升級後若仍有舊版分頁開著，它會繼續以版本 1 寫入同一個 key。新版下次載入時會再次遷移，資料不會壞；但兩個分頁之間沒有即時同步（現況也沒有），以最後寫入者為準。PWA 設定為 `autoUpdate`，舊分頁重新整理後即為新版。

#### 3.6.4 畫面與無障礙

- 輸入框保留可存取名稱 `aria-label="玩家暱稱"`；placeholder 改為 `輸入暱稱後按 Enter，例如：阿明、小美`。placeholder 不取代 label。
- 中文輸入法組字中按 Enter 不得加入名字；實作時在瀏覽器實測，必要時檢查 `isComposing`。
- 名單為空時顯示「帶入 4 人範例」按鈕與原本的說明文字。
- 每位成員是一個 `<li>`，內含**兩顆並列（不巢狀）**的按鈕：
  - 主體按鈕：顯示編號與暱稱，點擊切換在場／暫離。`aria-pressed="true"` 表示**在場**。可存取名稱：在場者為「1 號 小美」，暫離者為「小美，暫離」。最小 44x44px。
  - 刪除按鈕 `×`：`aria-label` 為「移除 1 號 小美」或「移除 小美（暫離）」，最小 44x44px。
- 暫離樣式**不降低整顆透明度**：改為虛線邊框、紙色底，暱稱維持 `text-ink`，旁邊顯示 `text-muted` 的「暫離」字樣，焦點外框照常顯示。
- 暱稱最長 12 字，標籤內暱稱可截斷顯示，但可存取名稱保留全名。
- **焦點**：刪除成員後，焦點移到下一位的主體按鈕；沒有下一位就移到上一位；名單清空則移到輸入框。打亂與復原時焦點留在被點的按鈕上，且因 key 為穩定 id，各標籤元素身分不變。

### 3.7 題庫與功能卡預覽（回饋 7）

**觸發**：規則區「預覽任務」按鈕（3.5）。功能卡關閉時也可開啟。

**對話框元件**：在 `ui.tsx` 新增 `InfoDialog`，**不修改**現有的 `ConfirmDialog`，避免影響匯入、結束對局、重置牌堆、刪除題目四個既有對話框。

`InfoDialog` 的行為：

- 原生 `<dialog>` 加 `showModal()`，外觀沿用 `ConfirmDialog` 的樣式。
- `aria-labelledby` 指向對話框標題。
- 開啟時焦點移到「關閉」按鈕。
- 開啟時記下觸發元素，關閉時明確把焦點還給它，不只依賴瀏覽器預設行為。
- Esc（原生 `cancel` 事件）與「關閉」按鈕都能關閉；modal 狀態下背景不可操作。
- 內容區設最大高度並可捲動，標題與關閉按鈕固定可見。
- 不把整段內容設為 `aria-describedby`，避免開啟時一次朗讀全部卡片。

**內容**：由新的純函式產生（不修改 `lib/deck.ts`）：

```ts
// src/lib/setupPreview.ts
export function buildSetupPreview(
  cards: readonly Card[],
  settings: Pick<GameSettings, 'depthMode' | 'includeWildcards'>,
  effective: DeckCategory[],
): {
  wildcards: { id: string; title: string; body: string }[]; // 最多 5 張
  wildcardTotal: number;
  samples: { depth: DepthLevel; prompt: string }[];
};
```

- 以 `selectPool(cards, { ...settings, selectedDecks: effective })` 取得候選卡，與題數使用相同的有效場合。
- **互動小任務**：標題為「此設定可能出現的互動任務」，旁邊標示「顯示 N 張，共 M 張」。依候選卡在題庫中的原順序取前 5 張（結果穩定，不隨機）。名稱與說明用 `splitWildcard()`（`data/cards.ts:24`）拆出。註明「實際會抽到哪幾張由洗牌決定」，因為功能卡每 5 到 8 題才插入一張，且漸進模式有深度限制，候選卡不保證出現。
- **題目範例**：依深度 1、2、3 的順序，候選問題中**實際存在**的深度各取第 1 題，每題標上 `Lv.N {深度名稱}`。某深度沒有題目就不顯示該深度，不補空位。
- **空狀態**：

| 情況 | 互動任務區顯示 | 題目範例區顯示 |
| :--- | :--- | :--- |
| 沒選任何場合 | 「先選一個場合，就能看到會出現哪些任務」，兩區合併只顯示這句 | （同左） |
| 功能卡關閉 | 「目前未啟用互動卡」 | 正常顯示 |
| 功能卡開啟但候選為 0（例如只選自訂牌組，或純暖身下沒有 Lv.1 功能卡） | 「這個組合沒有互動任務」 | 正常顯示 |
| 問題候選為 0 | 正常顯示 | 「這個組合沒有題目」 |

### 3.8 底部啟動列（回饋 8）

- 維持現有結構：啟動列是 flex 版面中捲動區之外的區塊，不隨內容捲動，不改成 `position: fixed`。
- 主按鈕最小高度維持 52px；摘要列（3.3）放在按鈕下方，啟動列高度隨內容自適應（摘要換行時會變高）。
- 底部 safe-area 留白由 `App.tsx:44` 的外層容器提供，啟動列不再重複加 `env(safe-area-inset-bottom)`。

## 4. 版面高度量測目標

高度不再以估算數字承諾，改為實作後量測。

**量測條件**：

- 瀏覽器：Playwright（Chromium）。
- Viewport：iPhone 13（390x664）與 320x568 兩種。
- 資料狀態：全新瀏覽器（沒有進行中的對局、名單為空、預設設定、沒有自訂題目）。
- 系統預設字級。

**目標**（390x664）：不捲動時，第一屏完整看到 Presets 與全部 5 張場合卡片，並看到「想聊多深？」標題。

估算依據（僅供參考）：可視高度 664，扣掉 App 外層上下留白約 28 與啟動列約 100，標題列加捲動區約 536px；標題列 64 + Presets 區約 92 + 場合區約 258 + 區塊間距 72 ≈ 486px。

實作報告中記錄兩種 viewport 下各區塊的實測高度。目標未達成時，先縮減間距或副標，仍未達成則在報告中說明實測值與原因，由審核者決定是否接受。

## 5. 窄螢幕與觸控規則

- 320px 寬度下**整頁不得出現水平溢出**（`document.documentElement.scrollWidth <= window.innerWidth`）。Presets 改為三等分網格（3.4），不再有局部橫向捲動。
- 所有可點擊元素至少 44x44px；主按鈕高度至少 48px（實際 52px）。
- 文字容器一律 `min-w-0`，名稱類文字允許換行或截斷，不得撐破格線。
- 需另外檢查的極端情況：12 字暱稱、12 人名單、6 張場合卡片（有自訂題目）、全員暫離、出現「繼續上一局」提示。

## 6. 驗收條件

1. **選取樣式**：選中與未選中的場合卡片在灰階截圖下可分辨（有勾選圖示）；設定頁文字對比至少 4.5:1、狀態指示至少 3:1；遊戲頁「指定同行」提示與自訂題庫深度選項的底色不變（仍為 `#FBE6DC`）。
2. **題數回饋**：勾選或取消場合造成題數改變時，數字動畫播放一次；`漸進深聊` 與 `隨機混搭` 互切（題數不變）時不播放；首次載入不播放；減少動態效果時不播放。摘要列文字在任何設定改變後同步更新。`role="status"` 區域只在題數文字改變時更新內容。動畫期間開始按鈕的焦點不遺失。
3. **Presets**：點任一 Preset 後，深度、計時、額度、功能卡（親子局另含場合）與 3.4 表格一致，且該 Preset 顯示為選中。手動改動使設定不再相符時取消選中，改回相符時重新選中。改場合不影響前兩組的選中狀態。親子局只有在有效場合恰好為 `{parents}` 時選中。全新使用者進入時「深度夜聊」為選中。
4. **成員名單初始**：全新瀏覽器開啟時名單為空，可見新 placeholder、「帶入 4 人範例」，輸入框可存取名稱為「玩家暱稱」。重複暱稱無法加入並顯示提示。名單含暫離者達 12 人時無法再加入。
5. **暫離**：將一位成員設為暫離後開局，該成員不在輪替中。結束對局回到設定頁後、以及重新整理頁面後，該成員仍在名單內且為暫離狀態。全員暫離時顯示提示，開局為全場共用額度（`session.anonymous === true`）。
6. **順序**：在場者編號從 1 連續；「隨機打亂順序」後編號依新順序重算；只要至少一位在場，開局第一位玩家（`currentPlayerIndex = 0`）就是編號 1 的成員。不要求打亂結果必然不同。「復原」能回到打亂前的順序。
7. **預覽**：「預覽任務」彈窗列出的候選功能卡與有效場合、深度模式、功能卡開關一致（以 `buildSetupPreview` 單元測試驗證），並正確顯示 3.7 的四種空狀態。開啟時焦點在「關閉」按鈕；Esc 與「關閉」按鈕都能關閉；關閉後焦點回到「預覽任務」按鈕；內容過長時可捲動。
8. **升級遷移**：第 8 節列出的資料形狀全部通過測試。舊版資料中的有效暱稱全部保留（順序不變、`away: false`），異常值依 3.6.3 修復，過程不拋例外。進行中的 `session` 原樣保留，升級後可從設定頁「繼續」原對局。
9. **窄螢幕**：320x568 與 390x664 下符合第 5 節全部規則，包含極端情況。
10. **建置與流程**：`npm run build`、`npm run lint`、`npm test` 全數通過。依第 8.3 節流程以瀏覽器實際操作，每一步都有功能斷言，且全程沒有 console error。

## 7. 修改檔案

| 檔案 | 變更 |
| :--- | :--- |
| `src/components/GameSetup.tsx` | 重寫版面：Presets、雙欄場合、成員標籤、精簡規則、摘要列、題數動畫與狀態播報 |
| `src/components/SetupPreviewDialog.tsx` | 新增：預覽彈窗內容 |
| `src/components/ui.tsx` | 新增設定頁選取樣式字串與 `InfoDialog`；`ConfirmDialog` 不改 |
| `src/store/useGameStore.ts` | `draftNames` 改為 `draftPlayers` 與相關 action、`partialize`、persist 升版、`migrate`、`merge`、`normalizePersistedGame` |
| `src/types/index.ts` | 新增 `DraftPlayer` |
| `src/data/decks.ts` | 新增 `PRESETS`、`matchesPreset`、`effectiveDecks` |
| `src/lib/setupPreview.ts` | 新增：`buildSetupPreview` 純函式 |
| `src/index.css` | 新增 `--color-setup-selected` 與 `--color-setup-accent-text`；`--color-spark-soft` 不改 |
| `src/store/useGameStore.test.ts` | `start()` 測試輔助函式改用 `draftPlayers`；新增暫離、全員暫離、打亂、上限、重複暱稱測試 |
| `src/store/useGameStore.persist.test.ts` | 新增：正規化資料形狀矩陣與實際 rehydrate 測試（jsdom 環境） |
| `src/data/decks.test.ts` | 新增：Preset 比對、`effectiveDecks` 測試 |
| `src/lib/setupPreview.test.ts` | 新增：預覽內容與空狀態測試 |
| `src/components/GameSetup.test.tsx` | 新增：設定頁元件互動測試（jsdom 環境） |
| `package.json`、`package-lock.json` | 新增 devDependencies：`jsdom`、`@testing-library/react`、`@testing-library/user-event` |

不變更：題庫 `seedCards.json`、抽牌邏輯 `lib/deck.ts`、`freshPlayers()`、遊戲畫面、收藏與自訂題庫頁、`ConfirmDialog`、`--color-spark-soft`、PWA 設定、`vite.config.ts`（預設測試環境維持 node，需要 DOM 的測試檔以 `// @vitest-environment jsdom` 個別指定）。

## 8. 測試計畫

### 8.1 既有測試的影響

- `src/store/useGameStore.test.ts:10` 的 `start()` 直接寫入 `draftNames`，改版後必須改為寫入 `draftPlayers`。不改的話型別檢查會失敗，且 store 會忽略該欄位、以匿名模式開局，導致以下案例失敗：
  - `starts on a face-down card with full passes`（預期三人的額度陣列）
  - `answer rotates players and never repeats a card`（預期輪替 `[0, 1, 2, 0, 1]`）
  - `pass spends one pass, keeps the same player, and stops at zero`（讀取第二位玩家）
- 其餘案例共用同一個輔助函式，部分在匿名模式下仍會通過，不能以此視為正確。
- `src/lib/deck.test.ts`、`src/lib/customDeck.test.ts` 不讀草稿名單，本次不得修改，且必須維持通過。

### 8.2 新增測試

**單元測試（node 環境）**

- `decks.test.ts`：三個 Preset 的套用結果；前兩組忽略場合；親子局精確比對；`['parents', 'custom']` 在自訂題庫清空時相符；`effectiveDecks` 去重與過濾。
- `setupPreview.test.ts`：候選功能卡與 `selectPool` 一致；最多 5 張且順序穩定；`wildcardTotal` 正確；純暖身排除非 Lv.1 功能卡；功能卡關閉時為空；只選自訂牌組時沒有功能卡；題目範例只含實際存在的深度。
- `useGameStore.test.ts`：暫離者不進入 `session.players`；全員暫離時 `anonymous === true`；開局順序等於在場者順序；打亂後保持成員集合不變；12 人上限含暫離者；重複暱稱拒絕；修改草稿不影響既有 `session`。

**持久化測試（jsdom 環境，`useGameStore.persist.test.ts`）**

以 `normalizePersistedGame` 直接測試下列資料形狀，並對其中幾種以「寫入 `localStorage` → `useGameStore.persist.rehydrate()` → 檢查 state → 再寫回並重讀」做實際 rehydrate 驗證：

| # | 輸入 | 預期 |
| :- | :--- | :--- |
| 1 | 沒有 storage | 預設值，空名單，沒有錯誤 |
| 2 | 版本 1，`draftNames: ['小安', '阿哲']`，有進行中 `session` | 兩人轉為 `draftPlayers`（`away: false`、順序不變）；`session` 與原值深度相等 |
| 3 | 版本 0 | 與版本 1 相同，會被遷移 |
| 4 | 沒有 `version` 欄位但有 `state` | 經 `merge` 正規化，結果同上 |
| 5 | `draftNames` 缺漏、`null`、字串、物件 | 空名單，其他欄位保留 |
| 6 | `draftNames` 含 `''`、`'  '`、數字、物件、超過 12 字、超過 12 筆 | 只保留有效字串，trim 並截斷，最多 12 筆 |
| 7 | 已有合法 `draftPlayers`（含 `away: true`） | 原樣保留，`away` 不被改成 `false`；合法空陣列保留為空 |
| 8 | `draftPlayers` 部分項目壞掉（缺 `name`、`away` 非布林、id 重複） | 逐筆修復或丟棄，其餘保留 |
| 9 | 版本 2 但 `draftSettings` 部分欄位不合法 | 不合法欄位回預設，其他保留 |
| 10 | `session` 形狀不合法、`screen` 為 `game` | `session` 為 `null`，`screen` 為 `setup` |
| 11 | 不含 `state` 的裸物件 | 預設值，沒有錯誤 |
| 12 | 非法 JSON | 以預設值啟動，不拋出未處理例外 |

**元件測試（jsdom 環境，`GameSetup.test.tsx`）**

使用 `@testing-library/react` 與 `user-event`；jsdom 缺少的 `matchMedia` 與 `HTMLDialogElement.showModal` 以測試替身提供。

- 點 Preset 後各控制項的 `aria-pressed` 與 3.4 表格一致，改回相符值時重新選中。
- 成員：新增、重複暱稱提示、帶入範例、切換暫離的 `aria-pressed` 與可存取名稱、刪除後焦點移動。
- 題數狀態區：改場合時內容更新；`漸進深聊` ↔ `隨機混搭` 時內容不變。
- 減少動態效果（`matchMedia` 回傳 reduce）時不套用縮放動畫。
- 預覽：四種空狀態文案；開啟時焦點在關閉按鈕，關閉後焦點回到觸發按鈕。

真實瀏覽器中的對話框焦點、Esc 行為與版面，以 8.3 驗證。

### 8.3 瀏覽器驗證流程

本專案不新增 Playwright 依賴與 e2e 腳本，以外部的 Playwright 瀏覽器工具（Chromium）手動執行下列流程，在 390x664 與 320x568 各跑一次並截圖：

1. 清空 storage，開啟設定頁：確認名單為空、placeholder、「深度夜聊」選中、整頁無水平溢出（量測 `scrollWidth`）。
2. 依序點三個 Preset：確認控制項狀態與表格一致。
3. 勾選與取消場合：確認題數與摘要列改變。
4. 帶入 4 人範例，將小美設為暫離，打亂再復原，確認編號。
5. 開啟「預覽任務」：確認內容；按 Esc 關閉，確認焦點回到觸發按鈕。
6. 開局：確認輪替不含小美、第一位為編號 1；結束對局回到設定頁，確認小美仍為暫離；重新整理後再確認一次。
7. 寫入一筆版本 1 的舊資料（含 `draftNames` 與進行中 `session`）後重新整理：確認暱稱保留、可「繼續」原對局。
8. 量測所有可點擊元素尺寸與第 4 節各區塊高度。
9. 全程讀取 console，不得有 error。

## 9. 審核決議（原待決事項）

| # | 事項 | 決議 | 理由 |
| :- | :--- | :--- | :--- |
| 1 | Presets 是否變動場合 | 只有「親子家庭局」改為只選 parents，另外兩個不動場合 | 親子局的名稱本身就承諾了場合；另兩組偏向玩法，保留使用者的場合選擇。親子按鈕以可存取描述告知會替換場合 |
| 2 | Presets 名稱含時間 | 移除，改為「輕鬆破冰」「深度夜聊」「親子家庭局」 | 設定並不控制整局時長，保留時間會造成錯誤期待 |
| 3 | 遊戲中切換暫離 | 本次不納入，另立規格 | 會牽涉輪替、目前玩家、額度與既有 `session`。另外，換牌額度不能替代暫離：`pass()` 不會換人 |
| 4 | 牌組顏色統一成橘紅 | 接受 | 名稱與 emoji 仍可識別場合，選取語意一致比較重要；新色只用於設定頁 |
| 5 | 規則區不摺疊 | 接受 | 只剩三項控制，保持可見合理；窄螢幕允許換行，不強守固定高度 |
| 6 | 回饋 3a 與 3b 判定 | 不改字詞與預設值，但不再推論來源 | 程式碼能證明字詞與空名單預設正確，無法證明截圖內容或名字由誰輸入 |

## 10. 風險

- **persist 遷移**：若正規化有漏洞，可能造成設定草稿、成員名單或進行中對局被重置，不只是「設定回到預設值」。以 3.6.3 的防禦式正規化、`try/catch` 與第 8.2 節的資料形狀矩陣加實際 rehydrate 測試覆蓋。收藏與自訂題庫存在另一個 key，不受影響。
- **非法 JSON**：無法復原，畫面以預設值啟動並在下次寫入時覆蓋（3.6.3）。
- **新舊分頁並存**：舊版分頁可能繼續寫入版本 1 資料；新版下次載入會再遷移，但不即時同步（3.6.3）。
- **zustand 版本行為**：遷移與合併的呼叫時機依據官方原始碼推論，以鎖定版本 5.1.0 的 rehydrate 測試實測為準；若實測不符，先修正實作與本節說明再繼續。
- **新增測試依賴**：`jsdom` 與 Testing Library 只在 devDependencies，不進入正式建置；需確認 `npm run build` 的產物大小不變。
- **雙欄卡片在 320px**：名稱可能換兩行以上，以第 5 節的極端情況截圖確認，必要時縮小 emoji 或副標字級。
- **部署**：推送到 `main` 會觸發 Vercel 正式部署。實作在 `feat/setup-redesign` 分支進行，確認後才合併。
