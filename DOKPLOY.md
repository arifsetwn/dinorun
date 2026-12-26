# Dino Run — Lari dari T-Rex! di Dokploy

1. Buat **Application** di project Dokploy. Pilih GitHub, repo `arifsetwn/dinorun`, branch `main`, direktori root `/`.
2. Pilih build **Dockerfile** dengan file `Dockerfile` dan konteks root. Gunakan **1 replika** karena room Socket.IO tersimpan di memori (deploy ulang akan menutup room aktif).
3. Arahkan DNS domain ke server. Tambahkan domain pada aplikasi dengan path `/`, container port `3000`, dan aktifkan **HTTPS Let's Encrypt** (wajib agar sensor giroskop & akselerometer iOS/Android berfungsi). Proxy Dokploy otomatis meneruskan HTTP dan WebSocket pada `/socket.io/`.
4. Secara default kode QR mengikuti alamat browser. Jika ingin mengunci satu alamat tetap, isi variabel environment `PUBLIC_ORIGIN=https://dinorun.example.com` dengan domain Anda. Biarkan `PORT` pada bawaan (`3000`). Sertifikat lokal tidak dibutuhkan.
5. Deploy lalu buka `https://dinorun.example.com/health`. Respons yang diharapkan adalah `{"ok":true}`. Buka halaman utama di laptop/TV, pindai QR dari HP, putar HP mendatar seperti setir, izinkan sensor, kalibrasi, lalu mulai meluncur!

Untuk uji Docker lokal:

```bash
docker build -t dino-run .
docker run --rm -p 127.0.0.1:3000:3000 dino-run
```

Buka `http://localhost:3000` untuk mode keyboard dan sentuh.
