import fs from 'node:fs';

const data = JSON.parse(fs.readFileSync('results/benchmark_results.json', 'utf8'));
const dataset = JSON.parse(fs.readFileSync('results/dataset_summary.json', 'utf8'));
const output = 'laporan/Laporan_Tubes_AKA_IF-49-09';
const fifa = data.scenarios.fifa;
const dense = data.scenarios.worst;
const zero = data.scenarios.best;
const at = (rows, n) => rows.find((row) => row.n === n);
const int = (value) => value.toLocaleString('id-ID');
const decimal = (value, places = 2) => value.toLocaleString('id-ID', {
  minimumFractionDigits: places,
  maximumFractionDigits: places,
});
const ms = (value) => decimal(value, value < 1 ? 4 : 2);
const f754 = at(fifa, dataset.eligibleClubsMin11Players);
const w1024 = at(dense, 1024);
const b1024 = at(zero, 1024);
const mulI = w1024.iterative.ops.multiplications;
const mulS = w1024.recursive.ops.multiplications;
const savings = decimal((1 - mulS / mulI) * 100, 1);
const ratioTrend = [256, 512, 1024].map((n) => `${decimal(at(dense, n).recToIterRatio)}×`).join(' → ');
const machine = data.machine;
const machineNote = machine
  ? ` Perangkat: ${machine.cpu}, ${decimal(machine.ramGiB)} GiB RAM, ${machine.platform} ${machine.release}.`
  : '';
const preferred = f754.iterative.medianMs <= f754.recursive.medianMs ? 'iteratif' : 'Strassen';
const members = ['Farrel Adi Irfani', 'Robby Hidayat', 'Fauzan Yusuf Habibie'];
const title = 'Perkalian Matriks Iteratif dan Rekursif Strassen untuk Menghitung Keunggulan Transitif Antarklub FIFA 23';
const kaggle = 'https://www.kaggle.com/datasets/bryanb/fifa-player-stats-database';

function chart(file) {
  return fs.readFileSync(`results/charts/${file}.svg`, 'utf8').replace(/^<\?xml[^>]*\?>\s*/, '');
}

const rows = data.inputSizes.map((n) => {
  const measured = [fifa, dense, zero].flatMap((scenario) => {
    const row = at(scenario, n);
    return [row.iterative.medianMs, row.recursive.medianMs].map((value) => `<td>${ms(value)}</td>`);
  }).join('');
  return `<tr><th scope="row">${n}</th><td>${at(fifa, n).paddedN}</td>${measured}</tr>`;
}).join('\n');

const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <title>${title}</title>
  <style>
    @page { size: A4; margin: 18mm 20mm; @bottom-center { content: counter(page); font: 10pt "Times New Roman"; } }
    * { box-sizing: border-box; }
    body { max-width: 170mm; margin: 16px auto; padding: 0 12px; color: #161616; font: 11pt/1.34 "Times New Roman", serif; }
    @media print { body { margin: 0; padding: 0; } .page + .page { break-before: page; } }
    @media screen { .page + .page { border-top: 1px solid #bbb; padding-top: 18px; margin-top: 24px; } }
    h1 { font-size: 20pt; margin: 7px 0 11px; line-height: 1.16; }
    h2 { font-size: 14pt; margin: 13px 0 6px; line-height: 1.2; }
    h3 { font-size: 11.5pt; margin: 10px 0 3px; }
    p { margin: 0 0 7px; }
    header { text-align: center; padding: 9px 0 14px; border-bottom: 1px solid #999; }
    header p { margin-bottom: 5px; }
    .formula { text-align: center; margin-block: 8px; font-size: 11.5pt; }
    table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; }
    th, td { border: 1px solid #aaa; padding: 3px 6px; text-align: right; }
    th { font-weight: bold; }
    .example { width: auto; margin: 8px auto; min-width: 52%; }
    .example th, .example td, .bench th { text-align: center; }
    .bench { font-size: 9.5pt; margin: 7px 0 9px; }
    .bench th, .bench td { padding-block: 2px; }
    figure { margin: 6px 0 8px; text-align: center; break-inside: avoid; }
    figure svg { display: block; width: 100%; height: auto; }
    figcaption { margin-top: 2px; font-size: 10pt; }
    pre { font: 9.5pt/1.26 Consolas, monospace; white-space: pre-wrap; margin: 6px 0 8px; padding-left: 9px; border-left: 1px solid #999; }
    ol { padding-left: 19px; margin: 4px 0 0; }
    a { color: inherit; overflow-wrap: anywhere; }
  </style>
</head>
<body>
  <section class="page">
    <header>
      <p><strong>Laporan Tugas Besar Analisis Kompleksitas Algoritma</strong></p>
      <h1>${title}</h1>
      <p>${members.join(' · ')}</p>
      <p>IF-49-09 · YRM · Semester Ganjil 2026/2027</p>
      <p>Universitas Telkom</p>
    </header>

    <h2>1. Studi kasus</h2>
    <p>Tujuan tugas ini adalah membandingkan algoritma iteratif dan rekursif untuk menghitung keunggulan dua langkah antarklub. Berkas FIFA 23 berisi ${int(dataset.totalRows)} baris data pemain. Setelah pengelompokan, ${int(dataset.eligibleClubsMin11Players)} klub memiliki sekurangnya 11 pemain dengan rating yang dapat dipakai.</p>
    <p>Dataset memuat rating pemain. Matriks <em>head-to-head</em> dalam studi ini merupakan simulasi berbasis rating. Sebagai indeks kekuatan klub <em>S</em>, kami menggunakan 55% rata-rata <em>Overall</em> dari 11 pemain dengan <em>Overall</em> tertinggi, 20% rata-rata <em>Overall</em> seluruh skuad, 15% rata-rata <em>Potential</em> dari 11 pemain tersebut, dan 10% rata-rata <em>Special</em> mereka setelah dinormalisasi dengan faktor 100/2400.</p>
    <p>Untuk klub berbeda <em>i</em> dan <em>j</em>, <em>H</em><sub>ij</sub> bernilai 1 jika <em>S</em><sub>i</sub> − <em>S</em><sub>j</sub> melebihi 0,5, bernilai 0,5 jika selisih ada di interval [−0,5, 0,5], dan bernilai 0 jika lebih kecil dari −0,5. Diagonal <em>H</em> diisi nol.</p>
    <p class="formula"><em>H</em>²<sub>ij</sub> = Σ<sub>k</sub> <em>H</em><sub>ik</sub> × <em>H</em><sub>kj</sub></p>
    <p>Jika A unggul atas B, B unggul atas C, dan A juga unggul langsung atas C, matriks <em>H</em> berikut menghasilkan <em>H</em>²<sub>AC</sub> = 0×1 + 1×1 + 1×0 = 1. Satu jalur melalui B menyumbang nilai tersebut.</p>
    <table class="example">
      <thead><tr><th scope="col">H</th><th scope="col">A</th><th scope="col">B</th><th scope="col">C</th></tr></thead>
      <tbody>
        <tr><th scope="row">A</th><td>0</td><td>1</td><td>1</td></tr>
        <tr><th scope="row">B</th><td>0</td><td>0</td><td>1</td></tr>
        <tr><th scope="row">C</th><td>0</td><td>0</td><td>0</td></tr>
      </tbody>
    </table>
    <p>Aplikasi menjumlahkan nilai per baris di luar diagonal untuk skor langsung dan transitif. Skor gabungan adalah skor langsung ditambah setengah rata-rata skor transitif terhadap <em>n</em> − 1 klub lain. Pada contoh 32 klub dari dataset, Manchester City dan FC Bayern München berbagi skor gabungan tertinggi, yaitu ${decimal(data.caseStudy.top32RankingsTop15[0].combinedScore)}.</p>
  </section>

  <section class="page">
    <h2>2. Algoritma dan kompleksitas</h2>
    <h3>2.1 Algoritma iteratif</h3>
    <p>Metode ini dijadikan pembanding karena perkalian matriks dapat dihitung langsung dengan tiga loop. Urutan <em>i-k-j</em> membaca baris matriks kedua berurutan dalam memori. Ketika <em>A</em><sub>ik</sub> nol, seluruh loop <em>j</em> dapat dilewati.</p>
    <pre>C ← matriks nol n × n
untuk i = 0 sampai n − 1
  untuk k = 0 sampai n − 1
    jika A[i,k] ≠ 0
      untuk j = 0 sampai n − 1
        C[i,j] ← C[i,j] + A[i,k] × B[k,j]
kembalikan C</pre>
    <p>Jika <em>u</em> adalah jumlah entri tak nol pada <em>A</em>, operasi perkalian berjumlah <em>n</em> × <em>u</em> dan waktu total Θ(<em>n</em>² + <em>nu</em>). Pada matriks padat dengan diagonal nol, <em>u</em> = <em>n</em>(<em>n</em> − 1), sehingga jumlah perkalian <em>n</em>³ − <em>n</em>² dan waktu Θ(<em>n</em>³). Pada matriks nol, waktu Θ(<em>n</em>²) berasal dari pemeriksaan entri dan pembuatan hasil.</p>

    <h3>2.2 Algoritma rekursif Strassen</h3>
    <p>Strassen dipilih karena setiap pembagian memakai tujuh perkalian submatriks. Matriks ditambah baris dan kolom nol hingga dimensi <em>m</em>, pangkat dua terkecil yang ≥ <em>n</em>. Setelah penggabungan, hasil dipotong kembali ke <em>n</em> × <em>n</em>. Program menghentikan rekursi untuk blok nol dan memakai loop biasa pada <em>m</em> ≤ ${data.strassenCutoff}.</p>
    <pre>Jika A atau B nol, kembalikan matriks nol.
Jika m ≤ ${data.strassenCutoff}, kembalikan hasil perkalian dengan loop.
Bagi A dan B masing-masing menjadi empat blok.
P1 ← Strassen(A11 + A22, B11 + B22)
P2 ← Strassen(A21 + A22, B11)
P3 ← Strassen(A11, B12 − B22)
P4 ← Strassen(A22, B21 − B11)
P5 ← Strassen(A11 + A12, B22)
P6 ← Strassen(A21 − A11, B11 + B12)
P7 ← Strassen(A12 − A22, B21 + B22)
Kembalikan blok hasil berikut.
C11 = P1 + P4 − P5 + P7,  C12 = P3 + P5
C21 = P2 + P4,            C22 = P1 − P2 + P3 + P6</pre>
    <p>Tanpa pemangkasan, waktu mengikuti <em>T</em>(<em>m</em>) = 7<em>T</em>(<em>m</em>/2) + Θ(<em>m</em>²) dengan basis berukuran tetap. Dengan transformasi <em>m</em> = 2<sup><em>k</em></sup>, level <em>j</em> menelan biaya Θ(4<sup><em>k</em></sup>(7/4)<sup><em>j</em></sup>). Deret geometris naik hingga orde 7<sup><em>k</em></sup>. Karena <em>n</em> ≤ <em>m</em> &lt; 2<em>n</em>, waktu kasus terburuk Θ(<em>n</em><sup>log₂ 7</sup>) ≈ Θ(<em>n</em><sup>2,807</sup>). Pada matriks nol, pemindaian dan pembuatan hasil memerlukan Θ(<em>n</em>²).</p>
    <p>Kedua metode mengalokasikan hasil berukuran Θ(<em>n</em>²). Strassen juga menyimpan blok sementara yang mengecil secara geometris dan memakai tumpukan rekursi O(log <em>n</em>).</p>
  </section>

  <section class="page">
    <h2>3. Pengujian empiris</h2>
    <p>Waktu diukur dengan <code>performance.now()</code> pada Node.js ${data.nodeVersion}.${machineNote} Setiap algoritma diukur 3–15 kali setelah satu pemanasan. Median untuk jumlah sampel genap adalah rata-rata dua nilai tengah. Pembuatan input dan penghitungan operasi dilakukan di luar timer. Selisih tiap entri berada di bawah 10<sup>−8</sup> pada 24 uji silang.</p>
    <p>Pengujian memakai simulasi FIFA, matriks padat berbobot logistik, dan matriks nol. Operasi Strassen pada matriks padat masih dapat menghasilkan blok nol. Ukuran yang melampaui ${int(dataset.eligibleClubsMin11Players)} memakai ulang kekuatan klub untuk menguji skala.</p>
    <figure>${chart('chart1_running_time_fifa')}<figcaption>Gambar 1. Perbandingan waktu pada simulasi FIFA.</figcaption></figure>
    <figure>${chart('chart2_worst_vs_best_log')}<figcaption>Gambar 2. Perbandingan waktu antara input padat dan nol.</figcaption></figure>
  </section>

  <section class="page">
    <h2>4. Analisis hasil</h2>
    <p>Tabel menunjukkan waktu dalam milidetik. <em>m</em> adalah dimensi setelah <em>padding</em> pada Strassen. I adalah iteratif dan S adalah Strassen.</p>
    <table class="bench">
      <thead>
        <tr><th rowspan="2" scope="col">n</th><th rowspan="2" scope="col">m</th><th colspan="2" scope="colgroup">Simulasi FIFA</th><th colspan="2" scope="colgroup">Matriks padat</th><th colspan="2" scope="colgroup">Matriks nol</th></tr>
        <tr><th scope="col">I</th><th scope="col">S</th><th scope="col">I</th><th scope="col">S</th><th scope="col">I</th><th scope="col">S</th></tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <p>Pada simulasi ${f754.n} klub, iteratif memerlukan ${ms(f754.iterative.medianMs)} ms, sedangkan Strassen memerlukan ${ms(f754.recursive.medianMs)} ms. Strassen memperbesar matriks ke ${f754.paddedN} × ${f754.paddedN}, sementara iteratif langsung memakai ukuran masukan.</p>
    <p>Pada matriks padat berukuran 1024, Strassen melakukan ${int(mulS)} perkalian dibanding ${int(mulI)} pada iteratif, berkurang ${savings}%. Meski demikian, iteratif selesai dalam ${ms(w1024.iterative.medianMs)} ms dan Strassen dalam ${ms(w1024.recursive.medianMs)} ms. Penjumlahan, penyalinan, dan alokasi blok menambah biaya Strassen. Untuk <em>n</em> = 256, 512, dan 1024, rasio waktu Strassen terhadap iteratif adalah ${ratioTrend}. Ukuran setelah 1024 belum diuji.</p>
    <p>Pada matriks nol berukuran 1024, kedua metode melakukan nol perkalian. Waktunya ${ms(b1024.iterative.medianMs)} ms untuk iteratif dan ${ms(b1024.recursive.medianMs)} ms untuk Strassen. Untuk studi kasus 754 klub, ${preferred} memiliki median waktu terendah pada pengukuran ini. Strassen memiliki orde waktu kasus terburuk yang lebih rendah.</p>

    <h2>5. Referensi</h2>
    <ol>
      <li>Bryan B. <em>FIFA Player Stats Database</em>. Kaggle. <a href="${kaggle}">${kaggle}</a>.</li>
      <li>Levitin, A. (2011). <em>Introduction to the Design and Analysis of Algorithms</em>. Edisi ke-3. Pearson.</li>
      <li>Strassen, V. (1969). Gaussian elimination is not optimal. <em>Numerische Mathematik</em>, 13, 354–356.</li>
    </ol>
  </section>
</body>
</html>`;

const md = `# ${title}

Tugas Besar Analisis Kompleksitas Algoritma · IF-49-09 · YRM  
${members.join(' · ')}

## Studi kasus

Rating pemain FIFA 23 digunakan untuk menyimulasikan matriks head-to-head H. Matriks H² menjumlahkan produk keunggulan melalui satu klub perantara. Dataset berisi ${int(dataset.totalRows)} baris pemain dan ${int(dataset.eligibleClubsMin11Players)} klub dengan minimal 11 pemain.

## Algoritma

- Iteratif dengan loop i-k-j melewati pengali nol. Waktunya Θ(n²) untuk matriks nol dan Θ(n³) untuk matriks padat.
- Strassen membagi perkalian menjadi tujuh submasalah. Waktunya Θ(n²) untuk matriks nol dan Θ(n^(log₂ 7)) untuk kasus terburuk.

## Hasil

Pada ${f754.n} klub, iteratif memerlukan ${ms(f754.iterative.medianMs)} ms dan Strassen ${ms(f754.recursive.medianMs)} ms. Pada matriks padat n = 1024, Strassen mengurangi jumlah perkalian ${savings}%. Median waktu untuk iteratif dan Strassen masing-masing ${ms(w1024.iterative.medianMs)} ms dan ${ms(w1024.recursive.medianMs)} ms.

![Grafik simulasi FIFA](../results/charts/chart1_running_time_fifa.svg)

![Grafik matriks padat dan nol](../results/charts/chart2_worst_vs_best_log.svg)

Penurunan matematis, tabel untuk 15 ukuran, dan referensi tersedia di [laporan lengkap](Laporan_Tubes_AKA_IF-49-09.html).
`;

fs.mkdirSync('laporan', { recursive: true });
fs.writeFileSync(`${output}.html`, html);
fs.writeFileSync(`${output}.md`, md);
console.log(`Dibuat ${output}.html dan .md`);
