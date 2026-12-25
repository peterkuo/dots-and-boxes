# Dots and Boxes（`dots-and-boxes`）專案知識庫

> 最後壓縮日期：2026-12-25
> 本檔為 `dots-and-boxes` 專案專屬知識（純標準 Markdown、隨專案 Git 保存，換任何 AI 皆可無痛接手；壓縮後建議 ≤ 150 行）。跨棋種共通原則見 `../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md`。

## ⚠️ 待裁決衝突／待確認是否過時

- **線上 P2P 悔棋同意制尚未接入協定**：目前 `pvp.js` 的 `undo` 封包仍為即時執行；依棋類憲法第 7 項（跟玩家對戰須雙方同意方可悔棋），後續若調整須同步新增 `undo_req`/`undo_res` 協定並補雙客戶端 E2E 驗收，避免破壞既有 `v001` 故障注入測試。

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

> 僅在使用者明確拍板後才可增修或廢止；壓縮時不得自動刪除或改寫。任何 AI 接手前必先完整閱讀此區。

### 專案願景與「為什麼要做」
- 提供純靜態、零後端、可離線使用的「點格棋（Dots and Boxes）」全裝置網頁對戰工具，兼具人類天花板純 JS AI、完整矩形點陣變體與象棋母版一致的二人對戰體驗。

### 🏛️ 不可動憲法原則
1. **單一輕量版（MIT）達人類天花板**：純 JS 透過 Additive Subgame Zobrist TT、鏈／閉環辨識、Berlekamp 長鏈奇偶定理與 Double-Cross 策略達人類天花板，不另拆 `*-master`。
2. **象棋母版 10 項 0 省略 ＋ 全部矩形點陣變體全鏈路同步**：`size (3..6)`、`opening (standard/icelandic/cross)`、`extraTurn`、`misere`、`pieRule` 一律同步編入 `DAB1` 盤面碼、棋譜匯出／匯入、分享／殘局連結、P2P 開房、AI 引擎與差分驗收；非矩形網格（三角／六角）不在本專案範圍。

### 🗣️ 真人關鍵原話摘錄（原汁原味保留，公開專案不含個資）
- （本專案暫無額外獨立摘錄；跨棋類母版原則源自 `TWO-PLAYER-GAME-SPEC.md`：「我們提供，使用者可以不用；我們有了不提供，想要的使用者就覺得不貼心。一致的棋類體驗是重要的。」）

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

> 用白話記錄「AI 知道、但真人未必清楚」的平台限制、隱藏假設、技術取捨代價與未來升級選項。

- `2026-12-25`｜**離線單檔排除 `pvp.js`**：`offline.html` 與 `history/v*.html` 必須通過零網路 CSP 檢查，因 `pvp.js` 含 WebRTC/WebSocket 連線程式，打包時固定排除，`app.js` 採降級防呆，離線單檔仍可完整單機與同機雙人遊玩，但不含線上 P2P。
- `2026-12-25`｜**`history.mjs` 靜態掃描限制**：封存程式會用正規表達式隔離儲存並擋下 `href=`/`src=`/`fetch(`/未隔離的 `localStorage`，且 `verify.mjs` 擋下 `offline.html` 內的 `location.reload`；新增前端程式碼時須僅使用 `localStorage.getItem/setItem/removeItem`、`setAttribute('href', ...)` 與 `window.location.replace(...)`。
- `2026-12-25`｜**`file://` 離線單檔分享網址降級**：瀏覽器在 `file://` 下 `location.origin` 為 `"null"`，若直接拼接會洩漏本機磁碟路徑；`v002` 起統一改用正式網址 `https://peterkuo.github.io/dots-and-boxes/` 並附 `?pos=` 盤面碼。
- `2026-12-25`｜**GitHub 遠端尚待補建（`remote_pending`）**：`v001` 首次發布時遭遇 GitHub `createRepository` 頻率上限，目前 `origin` 尚未建立；本機已保留完整 `v001` 提交與 `history/v001.html` 封存，待冷卻後直接 `gh repo create ... --source . --remote origin --push` 即可一次推送 `v001` 與 `v002`。

## ⭐ 第三層：核心決策與踩坑解法（按重要度排序）

### 關鍵決策（為何這樣做）
- **Additive Subgame Zobrist 雜湊**：剩餘盤面的淨格差僅取決於「哪些邊已畫」與規則旗標，不依賴先前記分與舊邊歸屬，置換表命中率極高（L6 P95 = 143ms）。
- **Voronoi 菱形不重疊熱區**：每條邊向兩側格心延伸 `0.44 * cell` 的菱形多邊形，在圓點周圍沿 45° 自然切分，無重疊無死角，大幅降低手機誤點。
- **R053 分享入口設計**：保留右上角彎箭頭 `#shareBtn` 開啟含 QR 的分享彈窗（符合棋類憲法），彈窗內新增主按鈕 `#shareNativeBtn` 呼叫 `navigator.share` 並於不支援時降級複製＋1.8s 非擠動 Toast；同時於終局時在棋盤下方顯示 `#resultShareBtn`（不擠動棋盤）。
- **R2 規範與 UI 打磨（v002）**：對齊共用 CSS Design Tokens（`--bg/--surface/--ink/--accent/--line/--radius/--tap-min: 44px`）、`:focus-visible`、WCAG AA 對比修正（`--gold` 改 `#8f5d0f`、`theme-slate` 紅藍提亮）、`prefers-reduced-motion`、Open Graph meta、`?`/`Esc` 快捷鍵、點擊遮罩關閉非同意型彈窗，以及 GitHub Actions `verify.yml` CI。

### 踩坑與解法（防重踩）
- **Safari 無痕模式語言偏好寫入崩潰**：`v001` `populateLanguageSelect()` 讀寫 `dots-and-boxes-lang` 未包 `try/catch`；`v002` 全數改用安全包裝並為遊戲存檔加入 `schemaVersion: 1` 與損毀 JSON 清除降級。
- **頂層 `const DotsEngine` 不掛 `window`**：`app.js` 須以 `typeof DotsEngine !== 'undefined' ? DotsEngine : window.DotsEngine` 參照。
- **`qr.js` 的 `ecc` 選項須傳 `'medium'`**：傳 `'M'` 會靜默拋錯導致空白 QR。
- **`versions.js` DOM 結構**：須為 `<details id="versions">` 並保留 `#activeVersion`、`#versionNotice`、`#pastVersions`、`#allVersions`。
- **`#version` 徽章同步**：`v001` 原先寫死於 HTML；`v002` 起由 `app.js` 依 `RELEASE` 動態同步。

## 📥 第四層：近期討論收件區（待壓縮）

（目前清空）
