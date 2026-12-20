import assert from 'node:assert/strict';
import dataset from '../app/teams-data.js';
import { test } from 'node:test';
import {
  buildHeadToHeadMatrix,
  medianOfSorted,
  multiplyIterative,
  multiplyRecursiveStrassen,
} from '../scripts/algorithms.mjs';

function checkProduct(A, B, n, expected) {
  for (const multiply of [multiplyIterative, multiplyRecursiveStrassen]) {
    const { result } = multiply(A, B, n);
    assert.equal(result.length, expected.length);
    for (const [i, value] of expected.entries()) {
      assert(Math.abs(result[i] - value) < 1e-8, `entri ${i}: ${result[i]} vs ${value}`);
    }
  }
}

test('A × B dengan bilangan negatif dan pecahan', () => {
  const A = Float64Array.of(1.5, -2, 0, 3);
  const B = Float64Array.of(2, 4, -0.5, 1);
  checkProduct(A, B, 2, [4, 4, -1.5, 3]);
});

for (const n of [15, 16, 17]) {
  test(`matriks identitas dan batas rekursi pada n = ${n}`, () => {
    const A = Float64Array.from({ length: n * n }, (_, i) => ((i % 7) - 3) / 4);
    const B = Float64Array.from({ length: n * n }, (_, i) => i % (n + 1) === 0 ? 1 : 0);
    checkProduct(A, B, n, A);
    const { paddedSize, ops } = multiplyRecursiveStrassen(A, B, n, 16, true);
    assert.equal(paddedSize, n === 17 ? 32 : 16);
    assert.equal(ops.recursiveCalls, n === 17 ? 8 : 1);
  });
}

test('Strassen menghitung A × B padat dengan padding', () => {
  const n = 17;
  const A = Float64Array.from({ length: n * n }, (_, i) => ((i % 13) - 6) / 10);
  const B = Float64Array.from({ length: n * n }, (_, i) => ((i % 17) - 8) / 5);
  const expected = Array.from({ length: n * n }, (_, i) => {
    let total = 0;
    const row = Math.floor(i / n);
    const column = i % n;
    for (let k = 0; k < n; k++) total += A[row * n + k] * B[k * n + column];
    return total;
  });
  checkProduct(A, B, n, expected);
});

test('blok nol menghentikan Strassen sebelum membelah', () => {
  const n = 17;
  const zero = new Float64Array(n * n);
  const dense = new Float64Array(n * n).fill(1);
  for (const [A, B] of [[zero, dense], [dense, zero]]) {
    const { result, ops } = multiplyRecursiveStrassen(A, B, n, 16, true);
    assert.deepEqual(result, zero);
    assert.equal(ops.recursiveCalls, 1);
    assert.equal(ops.multiplications, 0);
  }
});

test('median untuk sampel genap dan ganjil', () => {
  assert.equal(medianOfSorted([10, 20, 30, 40]), 25);
  assert.equal(medianOfSorted([10, 20, 30]), 20);
});

const { teams } = dataset;
for (const scenario of ['fifa', 'worst', 'best']) {
  for (const n of [2, 5, 8, 15, 32, 50, 64, 100]) {
    test(`hasil kedua metode cocok pada ${scenario}, n = ${n}`, () => {
      const H = buildHeadToHeadMatrix(teams, n, scenario);
      checkProduct(H, H, n, multiplyIterative(H, H, n).result);
    });
  }
}
