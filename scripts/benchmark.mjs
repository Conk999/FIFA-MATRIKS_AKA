import fs from 'node:fs';
import os from 'node:os';
import { performance } from 'node:perf_hooks';
import dataset from '../app/teams-data.js';
import {
  buildHeadToHeadMatrix,
  multiplyIterative,
  multiplyRecursiveStrassen,
  computeTransitiveRankings,
  medianOfSorted,
} from './algorithms.mjs';

const { teams } = dataset;

console.log(`${teams.length} klub tersedia dari dataset FIFA 23.\n`);

console.log('=== 1. VERIFIKASI AKURASI (ITERATIF vs REKURSIF STRASSEN) ===');
const verifySizes = [2, 5, 8, 15, 32, 50, 64, 100];
let allPassed = true;
for (const n of verifySizes) {
  for (const scenario of ['fifa', 'worst', 'best']) {
    const H = buildHeadToHeadMatrix(teams, n, scenario);
    const it = multiplyIterative(H, H, n, false).result;
    const rec = multiplyRecursiveStrassen(H, H, n, 16, false).result;
    let maxErr = 0;
    for (let i = 0; i < it.length; i++) {
      const err = Math.abs(it[i] - rec[i]);
      if (err > maxErr) maxErr = err;
    }
    const ok = maxErr < 1e-8 && it.every((value, i) => Number.isFinite(value) && Number.isFinite(rec[i]));
    if (!ok) allPassed = false;
    if (scenario === 'fifa') {
      console.log(`  n=${String(n).padStart(3)} [${scenario}] -> maxError=${maxErr.toExponential(2)} [${ok ? 'PASS' : 'FAIL'}]`);
    }
  }
}
if (!allPassed) {
  console.error('VERIFICATION FAILED!');
  process.exit(1);
}
console.log('Semua uji akurasi (24 kasus) LULUS dengan error < 1e-8!\n');

function measureFn(fn, trials) {
  // Satu eksekusi pemanasan di luar pengukuran.
  fn();
  const times = [];
  for (let t = 0; t < trials; t++) {
    const t0 = performance.now();
    fn();
    const t1 = performance.now();
    times.push(t1 - t0);
  }
  times.sort((a, b) => a - b);
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  const median = medianOfSorted(times);
  const min = times[0];
  const max = times[times.length - 1];
  return {
    meanMs: +mean.toFixed(4),
    medianMs: +median.toFixed(4),
    minMs: +min.toFixed(4),
    maxMs: +max.toFixed(4),
  };
}

const inputSizes = [2, 4, 8, 16, 32, 50, 64, 100, 128, 200, 256, 400, 512, 754, 1024];
const scenarios = [
  { id: 'fifa', label: 'Simulasi FIFA' },
  { id: 'worst', label: 'Matriks padat' },
  { id: 'best', label: 'Matriks nol' },
];

const results = {
  generatedAt: new Date().toISOString(),
  nodeVersion: process.version,
  machine: {
    cpu: os.cpus()[0]?.model.trim(),
    ramGiB: +(os.totalmem() / 2 ** 30).toFixed(2),
    platform: os.platform(),
    release: os.release(),
  },
  warmupsPerAlgorithm: 1,
  datasetClubsAvailable: teams.length,
  strassenCutoff: 16,
  inputSizes,
  scenarios: {},
};

const csvRows = [
  'scenario,n,padded_n,iter_mean_ms,iter_median_ms,rec_mean_ms,rec_median_ms,speedup_iter_over_rec,iter_muls,rec_muls,rec_calls',
];

for (const sc of scenarios) {
  console.log(`=== 2. BENCHMARK: ${sc.label} ===`);
  results.scenarios[sc.id] = [];
  for (const n of inputSizes) {
    const H = buildHeadToHeadMatrix(teams, n, sc.id);
    const trials = n <= 64 ? 15 : n <= 200 ? 7 : n <= 512 ? 4 : 3;

    const iterTime = measureFn(() => multiplyIterative(H, H, n, false), trials);
    const recTime = measureFn(() => multiplyRecursiveStrassen(H, H, n, 16, false), trials);

    const iterOps = multiplyIterative(H, H, n, true).ops;
    const recRes = multiplyRecursiveStrassen(H, H, n, 16, true);
    const recOps = recRes.ops;

    const ratio = iterTime.medianMs > 0 ? +(recTime.medianMs / iterTime.medianMs).toFixed(2) : null;

    const entry = {
      n,
      paddedN: recRes.paddedSize,
      trials,
      iterative: { ...iterTime, ops: iterOps },
      recursive: { ...recTime, ops: recOps },
      recToIterRatio: ratio,
    };
    results.scenarios[sc.id].push(entry);

    csvRows.push(
      [
        sc.id,
        n,
        recRes.paddedSize,
        iterTime.meanMs,
        iterTime.medianMs,
        recTime.meanMs,
        recTime.medianMs,
        ratio,
        iterOps.multiplications,
        recOps.multiplications,
        recOps.recursiveCalls,
      ].join(',')
    );

    console.log(
      `  n=${String(n).padStart(3)} (pad=${String(recRes.paddedSize).padStart(3)}) | Iter: ${String(iterTime.medianMs.toFixed(3)).padStart(8)} ms | Strassen: ${String(recTime.medianMs.toFixed(3)).padStart(8)} ms | Rec/Iter: ${String(ratio ?? '—').padStart(5)}x | Mul(I/R): ${iterOps.multiplications}/${recOps.multiplications}`
    );
  }
  console.log('');
}

const caseN = 32;
const H32 = buildHeadToHeadMatrix(teams, caseN, 'fifa');
const H32_2 = multiplyIterative(H32, H32, caseN, false).result;
const topRankings32 = computeTransitiveRankings(teams.slice(0, caseN), H32, H32_2, caseN);

const caseN8 = 8;
const H8 = buildHeadToHeadMatrix(teams, caseN8, 'fifa');
const H8_2 = multiplyIterative(H8, H8, caseN8, false).result;
const sample8 = {
  teams: teams.slice(0, caseN8).map((t) => ({ name: t.name, strength: t.strength, starPlayer: t.starPlayer })),
  H: Array.from({ length: caseN8 }, (_, i) => Array.from({ length: caseN8 }, (_, j) => H8[i * caseN8 + j])),
  H2: Array.from({ length: caseN8 }, (_, i) => Array.from({ length: caseN8 }, (_, j) => +H8_2[i * caseN8 + j].toFixed(2))),
  rankings: computeTransitiveRankings(teams.slice(0, caseN8), H8, H8_2, caseN8),
};

results.caseStudy = {
  top32RankingsTop15: topRankings32.slice(0, 15),
  sample8,
};

fs.mkdirSync('results', { recursive: true });
fs.writeFileSync('results/benchmark_results.json', JSON.stringify(results, null, 2), 'utf8');
fs.writeFileSync('results/benchmark_table.csv', csvRows.join('\n'), 'utf8');

console.log('Peringkat simulasi untuk 32 klub FIFA 23');
topRankings32.slice(0, 10).forEach((r, idx) => {
  console.log(
    `  #${String(idx + 1).padStart(2)} ${r.name.padEnd(22)} | Kekuatan: ${r.strength.toFixed(2)} | Langsung (H): ${String(r.directScore).padStart(5)} | Transitif (H²): ${String(r.transitiveScore).padStart(6)} | Gabungan: ${r.combinedScore}`
  );
});
console.log('\nHasil disimpan di results/benchmark_results.json dan results/benchmark_table.csv.');
