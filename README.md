# FIFA Matrix Lab

Tugas Besar Analisis Kompleksitas Algoritma, kelas IF-49-09 DENGAN KODE DOSEN YRM. Kami membandingkan perkalian matriks iteratif dan Strassen untuk menghitung keunggulan dua langkah antarklub FIFA 23.

NAMA DAN NIM ANGGOTA :
Farrel Adi Irfani || 103012500200
Robby Hidayat || 1030125106
Fauzan Yusuf Habibie || 103012500302

![Pengaturan benchmark, grafik waktu, dan tabel hasil](results/app_screenshot.png)

## Bagaimana matriks dibentuk

[FIFA Player Stats Database](https://www.kaggle.com/datasets/bryanb/fifa-player-stats-database) berisi 17.660 baris rating pemain. Ada 754 klub yang memenuhi syarat minimal 11 pemain. Kami memakai angka 11 agar setiap klub memiliki cukup pemain untuk membentuk satu kesebelasan. Indeks kekuatan bawaan menggabungkan rata-rata Overall 11 pemain berating tertinggi (55%), Overall seluruh skuad (20%), Potential 11 pemain tadi (15%), dan Special mereka setelah normalisasi (10%). Impor CSV memakai rata-rata Overall 11 pemain teratas.

Untuk klub berbeda, H memberi bobot 1 jika selisih kekuatan klub di baris terhadap klub di kolom melebihi 0,5, bobot 0,5 jika selisih berada di rentang ±0,5, dan 0 jika lebih rendah dari −0,5. Diagonalnya nol. Ambang 0,5 adalah pilihan model untuk mengelompokkan rating yang berdekatan. Ambang dan bobot indeks belum dikalibrasi dengan hasil laga.

Ketika H dikalikan dengan H, setiap klub perantara B menyumbang H[A,B] × H[B,C] pada skor H²[A,C]. Skor itu menjumlahkan jalur dua langkah berdasarkan rating, sehingga peringkatnya dipengaruhi indeks awal. Data pertandingan dengan lawan dan skor aktual diperlukan untuk mengukur keunggulan historis.

## Algoritma dan pengujian

| Metode | Matriks nol | Kasus terburuk teoretis |
| --- | --- | --- |
| Iteratif dengan loop `i-k-j` | Θ(n²), memeriksa entri dan melewati loop terdalam | Θ(n³) |
| Strassen | Θ(n²), memeriksa blok dan mengembalikan matriks nol | Θ(n^log₂7), sekitar Θ(n^2,807) |

Simulasi FIFA menguji model di atas. Matriks padat memakai bobot logistik yang positif di luar diagonal. Input padat memberi beban tinggi, meskipun operasi Strassen masih dapat menghasilkan blok antara yang nol. Matriks nol memperlihatkan kondisi kerja minimum. Saat n melebihi 754, rating diulang untuk menguji skala. Klub yang diulang tidak menambah cakupan studi kasus.

Strassen membagi ukuran sampai pangkat dua dan memakai loop biasa pada blok 16 × 16 atau lebih kecil untuk membatasi biaya pembagian blok kecil. Nilai 16 dipakai sebagai parameter tetap dalam eksperimen ini. Eksperimen belum mencari cutoff terbaik.

Pada simulasi 754 klub, iteratif selesai sekitar 238 ms dan Strassen 974 ms. Strassen menambah padding hingga 1.024. Untuk matriks padat n = 1.024, Strassen mengurangi jumlah perkalian sekitar 55,1%, sementara alokasi, penyalinan, dan operasi blok turut memengaruhi waktu total. [CSV hasil](results/benchmark_table.csv) · [Grafik](results/charts/)

Hasil yang disertakan diukur dengan Node.js 24.22.0 pada Windows build 26200, Intel Core i7-13650HX, dan RAM terdeteksi 11,71 GiB. Versi runtime serta konfigurasi perangkat tercatat di [hasil JSON](results/benchmark_results.json). Implementasi bersama untuk browser dan Node.js ada di [app/algorithms.js](app/algorithms.js). Hasil `npm test` mencakup perkalian dua matriks berbeda, angka negatif dan pecahan, matriks identitas, batas cutoff, dan verifikasi untuk tiga skenario.
