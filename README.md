# Dots and Boxes（點格棋）

- **Live Web App**: https://peterkuo.github.io/dots-and-boxes/
- **More Apps by TaiOne**: https://peterkuo.github.io/webApps/

Pure static, zero-backend, offline-ready **Dots and Boxes** board game Web App (MIT License). Works on desktop, tablet, and mobile browsers with Add-to-Home-Screen PWA support and a standalone offline HTML download.

## Highlights
- **Human-Ceiling Pure-JS AI**: Strings-and-Coins chain & closed-loop recognition, Berlekamp Long-Chain parity heuristic, Double-Cross (Hard-Hearted Handout) strategy, 64-bit Additive Subgame Zobrist TT, PVS, and exact endgame solver — calibrated across **Lv.1–Lv.6** (L4–L6 100% deterministic, L6 P95 = 143ms).
- **Complete Rectangular Rule Variants**: `3×3`, `4×4`, `5×5` (default), and `6×6` grids; Empty / Icelandic (pre-drawn borders) / Center Cross openings; Forced Extra Turn vs Alternating Turns; Standard (Most Wins) vs Misère (Fewest Wins); and Pie Rule first-move swap.
- **Full Two-Player Toolkit**: Non-overlapping Voronoi diamond touch targets, 8 classic studies (with Guess Mode, Takeover & Return), interactive Endgame Setup, Save/Load (position code & manual paste import), opponent-aware `◎ Eval` (`opponentLevel`) with exact solved box difference (`W+N / D0 / L N`), 2P Computer Assist (local & P2P with consent), 4-digit P2P rooms + QR + up to 8 spectators, and 18 languages.

## Privacy & Offline
- Game progress and preferences stay in local browser storage (`localStorage`).
- Online P2P uses WebRTC (PeerJS Cloud signaling) only when creating or joining a room.
- Public visits on `https://peterkuo.github.io/dots-and-boxes/` send one anonymous pageview to GoatCounter with no URL parameters or personal data. Offline and downloaded `offline.html` copies make zero network requests.

## Development & Verification
```powershell
node tools/icons.mjs
node tools/offline.mjs
node --test tools/verify.mjs
node tools/audit-dots.mjs
node tools/audit-mutation.mjs
node tools/calibrate-levels.mjs
node tools/preview.mjs 4218 --lan 192.168.1.25
```
