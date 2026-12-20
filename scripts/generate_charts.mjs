import fs from 'fs';

const data = JSON.parse(fs.readFileSync('results/benchmark_results.json', 'utf8'));
fs.mkdirSync('results/charts', { recursive: true });

function fmtVal(v) {
  if (v >= 1e9) return (v / 1e9).toFixed(1) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(0) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(0) + 'K';
  if (v >= 10) return v.toFixed(0);
  if (v >= 1) return v.toFixed(1);
  if (v >= 0.01) return v.toFixed(2);
  return v.toFixed(4);
}

function escapeXmlText(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function makeLineChart({
  title,
  subtitle,
  xLabel,
  yLabel,
  series, // [{ name, color, dashed?, points: [{x, y}] }]
  logY = false,
  width = 760,
  height = 420,
}) {
  const pad = { top: 68, right: 32, bottom: 72, left: 78 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allX = series.flatMap((s) => s.points.map((p) => p.x));
  const allY = series.flatMap((s) => s.points.map((p) => p.y));
  const minX = 0;
  const maxX = Math.max(...allX);

  const tx = (v) => (logY ? Math.log10(Math.max(v, 1e-4)) : v);
  const rawMinY = logY ? Math.min(...allY.map((v) => Math.max(v, 1e-4))) : 0;
  const rawMaxY = Math.max(...allY, logY ? 1 : 0.01);

  const minTY = logY ? Math.floor(Math.log10(rawMinY)) : 0;
  const maxTY = logY ? Math.ceil(Math.log10(rawMaxY)) : rawMaxY * 1.1;
  const spanTY = Math.max(maxTY - minTY, 1e-6);

  const xPx = (x) => pad.left + ((x - minX) / (maxX - minX)) * plotW;
  const yPx = (y) => pad.top + plotH - ((tx(y) - minTY) / spanTY) * plotH;

  let grid = '';
  const yTicks = logY ? maxTY - minTY : 5;
  for (let i = 0; i <= yTicks; i++) {
    const tVal = minTY + (i / yTicks) * spanTY;
    const val = logY ? Math.pow(10, tVal) : tVal;
    const py = pad.top + plotH - (i / yTicks) * plotH;
    grid += `<line x1="${pad.left}" y1="${py.toFixed(1)}" x2="${width - pad.right}" y2="${py.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`;
    const lbl = logY ? (val >= 1 ? fmtVal(val) : val.toString()) : fmtVal(val);
    grid += `<text x="${pad.left - 10}" y="${(py + 4).toFixed(1)}" text-anchor="end" fill="#475569" font-size="11" font-family="Segoe UI, Arial, sans-serif">${lbl}</text>`;
  }

  const xTickVals = [0, 128, 256, 384, 512, 640, 754, 896, 1024].filter((v) => v <= maxX);
  for (const xv of xTickVals) {
    const px = xPx(xv);
    grid += `<line x1="${px.toFixed(1)}" y1="${pad.top}" x2="${px.toFixed(1)}" y2="${pad.top + plotH}" stroke="#f1f5f9" stroke-width="1"/>`;
    grid += `<text x="${px.toFixed(1)}" y="${pad.top + plotH + 18}" text-anchor="middle" fill="#475569" font-size="11" font-family="Segoe UI, Arial, sans-serif">${xv}</text>`;
  }

  let linesSvg = '';
  series.forEach((s) => {
    const pts = s.points.map((p) => `${xPx(p.x).toFixed(1)},${yPx(p.y).toFixed(1)}`).join(' ');
    linesSvg += `<polyline fill="none" stroke="${s.color}" stroke-width="2.6" ${s.dashed ? 'stroke-dasharray="6,4"' : ''} points="${pts}"/>`;
    s.points.forEach((p) => {
      linesSvg += `<circle cx="${xPx(p.x).toFixed(1)}" cy="${yPx(p.y).toFixed(1)}" r="3.8" fill="${s.color}" stroke="#ffffff" stroke-width="1.3"/>`;
    });
  });

  // Legend
  let legendSvg = '';
  let lx = pad.left;
  const ly = height - 16;
  series.forEach((s) => {
    legendSvg += `<line x1="${lx}" y1="${ly - 4}" x2="${lx + 20}" y2="${ly - 4}" stroke="${s.color}" stroke-width="3" ${s.dashed ? 'stroke-dasharray="5,3"' : ''}/>`;
    legendSvg += `<circle cx="${lx + 10}" cy="${ly - 4}" r="3.5" fill="${s.color}"/>`;
    legendSvg += `<text x="${lx + 26}" y="${ly}" fill="#1e293b" font-size="11.5" font-weight="600" font-family="Segoe UI, Arial, sans-serif">${escapeXmlText(s.name)}</text>`;
    lx += s.name.length * 6.5 + 48;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#ffffff" rx="8"/>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" fill="none" stroke="#cbd5e1" rx="8"/>
  <text x="${width / 2}" y="26" text-anchor="middle" fill="#0f172a" font-size="15.5" font-weight="700" font-family="Segoe UI, Arial, sans-serif">${escapeXmlText(title)}</text>
  <text x="${width / 2}" y="46" text-anchor="middle" fill="#64748b" font-size="11.5" font-family="Segoe UI, Arial, sans-serif">${escapeXmlText(subtitle)}</text>
  ${grid}
  <line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${pad.top + plotH}" stroke="#334155" stroke-width="1.5"/>
  <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${width - pad.right}" y2="${pad.top + plotH}" stroke="#334155" stroke-width="1.5"/>
  ${linesSvg}
  <text x="${pad.left + plotW / 2}" y="${pad.top + plotH + 38}" text-anchor="middle" fill="#334155" font-size="12" font-weight="600" font-family="Segoe UI, Arial, sans-serif">${escapeXmlText(xLabel)}</text>
  <text x="20" y="${pad.top + plotH / 2}" text-anchor="middle" fill="#334155" font-size="12" font-weight="600" font-family="Segoe UI, Arial, sans-serif" transform="rotate(-90 20 ${pad.top + plotH / 2})">${escapeXmlText(yLabel)}</text>
  ${legendSvg}
</svg>`;
}

const fifa = data.scenarios.fifa;
const chart1 = makeLineChart({
  title: 'Waktu eksekusi pada simulasi FIFA 23',
  subtitle: 'Matriks head-to-head berbasis rating pemain',
  xLabel: 'Ukuran Input (n × n)',
  yLabel: 'Median Running Time (ms)',
  series: [
    { name: 'Iteratif', color: '#006849', points: fifa.map((d) => ({ x: d.n, y: d.iterative.medianMs })) },
    { name: 'Strassen', color: '#6940c9', dashed: true, points: fifa.map((d) => ({ x: d.n, y: d.recursive.medianMs })) },
  ],
});
fs.writeFileSync('results/charts/chart1_running_time_fifa.svg', chart1, 'utf8');

const worst = data.scenarios.worst;
const best = data.scenarios.best;
const chart2 = makeLineChart({
  title: 'Waktu eksekusi pada matriks padat dan nol',
  subtitle: 'Skala logaritmik dengan batas bawah 0,0005 ms',
  xLabel: 'Ukuran Input (n × n)',
  yLabel: 'Median Running Time (ms, Skala Log₁₀)',
  logY: true,
  series: [
    { name: 'Iteratif · padat', color: '#006849', points: worst.map((d) => ({ x: d.n, y: Math.max(d.iterative.medianMs, 0.0005) })) },
    { name: 'Strassen · padat', color: '#6940c9', points: worst.map((d) => ({ x: d.n, y: Math.max(d.recursive.medianMs, 0.0005) })) },
    { name: 'Iteratif · nol', color: '#006849', dashed: true, points: best.map((d) => ({ x: d.n, y: Math.max(d.iterative.medianMs, 0.0005) })) },
    { name: 'Strassen · nol', color: '#6940c9', dashed: true, points: best.map((d) => ({ x: d.n, y: Math.max(d.recursive.medianMs, 0.0005) })) },
  ],
});
fs.writeFileSync('results/charts/chart2_worst_vs_best_log.svg', chart2, 'utf8');

const chart3 = makeLineChart({
  title: 'Jumlah perkalian pada matriks padat',
  subtitle: 'Pada n = 1024, Strassen menghemat 55,1% perkalian (481,7 Juta vs 1,07 Miliar)',
  xLabel: 'Ukuran Input (n × n)',
  yLabel: 'Jumlah Operasi Perkalian Dasar',
  series: [
    { name: 'Iteratif — Θ(n³)', color: '#0284c7', points: worst.map((d) => ({ x: d.n, y: d.iterative.ops.multiplications })) },
    { name: 'Rekursif Strassen — Θ(n^2.807)', color: '#db2777', points: worst.map((d) => ({ x: d.n, y: d.recursive.ops.multiplications })) },
  ],
});
fs.writeFileSync('results/charts/chart3_multiplications_worst.svg', chart3, 'utf8');

const pow2 = worst.filter((d) => d.n >= 32 && d.n === d.paddedN);
const nonPow2 = worst.filter((d) => d.n >= 32 && d.n !== d.paddedN);
const chart4 = makeLineChart({
  title: 'Analisis Rasio Waktu (Strassen / Iteratif) — Pengaruh Padding',
  subtitle: 'Matriks padat. Rasio di atas 1 berarti Strassen lebih lambat.',
  xLabel: 'Ukuran Input (n)',
  yLabel: 'Rasio Running Time (Strassen / Iteratif)',
  series: [
    { name: 'Ukuran Pangkat-2 (32..1024, Tanpa Padding)', color: '#059669', points: pow2.map((d) => ({ x: d.n, y: d.recToIterRatio })) },
    { name: 'Ukuran Non-Pangkat-2 (50..754, Dengan Padding)', color: '#dc2626', dashed: true, points: nonPow2.map((d) => ({ x: d.n, y: d.recToIterRatio })) },
  ],
});
fs.writeFileSync('results/charts/chart4_ratio_crossover.svg', chart4, 'utf8');

console.log('Empat grafik SVG disimpan di results/charts/.');
