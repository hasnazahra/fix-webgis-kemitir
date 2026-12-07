# AquaGIS — WebGIS Kebutuhan Air Bersih Desa Kemitir

Aplikasi WebGIS statis yang dibangun ulang dari kumpulan SHP asli `kumpulan shp progeo.zip`.

## Isi aplikasi
- Basemap citra satelit Esri dengan opsi peta jalan OpenStreetMap.
- 18 poligon administrasi (14 RT berpenduduk dan 4 area tanpa penduduk).
- 29 titik sumber air dengan simbol dan warna berbeda menurut jenisnya.
- Lima layer buffer: 100 m, 200 m, 400 m, 600 m, dan 1 km.
- Panel atribut lengkap untuk administrasi, titik sumber air, dan buffer.
- Mode identifikasi terpisah untuk poligon administrasi dan buffer agar klik tidak tertangkap layer yang menumpuk.
- Ringkasan jumlah penduduk, kebutuhan air, jumlah RT, dan titik sumber air.
- Tabel kebutuhan air per RT dan ekspor CSV.
- Bagian Analisis interaktif: distribusi kelas kebutuhan, komposisi jenis sumber air, lima RT dengan kebutuhan tertinggi, serta cakupan buffer per radius dan per RT.

## Data sumber
Seluruh layer berasal dari `kumpulan shp progeo.zip`, lalu diproyeksikan dari CRS sumber EPSG:32749 ke EPSG:4326 (WGS 84) untuk Leaflet.

| File GeoJSON | Jumlah fitur |
|---|---:|
| `administrasi_rt.geojson` | 18 |
| `titik_sumber_air.geojson` | 29 |
| `buffer_100m.geojson` | 29 |
| `buffer_200m.geojson` | 29 |
| `buffer_400m.geojson` | 29 |
| `buffer_600m.geojson` | 29 |
| `buffer_1km.geojson` | 29 |
| `analisis_spasial.json` | Ringkasan analisis dan hasil irisan buffer terhadap RT berpenduduk |

Layer administrasi bersumber dari `Batas RW Desa Kemitir.shp`; atribut `nmsls` di dalamnya berisi nama unit RT seperti `RT 001 RW 03`. Empat fitur nonpenduduk dipertahankan dengan fill transparan.

## Struktur repository — harus persis seperti ini

```text
aquagis-kemitir-baru/
├── index.html
├── app.js
├── styles.css
├── vercel.json
├── README.md
└── data/
    ├── administrasi_rt.geojson
    ├── titik_sumber_air.geojson
    ├── buffer_100m.geojson
    ├── buffer_200m.geojson
    ├── buffer_400m.geojson
    ├── buffer_600m.geojson
    └── buffer_1km.geojson
```

Penting: `index.html` harus langsung berada di root repository. Folder `data` juga harus sejajar dengan `index.html`, bukan berada di dalam folder tambahan. Pastikan `analisis_spasial.json` ikut diunggah karena digunakan pada menu Analisis.

## Menjalankan lokal
Buka folder proyek di VS Code, lalu jalankan `index.html` menggunakan Live Server. Jangan membuka file melalui `file://` karena browser dapat memblokir `fetch()` untuk GeoJSON.

## Deploy Vercel gratis
1. Buat repository GitHub baru, misalnya `aquagis-kemitir-baru`.
2. Upload **isi folder proyek ini**, bukan folder induk yang membungkusnya.
3. Pastikan `index.html` dan folder `data` terlihat pada halaman utama repository.
4. Import repository baru dari Vercel.
5. Framework Preset: `Other`.
6. Build Command: kosong.
7. Output Directory: `.`.
8. Install Command: kosong.
9. Klik Deploy.

Aplikasi membaca data melalui alamat absolut `/data/nama-file.geojson`. Jika file tidak ada, banner error akan menampilkan alamat file dan kode HTTP yang gagal.

## Catatan metodologi
- Nilai kebutuhan air per kapita dan total kebutuhan per RT ditampilkan sesuai atribut yang tersedia pada SHP, bukan dihitung ulang.
- Buffer menunjukkan jarak geometris dari sumber air, bukan rute jalan aktual.
- Nilai `t_tempuh` ditampilkan sesuai atribut layer buffer.
- Waktu tempuh tidak boleh dianggap sebagai pengukuran rute aktual atau verifikasi layanan WHO.


## Analisis spasial
Bagian Analisis menampilkan:
- Distribusi jumlah RT, penduduk, dan kebutuhan air menurut kelas kebutuhan.
- Komposisi titik sumber air berdasarkan jenis.
- Lima RT dengan kebutuhan air harian tertinggi.
- Persentase luas wilayah RT berpenduduk yang beririsan dengan gabungan poligon buffer untuk setiap radius.
- Rincian cakupan per RT yang dapat dipilih menurut radius buffer.

Perhitungan luas cakupan buffer dilakukan dari data SHP pada CRS metrik EPSG:32749. Persentase cakupan adalah rasio luas irisan buffer terhadap luas poligon RT, bukan persentase penduduk yang terlayani. Analisis tidak memperhitungkan jaringan jalan, kapasitas sumber, kualitas air, maupun kontinuitas pasokan.
