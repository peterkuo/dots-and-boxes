# 專案交接（dots-and-boxes）

## 目標與使用情境
- 全裝置靜態 Web App「點格棋（Dots and Boxes）」，對齊 `xiangqi` 二人對戰憲法 10 項清單（0 省略），提供純 JS 人類天花板 AI、完整矩形點陣變體、名局打譜、擺殘局、存／讀棋譜、P2P 連線對戰＋觀戰、18 語系與單檔離線版。

## 使用者已確認的偏好、專案例外及原因
- 預設 5×5 正統規則，收進 `☰ 模式` 支援全部矩形點陣主流變體（尺寸 3×3–6×6、開局空盤／冰島外框／十字、強制連走／不連走、多者勝／Misère 少者勝、Pie Rule 首手換邊）；非矩形網格（三角／六角）不納入。
- 純 JS 引擎已達人類天花板，採單一輕量版（MIT），不另出 `*-master`。
- 觸控互動採 SVG Voronoi 菱形不重疊大熱區（直點即畫＋高亮最後一手與連走提示）。

## 檔案分工、資料保存、版本與快取機制
- `engine.js`：純核心引擎、全部變體、D4 對稱轉換、`DAB1` 盤面碼與彈性棋譜匯入／匯出。
- `ai.js`：純 JS 特級大師 AI（Additive Subgame Zobrist TT、鏈／閉環辨識、Double-Cross、Berlekamp 長鏈奇偶、PVS、殘局精確解、L1–L6 分級、`opponentLevel` 勝率）。
- `classics.js`：8 局經典名局與變體戰術題庫。
- `pvp.js`：PeerJS Cloud WebRTC P2P（4 碼房號、8 人觀戰、嚴格封包驗證、線上輔助同意）。
- `app.js` / `index.html` / `style.css`：Voronoi 棋盤、全部互動模式與 RWD。
- 本機狀態存於 `localStorage`（`dots-and-boxes-state-v1`、`dots-and-boxes-lang`）；現行預覽版本 `v001`。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/offline.mjs` 產生純離線單檔 `offline.html`（排除 `pvp.js` 以滿足零網路與 `history.mjs` CSP 隔離要求）；`verify.mjs` 18/18 通過。
- 原創程式碼與 `tools/icons.mjs` 產製圖示採 MIT 授權；內嵌 `qr.js` 採 `@paulmillr/qr` MIT 授權。

## 本機預覽、測試、建置及發布指令
- 區網預覽（執行中）：`http://192.168.1.25:4218`（`node tools/preview.mjs 4218 --lan 192.168.1.25`）
- 驗收指令：`node tools/audit-dots.mjs`、`node tools/audit-mutation.mjs`、`node tools/calibrate-levels.mjs`、`node --test tools/verify.mjs`

## GitHub 儲存庫、分支、Pages 來源、正式網址
- **本機 Git**：已完成初始化（分支 `main`，`v001` 首次提交 `abda6c1226b6df6b39e3a315dd71a60eb2725e49`，工作區乾淨）。
- **本機測試清單（Local Catalog）**：已透過 `node tools/catalog.mjs --add dots-and-boxes "點格棋"` 登記完成。
- **GitHub 建庫與 Pages（受阻待補）**：因同一時段工作區有多款新 App 同步建立 GitHub 儲存庫，觸發 GitHub `createRepository` 頻率上限（`You have created too many repositories, too quickly`），故尚未建立 `peterkuo/dots-and-boxes`、尚未推送、尚未啟用 Pages 及同步 `webApps` 公開目錄。
- **冷卻後一鍵補推指令**：
  ```powershell
  Set-Location C:\projects\webApp\dots-and-boxes
  gh repo create peterkuo/dots-and-boxes --public --description "Classic Dots and Boxes board game with Grandmaster pure-JS AI, full rule variants (Icelandic, Cross, Misere, Alternating, Pie Rule), study library, endgame setup, and online P2P play." --homepage "https://peterkuo.github.io/dots-and-boxes/" --source . --remote origin --push
  gh api -X POST repos/peterkuo/dots-and-boxes/pages -f "source[branch]=main" -f "source[path]=/"
  Set-Location C:\projects\webApp\webapp-kit
  node tools/publish-app.mjs dots-and-boxes --sync
  ```

## 已測項目與結果、實機待測項目
- 全 6 道驗收、12/12 隔離突變（100% KILLED）、L1–L6 單調校準（87.5% / 75.0% / 75.0% / 75.0% / 78.1%、0 漏殺、100% 確定性、P95 全達標）、`verify.mjs` 18/18 及桌機 `1280×800`＋手機 `390×844` 實機瀏覽器 E2E 全數通過（詳見 `AUDIT_REPORT.md`）。
- 待使用者以實體手機／桌機開啟 `http://192.168.1.25:4218` 試玩確認手感與規則後，決定是否 `git & gh` 發布。
