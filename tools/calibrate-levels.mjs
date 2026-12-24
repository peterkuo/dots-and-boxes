// L1-L6 Monotonic AI Strength, Safety, Determinism & Latency Calibration Gate
import { performance } from 'node:perf_hooks';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Engine = require('../engine.js');
const AI = require('../ai.js');

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Generate diverse 8-ply safe-move openings on default 5x5 board (fixed seed)
function buildOpenings(count, plies = 8) {
  const rng = mulberry32(20260401);
  const openings = [];
  for (let i = 0; i < count; i++) {
    let st = Engine.createInitialState(Engine.DEFAULT_RULES);
    for (let p = 0; p < plies; p++) {
      const bd = AI.buildBoard(st);
      const safe = [];
      for (let e = 0; e < bd.g.numEdges; e++) {
        if (bd.edges[e] !== 0) continue;
        const adj = bd.g.edgeBoxes[e];
        let ok = true;
        for (let k = 0; k < adj.length; k++) if (bd.boxDeg[adj[k]] >= 2) ok = false;
        if (ok) safe.push(e);
      }
      const pool = safe.length ? safe : Engine.getLegalMoves(st);
      const mv = pool[Math.floor(rng() * pool.length)];
      st = Engine.applyMove(st, mv);
    }
    openings.push(st);
  }
  return openings;
}

function playMatch(startState, lvFirst, lvSecond, seedBase, latencies) {
  let st = Engine.cloneState(startState);
  let step = 0;
  while (!st.finished) {
    const lv = st.turn === Engine.FIRST ? lvFirst : lvSecond;
    const t0 = performance.now();
    const mv = AI.chooseMove(st, lv, { seed: seedBase + step * 7919 });
    const dt = performance.now() - t0;
    latencies[lv].push(dt);
    st = Engine.applyMove(st, mv);
    if (!st) throw new Error(`Illegal move ${mv} from Lv.${lv}`);
    step++;
  }
  return st.winner;
}

function percentile(arr, p) {
  if (!arr.length) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
}

// 1. Tactical Safety Floor (L3-L6): 0% missed free singleton captures & 0% pointless long-chain giveaways
function checkTacticalFloor() {
  const rng = mulberry32(445566);
  let missedCaps = 0;
  let longGiveaways = 0;

  // Test 12 free-capture positions
  for (let i = 0; i < 12; i++) {
    const st = Engine.createInitialState(Engine.DEFAULT_RULES);
    const b = Math.floor(rng() * 25);
    const be = Engine.getGeometry(5).boxEdges[b];
    for (let k = 0; k < 3; k++) { st.edges[be[k]] = 3; st.edgesRemaining--; }
    const freeEdge = be[3];
    for (const lv of [3, 4, 5, 6]) {
      const mv = AI.chooseMove(st, lv, { seed: 100 + i * 17 + lv });
      if (mv !== freeEdge) missedCaps++;
    }
  }

  // Test 12 safe-vs-long-chain positions (a 4-box chain with 1 edge opening it + plenty of safe edges)
  for (let i = 0; i < 12; i++) {
    const st = Engine.createInitialState(Engine.DEFAULT_RULES);
    // Build a 4-box horizontal chain in row 0: boxes (0,0),(0,1),(0,2),(0,3) have top & bottom edges drawn, left edge of (0,0) drawn?
    // Wait: top of (0,0..3) and bottom of (0,0..3) -> all 4 boxes have deg=2!
    const chainWalls = ['A1-B1', 'B1-C1', 'C1-D1', 'D1-E1', 'A2-B2', 'B2-C2', 'C2-D2', 'D2-E2'];
    for (const tok of chainWalls) {
      st.edges[Engine.parseMove(5, tok)] = 3;
      st.edgesRemaining--;
    }
    // Add 2 random extra safe edges in bottom half for diversity
    const extraSafe = ['A5-B5', 'C5-D5', 'E5-F5', 'A6-B6', 'D6-E6', 'B4-C4'];
    const e1 = Engine.parseMove(5, extraSafe[i % extraSafe.length]);
    if (st.edges[e1] === 0) { st.edges[e1] = 3; st.edgesRemaining--; }

    const bd = AI.buildBoard(st);
    for (const lv of [3, 4, 5, 6]) {
      const mv = AI.chooseMove(st, lv, { seed: 500 + i * 31 + lv });
      // Check if mv opened a long chain (>=3) while safe moves exist
      const adj = bd.g.edgeBoxes[mv];
      let touchesDeg2 = false;
      for (const b of adj) if (bd.boxDeg[b] === 2) touchesDeg2 = true;
      if (touchesDeg2 && AI.sacrificeChainLength(bd, mv) >= 3) {
        longGiveaways++;
      }
    }
  }

  return { missedCaps, longGiveaways };
}

// 2. Determinism check (L4-L6 repeat 5x)
function checkDeterminism(openings) {
  let ok = true;
  for (let i = 0; i < 4; i++) {
    const st = openings[i];
    for (const lv of [4, 5, 6]) {
      const m0 = AI.chooseMove(st, lv);
      for (let r = 0; r < 4; r++) {
        if (AI.chooseMove(st, lv) !== m0) ok = false;
      }
    }
  }
  return ok;
}

const PAIRS = [[2, 1], [3, 2], [4, 3], [5, 4], [6, 5]];
const NUM_OPENINGS = 16; // 16 openings x 2 sides = 32 games per pair
const openings = buildOpenings(NUM_OPENINGS, 8);
const latencies = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };

let allPass = true;
console.log('=== Dots and Boxes L1-L6 Calibration (5x5 Standard, 32 games/pair) ===');

for (const [hi, lo] of PAIRS) {
  let hiWins = 0;
  let loWins = 0;
  let draws = 0;
  for (let i = 0; i < NUM_OPENINGS; i++) {
    // Game A: hi as FIRST, lo as SECOND
    const wA = playMatch(openings[i], hi, lo, 10000 + hi * 1000 + i * 37, latencies);
    if (wA === Engine.FIRST) hiWins++;
    else if (wA === Engine.SECOND) loWins++;
    else draws++;

    // Game B: lo as FIRST, hi as SECOND
    const wB = playMatch(openings[i], lo, hi, 20000 + hi * 1000 + i * 37, latencies);
    if (wB === Engine.SECOND) hiWins++;
    else if (wB === Engine.FIRST) loWins++;
    else draws++;
  }
  const total = hiWins + loWins + draws;
  const wr = ((hiWins + 0.5 * draws) / total) * 100;
  const pass = wr >= 65 && wr <= 92;
  if (!pass) allPass = false;
  console.log(`Lv.${hi} vs Lv.${lo}: ${hiWins}W-${loWins}L-${draws}D => ${wr.toFixed(1)}% [${pass ? 'PASS' : 'FAIL (target 65-92%)'}]`);
}

const { missedCaps, longGiveaways } = checkTacticalFloor();
const floorPass = missedCaps === 0 && longGiveaways === 0;
if (!floorPass) allPass = false;
console.log(`Tactical Floor (L3-L6): missedCaps=${missedCaps}, longGiveaways=${longGiveaways} [${floorPass ? 'PASS' : 'FAIL'}]`);

const detPass = checkDeterminism(openings);
if (!detPass) allPass = false;
console.log(`Determinism (L4-L6, 5x repeat): ${detPass ? '100% [PASS]' : 'FAIL'}`);

let latPass = true;
for (let lv = 1; lv <= 6; lv++) {
  const p95 = percentile(latencies[lv], 0.95);
  const limit = lv <= 5 ? 400 : 1000;
  const ok = p95 <= limit;
  if (!ok) { latPass = false; allPass = false; }
  console.log(`Latency Lv.${lv}: P95=${p95.toFixed(1)}ms (limit ${limit}ms) [${ok ? 'PASS' : 'FAIL'}]`);
}

if (!allPass) {
  console.error('CALIBRATION FAILED — tune LEVEL_CFG in ai.js');
  process.exitCode = 1;
} else {
  console.log('ALL L1-L6 CALIBRATION GATES PASSED!');
}
