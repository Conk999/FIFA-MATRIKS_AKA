(function () {
  const {
    buildHeadToHeadMatrix,
    multiplyIterative,
    computeTransitiveRankings,
  } = window.FifaAlgorithms;

  const SCENARIO_LABELS = {
    fifa: 'Simulasi FIFA',
    worst: 'Matriks padat',
    best: 'Matriks nol',
  };
  const SUITE = [2, 4, 8, 16, 32, 50, 64, 100, 128, 200, 256, 400, 512];
  const byId = (id) => document.getElementById(id);
  const formatInt = new Intl.NumberFormat('id-ID');
  const formatTime = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 });
  const inputN = byId('input-n');
  const scenarioSelect = byId('scenario-select');
  const csvInput = byId('csv-upload-input');
  const btnUpload = byId('btn-upload');
  const toggleLog = byId('toggle-log');
  const btnRun = byId('btn-run');
  const btnMulti = byId('btn-multi');
  const btnExport = byId('btn-export');
  const btnReset = byId('btn-reset');
  const progressWrap = byId('progress-wrap');
  const progressFill = byId('progress-fill');
  const progressText = byId('progress-text');
  const algoButtons = [...document.querySelectorAll('.algo-btn')];
  const presetButtons = [...document.querySelectorAll('.preset-btn')];
  const matrixButtons = [...document.querySelectorAll('.matrix-toggle-btn')];
  const navLinks = [...document.querySelectorAll('.rail nav a')];

  let activeTeams = window.FIFA_TEAMS;
  let benchmarkRows = [];
  let caseStudy = null;
  let algoMode = 'both';
  let matrixMode = 'H2';

  function appendCell(tr, value, className) {
    const cell = tr.insertCell();
    cell.textContent = value;
    if (className) cell.className = className;
    return cell;
  }

  function asNumber(value, formatter = formatInt) {
    return value == null ? '—' : formatter.format(value);
  }

  function renderTable() {
    const tbody = byId('benchmark-tbody');
    tbody.replaceChildren();
    const compared = benchmarkRows.filter((row) => row.verified !== 'SINGLE');
    const verified = compared.filter((row) => row.verified === 'PASS').length;
    byId('table-status-badge').textContent = compared.length
      ? `${benchmarkRows.length} hasil · ${verified}/${compared.length} perbandingan cocok`
      : `${benchmarkRows.length} hasil · belum ada perbandingan dua algoritma`;
    btnExport.disabled = benchmarkRows.length === 0 || btnRun.disabled;

    if (!benchmarkRows.length) {
      const cell = appendCell(tbody.insertRow(), 'Jalankan benchmark untuk melihat hasil.', 'empty');
      cell.colSpan = 10;
    }

    for (const row of benchmarkRows) {
      const tr = tbody.insertRow();
      appendCell(tr, `${row.n} × ${row.n}`);
      appendCell(tr, SCENARIO_LABELS[row.scenario]);
      appendCell(tr, asNumber(row.paddedN));
      appendCell(tr, asNumber(row.iterMs, formatTime), 'iterative');
      appendCell(tr, asNumber(row.recMs, formatTime), 'recursive');
      appendCell(tr, row.ratio == null ? '—' : `${formatTime.format(row.ratio)}×`);
      appendCell(tr, asNumber(row.iterMuls));
      appendCell(tr, asNumber(row.recMuls));
      appendCell(tr, asNumber(row.recCalls));
      const status = document.createElement('span');
      status.className = 'verification';
      status.dataset.status = row.verified;
      status.textContent = { PASS: 'Cocok', ERR: 'Berbeda', SINGLE: 'Satu mode' }[row.verified];
      appendCell(tr, '').append(status);
    }
  }

  function drawChart(id, rows, iterKey, recKey, scaleFloor) {
    const svg = byId(id);
    const width = svg.clientWidth;
    if (!width) return;
    svg.setAttribute('viewBox', `0 0 ${width} 260`);
    if (!rows.length) {
      svg.innerHTML = `<text x="${width / 2}" y="133" text-anchor="middle" class="chart-empty">Belum ada hasil untuk skenario ini</text>`;
      return;
    }

    const left = 65, right = width - 23, top = 19, bottom = 214;
    const log = toggleLog.checked;
    const transform = (value) => log ? Math.log10(Math.max(value, scaleFloor)) : value;
    const values = rows.flatMap((row) => [row[iterKey], row[recKey]])
      .filter((value) => value != null).map(transform);
    const low = log ? Math.floor(Math.min(...values)) : 0;
    const high = log
      ? Math.max(low + 1, Math.ceil(Math.max(...values)))
      : Math.max(scaleFloor, Math.max(...values) * 1.08);
    const minN = rows[0].n;
    const maxN = rows.at(-1).n;
    const x = (n) => minN === maxN ? (left + right) / 2 : left + (right - left) * ((n - minN) / (maxN - minN));
    const y = (value) => bottom - (bottom - top) * ((value - low) / (high - low));
    const compact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });
    const tick = (value) => value >= 1000 ? compact.format(value) : formatTime.format(value);

    let markup = '';
    for (let i = 0; i <= 4; i++) {
      const value = low + (high - low) * i / 4;
      const py = y(value);
      markup += `<line x1="${left}" x2="${right}" y1="${py}" y2="${py}" class="chart-gridline" />`;
      markup += `<text x="${left - 8}" y="${py + 4}" text-anchor="end" class="chart-label">${tick(log ? 10 ** value : value)}</text>`;
    }
    const xTicks = new Set(Array.from({ length: 5 }, (_, i) => Math.round(minN + (maxN - minN) * i / 4)));
    for (const n of xTicks) {
      markup += `<text x="${x(n)}" y="231" text-anchor="middle" class="chart-label">${n}</text>`;
    }
    markup += `<text x="${(left + right) / 2}" y="251" text-anchor="middle" class="chart-label">Ukuran matriks (n)</text>`;

    function series(key, label, className, dash) {
      const points = rows.filter((row) => row[key] != null).map((row) => ({
        px: x(row.n), py: y(transform(row[key])), n: row.n, value: row[key],
      }));
      const line = points.map(({ px, py }) => `${px},${py}`).join(' ');
      const dots = points.map(({ px, py, n, value }) => (
        `<circle cx="${px}" cy="${py}" r="4" stroke-width="1.4"><title>${label} · n = ${n} · ${tick(value)}</title></circle>`
      )).join('');
      return `<g class="chart-series ${className}"><polyline points="${line}" fill="none" stroke-width="2.6" stroke-linejoin="round"${dash} />${dots}</g>`;
    }

    svg.innerHTML = markup
      + series(iterKey, 'Iteratif', 'iterative', '')
      + series(recKey, 'Strassen', 'recursive', ' stroke-dasharray="6 4"');
  }

  function renderCharts() {
    const scenario = scenarioSelect.value;
    const rows = benchmarkRows.filter((row) => row.scenario === scenario);
    const log = toggleLog.checked;
    byId('ops-scale-badge').textContent = log ? 'Skala log' : 'Skala linear';
    byId('chart-note').textContent = `${SCENARIO_LABELS[scenario]} · ${rows.length} ukuran${log ? ' · Nilai nol ditampilkan pada batas bawah log' : ''}`;
    drawChart('chart-runtime', rows, 'iterMs', 'recMs', 0.0001);
    drawChart('chart-ops', rows, 'iterMuls', 'recMuls', 1);
  }

  function makeCaseStudy(n) {
    const H = buildHeadToHeadMatrix(activeTeams, n, 'fifa');
    caseStudy = { n, H, H2: multiplyIterative(H, H, n, false).result };
  }

  function renderCaseStudy() {
    const { n, H, H2 } = caseStudy;
    const rankings = computeTransitiveRankings(activeTeams, H, H2, n);
    const rankingTbody = byId('ranking-tbody');
    const fixed = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    rankingTbody.replaceChildren();
    byId('ranking-info').textContent = `${n} klub dengan rating tertinggi · simulasi FIFA`;

    rankings.slice(0, 8).forEach((club, i) => {
      const tr = rankingTbody.insertRow();
      appendCell(tr, `${i + 1}. ${club.name}`);
      appendCell(tr, club.starPlayer);
      appendCell(tr, fixed.format(club.strength));
      appendCell(tr, fixed.format(club.directScore));
      appendCell(tr, fixed.format(club.transitiveScore));
      appendCell(tr, fixed.format(club.combinedScore), 'iterative');
    });

    const matrix = matrixMode === 'H' ? H : H2;
    byId('heatmap-title').textContent = matrixMode === 'H' ? 'Matriks langsung (H)' : 'Matriks transitif (H²)';
    const k = Math.min(n, 8);
    let max = 0;
    for (let r = 0; r < k; r++) {
      for (let c = 0; c < k; c++) {
        if (r !== c) max = Math.max(max, matrix[r * n + c]);
      }
    }

    const grid = document.createElement('div');
    grid.className = 'heatmap-grid';
    grid.style.setProperty('--cols', k + 1);
    function addBox(text, className, title = '') {
      const el = document.createElement('span');
      el.className = className;
      el.textContent = text;
      if (title) el.title = title;
      grid.append(el);
      return el;
    }
    const clubs = activeTeams.slice(0, k);
    addBox('', 'heatmap-label');
    clubs.forEach((club, i) => addBox(i + 1, 'heatmap-label', club.name));

    clubs.forEach((row, r) => {
      addBox(r + 1, 'heatmap-label', row.name);
      clubs.forEach((col, c) => {
        if (r === c) {
          addBox('—', 'heatmap-cell');
          return;
        }
        const value = matrix[r * n + c];
        const level = max ? Math.ceil(4 * value / max) : 0;
        const short = value >= 100 ? formatInt.format(value) : formatTime.format(Math.round(value * 10) / 10);
        addBox(short, 'heatmap-cell', `${row.name} → ${col.name} · ${fixed.format(value)}`).dataset.level = level;
      });
    });
    byId('heatmap-container').replaceChildren(grid);
  }

  function selectButton(buttons, active) {
    buttons.forEach((button) => button.setAttribute('aria-pressed', button === active));
  }

  function setN(value) {
    const parsed = Number.parseInt(value, 10);
    const n = Number.isNaN(parsed) ? 64 : Math.max(2, Math.min(1024, parsed));
    inputN.value = n;
    byId('btn-run-label').textContent = `Jalankan n = ${n}`;
    selectButton(presetButtons, presetButtons.find((button) => Number(button.dataset.n) === n));
    return n;
  }

  function setBusy(busy) {
    for (const control of [btnRun, btnMulti, btnReset, inputN, scenarioSelect, csvInput, btnUpload, ...algoButtons, ...presetButtons]) {
      control.disabled = busy;
    }
    btnExport.disabled = busy || benchmarkRows.length === 0;
  }

  function renderResults() {
    renderTable();
    renderCharts();
    renderCaseStudy();
  }

  async function runBenchmarks(sizes, showProgress = true) {
    const scenario = scenarioSelect.value;
    setBusy(true);
    progressWrap.hidden = !showProgress;
    let worker;
    try {
      worker = createBenchmarkWorker();
      for (const [i, n] of sizes.entries()) {
        progressFill.style.width = `${100 * i / sizes.length}%`;
        progressText.textContent = `Mengukur n = ${n} · ${i + 1}/${sizes.length}`;
        const { row, study } = await new Promise((resolve, reject) => {
          worker.onmessage = ({ data }) => resolve(data);
          worker.onerror = (error) => reject(new Error(error.message));
          worker.onmessageerror = () => reject(new Error('Hasil dari worker tidak terbaca.'));
          worker.postMessage({ n, scenario, teams: activeTeams, mode: algoMode, includeStudy: showProgress });
        });
        if (study) caseStudy = study;
        benchmarkRows = benchmarkRows.filter((old) => old.n !== n || old.scenario !== scenario);
        benchmarkRows.push(row);
        benchmarkRows.sort((a, b) => a.n - b.n);
        renderTable();
        renderCharts();
      }
      renderCaseStudy();
      progressFill.style.width = '100%';
      progressText.textContent = scenario === 'fifa' && sizes.at(-1) > activeTeams.length
        ? 'Selesai. Ukuran di atas jumlah klub memakai ulang rating untuk uji skala.'
        : `Selesai menguji ${sizes.length} ukuran matriks.`;
    } catch (error) {
      console.error(error);
      progressWrap.hidden = false;
      progressText.textContent = 'Pengujian gagal. Muat ulang halaman atau coba ukuran yang lebih kecil.';
    } finally {
      worker?.terminate();
      setBusy(false);
    }
  }

  function parseCSV(text) {
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (quoted) {
        if (char === '"' && text[i + 1] === '"') {
          field += '"';
          i++;
        } else if (char === '"') {
          quoted = false;
        } else {
          field += char;
        }
      } else if (char === '"' && field === '') {
        quoted = true;
      } else if (char === ',' || char === '\n') {
        row.push(field.replace(/\r$/, ''));
        field = '';
        if (char === '\n') {
          rows.push(row);
          row = [];
        }
      } else {
        field += char;
      }
    }
    if (quoted) throw new Error('Ada tanda kutip CSV yang belum ditutup.');
    if (field.length || row.length) rows.push([...row, field]);
    return rows.filter((cells) => cells.some((cell) => cell.trim()));
  }

  async function importCSV(event) {
    const [file] = event.target.files;
    if (!file) return;
    const status = byId('upload-status');
    status.hidden = false;
    status.dataset.error = 'false';
    status.textContent = 'Membaca CSV…';
    setBusy(true);
    try {
      const [headers, ...rows] = parseCSV((await file.text()).replace(/^\uFEFF/, ''));
      const column = (name) => headers?.findIndex((header) => header.trim() === name) ?? -1;
      const clubIndex = column('Club'), ratingIndex = column('Overall'), nameIndex = column('Name');
      if (clubIndex < 0 || ratingIndex < 0) throw new Error('CSV perlu kolom Club dan Overall.');
      const byClub = new Map();
      for (const cells of rows) {
        const name = cells[clubIndex]?.trim();
        const rating = Number.parseFloat(cells[ratingIndex]);
        if (!name || name.toLowerCase() === 'nan' || !Number.isFinite(rating)) continue;
        const club = byClub.get(name) || [];
        club.push({ rating, player: cells[nameIndex]?.trim() || '—' });
        byClub.set(name, club);
      }
      const clubs = [...byClub].filter(([, players]) => players.length >= 11).map(([name, players]) => {
        players.sort((a, b) => b.rating - a.rating);
        const strength = players.slice(0, 11).reduce((sum, player) => sum + player.rating, 0) / 11;
        return { name, strength: +strength.toFixed(2), starPlayer: players[0].player };
      }).sort((a, b) => b.strength - a.strength);
      if (clubs.length < 2) throw new Error('CSV perlu dua klub dengan minimal 11 pemain valid per klub.');
      activeTeams = clubs;
      benchmarkRows = [];
      progressWrap.hidden = true;
      byId('kpi-source').textContent = file.name;
      byId('kpi-players').textContent = formatInt.format(rows.length);
      byId('kpi-clubs').textContent = formatInt.format(clubs.length);
      status.textContent = 'Rating klub dari rata-rata Overall 11 pemain berperingkat tertinggi.';
      makeCaseStudy(Math.min(32, clubs.length));
      renderResults();
    } catch (error) {
      status.dataset.error = 'true';
      status.textContent = error.message;
    } finally {
      csvInput.value = '';
      setBusy(false);
    }
  }

  algoButtons.forEach((button) => button.addEventListener('click', () => {
    algoMode = button.dataset.algo;
    selectButton(algoButtons, button);
  }));
  presetButtons.forEach((button) => button.addEventListener('click', () => setN(button.dataset.n)));
  inputN.addEventListener('change', () => setN(inputN.value));
  inputN.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !btnRun.disabled) btnRun.click();
  });
  scenarioSelect.addEventListener('change', renderCharts);
  toggleLog.addEventListener('change', renderCharts);
  matrixButtons.forEach((button) => button.addEventListener('click', () => {
    matrixMode = button.dataset.matrix;
    selectButton(matrixButtons, button);
    renderCaseStudy();
  }));

  btnRun.addEventListener('click', () => runBenchmarks([setN(inputN.value)]));
  btnMulti.addEventListener('click', () => runBenchmarks(SUITE));
  btnReset.addEventListener('click', () => {
    benchmarkRows = [];
    progressWrap.hidden = true;
    renderResults();
  });
  btnExport.addEventListener('click', () => {
    if (!benchmarkRows.length) return;
    const header = 'n,scenario,padded_n,iter_ms,rec_ms,ratio_rec_iter,iter_muls,rec_muls,rec_calls,verified';
    const lines = benchmarkRows.map((row) => [
      row.n, row.scenario, row.paddedN, row.iterMs, row.recMs, row.ratio, row.iterMuls, row.recMuls, row.recCalls, row.verified,
    ].join(','));
    const csv = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(csv);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'benchmark_aka_fifa.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  btnUpload.addEventListener('click', () => csvInput.click());
  csvInput.addEventListener('change', importCSV);

  function updateNavigation() {
    const target = location.hash || '#benchmark';
    for (const link of navLinks) {
      if (link.hash === target) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  window.addEventListener('hashchange', updateNavigation);
  updateNavigation();

  const metadata = window.FIFA_TEAMS_META;
  byId('kpi-players').textContent = formatInt.format(metadata.totalRows);
  byId('kpi-clubs').textContent = formatInt.format(activeTeams.length);
  makeCaseStudy(32);
  renderResults();
  runBenchmarks([8, 16, 32, 64, 128], false);
  const chartObserver = new ResizeObserver(renderCharts);
  document.querySelectorAll('.chart-area').forEach((area) => chartObserver.observe(area));
})();
