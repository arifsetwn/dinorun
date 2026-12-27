# Dino Run — Lari dari T-Rex! 🛹🦖

Bantu **Raka** kabur naik skateboard menyusuri Hutan Purba dari kejaran **T-Rex** sampai **Garis Finish 500 m**! Gunakan HP secara mendatar (lanskap) seperti setir untuk belok, sentak ke atas untuk *ollie* (lompat), dan condongkan ke depan untuk menunduk—atau main langsung pakai keyboard di laptop.

Dirancang khusus untuk anak usia 7 tahun & keluarga di ruang tamu, dengan mode **Ringan/Auto** agar tetap lancar di Smart TV RAM 2 GB.

![Lobi Dino Run](docs/images/lobby.jpg)

| Pilihan mode | Lintasan | Kontrol sentuh |
| --- | --- | --- |
| ![Santai dan Tantangan](docs/images/modes.jpg) | ![Lintasan 500 meter](docs/images/gameplay.jpg) | ![Kontroler HP](docs/images/controller.jpg) |

## Cara bermain dengan HP (Setir Lanskap)

1. Buka halaman utama di laptop/TV.
2. Pindai kode QR di layar dengan kamera HP (atau masukkan kode 6 digit).
3. Putar HP mendatar (**lanskap**) dan pegang dengan dua tangan seperti setir.
4. Pilih **Setir Gerak** dan izinkan akses sensor (memerlukan **HTTPS**), lalu ketuk **Kalibrasi & Siap!**.
   - Belum HTTPS atau ingin pakai tombol? Pilih **Tombol Sentuh** (jempol kiri `◀ / ▶`, jempol kanan `▲ Lompat / ↓ Menunduk`).
5. Pilih **Santai** atau **Tantangan** di TV atau HP. Ketuk **Mulai Lari!** di HP (atau pilih **Latihan** dulu untuk pemanasan aman).
   - **Putar setir kiri / kanan**: pindah 3 jalur menghindari Batu Purba.
   - **Sentak HP ke atas / tarik atas**: *Ollie* melompati Batang Kayu.
   - **Condongkan bagian atas HP ke depan**: menunduk di bawah Pteranodon.
   - Tahan **Luruskan Setir** kapan saja jika posisi tengah bergeser.

### Suara dan musik

Musik dan efek suara aktif sejak awal. Jika browser TV menahan audio, HP akan memutarnya setelah tersambung atau saat kamu memilih kontrol. Tekan tombol arah pada remote TV untuk memindahkan suara ke TV. Tombol suara di TV bisa membisukan keduanya.

## Cara bermain dengan Keyboard

Pilih **Main di TV**, lalu **Santai** (tiga nyawa) atau **Tantangan** (lebih cepat). Tekan **Mulai Lari**.
- `←` / `→` atau `A` / `D` — pindah jalur
- `↑` / `W` / `Spasi` — lompat (*ollie*)
- `↓` / `S` — menunduk
- `P` / `Esc` — jeda / lanjutkan

## Optimasi TV RAM Rendah (≤ 2 GB)

Tombol **Kualitas** di pojok kanan atas mendukung **Auto / Ringan / Penuh**:
- **Auto** otomatis mengaktifkan mode **Ringan** pada Smart TV (Tizen, WebOS, Android TV, dll.), perangkat dengan RAM ≤ 2 GB, atau saat FPS turun di bawah 27 fps.
- Jika aktif sejak awal, mode **Ringan** menonaktifkan MSAA, melewati lima model dekoratif, dan membatasi lebar panorama hingga 1024 piksel. Game menggunakan kembali objek rintangan dan menargetkan 30 fps di mode ini. Resolusi internal 3D dibatasi hingga 1280 × 720, termasuk pada TV 4K. Teks dan kode QR tetap mengikuti resolusi layar.
- Model 3D dimuat saat masuk persiapan atau latihan. Saat jeda dan di layar hasil, adegan hanya digambar ulang jika ukuran buffer berubah.
- Jalankan `npm run build` agar animasi GLB yang tidak terpakai dibuang dari salinan di `dist/models`. Model asli di `public/models` tetap utuh.

## Menjalankan secara lokal

```bash
npm install
npm run build
npm run start:http
```

Buka `http://localhost:8443` di browser laptop (dan `http://<IP-LAN>:8443/controller` di HP untuk mode sentuh).

Untuk menguji sensor **Gyro & Accelerometer** secara lokal di HP fisik (wajib HTTPS), buat sertifikat lokal dengan `mkcert` ke `certs/cert.pem` dan `certs/key.pem`, lalu jalankan:

```bash
npm start
```

Untuk deployment produksi via Docker & Dokploy (HTTPS otomatis), lihat [DOKPLOY.md](DOKPLOY.md).

## Pengujian otomatis

```bash
npm run build && npm test
```

## Kredit aset 3D

Model 3D low-poly (*Beginner Kid Skater*, *Skateboard*, *Tyrannosaurus*, *Pteranodon*, *Fallen Log*, *Fern-Covered Boulder*, *Ginkgo Tree*, *Fern Clump*, *Giant Mushroom Cluster*, *Dinosaur Nest*, *Brachiosaurus*, *Triceratops*, *Stegosaurus*) oleh [Polyfork](https://polyfork.dev/), dilisensikan di bawah **CC BY 4.0**.
