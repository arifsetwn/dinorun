# Dino Run — Lari dari T-Rex! 🛹🦖

Bantu **Raka** kabur naik skateboard menyusuri Hutan Purba dari kejaran **T-Rex** sampai **Garis Finish 500 m**! Gunakan HP secara mendatar (lanskap) seperti setir untuk belok, sentak ke atas untuk *ollie* (lompat), dan condongkan ke depan untuk meluncur—atau main langsung pakai keyboard di laptop.

Dirancang khusus untuk anak usia 7 tahun & keluarga di ruang tamu, dengan mode **Ringan/Auto** agar tetap lancar di Smart TV RAM 2 GB.

## Cara bermain dengan HP (Setir Lanskap)

1. Buka halaman utama di laptop/TV.
2. Pindai kode QR di layar dengan kamera HP (atau masukkan kode 6 digit).
3. Putar HP mendatar (**lanskap**) dan pegang dengan dua tangan seperti setir.
4. Pilih **Pakai Gerakan (Setir Gyro)** dan izinkan akses sensor (memerlukan **HTTPS**), lalu ketuk **Kalibrasi & Siap!**.
   - Belum HTTPS atau ingin pakai tombol? Pilih **Pakai Sentuhan (Gamepad)** (jempol kiri `◀ / ▶`, jempol kanan `▲ Lompat / ▼ Meluncur`).
5. Ketuk **Mulai Lari!** di HP (atau pilih **🎓 Latihan 3 Gerakan** dulu untuk pemanasan aman).
   - **Putar setir kiri / kanan**: pindah 3 jalur menghindari Batu Purba.
   - **Sentak HP ke atas / tarik atas**: *Ollie* melompati Batang Kayu.
   - **Condongkan bagian atas HP ke depan**: meluncur di bawah Pteranodon.
   - Tahan **Luruskan Setir** kapan saja jika posisi tengah bergeser.

## Cara bermain dengan Keyboard

Klik **Coba pakai Keyboard** di halaman awal:
- `←` / `→` atau `A` / `D` — pindah jalur
- `↑` / `W` / `Spasi` — lompat (*ollie*)
- `↓` / `S` — meluncur
- `P` / `Esc` — jeda / lanjutkan

## Optimasi TV RAM Rendah (≤ 2 GB)

Tombol **Kualitas** di pojok kanan atas mendukung **Auto / Ringan / Penuh**:
- **Auto** otomatis mengaktifkan mode **Ringan** pada Smart TV (Tizen, WebOS, Android TV, dll.), perangkat dengan RAM ≤ 2 GB, atau saat FPS turun di bawah 27 fps.
- Mode **Ringan** menonaktifkan MSAA, men-skip unduhan ~6 MB model dekoratif lembah, mendaur ulang mesh rintangan (*object pooling*), menurunkan resolusi panorama 2D ke 1024px, dan membatasi render ke 30 fps.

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
