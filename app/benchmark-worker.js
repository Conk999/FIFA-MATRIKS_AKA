function benchmarkWorkerMain() {
  const {
    buildHeadToHeadMatrix,
    multiplyIterative,
    multiplyRecursiveStrassen,
    medianOfSorted,
  } = createFifaAlgorithms();

  function measure(multiply, trials) {
    multiply();
    let output;
    const times = [];
    for (let i = 0; i < trials; i++) {
      const start = performance.now();
      output = multiply();
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    return { median: medianOfSorted(times), result: output.result };
  }

  self.onmessage = ({ data: { n, scenario, teams, mode, includeStudy } }) => {
    const H = buildHeadToHeadMatrix(teams, n, scenario);
    const trials = n > 256 ? 3 : 5;
    const row = { n, scenario, iterMs: null, recMs: null, verified: 'SINGLE' };
    let iterative;
    let recursive;

    if (mode !== 'recursive') {
      iterative = measure(() => multiplyIterative(H, H, n), trials);
      row.iterMs = iterative.median;
      row.iterMuls = multiplyIterative(H, H, n, true).ops.multiplications;
    }
    if (mode !== 'iterative') {
      recursive = measure(() => multiplyRecursiveStrassen(H, H, n), trials);
      const { ops, paddedSize } = multiplyRecursiveStrassen(H, H, n, 16, true);
      row.recMs = recursive.median;
      row.recMuls = ops.multiplications;
      row.recCalls = ops.recursiveCalls;
      row.paddedN = paddedSize;
    }
    if (iterative && recursive) {
      const match = iterative.result.every((value, i) => Math.abs(value - recursive.result[i]) < 1e-7);
      row.verified = match ? 'PASS' : 'ERR';
      if (row.iterMs > 0) row.ratio = row.recMs / row.iterMs;
    }

    if (includeStudy && scenario === 'fifa' && n <= teams.length) {
      const H2 = (iterative || recursive).result;
      self.postMessage({ row, study: { n, H, H2 } }, [H.buffer, H2.buffer]);
    } else {
      self.postMessage({ row });
    }
  };
}

function createBenchmarkWorker() {
  // Blob memungkinkan worker memakai kode lokal saat index.html dibuka lewat file://.
  const script = new Blob([
    createFifaAlgorithms.toString(),
    '\n(' + benchmarkWorkerMain.toString() + ')();',
  ], { type: 'text/javascript' });
  const url = URL.createObjectURL(script);
  try {
    return new Worker(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}
