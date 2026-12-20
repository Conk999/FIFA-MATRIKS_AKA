// Browser, Worker, dan Node.js memakai implementasi yang sama.
function createFifaAlgorithms() {
  function nextPowerOfTwo(n) {
    let p = 1;
    while (p < n) p <<= 1;
    return p;
  }

  function buildHeadToHeadMatrix(teams, n, scenario = 'fifa') {
    const H = new Float64Array(n * n);
    if (scenario === 'best') return H;

    for (let i = 0; i < n; i++) {
      const si = teams[i % teams.length].strength;
      for (let j = 0; j < n; j++) {
        if (i === j) {
          H[i * n + j] = 0;
          continue;
        }
        const sj = teams[j % teams.length].strength;
        const diff = si - sj;
        if (scenario === 'worst') {
          // Bobot positif di luar diagonal menjaga matriks uji tetap padat.
          H[i * n + j] = 1 / (1 + Math.pow(10, -diff / 10));
        } else {
          if (diff > 0.5) H[i * n + j] = 1.0;
          else if (diff >= -0.5) H[i * n + j] = 0.5;
          else H[i * n + j] = 0.0;
        }
      }
    }
    return H;
  }

  function multiplyIterative(A, B, n, trackOps = false) {
    const ops = { multiplications: 0, additions: 0, recursiveCalls: 0 };
    return { result: multiplyRows(A, B, n, trackOps ? ops : null), ops };
  }

  function multiplyRows(A, B, n, stats) {
    const C = new Float64Array(n * n);
    for (let i = 0; i < n; i++) {
      const rowOffset = i * n;
      for (let k = 0; k < n; k++) {
        const aik = A[rowOffset + k];
        if (aik === 0) continue;
        const bRowOffset = k * n;
        for (let j = 0; j < n; j++) {
          C[rowOffset + j] += aik * B[bRowOffset + j];
        }
        if (stats) {
          stats.multiplications += n;
          stats.additions += n;
        }
      }
    }
    return C;
  }

  function isZeroMatrix(M) {
    for (let i = 0; i < M.length; i++) {
      if (M[i] !== 0) return false;
    }
    return true;
  }

  function addMat(A, B, m, stats) {
    const len = m * m;
    const R = new Float64Array(len);
    for (let i = 0; i < len; i++) R[i] = A[i] + B[i];
    if (stats) stats.additions += len;
    return R;
  }

  function subMat(A, B, m, stats) {
    const len = m * m;
    const R = new Float64Array(len);
    for (let i = 0; i < len; i++) R[i] = A[i] - B[i];
    if (stats) stats.additions += len;
    return R;
  }

  function splitMatrix(M, m) {
    const h = m >> 1;
    const A11 = new Float64Array(h * h);
    const A12 = new Float64Array(h * h);
    const A21 = new Float64Array(h * h);
    const A22 = new Float64Array(h * h);
    for (let i = 0; i < h; i++) {
      const srcTop = i * m;
      const srcBot = (i + h) * m;
      const dst = i * h;
      for (let j = 0; j < h; j++) {
        A11[dst + j] = M[srcTop + j];
        A12[dst + j] = M[srcTop + j + h];
        A21[dst + j] = M[srcBot + j];
        A22[dst + j] = M[srcBot + j + h];
      }
    }
    return [A11, A12, A21, A22];
  }

  function combineMatrix(C11, C12, C21, C22, m) {
    const h = m >> 1;
    const C = new Float64Array(m * m);
    for (let i = 0; i < h; i++) {
      const dstTop = i * m;
      const dstBot = (i + h) * m;
      const src = i * h;
      for (let j = 0; j < h; j++) {
        C[dstTop + j] = C11[src + j];
        C[dstTop + j + h] = C12[src + j];
        C[dstBot + j] = C21[src + j];
        C[dstBot + j + h] = C22[src + j];
      }
    }
    return C;
  }

  function strassenRec(A, B, m, cutoff, stats) {
    if (stats) stats.recursiveCalls++;

    if (m === 1) {
      const C = new Float64Array(1);
      C[0] = A[0] * B[0];
      if (stats) stats.multiplications += 1;
      return C;
    }

    if (isZeroMatrix(A) || isZeroMatrix(B)) {
      return new Float64Array(m * m);
    }

    if (m <= cutoff) {
      return multiplyRows(A, B, m, stats);
    }

    // Tujuh perkalian ini menggantikan delapan perkalian blok biasa.
    const h = m >> 1;
    const [A11, A12, A21, A22] = splitMatrix(A, m);
    const [B11, B12, B21, B22] = splitMatrix(B, m);

    const M1 = strassenRec(addMat(A11, A22, h, stats), addMat(B11, B22, h, stats), h, cutoff, stats);
    const M2 = strassenRec(addMat(A21, A22, h, stats), B11, h, cutoff, stats);
    const M3 = strassenRec(A11, subMat(B12, B22, h, stats), h, cutoff, stats);
    const M4 = strassenRec(A22, subMat(B21, B11, h, stats), h, cutoff, stats);
    const M5 = strassenRec(addMat(A11, A12, h, stats), B22, h, cutoff, stats);
    const M6 = strassenRec(subMat(A21, A11, h, stats), addMat(B11, B12, h, stats), h, cutoff, stats);
    const M7 = strassenRec(subMat(A12, A22, h, stats), addMat(B21, B22, h, stats), h, cutoff, stats);

    const C11 = addMat(subMat(addMat(M1, M4, h, stats), M5, h, stats), M7, h, stats);
    const C12 = addMat(M3, M5, h, stats);
    const C21 = addMat(M2, M4, h, stats);
    const C22 = addMat(addMat(subMat(M1, M2, h, stats), M3, h, stats), M6, h, stats);

    return combineMatrix(C11, C12, C21, C22, m);
  }

  function multiplyRecursiveStrassen(A, B, n, cutoff = 16, trackOps = false) {
    const stats = trackOps ? { multiplications: 0, additions: 0, recursiveCalls: 0 } : null;
    const m = nextPowerOfTwo(n);

    let padA = A;
    let padB = B;
    if (m !== n) {
      padA = new Float64Array(m * m);
      padB = new Float64Array(m * m);
      for (let i = 0; i < n; i++) {
        const src = i * n;
        const dst = i * m;
        for (let j = 0; j < n; j++) {
          padA[dst + j] = A[src + j];
          padB[dst + j] = B[src + j];
        }
      }
    }

    const padC = strassenRec(padA, padB, m, cutoff, stats);

    let C = padC;
    if (m !== n) {
      C = new Float64Array(n * n);
      for (let i = 0; i < n; i++) {
        const src = i * m;
        const dst = i * n;
        for (let j = 0; j < n; j++) {
          C[dst + j] = padC[src + j];
        }
      }
    }

    return {
      result: C,
      paddedSize: m,
      ops: stats || { multiplications: 0, additions: 0, recursiveCalls: 0 },
    };
  }

  function computeTransitiveRankings(teams, H, H2, n) {
    const rankings = [];
    for (let i = 0; i < n; i++) {
      let directScore = 0;
      let transitiveScore = 0;
      const row = i * n;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        directScore += H[row + j];
        transitiveScore += H2[row + j];
      }
      const avgTransitive = n > 1 ? transitiveScore / (n - 1) : 0;
      const combinedScore = directScore + 0.5 * avgTransitive;
      rankings.push({
        index: i,
        name: teams[i].name,
        strength: teams[i].strength,
        starPlayer: teams[i].starPlayer,
        directScore: +directScore.toFixed(2),
        transitiveScore: +transitiveScore.toFixed(2),
        combinedScore: +combinedScore.toFixed(2),
      });
    }
    rankings.sort((a, b) => b.combinedScore - a.combinedScore);
    return rankings;
  }

  function medianOfSorted(values) {
    const mid = Math.floor(values.length / 2);
    return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
  }

  return {
    nextPowerOfTwo,
    buildHeadToHeadMatrix,
    multiplyIterative,
    multiplyRecursiveStrassen,
    computeTransitiveRankings,
    medianOfSorted,
  };
}

if (typeof module === 'object' && module.exports) {
  module.exports = createFifaAlgorithms();
} else {
  globalThis.FifaAlgorithms = createFifaAlgorithms();
}
