# WanderPlan 系統設計文件（Design Document）

> **文件版本**：依據目前程式碼庫現況整理  
> **專案名稱**：WanderPlan（`wanderplanv2`）  
> **架構定位**：純前端單頁應用程式（React SPA）＋ Supabase（Auth / PostgreSQL）＋ 使用者自訂 OpenAI 相容 AI 閘道器

---

## 1. 專案概覽與技術堆疊

WanderPlan 是一款支援多日旅遊行程規劃、即時預算與路線摘要、試算表匯入、雲端同步分享，以及 OpenAI 相容 AI 自動排程的網頁應用程式，同時支援 **正體中文（`zh-TW`）** 與 **英文（`en`）** 雙語切換，並針對桌面與行動裝置（320px+）進行響應式優化。

### 技術堆疊

| 層級 | 技術 / 套件 | 用途說明 |
| :--- | :--- | :--- |
| **前端框架** | React `^19.2.0` + TypeScript `~5.9.3` | 元件化 UI 與嚴格靜態型別檢查（`tsc -b`） |
| **建置工具** | Vite `^7.2.4`（`base: './'`） | 開發伺服器、生產環境打包，支援根路徑或子路徑部署 |
| **樣式系統** | Tailwind CSS（CDN）+ [src/index.css](src/index.css) | 響應式工具類別、原生 `<dialog>` 樣式、列印與無障礙樣式 |
| **圖示庫** | `lucide-react` `^0.562.0` | 一致的向量 UI 圖示 |
| **後端服務（BaaS）** | `@supabase/supabase-js` `^2.90.1` | 使用者認證（Email / Google OAuth PKCE）與雲端 `trips` 資料表讀寫 |
| **AI 整合** | 自建輕量 Fetch 客戶端（[src/services/openaiCompatible.ts](src/services/openaiCompatible.ts)） | 串接任何 OpenAI 相容 `/chat/completions` API（含 SSE 串流與多種格式解析） |
| **程式碼品質** | ESLint `^9.39.1` + `typescript-eslint` + `react-hooks` + `react-refresh` | 靜態語法與 React Hooks 規範檢查 |

---

## 2. 系統架構與目錄結構

### 系統整體架構

```
┌──────────────────────────────────────────────────────────────────────┐
│                        Browser (WanderPlan SPA)                      │
│                                                                      │
│  ┌──────────────┐   ┌────────────────────┐   ┌────────────────────┐  │
│  │  I18nContext │   │   App State &      │   │  Local Storage /   │  │
│  │ (en / zh-TW) │   │   Draft Tracking   │   │  Session Storage   │  │
│  └──────────────┘   └─────────┬──────────┘   └─────────┬──────────┘  │
│                               │                        │             │
│         ┌─────────────────────┼────────────────────────┘             │
│         ▼                     ▼                                      │
│  ┌──────────────┐     ┌────────────────────┐                         │
│  │ Supabase SDK │     │ OpenAI-Compatible  │                         │
│  │ (PKCE / REST)│     │ Fetch Client (SSE) │                         │
│  └──────┬───────┘     └─────────┬──────────┘                         │
└─────────┼───────────────────────┼────────────────────────────────────┘
          │                       │
          ▼                       ▼
┌───────────────────┐   ┌────────────────────────────────────┐
│  Supabase Cloud   │   │  User-Configured AI Gateway        │
│  - Auth (Google / │   │  (OpenAI / OpenRouter / Gemini     │
│    Email+Pass)    │   │   OpenAI endpoint / DeepSeek /     │
│  - Postgres trips │   │   Self-hosted proxies)             │
└───────────────────┘   └────────────────────────────────────┘
```

### 目錄與檔案職責

```text
wanderplanv2/
├── index.html                           # HTML 入口，載入 Tailwind CDN 與 /src/main.tsx
├── vite.config.ts                       # Vite 設定（base: './' 支援相對路徑部署）
├── Dockerfile / docker-compose.yml      # 容器化多階段建置與啟動設定
├── DEPLOY.md                            # VPS（OpenResty / Docker）與 GitHub CI/CD 部署指南
├── .github/workflows/
│   ├── deploy-vps.yml                   # GitHub Actions：Lint + Build + rsync 至 VPS OpenResty
│   └── deploy-vps-docker.yml            # GitHub Actions 選用流程：SSH 至 VPS 重建 Docker
├── deploy/
│   ├── openresty-vps.conf               # VPS OpenResty 站台設定範本（HTTP/HTTPS + ACME）
│   ├── deploy.sh                        # VPS 本機一鍵建置與 OpenResty/Nginx 重載腳本
│   ├── nginx.conf                       # Docker 容器內部 Nginx 靜態託管設定
│   └── nginx-vps.conf                   # 標準 Nginx 站台設定範本
└── src/
    ├── main.tsx                         # React 進入點，掛載 I18nProvider 與 App
    ├── App.tsx                          # 主控元件：導覽列、草稿狀態、行程編輯、Modal 協調
    ├── types.ts                         # 核心資料型別定義
    ├── constants.ts                     # 預設範例行程（INITIAL_ITINERARY）
    ├── index.css                        # 全域樣式、dialog top-layer、scrollbar、無障礙與列印規則
    ├── i18n/
    │   ├── translations.ts              # en / zh-TW 型別安全翻譯字典（TranslationKey）
    │   ├── useI18n.ts                   # I18nContext 與 useI18n Hook
    │   └── I18nContext.tsx              # I18nProvider（偵測語系、同步 <html lang>）
    ├── services/
    │   ├── supabase.ts                  # Supabase client 初始化（PKCE 流程）
    │   └── openaiCompatible.ts          # OpenAI 相容連線測試、AI 行程生成與 SSE 解析
    ├── utils/
    │   ├── itinerary.ts                 # CSV/TSV 解析、日期遞增、幣別統計、Maps URL、Markdown 匯出
    │   └── categoryMeta.ts              # 活動類別圖示與樣式對應（TYPE_META）
    └── components/
        ├── Modal.tsx                    # 基於原生 <dialog> 的無障礙通用視窗容器
        ├── ConfirmDialog.tsx            # 取代 window.confirm() 的確認對話框
        ├── Toast.tsx                    # 非阻塞通知列（支援懸停/聚焦暫停與 Undo 動作）
        ├── DaySelector.tsx              # 支援左右箭頭、滑鼠滾輪轉換與自動捲動的橫向天數列
        ├── TimelineItem.tsx             # 時間軸項目檢視 / 編輯卡片（含跨日移動與複製）
        ├── TripInsightsSidebar.tsx      # 即時當日摘要、旅程總覽、花費統計與輸出側欄
        ├── ImportModal.tsx              # 試算表 / CSV / TSV 貼上與檔案上傳匯入視窗
        ├── AuthModal.tsx                # Google OAuth 與 Email 登入／註冊視窗
        ├── LoadTripModal.tsx            # 雲端已儲存行程列表、搜尋與二段式刪除視窗
        ├── ShareModal.tsx               # 公開權限切換、社群分享與複製連結視窗
        ├── AISettingsModal.tsx          # OpenAI 相容 API 設定與測試頁面
        └── AIPlannerModal.tsx           # AI 全旅程／單日行程規劃與預覽套用視窗
```

---

## 3. 資料模型與持久化設計

### 3.1 核心 TypeScript 型別（[src/types.ts](src/types.ts)）

- **`ItineraryItem`**：單一行程站點
  - `id: string`、`time: string`（`HH:MM` 或 `--:--`）、`location: string`
  - `type: 'activity' | 'food' | 'transport' | 'hotel' | 'other'`
  - 選填欄位：`notes?: string`、`cost?: string`、`link?: string`
- **`DayPlan`**：單日行程
  - `day: number`（1-based 連續序號）、`date: string`（`YYYY-MM-DD` 或自由標籤如 `Day 1`）、`title: string`、`items: ItineraryItem[]`
- **`Itinerary`**：完整旅程結構（`title: string`、`days: DayPlan[]`）
- **`SavedTrip`**：Supabase `trips` 資料表對應列
  - `id: string`、`user_id: string`、`title: string`、`location: string`、`updated_at: string`、`itinerary_data: Itinerary`、`is_public?: boolean`

### 3.2 瀏覽器本機持久化鍵值

| 儲存位置 | Key | 用途與行為 |
| :--- | :--- | :--- |
| `localStorage` | `wanderplan_draft_v1` | 非唯讀模式下自動保存 `{ itinerary, tripLocation, currentTripId, savedSnapshot }`，防止意外重新整理遺失未儲存編輯 |
| `localStorage` | `wanderplan_locale` | 記憶使用者選擇語系（`'en'` 或 `'zh-TW'`）；初次造訪依 `navigator.language` 自動判斷 |
| `localStorage` | `wanderplan_ai_settings_v1` | 本機儲存 OpenAI 相容設定 `{ apiKey, serviceName, model, useCustomModel, apiUrl }`，不傳送至 WanderPlan 或 Supabase |
| `sessionStorage` | `wanderplan_pending_action` | OAuth 跳轉前暫存待接續動作（`'load' \| 'save' \| 'share'`），登入導回後自動接續執行 |

### 3.3 Dirty State（未儲存變更偵測）

透過 `createSnapshot(itinerary, tripLocation)` 產生序列化快照與 `savedSnapshot` 比對得到 `isDirty`：
- 頁首顯示明確狀態標籤：`Unsaved changes`（`尚未儲存變更`）、`Local draft`（`本機草稿`）、`Saved to Cloud`（`已同步至雲端`）或 `Sample Template`（`範例行程`）。
- 僅在 `isDirty && !isReadOnly` 且非 OAuth 導轉期間（`suppressBeforeUnloadRef`），才會觸發 `beforeunload` 提示與「建立新行程」確認視窗。

---

## 4. 核心功能模組設計

### 4.1 行程編輯、篩選與時間軸（[src/App.tsx](src/App.tsx)、[DaySelector.tsx](src/components/DaySelector.tsx)、[TimelineItem.tsx](src/components/TimelineItem.tsx)）

1. **橫向天數導覽列（`DaySelector`）**
   - 顯示每日序號、日期與活動數量徽章。
   - 使用 `ResizeObserver` 與 `scroll` 偵測溢出狀態，動態顯示左右捲動按鈕及漸層遮罩。
   - 監聽非被動 `wheel` 事件將桌面垂直滾輪轉為橫向捲動；切換或新增天數時自動 `scrollIntoView`；新增天數透過 `suggestNextDate()` 自動遞增 `YYYY-MM-DD` 日期。
2. **即時搜尋、分類篩選與空白日引導**
   - 支援在當日活動中依地點、備註、費用即時搜尋，並可透過標籤或右側欄圓點切換類別篩選。
   - 空白日提供三個一鍵快速範本（上午景點、午餐餐廳、飯店入住）。
3. **時間軸卡片（`TimelineItem`）**
   - 點擊「新增活動」時自動展開編輯表單並聚焦於地點欄位；支援 `Esc` 取消、`⌘/Ctrl + Enter` 儲存。
   - 支援編輯預訂／參考連結（`link`）、一鍵複製活動（Duplicate）、跨日移動（Move to Day X）及 Google Maps 搜尋連結。
   - 刪除單一活動直接生效並彈出 6 秒 **Undo（復原）** Toast，免去頻繁確認彈窗。

### 4.2 即時行程洞察側欄（[TripInsightsSidebar.tsx](src/components/TripInsightsSidebar.tsx)）

- **當日摘要（Day Snapshot）**：自動計算當日站點數、時間跨度（首站至末站）、依幣別分組加總的當日花費預估，並透過 `buildDayGoogleMapsUrl()` 產生最多含中途點的多站 Google Maps 路線連結。
- **旅程總覽（Trip Summary）**：彙整總站點數、全旅程預估總花費（支援多幣別如 `¥5,000 + $20` 分開加總，自動忽略 `Free` / `Paid` 等非數字標記）與各類別比例色條（點擊分類標籤可同步篩選主時間軸）。
- **離線輸出**：支援一鍵 **Copy Markdown**（`exportItineraryAsMarkdown()`）與 **Print / PDF**（搭配 `@media print` 隱藏控制元件）。

### 4.3 試算表匯入、雲端讀寫與分享

- **匯入（[ImportModal.tsx](src/components/ImportModal.tsx)）**：`parseItineraryText()` 支援 Google Sheets / Excel 貼上（Tab 分隔）與含引號逗號的 CSV 解析，支援 `.csv/.tsv/.txt` 檔案上傳與內建範例（Try Sample），匯入前即時顯示偵測到的天數與站點數，並可自訂行程名稱與目的地。
- **雲端儲存與載入（[LoadTripModal.tsx](src/components/LoadTripModal.tsx)）**：讀寫 Supabase `trips` 資料表；載入列表支援關鍵字搜尋、顯示目前開啟狀態與列內二段式刪除確認；刪除目前開啟中的行程會同步清除 `currentTripId`。
- **公開分享與唯讀檢視（[ShareModal.tsx](src/components/ShareModal.tsx)）**：切換 `trips.is_public` 產生 `?share=<tripId>` 唯讀連結，並支援 Web Share API、Line / WhatsApp / Facebook / X 分享與複製連結；訪客開啟唯讀連結時可點擊 **Duplicate & Edit** 複製為自己的可編輯草稿；若登入者恰好為該行程擁有者則自動解鎖編輯。

### 4.4 認證與 Google OAuth 設計（[AuthModal.tsx](src/components/AuthModal.tsx)、[src/services/supabase.ts](src/services/supabase.ts)）

- 使用 Supabase `flowType: 'pkce'`、`detectSessionInUrl: true` 與 `persistSession: true`。
- **防阻擋機制**：點擊「Continue with Google」時透過 `onBeforeOAuthRedirect` 暫時解除 `beforeunload` 攔截，避免未儲存草稿阻斷 OAuth 導轉。
- **帳號選擇與子路徑相容**：帶入 `queryParams: { prompt: 'select_account' }` 與 `redirectTo: window.location.origin + window.location.pathname`。
- **內嵌環境（iframe）相容**：偵測 `window.self !== window.top` 時改用 `skipBrowserRedirect: true` 搭配新分頁開啟授權連結並提供備用超連結，同時於 `App.tsx` 監聽 `focus` 與 `storage` 事件即時同步跨分頁登入狀態。

### 4.5 OpenAI 相容 API 設定與 AI 行程規劃（[openaiCompatible.ts](src/services/openaiCompatible.ts)、[AISettingsModal.tsx](src/components/AISettingsModal.tsx)、[AIPlannerModal.tsx](src/components/AIPlannerModal.tsx)）

1. **端點與格式相容層**
   - `resolveChatCompletionsUrl()` 自動相容 Base URL（`/v1`、`/openai` 或根網域）與完整 `/chat/completions` URL。
   - 回應解析涵蓋標準 OpenAI `choices[0].message.content`（字串或陣列）、`text`、`delta.content`、`reasoning_content`（測試連線備援）、SSE 串流（`data: ...`）、OpenAI Responses API（`output_text` / `output`）與 Gemini 原生 `candidates`。
2. **延遲最佳化與安全回退**
   - 偵測 Gemini / Reasoning 系列模型時，測試連線帶入 `reasoning_effort: 'minimal'`、排程生成帶入 `'low'`；若閘道器不支援該欄位而回傳 HTTP 400，自動移除該參數重試一次。
   - 行程生成採用 `stream: true` 並透過 `onProgress` 即時更新已接收字數進度。
3. **AI 排程操作流程**
   - **設定頁（`AISettingsModal`）**：支援 APIKEY（含顯示密碼開關）、自訂服務名稱、預設模型選單／自訂模型輸入切換、自訂 API 位址、即時端點預覽與 **Test Service** 延遲測試。
   - **排程頁（`AIPlannerModal`）**：支援「規劃完整新行程」（天數 1–14 天、日期、偏好標籤，採用對手機 Backspace 友善的字串受控 + `inputMode="numeric"` 與加減按鈕）與「安排目前第 N 天行程」（附加或取代）；生成後先展示預覽再由使用者確認套用。

### 4.6 國際化（i18n）架構（[src/i18n/](src/i18n/translations.ts)）

- 以 `en` 物件定義 `TranslationKey` 聯合型別，強制 `zh-TW` 字典具備 100% 鍵值對齊，由 TypeScript 編譯期把關遺漏翻譯。
- `I18nProvider` 同步更新 `document.documentElement.lang`（`en` / `zh-TW`），導覽列提供即時切換按鈕（`繁中` / `EN`）。

---

## 5. UI/UX 與無障礙（Accessibility）設計原則

1. **原生 Top-Layer 對話框（[Modal.tsx](src/components/Modal.tsx)、[ConfirmDialog.tsx](src/components/ConfirmDialog.tsx)）**
   - 全面採用原生 `<dialog>` + `showModal()`，自動獲得背景 `inert`、焦點鎖定與關閉後焦點歸還、`Esc` 關閉與 `::backdrop` 滾動隔離（`overscroll-behavior: contain`）。
   - 加入 `pointerdown` / `pointerup` 位置檢查作為 Safari 不支援 `closedby="any"` 時的光滑點擊外部關閉補救，避免拖曳選取文字誤關視窗。
   - 破壞性確認對話框預設將 `autoFocus` 置於安全動作（`Cancel`）。
2. **非阻塞通知與防碰撞（[Toast.tsx](src/components/Toast.tsx)）**
   - 統一固定於右下角 `role="region"` 區域，滑鼠懸停或鍵盤聚焦時暫停自動消失計時器；當任一 Modal 開啟時自動隱藏 Toast 區域（`suppressed={anyDialogOpen}`），避免螢幕閱讀器通知與惰性背景衝突。
3. **語意結構與觸控尺寸**
   - 具備 Skip Link（`#main-content`）、單一頁面 `<h1>`、`<header>` / `<nav>` / `<main>` / `<aside>` / `<ol>` 語意地標，以及表單欄位明確的 `htmlFor` / `id`、`aria-describedby` 與 `aria-pressed` 狀態標記。
   - 遵循 `@media (prefers-reduced-motion: reduce)` 尊重使用者的減少動態偏好。

---

## 6. 部署與 CI/CD 架構

### 6.1 建置期環境變數

`VITE_SUPABASE_URL` 與 `VITE_SUPABASE_ANON_KEY` 於 `npm run build` 編譯期嵌入靜態輸出（`dist/`），並於 [src/services/supabase.ts](src/services/supabase.ts) 進行存在性檢查。

### 6.2 三種 VPS 部署途徑（詳見 [DEPLOY.md](DEPLOY.md)）

| 部署模式 | 核心檔案 | 適用情境 |
| :--- | :--- | :--- |
| **GitHub Actions → VPS OpenResty（預設推薦）** | [.github/workflows/deploy-vps.yml](.github/workflows/deploy-vps.yml)、[deploy/openresty-vps.conf](deploy/openresty-vps.conf) | Push 至 `main` 時於 GitHub 雲端執行 Lint 與 Build，透過 SSH + `rsync` 同步 `dist/` 至 VPS `/var/www/wanderplan` |
| **VPS 本機建置 → OpenResty / Nginx** | [deploy/deploy.sh](deploy/deploy.sh)、[deploy/openresty-vps.conf](deploy/openresty-vps.conf) | 直接在 VPS 執行 `npm ci && npm run build` 並自動偵測 `openresty -t` / `systemctl reload openresty` |
| **Docker 容器（獨立或搭配宿主機 OpenResty 代理）** | [Dockerfile](Dockerfile)、[docker-compose.yml](docker-compose.yml)、[deploy/nginx.conf](deploy/nginx.conf)、[.github/workflows/deploy-vps-docker.yml](.github/workflows/deploy-vps-docker.yml) | 需要環境隔離或統一反向代理管理時使用，內建 `/healthz` 健康檢查 |

---

## 7. 安全性與已知設計邊界

1. **API 金鑰與瀏覽器端直接請求**
   - OpenAI 相容 API Key 僅保存於使用者本機 `localStorage` 並由瀏覽器直接發送至使用者設定的端點；優點是零後端憑證曝險與伺服器維運成本，限制則是目標 AI 閘道器必須允許該網域的瀏覽器 CORS 請求。
2. **Supabase 權限與資料安全**
   - 前端僅使用公開可分發的 `VITE_SUPABASE_ANON_KEY`，資料存取隔離（僅擁有者可讀寫私人行程、`is_public = true` 才可公開唯讀查詢）完全依賴 Supabase Postgres Row Level Security（RLS）政策保護。
3. **未來可擴充方向**
   - 若後續需要避免瀏覽器端暴露第三方 API Key 或繞過無 CORS 的 AI 端點，可於 OpenResty 或 Supabase Edge Functions 增加一層薄轉發代理（Proxy）。
   - 目前前端單一 JS bundle 約 530 kB（未做動態分割），未來可透過 `React.lazy` 延遲載入大型 Modal（如 `AIPlannerModal`、`ImportModal`）進一步優化初始載入速度。
