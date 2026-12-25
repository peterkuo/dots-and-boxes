# Dots and Boxes (`dots-and-boxes`) 6-Stage Quality & Calibration Audit Report

- **Date**: 2026-12-25
- **Version**: `v002` (MIT)
- **Preview URL**: `http://192.168.1.25:4218`

## 1. Six-Stage Quality Verification

| Stage | Scope | Result | Evidence |
| --- | --- | --- | --- |
| 1. Independent Reference Model Differential | 2,500 random games across 3×3–6×6, Standard/Icelandic/Cross, ExtraTurn/Alternating, Standard/Misère, Pie Rule | **PASS** | 110,062 moves, 13,368 double-box (+2), 30,281 extra turns, 30 Pie swaps, 0 discrepancies |
| 2. Property-Based Invariants & D4 Symmetry | Conservation, Undo/Redo exact restore, terminal lock, lossless DAB1 codec, transcript import/export, 8 D4 symmetries × 4 sizes × 3 openings, 8 Classics studies | **PASS** | All invariants, 96 D4 symmetry checks, and 8/8 Classics studies passed |
| 3. AI Tactical & Double-Cross Regression | 3×3 Hard-Hearted Handout Double-Cross (`A1-A2`, exact +5), free capture floor (L3–L6), Alternating +2 priority, Misère trap avoidance, L4–L6 determinism, `opponentLevel` monotonicity | **PASS** | All tactical & `opponentLevel` (`Lv.1=82.8% > Lv.3=62.1% > Lv.6=48.9%`) assertions passed |
| 4. Isolated Targeted Mutation Testing | 12 P0/P1 mutants across `engine.js`, `ai.js`, `pvp.js` in isolated temp dir (`tools/audit-mutation.mjs`) | **PASS** | **12/12 KILLED (100.0%)** |
| 5. P2P Fault Injection & Anti-Tamper | 14 adversarial packet scenarios (malformed, spectator write, stale matchId, duplicate/out-of-order seq, rulesMismatch, wrongTurn, illegalMove, corruptSyncReplay, undoSeqMismatch, forged resign, invalid assist) | **PASS** | **14/14 PASSED** |
| 6. `webapp-kit` `verify.mjs` + Real Browser E2E | 18 locales, `offline.html` offline isolation, `QrEncode` direct call, Desktop `1280×800` & Mobile `390×844` live browser E2E | **PASS** | `verify.mjs` **18/18 PASS**; Desktop & Mobile E2E **0 console/page errors, 0 failed requests, 0px horizontal overflow, 176×176px QR `<svg>` visible**, Study/Setup/Import/Eval/Variants/Reload all verified |

## 2. L1–L6 Calibration (`tools/calibrate-levels.mjs`, 5×5 Standard, 32 games/pair)

| Metric | Target | Measured | Status |
| --- | --- | --- | --- |
| Lv.2 vs Lv.1 | 65%–92% | **87.5%** (28W-4L-0D) | **PASS** |
| Lv.3 vs Lv.2 | 65%–92% | **75.0%** (24W-8L-0D) | **PASS** |
| Lv.4 vs Lv.3 | 65%–92% | **75.0%** (24W-8L-0D) | **PASS** |
| Lv.5 vs Lv.4 | 65%–92% | **75.0%** (24W-8L-0D) | **PASS** |
| Lv.6 vs Lv.5 | 65%–92% | **78.1%** (25W-7L-0D) | **PASS** |
| Tactical Floor (L3–L6) | 0 missed / 0 giveaways | **0 / 0** | **PASS** |
| Determinism (L4–L6, 5×) | 100% | **100%** | **PASS** |
| Latency P95 (L1–L5 / L6) | ≤ 400ms / ≤ 1000ms | **0.0 / 0.0 / 1.6 / 3.9 / 26.5 / 149.4ms** | **PASS** |
