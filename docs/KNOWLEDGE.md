# Dots and Boxes（`dots-and-boxes`）專案知識庫

> 最後更新日期：2026-12-25
> 跨棋種共通原則見 `C:\projects\webApp\webapp-kit\docs\KNOWLEDGE-TWO-PLAYER.md`。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🏛️ 第一層：專案憲法原則（不可動底線）

1. **單一輕量版（MIT）達人類天花板**：純 JS 透過 Additive Subgame Zobrist TT、鏈／閉環辨識、Berlekamp 長鏈奇偶定理與 Double-Cross 策略達人類天花板，不另拆 `*-master`。
2. **象棋母版 10 項 0 省略 ＋ 全部矩形點陣變體全鏈路同步**：`size (3..6)`、`opening (standard/icelandic/cross)`、`extraTurn`、`misere`、`pieRule` 一律同步編入 `DAB1` 盤面碼、棋譜匯出／匯入、分享／殘局連結、P2P 開房、AI 引擎與差分驗收。

## ⭐ 第二層：核心重點與現行決策

- **Additive Subgame Zobrist 雜湊**：點格棋剩餘盤面的淨格差僅取決於「哪些邊已畫（0/1）」與規則旗標，不依賴先前記錄分數或誰畫過舊邊，讓置換表命中率極高且精確算透速度快（L6 P95 = 143ms）。
- **Voronoi 菱形不重疊熱區**：每條邊以向兩側格心延伸 `0.44 * cell` 的菱形多邊形作點擊熱區，在交叉圓點周圍沿 45° 對角線天然切分，完全無重疊、無死角，大幅降低手機誤點。
- **離線單檔排除 `pvp.js`**：`tools/offline.mjs` 打包時排除 `pvp.js`（因含 `WebSocket`），`app.js` 對 `DotsP2P` 採降級防呆，使 `offline.html` 與 `history.mjs` 100% 通過零網路安全檢查。
- **踩坑紀錄**：
  1. 瀏覽器中頂層 `const DotsEngine = ...` 不會掛到 `window.DotsEngine`，`app.js` 須直接參照詞法全域變數（`typeof DotsEngine !== 'undefined' ? DotsEngine : window.DotsEngine`）。
  2. `qr.js`（`@paulmillr/qr`）的 `ecc` 選項須傳 `'medium'`（不是 `'M'`），否則會拋錯導致 `try/catch` 靜默渲染空白 QR。
  3. `versions.js` 需要 `#versions` 為 `<details id="versions">` 且包含 `#activeVersion`、`#versionNotice`、`#pastVersions`、`#allVersions`。

## 📥 第三層：近期討論收件區

（目前清空）
