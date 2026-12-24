// Stage 4: Isolated Environment Targeted Mutation Testing (12 P0/P1 Mutants)
// Copies engine.js, ai.js, classics.js, pvp.js, and audit-dots.mjs into an isolated temp directory,
// injects 12 targeted P0/P1 bugs one by one, and verifies 100% KILLED!
import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const MUTANTS = [
  {
    id: 'M01-skip-second-box-score',
    file: 'engine.js',
    find: 'next.scores[player] += 1;\n        scoredBoxes.push(b);',
    replace: 'if (scoredBoxes.length === 0) { next.scores[player] += 1; scoredBoxes.push(b); }'
  },
  {
    id: 'M02-break-extra-turn',
    file: 'engine.js',
    find: 'const extraTurn = scoredBoxes.length > 0 && next.rules.extraTurn && next.edgesRemaining > 0;',
    replace: 'const extraTurn = false;'
  },
  {
    id: 'M03-invert-misere-winner',
    file: 'engine.js',
    find: 'if (rules.misere) {\n      return s1 < s2 ? FIRST : SECOND;\n    }',
    replace: 'if (rules.misere) {\n      return s1 > s2 ? FIRST : SECOND;\n    }'
  },
  {
    id: 'M04-break-pie-swap-eligibility',
    file: 'engine.js',
    find: 'return Boolean(st && !st.finished && st.rules.pieRule && st.ply === 1 && !st.pieUsed && st.turn === SECOND);',
    replace: 'return false;'
  },
  {
    id: 'M05-break-icelandic-opening',
    file: 'engine.js',
    find: 'list.push(N * N + c); // bottom row r=N',
    replace: '// muted bottom row'
  },
  {
    id: 'M06-break-cross-d4-symmetry',
    file: 'engine.js',
    find: 'list.push(g.numH + m * (N + 1) + N);',
    replace: '// muted right midpoint'
  },
  {
    id: 'M07-break-undo-score-restore',
    file: 'engine.js',
    find: 'prev.scores[rec.player] -= 1;',
    replace: '// forgot to decrement score on undo'
  },
  {
    id: 'M08-break-terminal-lock',
    file: 'engine.js',
    find: 'if (!st || st.finished) return false;',
    replace: 'if (!st) return false;'
  },
  {
    id: 'M09-break-codec-box-validation',
    file: 'engine.js',
    find: 'if (!full) return null;',
    replace: 'if (false) return null;'
  },
  {
    id: 'M10-break-ai-double-cross-sign',
    file: 'ai.js',
    find: 'score = imm - search(bd, nextDepth, -(beta - imm), -(alpha - imm), ctx);',
    replace: 'score = imm + search(bd, nextDepth, -(beta - imm), -(alpha - imm), ctx);'
  },
  {
    id: 'M11-break-ai-misere-sign',
    file: 'ai.js',
    find: 'scoreSign: state.rules.misere ? -1 : 1,',
    replace: 'scoreSign: 1,'
  },
  {
    id: 'M12-break-p2p-seq-check',
    file: 'pvp.js',
    find: 'if (!Number.isInteger(packet.seq) || packet.seq !== state.ply) {',
    replace: 'if (!Number.isInteger(packet.seq)) {'
  }
];

const root = process.cwd();
const filesToCopy = ['engine.js', 'ai.js', 'classics.js', 'pvp.js', 'tools/audit-dots.mjs'];

const workDir = mkdtempSync(join(tmpdir(), 'dots-mut-'));
try {
  mkdirSync(join(workDir, 'tools'), { recursive: true });
  const originals = {};
  for (const f of filesToCopy) {
    const content = readFileSync(join(root, f), 'utf8').replaceAll('\r\n', '\n');
    originals[f] = content;
    writeFileSync(join(workDir, f), content, 'utf8');
  }

  let killed = 0;
  for (const m of MUTANTS) {
    const src = originals[m.file];
    if (!src.includes(m.find)) {
      throw new Error(`Mutant ${m.id} target snippet not found in ${m.file}`);
    }
    const mutated = src.replace(m.find, m.replace);
    writeFileSync(join(workDir, m.file), mutated, 'utf8');

    let survived = false;
    try {
      execFileSync(process.execPath, [join(workDir, 'tools/audit-dots.mjs')], {
        cwd: workDir,
        stdio: 'pipe',
        timeout: 25000
      });
      survived = true;
    } catch {
      killed++;
    }

    // Restore original
    writeFileSync(join(workDir, m.file), src, 'utf8');
    console.log(`${survived ? '[SURVIVED]' : '[KILLED]  '} ${m.id}`);
  }

  console.log(`Mutation Testing Result: ${killed}/${MUTANTS.length} KILLED (${((killed / MUTANTS.length) * 100).toFixed(1)}%)`);
  if (killed !== MUTANTS.length) {
    process.exitCode = 1;
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
