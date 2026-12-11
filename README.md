![CI](https://github.com/Gading31/ci-krs-231011401651/actions/workflows/ci.yml/badge.svg)

# Praktik Pertemuan 14: Continuous Testing dan CI/CD Aplikasi KRS

API sederhana untuk latihan integration, regression, smoke, dan API testing (pertemuan 10),
ditambah halaman web KRS untuk latihan otomasi UI dengan Playwright (pertemuan 11).
Server memakai modul bawaan Node.js (tanpa Express), jadi cukup Node.js 18 ke atas.

## Menjalankan

    npm install
    npm start                 # API di http://localhost:3000

Buka http://localhost:3000 di browser untuk melihat daftar endpoint dan data awal.
Halaman web KRS ada di http://localhost:3000/app.

Jika port 3000 sudah dipakai aplikasi lain:

    $env:PORT=3001; npm start      # Windows PowerShell
    set PORT=3001 && npm start     # Windows CMD
    PORT=3001 npm start            # macOS / Linux

lalu ubah variabel baseUrl di Postman menjadi http://localhost:3001.

## Endpoint

| Method | Path                  | Keterangan                                  |
|--------|-----------------------|---------------------------------------------|
| GET    | /                     | Daftar endpoint dan data awal               |
| GET    | /app                  | Halaman web KRS                             |
| GET    | /mahasiswa            | Daftar mahasiswa                            |
| GET    | /mata-kuliah          | Daftar mata kuliah beserta SKS              |
| GET    | /rekap                | Rekap peminat MK dari 50.000 mahasiswa      |
| GET    | /health               | Cek layanan hidup (smoke test)              |
| GET    | /krs/:nim             | Daftar mata kuliah dan total SKS            |
| POST   | /krs                  | Body {"nim","kodeMk"}; maksimal 24 SKS      |
| DELETE | /krs/:nim/:kodeMk     | Hapus mata kuliah dari KRS                  |
| POST   | /reset                | Kembalikan data ke kondisi awal (latihan)   |

Data awal: NIM 221011400001 (Andi, 0 SKS) dan 221011400002 (Siti, 21 SKS).

## Pengujian

    npm test                  # semua test Jest (integrasi + API)
    npm run test:integrasi    # bottom-up (service+repo) dan top-down (HTTP+stub)
    npm run test:api          # API test seluruh lapisan

Postman: impor postman/krs-api.postman_collection.json, jalankan server, lalu
Run collection. Atau lewat terminal (server harus berjalan di terminal lain):

    npm run smoke             # hanya folder "1. Smoke test"
    npm run regression        # seluruh koleksi

## Otomasi UI dengan Playwright (pertemuan 11)

Sekali saja setelah npm install, unduh browser Chromium untuk Playwright (sekitar 150 MB):

    npx playwright install chromium

Menjalankan skrip UAT (Playwright menyalakan server sendiri bila belum berjalan):

    npm run test:e2e          # 5 skenario UAT, tanpa jendela browser
    npm run test:e2e:headed   # sama, tetapi browser terlihat
    npm run test:e2e:ui       # mode UI: pilih test, lihat tiap langkah
    npm run laporan           # buka laporan HTML hasil terakhir
    npm run codegen           # rekam klik di browser menjadi kode test

File penting:

- e2e/krs-uat.spec.js  : skrip UAT-01 sampai UAT-05
- e2e/pages/KrsPage.js : Page Object halaman KRS (semua locator di satu tempat)
- playwright.config.js : baseURL, server otomatis, trace dan screenshot saat gagal

## Pertemuan 12 — Performance, Security, Recovery, Debugging

Tools tambahan: k6 (https://grafana.com/docs/k6/latest/set-up/install-k6/),
OWASP ZAP (https://www.zaproxy.org/download/) atau Docker.

Performance test (server berjalan di terminal lain):

    npm run perf:smoke        # 30 detik, cek skrip
    npm run perf:load         # beban normal: 50 mahasiswa + 10 staf BAAK, ±2 menit
    npm run perf:stress       # naik sampai 600 mahasiswa
    npm run perf:spike        # lonjakan mendadak 500 mahasiswa
    npm run profil:rekap      # ukur waktu fungsi rekapPeminat
    node --cpu-prof perf/profil-rekap.js   # profil CPU (.cpuprofile)

Pada Pertemuan 12, endpoint /rekap digunakan untuk latihan identifikasi dan perbaikan masalah performa menggunakan k6.
Perbaikan tersebut telah diterapkan dan menjadi dasar pengujian performa pada pipeline CI Pertemuan 14.

Security:

    npm run cek:keamanan      # pemeriksaan dasar, dipetakan ke OWASP Top 10:2025
    npm audit                 # kerentanan dependensi (A03)

Recovery:

    npm run uji:recovery          # mode memori: data hilang setelah server mati (GAGAL)
    npm run uji:recovery:simpan   # mode file: data tetap ada (LULUS)
    npm run start:simpan          # menjalankan server dengan data tersimpan di data/krs.json

Debugging:

    npm run latihan:debug     # 2 dari 5 test gagal; temukan bug di latihan-debug/hitungIpk.js

## Pertemuan 14 — Standar Pengujian dan Continuous Testing

### 1. Continuous Integration dan Continuous Testing

Proyek KRS menerapkan Continuous Integration (CI) menggunakan GitHub Actions. Pengujian otomatis dijalankan setiap terjadi `push` atau `pull_request` menuju branch `main`.

Tujuannya adalah mendeteksi kesalahan lebih awal, mencegah regresi, dan memastikan perubahan kode memenuhi standar kualitas sebelum digabungkan.

### 2. Pipeline GitHub Actions

Workflow terdapat pada `.github/workflows/ci.yml` dan terdiri atas empat job:

| Job | Tools | Pengujian |
|---|---|---|
| unit-api | Jest | Unit, integrasi, API, dan keamanan |
| regresi-api | Newman | Regresi API |
| e2e | Playwright | End-to-end dan UAT |
| perf-smoke | k6 | Performance smoke testing |

Job `unit-api` dijalankan terlebih dahulu. Ketiga job lainnya menggunakan `needs: unit-api`, sehingga hanya dijalankan apabila pengujian awal berhasil.

### 3. Hasil Pengujian

Hasil pengujian pada pipeline utama:

- Jest: 20 test lulus.
- Newman: 19 assertion lulus.
- Playwright: 5 skenario UAT lulus.
- k6: Seluruh threshold performance smoke terpenuhi.

GitHub Actions menyimpan laporan pengujian sebagai artefak, yaitu `laporan-newman`, `laporan-playwright`, dan `ringkasan-k6`.

### 4. Simulasi Regresi Batas SKS

Pengujian regresi dilakukan dengan mengubah operator batas SKS dari `>` menjadi `>=` pada `src/krsService.js`.

Perubahan tersebut menyebabkan 5 dari 20 test gagal pada job `unit-api`, sedangkan tiga job lainnya dilewati (*skipped*).

Setelah operator dikembalikan menjadi `>`, seluruh job kembali berhasil.

Bukti pengujian:

- [Pipeline regresi gagal](https://github.com/Gading31/ci-krs-231011401651/actions/runs/48806170948)
- [Pipeline setelah perbaikan](https://github.com/Gading31/ci-krs-231011401651/actions/runs/48806384443)

### 5. Quality Gate dan Branch Protection

Repository menggunakan ruleset `lindungi-main` yang aktif pada branch `main`.

Aturan yang diterapkan:

- Perubahan wajib melalui Pull Request.
- Keempat status check CI wajib terpenuhi sebelum merge.
- Pull Request dengan pemeriksaan gagal tidak dapat digabungkan.

Pengujian quality gate dilakukan melalui [Pull Request #2](https://github.com/Gading31/ci-krs-231011401651/pull/2), yang menunjukkan bahwa merge diblokir ketika `unit-api` gagal.

### 6. Pemetaan ISO/IEC/IEEE 29119-3

| Dokumen pengujian | Artefak proyek |
|---|---|
| Test Case Specification | Test Jest dan skenario Playwright |
| Test Procedure Specification | Skrip Jest, Newman, Playwright, dan k6 |
| Test Execution Log | Log GitHub Actions dan laporan pengujian |
| Incident Report | Dokumentasi regresi batas SKS |
| Test Status Report | Badge CI dan ringkasan hasil workflow |

### 7. Kesimpulan

Implementasi GitHub Actions berhasil menjalankan pengujian otomatis pada aplikasi KRS. Simulasi regresi membuktikan bahwa pipeline mampu mendeteksi perubahan yang menyebabkan kegagalan pengujian.

Penerapan quality gate membantu mencegah kode bermasalah masuk ke branch `main`, sedangkan artefak pengujian dan badge CI menyediakan bukti hasil pengujian yang dapat ditelusuri.
