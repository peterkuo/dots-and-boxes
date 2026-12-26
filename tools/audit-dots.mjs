import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Engine = require('../engine.js');
const AI = require('../ai.js');
const Classics = require('../classics.js');
const P2P = require('../pvp.js');

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// =========================================================================
// STAGE 1: Independent Reference Model Differential Testing (2,500 games)
// Written completely from scratch without sharing DotsEngine logic!
// =========================================================================
function createRefModel(rules) {
  const N = rules.size;
  const h = Array.from({ length: N + 1 }, () => new Uint8Array(N));
  const v = Array.from({ length: N }, () => new Uint8Array(N + 1));
  const box = Array.from({ length: N }, () => new Uint8Array(N));

  if (rules.opening === 'icelandic') {
    for (let c = 0; c < N; c++) { h[0][c] = 3; h[N][c] = 3; }
    for (let r = 0; r < N; r++) { v[r][0] = 3; v[r][N] = 3; }
  } else if (rules.opening === 'cross') {
    if (N % 2 === 0) {
      const m = N / 2;
      h[m][m - 1] = 3; h[m][m] = 3;
      v[m - 1][m] = 3; v[m][m] = 3;
      if (N >= 6) {
        h[m][m - 2] = 3; h[m][m + 1] = 3;
        v[m - 2][m] = 3; v[m + 1][m] = 3;
      }
    } else {
      const m = (N - 1) / 2;
      h[0][m] = 3; h[N][m] = 3; v[m][0] = 3; v[m][N] = 3;
      if (N >= 5) {
        h[1][m] = 3; h[N - 1][m] = 3; v[m][1] = 3; v[m][N - 1] = 3;
      }
    }
  }

  let rem = 0;
  for (let r = 0; r <= N; r++) for (let c = 0; c < N; c++) if (h[r][c] === 0) rem++;
  for (let r = 0; r < N; r++) for (let c = 0; c <= N; c++) if (v[r][c] === 0) rem++;

  return { rules, N, h, v, box, s1: 0, s2: 0, turn: 1, ply: 0, pieUsed: false, rem, finished: rem === 0, winner: 0 };
}

function refApply(ref, move) {
  const N = ref.N;
  const numH = (N + 1) * N;
  if (move === -1) {
    assert.ok(ref.rules.pieRule && ref.ply === 1 && !ref.pieUsed && ref.turn === 2);
    for (let r = 0; r <= N; r++) for (let c = 0; c < N; c++) {
      if (ref.h[r][c] === 1) ref.h[r][c] = 2;
      else if (ref.h[r][c] === 2) ref.h[r][c] = 1;
    }
    for (let r = 0; r < N; r++) for (let c = 0; c <= N; c++) {
      if (ref.v[r][c] === 1) ref.v[r][c] = 2;
      else if (ref.v[r][c] === 2) ref.v[r][c] = 1;
    }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (ref.box[r][c] === 1) ref.box[r][c] = 2;
      else if (ref.box[r][c] === 2) ref.box[r][c] = 1;
    }
    const t = ref.s1; ref.s1 = ref.s2; ref.s2 = t;
    ref.pieUsed = true;
    ref.turn = 1;
    ref.ply++;
    return 0;
  }

  let scored = 0;
  if (move < numH) {
    const r = Math.floor(move / N);
    const c = move % N;
    assert.equal(ref.h[r][c], 0);
    ref.h[r][c] = ref.turn;
    if (r > 0 && ref.box[r - 1][c] === 0 && ref.h[r - 1][c] && ref.h[r][c] && ref.v[r - 1][c] && ref.v[r - 1][c + 1]) {
      ref.box[r - 1][c] = ref.turn; scored++;
    }
    if (r < N && ref.box[r][c] === 0 && ref.h[r][c] && ref.h[r + 1][c] && ref.v[r][c] && ref.v[r][c + 1]) {
      ref.box[r][c] = ref.turn; scored++;
    }
  } else {
    const idx = move - numH;
    const r = Math.floor(idx / (N + 1));
    const c = idx % (N + 1);
    assert.equal(ref.v[r][c], 0);
    ref.v[r][c] = ref.turn;
    if (c > 0 && ref.box[r][c - 1] === 0 && ref.h[r][c - 1] && ref.h[r + 1][c - 1] && ref.v[r][c - 1] && ref.v[r][c]) {
      ref.box[r][c - 1] = ref.turn; scored++;
    }
    if (c < N && ref.box[r][c] === 0 && ref.h[r][c] && ref.h[r + 1][c] && ref.v[r][c] && ref.v[r][c + 1]) {
      ref.box[r][c] = ref.turn; scored++;
    }
  }

  if (ref.turn === 1) ref.s1 += scored; else ref.s2 += scored;
  ref.rem--;
  ref.ply++;
  if (ref.rem === 0) {
    ref.finished = true;
    if (ref.s1 === ref.s2) ref.winner = 0;
    else ref.winner = ref.rules.misere ? (ref.s1 < ref.s2 ? 1 : 2) : (ref.s1 > ref.s2 ? 1 : 2);
  } else if (!(scored > 0 && ref.rules.extraTurn)) {
    ref.turn = ref.turn === 1 ? 2 : 1;
  }
  return scored;
}

function runDifferentialTest() {
  const rng = mulberry32(20261225);
  const sizes = [3, 4, 5, 6];
  const openings = ['standard', 'icelandic', 'cross'];
  let totalMoves = 0;
  let doubleBoxEvents = 0;
  let extraTurnEvents = 0;
  let pieSwapEvents = 0;

  const GAMES = 2500;
  for (let gIdx = 0; gIdx < GAMES; gIdx++) {
    const rules = {
      size: sizes[gIdx % sizes.length],
      opening: openings[Math.floor(gIdx / 4) % openings.length],
      extraTurn: (gIdx % 5) !== 0,
      misere: (gIdx % 7) === 0,
      pieRule: (gIdx % 3) === 0
    };
    let st = Engine.createInitialState(rules);
    const ref = createRefModel(rules);

    while (!st.finished) {
      const legal = Engine.getLegalMoves(st);
      assert.ok(legal.length > 0);
      const mv = legal[Math.floor(rng() * legal.length)];
      if (mv === Engine.SWAP_MOVE) pieSwapEvents++;
      const prevTurn = st.turn;
      st = Engine.applyMove(st, mv);
      const refScored = refApply(ref, mv);
      totalMoves++;

      if (refScored === 2) doubleBoxEvents++;
      if (refScored > 0 && rules.extraTurn && !st.finished) {
        extraTurnEvents++;
        assert.equal(st.turn, prevTurn, 'Forced extra turn must keep turn');
      }

      assert.equal(st.scores[1], ref.s1);
      assert.equal(st.scores[2], ref.s2);
      assert.equal(st.turn, ref.turn);
      assert.equal(st.ply, ref.ply);
      assert.equal(st.edgesRemaining, ref.rem);
      assert.equal(st.finished, ref.finished);
      assert.equal(st.winner, ref.winner);
    }
    assert.equal(st.scores[1] + st.scores[2], rules.size * rules.size, 'Total boxes conserved');
    assert.equal(Engine.applyMove(st, 0), null, 'Terminal lock on full board');
    // Terminal lock even if an edge were empty while finished === true
    const finishedClone = Engine.cloneState(st);
    finishedClone.edges[0] = 0;
    assert.equal(Engine.isLegalMove(finishedClone, 0), false, 'Terminal lock must reject moves when finished=true');
  }
  console.log(`[PASS] Stage 1 Differential: ${GAMES} games, ${totalMoves} moves, ${doubleBoxEvents} double-box(+2), ${extraTurnEvents} extra-turns, ${pieSwapEvents} pie-swaps`);
}

// =========================================================================
// STAGE 2: Property-Based Invariants, D4 Symmetry, Codecs & Classics
// =========================================================================
function runInvariantAndSymmetryTests() {
  const rng = mulberry32(99887766);

  // 2A. Undo/Redo exact symmetry + position codec + transcript import/export
  for (const preset of Object.values(Engine.RULE_PRESETS)) {
    let st = Engine.createInitialState(preset);
    const snapshots = [Engine.encodePosition(st)];
    const scoreSnapshots = [[...st.scores]];
    for (let step = 0; step < 30 && !st.finished; step++) {
      const legal = Engine.getLegalMoves(st);
      const mv = legal[Math.floor(rng() * legal.length)];
      st = Engine.applyMove(st, mv);
      snapshots.push(Engine.encodePosition(st));
      scoreSnapshots.push([...st.scores]);

      // Position code lossless round-trip
      const dec = Engine.decodePosition(snapshots[snapshots.length - 1]);
      assert.ok(dec, 'decodePosition must succeed');
      assert.equal(Engine.encodePosition(dec), snapshots[snapshots.length - 1]);
      assert.deepEqual(dec.scores, st.scores);
      assert.equal(dec.turn, st.turn);
    }

    // Transcript export/import round-trip
    const txt = Engine.exportTranscript(st, null);
    const imp = Engine.importTranscript(txt, preset);
    assert.ok(imp, 'importTranscript must succeed');
    assert.equal(Engine.encodePosition(imp.state), Engine.encodePosition(st));

    // 2A-extra: decodePosition must reject claimed box with < 4 edges
    const badCode = 'DAB1|3x3-std-ext-nor-nop|1|0|0|000000000000|40000';
    assert.equal(Engine.decodePosition(badCode), null, 'Claimed box without 4 edges must be rejected');

    // Undo all the way back to initial state
    for (let i = snapshots.length - 2; i >= 0; i--) {
      st = Engine.undoMove(st);
      assert.ok(st);
      assert.equal(Engine.encodePosition(st), snapshots[i], 'Undo must restore exact state');
      assert.deepEqual(st.scores, scoreSnapshots[i], 'Undo must restore exact scores');
    }
    assert.equal(Engine.undoMove(st), null, 'Cannot undo past ply 0');
  }

  // 2B. D4 Symmetry Equivariance across all sizes & openings
  for (const size of [3, 4, 5, 6]) {
    const g = Engine.getGeometry(size);
    for (const opening of ['standard', 'icelandic', 'cross']) {
      const init = Engine.createInitialState({ size, opening, extraTurn: true, misere: false, pieRule: false });
      for (let sym = 0; sym < 8; sym++) {
        // Opening itself must be D4-invariant!
        const trInit = Engine.transformState(init, sym);
        assert.deepEqual(trInit.edges, init.edges, `Opening ${opening} size ${size} must be D4-invariant under sym ${sym}`);

        // Apply random sequence of 12 moves & verify T(apply(S, m)) === apply(T(S), T(m))
        let sA = init;
        let sB = trInit;
        const eMap = g.d4EdgeMaps[sym];
        for (let k = 0; k < 12 && !sA.finished; k++) {
          const legal = Engine.getLegalMoves(sA);
          const mv = legal[Math.floor(rng() * legal.length)];
          sA = Engine.applyMove(sA, mv);
          sB = Engine.applyMove(sB, eMap[mv]);
          assert.ok(sB, 'Transformed move must be legal');
          const trA = Engine.transformState(sA, sym);
          assert.deepEqual(trA.edges, sB.edges);
          assert.deepEqual(trA.boxes, sB.boxes);
          assert.deepEqual(trA.scores, sB.scores);
          assert.equal(trA.turn, sB.turn);
        }
      }
    }
  }

  // 2C. All Classics studies must replay cleanly with zero illegal moves
  for (const study of Classics.STUDIES) {
    const res = Engine.replayMoves(study.moves, study.rules, null);
    assert.ok(res, `Classic study ${study.id} must replay cleanly`);
    assert.equal(res.ply, study.moves.length);
  }
  console.log(`[PASS] Stage 2 Invariants, D4 Symmetry (3x3..6x6 x 8 symmetries), Codecs & ${Classics.STUDIES.length} Studies`);
}

// =========================================================================
// STAGE 3: AI Tactical, Double-Cross, Exact Endgame & OpponentLevel Tests
// =========================================================================
function runTacticalTests() {
  // 3A. Classic Double-Cross (Hard-Hearted Handout) on 3x3!
  // Board setup: 3x3 with two chains:
  // - Top row 3-box chain? Even simpler:
  //   Chain A (2 boxes): boxes (0,0) and (0,1) — already opened! (0,0) has 3 edges, (0,1) has 2 edges.
  //   Chain B (6 boxes): remaining boxes form a 6-box long chain!
  //   If player greedily takes (0,0) then (0,1), player gets 2 boxes and MUST open Chain B (loses 6 boxes => net -4)!
  //   If player plays Double-Cross (the outer edge of box (0,1), giving 2 boxes to opponent),
  //   opponent MUST take the 2 boxes and open Chain B, so player wins 6 boxes => net +4 (8-box swing!!)!
  {
    const st = Engine.createInitialState({ size: 3, opening: 'standard', extraTurn: true, misere: false, pieRule: false });
    // Draw all outer borders
    const pre = Engine.openingEdgesFor({ size: 3, opening: 'icelandic' });
    for (const e of pre) st.edges[e] = 3;
    // Separate top-left 2-box chain {(0,0), (0,1)} from the rest:
    // Draw bottom of (0,0) = A2-B2, bottom of (0,1) = B2-C2, right of (0,1) = C1-C2?
    // Wait: if we draw right of (0,1) = C1-C2, then (0,1) has 3 edges too!
    // Let's make (0,0) have deg=3 (missing B1-B2) and (0,1) have deg=2 (missing B1-B2 and C1-C2)!
    // And draw horizontal/vertical walls so remaining 7 boxes form one big chain:
    // Walls to draw: A2-B2, B2-C2, B2-B3, C2-C3, C3-D3? Let's trace explicitly:
    const walls = ['A2-B2', 'B2-C2', 'B3-C3', 'C3-D3', 'B2-B3', 'B3-B4'];
    // Check boxes:
    // (0,0): top(A1-B1), left(A1-A2), bottom(A2-B2) => deg=3! Missing: B1-B2
    // (0,1): top(B1-C1), bottom(B2-C2) => deg=2! Missing: B1-B2 and C1-C2
    // (0,2): top(C1-D1), right(D1-D2) => deg=2! Missing: C1-C2 and C2-D2
    // Wait: if we draw C1-C2, that closes (0,1)? No, (0,1) had deg=2 (missing B1-B2 & C1-C2), so drawing C1-C2 raises (0,1) to deg=3 AND raises (0,2) to deg=3!
    // Wait: we want (0,1) to be a 2-box chain with (0,0), NOT connected to (0,2)!
    // So draw C1-C2? No, make (0,0) deg=3 (missing A2-B2) and (1,0) deg=2 (missing A2-B2 and B2-B3)?
    // Let's make it crystal clear:
    // Chain 1 (2 boxes, ALREADY OPEN): (0,0) deg=3 (missing B1-B2), (0,1) deg=2 (missing B1-B2, B2-C2). (Draw C1-C2!)
    // Chain 2 (7 boxes, UNOPENED long chain): (1,0)-(2,0)-(2,1)-(1,1)-(1,2)-(0,2)...
    const stDC = Engine.createInitialState({ size: 3, opening: 'icelandic', extraTurn: true, misere: false, pieRule: false });
    const drawList = [
      'A2-B2', // separates (0,0) from (1,0) -> (0,0) now has top, left, bottom => deg=3 (missing B1-B2)
      'C1-C2', // separates (0,1) from (0,2) -> (0,1) now has top, right => deg=2 (missing B1-B2, B2-C2)
      // Now separate (1,0)-(2,0)-(2,1)-(2,2)-(1,2)-(0,2) as a long chain:
      'B2-B3', 'B3-C3', 'C2-C3', 'C3-C4' // wait: let's check deg of (1,1)!
    ];
    for (const tok of drawList) {
      const e = Engine.parseMove(3, tok);
      stDC.edges[e] = 3;
      stDC.edgesRemaining--;
    }
    // Check:
    // (0,0): top, left, bottom(A2-B2) => deg=3, missing B1-B2
    // (0,1): top, right(C1-C2) => deg=2, missing B1-B2 and B2-C2
    // Note: B2-C2 is between (0,1) and (1,1)!
    // (1,1) has left(B2-B3), bottom(B3-C3), right(C2-C3) => deg=3! Oh, we don't want (1,1) to have deg=3!
    // Remove C2-C3 so (1,1) has deg=2 (missing B2-C2 and C2-C3), wait then B2-C2 connects (0,1) to (1,1) making a 3-box chain!
    // To make a pure 2-box chain {(0,0), (0,1)} separated from a 4-box chain, just seal (1,1) or put an already-claimed box!
    const stPure = Engine.createInitialState({ size: 3, opening: 'icelandic', extraTurn: true, misere: false, pieRule: false });
    // Claim box (1,1) as neutral wall (draw all 4 edges of center box (1,1), claim it for FIRST so 8 boxes remain)
    const wallEdges = ['B2-C2', 'C2-C3', 'B3-C3', 'B2-B3', 'A2-B2', 'C1-C2', 'C3-D3', 'B3-B4'];
    // Wait: let's check every box's degree with outer border + wallEdges:
    // (0,0): top, left, A2-B2 => deg=3 (missing B1-B2)
    // (0,1): top, B2-C2, C1-C2 => deg=3! (Wait: that's already a 2-box double-cross ready to be eaten!)
    // Instead, DO NOT draw C1-C2; draw C2-D2 so (0,2) is closed off from (1,2)!
    // Then:
    // (0,0): deg=3 (missing B1-B2)
    // (0,1): deg=2 (missing B1-B2, C1-C2)
    // (0,2): deg=3? No, (0,2) has top, right, bottom(C2-D2) => deg=3!
    // Simpler! Just leave C1-C2 empty and C2-D2 empty? No:
    // (0,0) deg=3 (missing B1-B2), (0,1) deg=2 (missing B1-B2, C1-C2) -> (0,2) has top, right => deg=2 (missing C1-C2, C2-D2).
    // That's a 3-box chain: (0,0)-(0,1)-(0,2)!
    // Suppose (0,0) is ALREADY claimed (all 4 edges drawn).
    // Then (0,1) has left(B1-B2), top(B1-C1), bottom(B2-C2) => deg=3 (missing C1-C2)!
    // (0,2) has top(C1-D1), right(D1-D2) => deg=2 (missing C1-C2, C2-D2)!
    // Now draw C2-D2 (Double-Cross!) vs draw C1-C2 (take (0,1), then forced to take (0,2) and open the 5-box bottom chain)!
    const dcEdges = ['A2-B2', 'B1-B2', 'B2-C2', 'B2-B3', 'B3-C3', 'C2-C3', 'A3-B3', 'C3-D3'];
    // Wait: with outer borders + dcEdges:
    // (0,0): top, left, A2-B2, B1-B2 => deg=4 (claimed)
    // (1,1): B2-C2, C2-C3, B3-C3, B2-B3 => deg=4 (claimed)
    // (0,1): top, B1-B2, B2-C2 => deg=3 (missing C1-C2)
    // (0,2): top, right => deg=2 (missing C1-C2, C2-D2)
    // (1,2): right, C2-C3, C3-D3 => deg=3? Wait, don't draw C3-D3!
    // Without C3-D3 and without A3-B3:
    // (1,2): right, C2-C3 => deg=2 (missing C2-D2, C3-D3) -> connects to (2,2)-(2,1)-(2,0)-(1,0)!
    // Wait: then (0,1)-(0,2)-(1,2)-(2,2)-(2,1)-(2,0)-(1,0) is ONE 7-box chain!
    // To make TWO separate chains (2-box open chain + 5-box closed chain), just claim (1,2) too! No, wait:
    // Open 2-box chain: (0,1) deg=3 (missing C1-C2) and (0,2) deg=2 (missing C1-C2, C2-D2).
    // Separate 4-box chain: (1,0)-(2,0)-(2,1)-(2,2) where (1,2) is claimed? If (1,2) is claimed, C2-D2 is ALREADY drawn!
    // AHA! Look how simple a 2-box open chain is:
    // Box (0,1) has deg=3 (missing B1-B2 -> connects to (0,0)).
    // Box (0,0) has deg=2 (missing B1-B2 and A1-A2 -> A1-A2 is on the OUTER BORDER!).
    // YES!! On an empty (standard) board, the outer border edge A1-A2 is NOT connected to any other box!
    // So if we draw:
    //   Box (0,0): top(A1-B1), bottom(A2-B2) => deg=2, missing B1-B2 and A1-A2!
    //   Box (0,1): top(B1-C1), bottom(B2-C2), right(C1-C2) => deg=3, missing B1-B2!
    // Then {(0,1), (0,0)} is a 100% ISOLATED 2-box open chain!
    // - Greedy move B1-B2 takes (0,1) then A1-A2 takes (0,0) (+2 boxes), and then player MUST open the remaining 5-box long chain!
    // - Double-Cross move A1-A2 scores 0, hands {(0,1),(0,0)} as a 2-box domino to opponent, and opponent MUST open the 5-box long chain for US!
    const st2 = Engine.createInitialState({ size: 3, opening: 'standard', extraTurn: true, misere: false, pieRule: false });
    const setupEdges = [
      // 2-box open chain {(0,1), (0,0)}:
      'A1-B1', 'A2-B2', 'B1-C1', 'B2-C2', 'C1-C2',
      // Separate 6-box UNOPENED long chain: (1,0)-(2,0)-(2,1)-(2,2)-(1,2)-(0,2)
      // All 6 boxes have deg=2 (A2-A3 and C1-D1 left undrawn!)
      'A3-A4', 'A4-B4', 'B4-C4', 'C4-D4', 'D3-D4', 'D2-D3', 'D1-D2',
      'B2-B3', 'B3-C3', 'C2-C3'
    ];
    for (const tok of setupEdges) {
      const e = Engine.parseMove(3, tok);
      st2.edges[e] = 3;
      st2.edgesRemaining--;
    }
    // Claim center box (1,1) which has all 4 edges (B2-C2, C2-C3, B3-C3, B2-B3)
    st2.boxes[4] = 1;
    st2.scores[1] = 1;

    const doubleCrossEdge = Engine.parseMove(3, 'A1-A2');
    const greedyEdge = Engine.parseMove(3, 'B1-B2');
    const chosen = AI.chooseMove(st2, 6);
    assert.equal(chosen, doubleCrossEdge, `L6 MUST choose Double-Cross A1-A2 (${doubleCrossEdge}), not greedy B1-B2 (${greedyEdge}), got ${Engine.formatMove(3, chosen)}`);
    const ev = AI.evaluatePosition(st2, { evalStrength: 6 });
    assert.equal(ev.exact, true, '3x3 endgame with 7 edges left must be exact');
    assert.ok(ev.exactAdvantageFirst > 0, `Double-Cross must yield winning exact advantage, got ${ev.exactAdvantageFirst}`);
    console.log(`[PASS] Stage 3A Double-Cross (Hard-Hearted Handout): L6 chose ${Engine.formatMove(3, chosen)}, exact advantage +${ev.exactAdvantageFirst}`);
  }

  // 3B. L3-L6 must NEVER miss a free singleton capture or give away a long chain when safe moves exist
  {
    const stCap = Engine.createInitialState({ size: 5, opening: 'standard', extraTurn: true, misere: false, pieRule: false });
    for (const tok of ['A1-B1', 'A1-A2', 'A2-B2']) {
      stCap.edges[Engine.parseMove(5, tok)] = 3;
      stCap.edgesRemaining--;
    }
    const freeEdge = Engine.parseMove(5, 'B1-B2');
    for (const lv of [3, 4, 5, 6]) {
      const mv = AI.chooseMove(stCap, lv, { seed: 1234 });
      assert.equal(mv, freeEdge, `Lv.${lv} must take free singleton capture B1-B2`);
    }
  }

  // 3C. Alternating mode (+2 double-box capture priority)
  {
    const stAlt = Engine.createInitialState({ size: 3, opening: 'standard', extraTurn: false, misere: false, pieRule: false });
    for (const tok of ['A1-B1', 'B1-C1', 'A2-B2', 'B2-C2', 'A1-A2', 'C1-C2']) {
      stAlt.edges[Engine.parseMove(3, tok)] = 3;
      stAlt.edgesRemaining--;
    }
    const dblEdge = Engine.parseMove(3, 'B1-B2');
    assert.equal(AI.chooseMove(stAlt, 6), dblEdge, 'L6 in Alternating mode must grab +2 double-box');
  }

  // 3D. Misere mode (avoid taking free box when safe edges exist + exact advantage sign consistency!)
  {
    const stMis = Engine.createInitialState({ size: 4, opening: 'standard', extraTurn: true, misere: true, pieRule: false });
    for (const tok of ['A1-B1', 'A1-A2', 'A2-B2']) {
      stMis.edges[Engine.parseMove(4, tok)] = 3;
      stMis.edgesRemaining--;
    }
    const trapEdge = Engine.parseMove(4, 'B1-B2');
    assert.notEqual(AI.chooseMove(stMis, 6), trapEdge, 'L6 in Misere mode must NOT voluntarily take a box when safe edges exist');

    // Exact Misere endgame: 3x3 with 1 edge left, FIRST has 3 boxes, SECOND has 5 boxes.
    // FIRST must take the last box -> final 4:5 -> FIRST WINS by +1 in Misere!
    const stMisEnd = Engine.createInitialState({ size: 3, opening: 'standard', extraTurn: true, misere: true, pieRule: false });
    const g3 = Engine.getGeometry(3);
    for (let e = 0; e < g3.numEdges; e++) stMisEnd.edges[e] = 3;
    stMisEnd.edges[0] = 0; // leave A1-B1 empty so only box 0 is incomplete
    stMisEnd.edgesRemaining = 1;
    for (let b = 1; b < 9; b++) stMisEnd.boxes[b] = b <= 3 ? 1 : 2;
    stMisEnd.scores = [0, 3, 5];
    stMisEnd.turn = Engine.FIRST;
    const evMis = AI.evaluatePosition(stMisEnd, { evalStrength: 6 });
    assert.equal(evMis.exact, true);
    assert.equal(evMis.exactAdvantageFirst, 1, 'Misere 4:5 must give FIRST +1 exactAdvantageFirst');
    assert.equal(evMis.topMoves[0].exactAdvantageFirst, 1, 'topMoves[0].exactAdvantageFirst must match headline +1 in Misere');
  }

  // 3E. L4-L6 100% Determinism
  {
    const stDet = Engine.replayMoves(['C3-D3', 'B2-C2', 'D4-E4', 'A1-B1'], Engine.DEFAULT_RULES);
    for (const lv of [4, 5, 6]) {
      const first = AI.chooseMove(stDet, lv);
      for (let rep = 0; rep < 4; rep++) {
        assert.equal(AI.chooseMove(stDet, lv), first, `Lv.${lv} must be 100% deterministic`);
      }
    }
  }

  // 3F. opponentLevel monotonicity on initial 5x5 position
  {
    const st0 = Engine.createInitialState(Engine.DEFAULT_RULES);
    const w1 = AI.evaluatePosition(st0, { evalStrength: 6, opponentLevel: 1, humanSide: Engine.FIRST }).winRateFirst;
    const w3 = AI.evaluatePosition(st0, { evalStrength: 6, opponentLevel: 3, humanSide: Engine.FIRST }).winRateFirst;
    const w6 = AI.evaluatePosition(st0, { evalStrength: 6, opponentLevel: 6, humanSide: Engine.FIRST }).winRateFirst;
    assert.ok(w1 > w3 && w3 > w6, `Expected w1(${w1.toFixed(2)}) > w3(${w3.toFixed(2)}) > w6(${w6.toFixed(2)})`);
    console.log(`[PASS] Stage 3F opponentLevel win rates: vs Lv.1=${(w1 * 100).toFixed(1)}%, vs Lv.3=${(w3 * 100).toFixed(1)}%, vs Lv.6=${(w6 * 100).toFixed(1)}%`);
  }
}

// =========================================================================
// STAGE 5: P2P Fault Injection & Anti-Tamper Protocol Audit
// =========================================================================
function runP2pFaultInjection() {
  const st0 = Engine.createInitialState(Engine.DEFAULT_RULES);
  const st1 = Engine.applyMove(st0, 0);
  const ctx = { fromSpectator: false, matchId: 'm_100', expectedRemotePlayer: Engine.SECOND };

  // 1. Malformed
  assert.equal(P2P.validatePacket(st1, null, ctx, Engine).reason, 'malformed');
  // 2. Spectator write rejected
  assert.equal(P2P.validatePacket(st1, { type: 'move', seq: 1, player: 2, move: 1 }, { ...ctx, fromSpectator: true }, Engine).reason, 'spectatorReadOnly');
  // 3. Stale matchId rejected
  assert.equal(P2P.validatePacket(st1, { type: 'move', seq: 1, player: 2, move: 1, matchId: 'm_old' }, ctx, Engine).reason, 'staleMatchId');
  // 4. Duplicate seq rejected
  assert.equal(P2P.validatePacket(st1, { type: 'move', seq: 0, player: 2, move: 1, matchId: 'm_100' }, ctx, Engine).reason, 'duplicateSeq');
  // 5. Out-of-order seq rejected
  assert.equal(P2P.validatePacket(st1, { type: 'move', seq: 5, player: 2, move: 1, matchId: 'm_100' }, ctx, Engine).reason, 'outOfOrderSeq');
  // 6. Rules mismatch rejected
  assert.equal(P2P.validatePacket(st1, { type: 'move', seq: 1, player: 2, move: 1, rulesKey: '3x3-std-ext-nor-nop', matchId: 'm_100' }, ctx, Engine).reason, 'rulesMismatch');
  // 7. Wrong turn / wrong sender side rejected
  assert.equal(P2P.validatePacket(st1, { type: 'move', seq: 1, player: 1, move: 1, matchId: 'm_100' }, ctx, Engine).reason, 'wrongTurn');
  // 8. Illegal move (already occupied edge 0) rejected
  assert.equal(P2P.validatePacket(st1, { type: 'move', seq: 1, player: 2, move: 0, matchId: 'm_100' }, ctx, Engine).reason, 'illegalMove');
  // 9. Valid move accepted
  const okMove = P2P.validatePacket(st1, { type: 'move', seq: 1, player: 2, move: 1, rulesKey: Engine.rulesKey(st1.rules), matchId: 'm_100' }, ctx, Engine);
  assert.equal(okMove.ok, true);
  // 10. Corrupt sync replay rejected
  assert.equal(P2P.validatePacket(st1, { type: 'sync', hostSide: 1, moves: [0, 0] }, ctx, Engine).reason, 'corruptSyncReplay');
  // 11. Undo seq mismatch rejected
  assert.equal(P2P.validatePacket(st1, { type: 'undo', seq: 99, matchId: 'm_100' }, ctx, Engine).reason, 'undoSeqMismatch');
  // 12. Forged resign for wrong side rejected
  assert.equal(P2P.validatePacket(st1, { type: 'resign', player: 1, matchId: 'm_100' }, ctx, Engine).reason, 'wrongSenderSide');
  // 13. Invalid assist_req rejected
  assert.equal(P2P.validatePacket(st1, { type: 'assist_req', assistMode: 'cheat', matchId: 'm_100' }, ctx, Engine).reason, 'invalidAssistMode');
  // 14. Valid assist_res accepted
  assert.equal(P2P.validatePacket(st1, { type: 'assist_res', accept: true, assistMode: 'both', reqId: 'r1', matchId: 'm_100' }, ctx, Engine).ok, true);
  // 15. Undo request & consent response
  assert.equal(P2P.validatePacket(st1, { type: 'undo_req', seq: 99, reqId: 'u1', matchId: 'm_100' }, ctx, Engine).reason, 'undoSeqMismatch');
  assert.equal(P2P.validatePacket(st1, { type: 'undo_req', seq: 1, reqId: 'u1', matchId: 'm_100' }, ctx, Engine).ok, true);
  const undoDecline = P2P.validatePacket(st1, { type: 'undo_res', accept: false, seq: 1, reqId: 'u1', matchId: 'm_100' }, ctx, Engine);
  assert.equal(undoDecline.ok, true);
  assert.equal(undoDecline.accept, false);
  const undoAccept = P2P.validatePacket(st1, { type: 'undo_res', accept: true, seq: 1, reqId: 'u1', matchId: 'm_100' }, ctx, Engine);
  assert.equal(undoAccept.ok, true);
  assert.equal(undoAccept.state.ply, 0);

  console.log('[PASS] Stage 5 P2P Fault Injection: 18/18 adversarial packet scenarios passed');
}

runDifferentialTest();
runInvariantAndSymmetryTests();
runTacticalTests();
runP2pFaultInjection();
console.log('ALL AUDIT STAGES (1, 2, 3, 5) PASSED!');
