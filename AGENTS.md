# Dots and Boxes (`dots-and-boxes`) 專案規範

- 本專案遵守 `C:\projects\webApp\webapp-kit\AGENTS.md` 與 `C:\projects\webApp\webapp-kit\docs\TWO-PLAYER-GAME-SPEC.md`（象棋母版 10 項憲法全數實作、0 省略）。
- **單一輕量版（MIT）**：純 JS 引擎（圖論鏈／閉環辨識 + Berlekamp Long-Chain 奇偶定理 + Double-Cross + 64-bit Additive Subgame Zobrist TT + PVS + 殘局精確解）已足達人類天花板，不另出 `*-master`。
- **規則與變體**：支援 3×3 / 4×4 / 5×5（預設）/ 6×6、空盤／冰島外框（Icelandic）／十字開局（Cross）、強制連走／輪流不連走、多者勝／少者勝（Misère）、Pie Rule 首手換邊；非矩形點陣（三角／六角）不在本專案範圍。
- **常用指令**：
  - 6 道驗收：`node tools/audit-dots.mjs`、`node tools/audit-mutation.mjs`
  - L1–L6 校準：`node tools/calibrate-levels.mjs`
  - 離線打包與共用驗證：`node tools/offline.mjs`、`node --test tools/verify.mjs`
  - 區網預覽：`node tools/preview.mjs 4218 --lan 192.168.1.25`
