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
- `app.js` / `index.html` / `style.css`：Voronoi 棋盤、全部互動模式、R053 分享、防禦性錯誤逃生出口與 RWD。
- `.github/workflows/verify.yml`：GitHub Actions CI（自動跑 `verify.mjs`、`audit-dots.mjs`、`audit-mutation.mjs`、`calibrate-levels.mjs`）。
- 本機狀態存於 `localStorage`（`dots-and-boxes-state-v1` 含 `schemaVersion: 1`、`dots-and-boxes-lang`），全數包 `try/catch` 並支援損毀 JSON 安全降級。
- 現行版本：**`v002`**；已封存歷史版本：`history/v001.html`（來自 `abda6c1226b6df6b39e3a315dd71a60eb2725e49`）。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/offline.mjs` 產生純離線單檔 `offline.html`（排除 `pvp.js` 以滿足零網路與 `history.mjs` CSP 隔離要求）；`file://` 分享連結自動降級使用正式網址 `https://peterkuo.github.io/dots-and-boxes/?pos=...`。
- 原創程式碼與 `tools/icons.mjs` 產製圖示採 MIT 授權；內嵌 `qr.js` 採 `@paulmillr/qr` MIT 授權。

## 本次更新的通用偏好與規範同步狀態（2026-12-25 R2 升級 `d6540e5`）
- **四層 `docs/KNOWLEDGE.md`**：對齊願景／憲法／真人原話、技術真相與決策依據、核心決策與踩坑、近期收件區（精簡 ≤ 150 行）。
- **防禦性前端**：修正 `dots-and-boxes-lang` 裸讀寫 `localStorage` 的 Safari 無痕崩潰風險；補 `schemaVersion: 1` 與損毀 JSON 清除降級；補全域 `error` / `unhandledrejection` 逃生提示列（含「重設設定／重新載入」）；零外部 CDN 依賴。
- **系列一致性與 UI 打磨**：補齊共用 CSS Design Tokens（`--bg/--surface/--ink/--accent/--line/--radius/--tap-min: 44px`）、`:focus-visible`（含 SVG 邊線鍵盤焦點）、WCAG AA 對比修正（`--gold` 改 `#8f5d0f`、`theme-slate` 紅藍提亮）、`@media (prefers-reduced-motion: reduce)`、Open Graph meta、`?` / `Esc` 快捷鍵、非同意型彈窗遮罩關閉、動態 `#version` 同步、1.8s 淡出非擠動 Toast、安全 DOM 建立（移除多處 `innerHTML` 字串拼接）。
- **R053 分享（18 語系）**：保留右上角彎箭頭 `#shareBtn` 彈窗（含 QR），內建 `#shareNativeBtn` 呼叫 `navigator.share` 並降級複製＋1.8s Toast；終局於棋盤下方顯示 `#resultShareBtn`。
- **CI 與版本封存**：新增 `.github/workflows/verify.yml`、編版 `v002`、封存 `history/v001.html`、重整 `offline.html`。

## 本機預覽、測試、建置及發布指令
- 區網預覽：`node tools/preview.mjs 4218 --lan 192.168.1.25`
- 驗收指令：`node --test tools/verify.mjs`、`node tools/audit-dots.mjs`、`node tools/audit-mutation.mjs`、`node tools/calibrate-levels.mjs`

## GitHub 儲存庫、分支、Pages 來源、正式網址
- **本機 Git**：分支 `main`，已包含 `v001`（`abda6c1`）與本次 `v002`（R2 規範升級、R053 分享、UI 打磨、封存 `v001` 與 CI）。
- **GitHub 遠端（`remote_pending`）**：尚無 `origin` 遠端（`v001` 初次建庫時觸發 GitHub `createRepository` 頻率上限）。待冷卻後執行下列指令一次推送 `v001` 與 `v002` 並同步 `webApps` 公開清單（本次未修改 `webApps`）：
  ```powershell
  Set-Location C:\projects\webApp\dots-and-boxes
  gh repo create peterkuo/dots-and-boxes --public --description "Classic Dots and Boxes board game with Grandmaster pure-JS AI, full rule variants (Icelandic, Cross, Misere, Alternating, Pie Rule), study library, endgame setup, and online P2P play." --homepage "https://peterkuo.github.io/dots-and-boxes/" --source . --remote origin --push
  gh api -X POST repos/peterkuo/dots-and-boxes/pages -f "source[branch]=main" -f "source[path]=/"
  Set-Location C:\projects\webApp\webapp-kit
  node tools/publish-app.mjs dots-and-boxes --sync
  ```

## 已測項目與結果、已知限制與下一步
- `tools/verify.mjs`：**18/18 PASS**
- `tools/audit-dots.mjs`：**Stage 1/2/3/5 全數 PASS**（2,500 局差分、D4 對稱、8 題名局、Double-Cross、`opponentLevel`、14/14 P2P 故障注入）
- `tools/audit-mutation.mjs`：**12/12 KILLED (100.0%)**
- `tools/calibrate-levels.mjs`：**ALL PASS**（87.5% / 75.0% / 75.0% / 75.0% / 78.1%、0 漏殺、100% 確定性、P95：`0.0 / 0.0 / 1.6 / 3.9 / 26.5 / 149.4ms`）
- 無頭 Edge CDP 煙霧測試：桌機 `1280×800`、手機 `390×844` 與 `offline.html`（`file://`）**0 `console.error`/0 `pageerror`/0 失敗請求/0px 溢位**；OG、44px 觸控目標、Slate 對比、損毀 JSON 復原、QR、R053 `navigator.share`／複製 1.8s Toast、終局分享鍵、`?`/`Esc` 快捷鍵與錯誤逃生出口皆通過。
- **已知待補**：(1) GitHub 建庫與 Pages 部署（`remote_pending`）；(2) 線上 P2P 悔棋雙方同意制（`undo_req`/`undo_res`）待後續規劃並補雙客戶端 E2E 驗收。

## 補推與公開上架紀錄（2026-12-26）
- **GitHub 儲存庫**：[peterkuo/dots-and-boxes](https://github.com/peterkuo/dots-and-boxes)（public，`main`）
- **正式網址 / Pages**：[https://peterkuo.github.io/dots-and-boxes/](https://peterkuo.github.io/dots-and-boxes/)（`main` / `/` 已啟用）
- **交付版本**：`v002`（程式提交 `83e4a103151ec5bf1ce6d103dd2ed9e0de795e14`，純交接紀錄不升版）
- **公開目錄佇列**：已投遞進 `webapp-kit` `directory-queue`，待全批補推完成後合批同步至 `webApps`。
