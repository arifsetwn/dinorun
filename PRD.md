# Dino Run — Lari dari T-Rex!

**Dokumen kebutuhan produk (PRD) · Draf 0.2 · Usulan untuk prototipe dan MVP**

## 1. Pengalaman yang ingin dicapai

Di layar TV bergaya anime, seekor dinosaurus muda berlari kencang menyusuri jalan setapak hutan purba sambil dikejar T-Rex yang mengaum di belakangnya. Anak memegang HP secara lanskap dengan dua tangan seperti setir. Saat batang kayu tumbang muncul di depan, orang tua di sofa berseru, “Lompat!” Anak menyentakkan HP sedikit ke atas—dino melompat dengan efek garis kecepatan anime, HP bergetar ringan, dan deretan telur emas langsung terambil. Detik berikutnya, Pterodactyl menukik rendah. Anak mencondongkan bagian atas HP ke depan, dino meluncur di bawah sayapnya, lalu memutar setir HP ke kanan untuk menghindari batu besar.

**Janji produk** adalah menghadirkan sensasi *endless runner* bergaya anime ala Temple Run yang aman, responsif, dan seru untuk anak usia 7 tahun bersama keluarga di ruang tamu. HP menjadi kontroler gerak berbentuk setir (lanskap) berbasis giroskop dan akselerometer tanpa perlu beli konsol tambahan. Penonton di sofa bisa membaca rintangan dari jauh dan ikut memberi aba-aba.

### Sasaran pengguna

- **Anak usia 7 tahun** (target utama) yang menyukai dinosaurus, sudah mahir koordinasi dua tangan, suka tantangan yang seru dan ekspresif, namun tetap butuh kontrol yang responsif dan tidak bikin frustrasi.
- **Orang tua dan keluarga** yang ingin bermain bergantian dalam sesi singkat 5–10 menit di ruang keluarga tanpa instalasi aplikasi di HP.
- **Penonton** di sofa yang ikut membaca rintangan, bersorak, dan memandu arah lari tanpa melihat layar HP.

Keberhasilan pertama yang dicari adalah anak bisa menyambungkan HP (dibantu orang tua bila perlu), menyelesaikan satu lari penuh dengan gerakan miring-lompat-meluncur, lalu antusias menyerahkan HP atau meminta giliran berikutnya.

### Pelajaran dari dua game sebelumnya

PRD ini menggabungkan pola yang sudah terbukti di **Mancing Mania** dan **Bebek Mabur**:

| Sumber | Pola yang dipertahankan | Adaptasi untuk Dino Run |
|---|---|---|
| **Mancing Mania** | Pairing QR + kode 6 digit, 1 HP aktif, sesi ganti pemain, auto-pause & pemulihan koneksi 60 detik, mode sentuh penuh, gelar lucu di layar hasil, serta mode **Ringan/Auto** untuk TV RAM 2 GB. | Dipakai sebagai fondasi pengalaman keluarga, keandalan koneksi, dan performa lintas perangkat TV. |
| **Bebek Mabur** | Stack TypeScript + Vite + Three.js + Express/Socket.IO, orientasi berbasis *quaternion* (bebas *gimbal lock* & peka rotasi layar), *exponential smoothing*, izin ganda iOS (`DeviceOrientation` + `DeviceMotion`) dalam satu ketukan, kalibrasi cepat, dan mode coba langsung di laptop tanpa HP. | Dipakai sebagai fondasi grafis 3D *runner*, pemrosesan sensor giroskop + akselerometer yang stabil, dan mode coba via keyboard di laptop. |

---

## 2. Keputusan lingkup

| Tahap | Cakupan | Syarat untuk lanjut |
|---|---|---|
| **Prototipe** | 1 bioma (Hutan Purba), 1 dino jagoan, T-Rex pengejar, 3 jalur, 3 aksi utama (miring kiri/kanan, lompat, meluncur), kontrol gerak HP + sentuh + keyboard, koneksi 1 TV + 1 HP. | Anak/pemain bisa membedakan dan memicu pindah jalur, lompat, serta meluncur secara konsisten sambil menatap TV. |
| **MVP keluarga** | 2 tingkat kesulitan (**Mode Anak** & **Mode Klasik**), tutorial interaktif singkat, 3 jenis rintangan + koin/telur + 2 *power-up*, pemulihan koneksi 60 detik, Ganti Pemain, Gelar Lari, suara & musik purba, serta mode Ringan untuk TV. | Memenuhi kriteria penerimaan (Bagian 9) dan target uji keluarga (Bagian 10). |
| **Ekspansi** | Bioma tambahan (Lembah Gunung Berapi, Sungai Prasejarah, Gua Fosil), pilihan karakter dino (Triceratops, Stego, Spino), tikungan 90° ala Temple Run klasik, koleksi fosil/telur, dan tantangan keluarga. | Prioritas ditentukan dari hasil uji bermain bersama anak. |

MVP memakai **satu HP aktif** dengan giliran bergantian. Akun pengguna, penyimpanan cloud, transaksi, dan multiplayer beberapa HP sekaligus berada di luar MVP.

### 2.1. Urutan development

| Fase | Hasil yang bisa didemonstrasikan |
|---|---|
| **Fase 1 · Koneksi HP–TV & Fondasi 3D** | TV menampilkan lintasan 3 jalur Three.js + QR & kode 6 digit; HP terhubung, kirim sinyal uji, dan status koneksi tampil di kedua layar. |
| **Fase 2 · Core Runner (Keyboard & Sentuh)** | Dino berlari di 3 jalur, bisa pindah jalur/lompat/meluncur dengan keyboard laptop dan kontrol sentuh HP; rintangan, telur, tabrakan, T-Rex pengejar, dan layar hasil berfungsi penuh. |
| **Fase 3 · Kontrol Gerak (Gyro + Accelerometer)** | Izin sensor iOS/Android, kalibrasi posisi nyaman, miring kiri/kanan untuk pindah jalur, sentak ke atas untuk lompat, tundukkan HP untuk meluncur, getaran HP, dan kalibrasi ulang cepat. **Prototipe siap dimainkan.** |
| **Fase 4 · Pengalaman Anak & Keluarga** | Mode Anak vs Mode Klasik, tutorial 3 langkah langsung main, 2 *power-up*, Ganti Pemain, Gelar Lari, audio dinosaurus + musik ceria, dan mode Ringan/Auto untuk TV RAM 2 GB. |
| **Fase 5 · Validasi & Rilis MVP** | Pemulihan koneksi 60 detik, uji otomatis (unit + E2E Playwright), validasi langsung bersama anak di HP Android & iPhone, siap deploy via Docker/Dokploy (HTTPS). |

---

## 3. Memulai permainan

Platform awal adalah aplikasi web di laptop/komputer yang tersambung ke TV (HDMI/casting) atau browser TV, dengan halaman kontroler di peramban HP (Safari iOS / Chrome Android) melalui **HTTPS** (syarat mutlak akses sensor gerak).

1. **Layar TV dibuka**: menampilkan animasi dino menunggu di gerbang Hutan Purba, kode QR besar, alamat pendek, kode 6 digit, pilihan **Mode Anak / Klasik**, dan tombol **Coba pakai Keyboard** (untuk main langsung di laptop tanpa HP).
2. **HP menyambung**: pemain memindai QR atau mengetik kode 6 digit. Kedua layar menampilkan **Terhubung**. HP kedua yang mencoba masuk mendapat pesan **Kontroler sedang dipakai**.
3. **Pilih cara main di HP**: tawarkan **Pakai Gerakan (Gyro & Sensor)** dan **Pakai Sentuhan**.
   - Permintaan izin `DeviceOrientationEvent` dan `DeviceMotionEvent` dipanggil **bersamaan dalam satu ketukan** (pola *Bebek Mabur* agar kompatibel iOS Safari).
   - Jika izin ditolak, tidak HTTPS, atau sensor tidak tersedia, otomatis tawarkan **Pakai Sentuhan** tanpa perlu memindai QR ulang.
4. **Pengingat pegangan setir**: layar menampilkan ilustrasi singkat—*“Putar HP mendatar (lanskap), pegang dengan dua tangan seperti setir, beri jarak dari TV, dan gerakkan dengan mantap.”* Jika HP masih dalam posisi tegak (potret), tampilkan ajakan memutar layar ke lanskap.
5. **Kalibrasi posisi nyaman**: pemain memegang HP secara lanskap dalam posisi nyaman (duduk atau berdiri), lalu ketuk **Kalibrasi & Siap**. Posisi ini menjadi titik netral (`neutral`). Tersedia tombol **Tahan untuk Kalibrasi Ulang** atau lewat menu **Jeda**.
6. **Tutorial langsung main**: lari pertama bagi pemain baru adalah pemanasan singkat 20–30 detik (kecepatan pelan, tidak bisa kalah) yang mengenalkan 3 gerakan satu per satu: *Miring Kiri/Kanan* → *Lompat* → *Meluncur*. Pemain dapat melewati tutorial kapan saja.

---

## 4. Mekanik permainan & pemetaan sensor

### 4.1. Pemetaan kontrol HP (Lanskap seperti setir · Gyroscope + Accelerometer)

HP dipegang **mendatar (lanskap) dengan dua tangan seperti setir mobil/gamepad**. Semua pemrosesan sudut memakai *quaternion* dengan kompensasi `screen.orientation.angle` (`90°` maupun `-90°`) sehingga arah belok tetap sama baik HP diputar ke kiri maupun ke kanan. Gestur dirancang pendek dan terkendali agar aman di tangan anak usia 7 tahun.

| Aksi di game | Sensor utama | Gestur di HP (pegangan setir lanskap) | Parameter awal & pengaman |
|---|---|---|---|
| **Pindah Jalur (Kiri / Tengah / Kanan)** | Giroskop (`DeviceOrientation`: sudut putar setir relatif terhadap kalibrasi via *quaternion*) | Putar HP ke kiri atau kanan seperti memutar setir | *Deadzone* tengah ±9°. Jalur kiri aktif pada putar setir ≤ −17°, jalur kanan ≥ +17° (dengan *hysteresis* 4° agar dino tidak bergetar di batas jalur). |
| **Lompat (Jump)** | Akselerometer (`DeviceMotion`: percepatan vertikal) + bantu *pitch* tarik ke atas | Sentakkan setir HP sedikit ke atas **atau** tarik bagian atas HP ke arah pemain | Ambang akselerasi vertikal ≥ 6,5 m/s² (atau perubahan *pitch* > +18° dalam 250 ms). *Cooldown* 420 ms agar sentakan balik tidak memicu lompat ganda. |
| **Meluncur / Merunduk (Slide)** | Giroskop (*pitch* condong ke depan) + bantu akselerometer | Condongkan bagian atas HP ke depan/bawah secara singkat | Perubahan *pitch* ≤ −18° dari posisi netral (atau sentakan turun). Durasi luncur 700 ms, *cooldown* 420 ms. |
| **Jeda (Pause)** | Sentuhan di HP | Ketuk tombol **Jeda** di tengah-atas layar lanskap | Membekukan lari & timer. Melanjutkan dengan hitung mundur 3–2–1. |
| **Kalibrasi Ulang** | Sentuhan di HP | Tahan tombol **Luruskan Setir** (650 ms) atau saat jeda | Menetapkan ulang posisi netral tanpa menghentikan sesi. |

> **Catatan desain belokan ala Temple Run:** Di versi MVP, lintasan berbentuk **3 jalur lurus yang berkelok secara visual** (mengikuti kontur bukit & sungai) tanpa belokan patah 90° yang mematikan. Keputusan ini menjaga pengalaman tetap menyenangkan dan fokus pada ritme setir–lompat–meluncur. Belokan 90° dengan putaran setir tajam direncanakan sebagai variasi di tahap Ekspansi.

### 4.2. Alternatif kontrol (Sentuh Gamepad Lanskap & Keyboard)

- **Mode Sentuh di HP (tata letak gamepad lanskap)**: sisi kiri untuk ibu jari kiri (**◀** dan **▶** besar untuk pindah jalur), sisi kanan untuk ibu jari kanan (**Lompat** di atas, **Meluncur** di bawah), ditambah dukungan *swipe* di area tengah.
- **Mode Keyboard di Laptop**: `←`/`→` atau `A`/`D` (pindah jalur), `↑`/`W`/`Spasi` (lompat), `↓`/`S` (meluncur), `P`/`Esc` (jeda).

### 4.3. Siklus lari & aturan skor

Simulasi berbasis `dt` (waktu nyata) agar kecepatan konsisten di layar 30 Hz, 60 Hz, maupun 120 Hz. Angka Mode Anak dikalibrasi khusus untuk **anak usia 7 tahun** agar terasa kencang dan seru tanpa terlalu menghukum.

| Aspek | Mode Anak · 7 Tahun (Default) | Mode Klasik (Tantangan) |
|---|---|---|
| **Kecepatan awal** | 14 unit/detik (gesit dan tetap mudah dibaca) | 17 unit/detik |
| **Akselerasi** | Naik bertahap hingga maks. 25 unit/detik | Naik progresif hingga maks. 35 unit/detik |
| **Nyawa / Kesalahan** | **3 Hati**. Menabrak rintangan mengurangi 1 hati, dino kebal 1,8 detik, T-Rex mengaum lalu mundur lagi. | **Sistem Tersandung ala Temple Run**: tabrak ringan = tersandung & T-Rex menempel di belakang (5 detik). Tabrak lagi saat T-Rex dekat atau tabrak penghalang penuh = tertangkap. |
| **Jarak antar rintangan** | Nyaman (≥ 1,4 detik reaksi) | Dinamis (≥ 0,95 detik reaksi di kecepatan tinggi) |
| **Skor** | Jarak (1 poin/meter) + Telur Dino (+10 poin) + Telur Emas (+50 poin) | Sama, ditambah pengali (*multiplier*) ×2 saat melewati 500 m tanpa tersandung |

### 4.4. Rintangan & *Power-up* MVP

**Rintangan (terbaca jelas dari jarak 3 meter di TV):**
1. **Batang Kayu / Batu Rendah** → harus **Lompat** (ditandai panah/kilau ke atas saat awal atau tutorial).
2. **Dahan Pohon Rendah / Pterodactyl Terbang Rendah** → harus **Meluncur** (siluet jelas di bagian atas jalur).
3. **Batu Besar / Pohon Utuh** → tidak bisa dilompati, harus **Pindah Jalur** ke kiri/kanan.

**Koleksi & *Power-up* (2 jenis di MVP):**
- **Telur Dino** (jalur pemandu visual yang mengarahkan anak ke jalur aman dan lengkungan lompatan).
- **Perisai Cangkang** (*Shield*): melindungi dari 1 tabrakan (muncul gelembung cangkang di sekitar dino).
- **Magnet Telur** (*Egg Magnet*): menyedot semua telur dari ketiga jalur selama 8 detik.

---

## 5. Desain dua layar

### TV sebagai pusat perhatian (16:9, Three.js bergaya anime)

- **Gaya visual anime petualangan**: 3D *cel-shaded* (*toon shading* bertingkat + garis tepi/*outline* tegas) dengan palet warna cerah khas anime (hutan pakis zamrud, tanah hangat, awan kumulus besar, langit biru cerah yang bergeser ke jingga senja seiring jarak lari). Tambahkan efek visual khas anime seperti *speed lines* halus saat kecepatan tinggi, kepulan debu kartunis saat mendarat/meluncur, dan kilatan bintang saat mengambil telur emas.
- **Kamera belakang bahu (*third-person*)**: dino di sepertiga bawah layar, lintasan panjang terlihat jauh ke depan sehingga anak dan penonton punya waktu melihat rintangan dengan kontras tinggi.
- **T-Rex pengejar**: muncul saat lari dimulai (auman pembuka dengan efek getar & teks komik *"ROAR!"*) lalu mundur ke tepi belakang; muncul kembali mengintip di belakang dino setiap kali tersandung agar ketegangan terasa seru seperti adegan kejar-kejaran anime.
- **HUD minimalis dan besar**: Jarak (meter), jumlah Telur, Hati/Perisai di sudut atas dengan tipografi tegas bergaya anime. Saat *power-up* aktif, tampilkan bilah durasi sederhana.
- **Aksesibilitas & performa**:
  - Tombol **Suara** dan **Kurangi Guncangan Kamera** (*reduced motion*).
  - Pengaturan kualitas **Auto / Ringan / Penuh** (mengikuti pola *Mancing Mania*): otomatis aktifkan mode **Ringan** pada TV dengan RAM ≤ 2 GB atau FPS turun di bawah 28 fps (menurunkan *pixel ratio*, menonaktifkan bayangan dinamis & partikel dekoratif, tetap mempertahankan warna *toon* dan keterbacaan rintangan).

### HP sebagai kontroler (Lanskap seperti setir)

- **Orientasi lanskap**: dirancang untuk digenggam mendatar dengan dua tangan seperti setir. Mengunci orientasi lanskap bila didukung browser, dan menampilkan pengingat putar layar jika HP masih dalam posisi potret.
- **Layar bersih selama berlari**: tidak memaksa anak melihat layar HP. Menampilkan indikator visual setir/kemiringan sederhana di tengah, tombol **Jeda** di atas, tombol **Luruskan Setir** di bawah, serta tombol cadangan sentuh kiri/kanan saat Mode Sentuh aktif.
- **Umpan balik getar (*haptic*)**:
  - Ambil telur emas / *power-up*: getar singkat lembut (`25 ms`).
  - Lompat / meluncur terdeteksi: getar klik mikro (`15 ms`).
  - Tersandung / T-Rex mendekat: getar ganda (`[80, 60, 80] ms`).
  - Tertangkap: getar panjang pendek (`[120, 70, 120] ms`).
  - Jika getaran tidak didukung (mis. iOS Safari), seluruh aba-aba tetap jelas lewat visual & audio TV.

---

## 6. Dunia, karakter, dan keseruan keluarga

### Karakter MVP (Aset 3D Polyfork, CC BY 4.0)

- **Jagoan**: **Raka** — anak usia 7 tahun berhelm kuning & pelindung lutut yang meluncur di atas **skateboard** (`beginner-kid-skater-1ad8ab` + `skateboard-667a82` oleh Polyfork).
- **Pengejar**: **T-Rex** — Tyrannosaurus dewasa berloreng yang mengejar dari sisi kiri-belakang lengkap dengan animasi lari & rahang mengaum (`tyrannosaurus-base` oleh Polyfork).
- **Cerita Pembuka**: Raka keasyikan main skateboard hingga masuk ke Hutan Purba dan menemukan Telur Emas berkilau. T-Rex terbangun dari tidur siangnya dan langsung mengejar Raka!

### Keseruan bersama keluarga (tanpa HP tambahan)

1. **Gelar Lari** di layar hasil — anak dengan jarak pendek pun tetap mendapat pujian unik:

| Gelar | Pemicu | Animasi di layar hasil TV |
|---|---|---|
| **Sahabat T-Rex** | Berhasil lolos 2 kali atau lebih setelah T-Rex menempel | Bimo melambai ke Pak T-Rex yang ngos-ngosan |
| **Pemburu Telur** | Mengumpulkan ≥ 40 telur dalam satu lari | Hujan telur emas di sekitar Bimo |
| **Pelompat Ulung** | Berhasil melompati ≥ 10 rintangan tanpa tersandung | Bimo melompat kegirangan dengan efek bintang |
| **Lincah Seperti Angin** | Meluncur melewati ≥ 5 rintangan atas | Bimo berseluncur masuk ke papan skor |
| **Petualang Cilik** | Gelar bawaan untuk setiap lari lainnya | Bimo berpose gagah di depan papan skor |

2. **Ganti Pemain yang Aman**: di layar hasil tersedia tombol **Main Lagi** dan **Ganti Pemain**. Saat **Ganti Pemain** dipilih, kontrol gerak dikunci hingga pemain berikutnya memegang HP dengan nyaman dan menekan **Siap** (sehingga gerakan saat oper HP tidak langsung memulai lari). Rekor jarak & telur sesi tetap tersimpan di TV.
3. **Rekor Sesi Keluarga**: TV menyimpan 3 rekor terbaik selama sesi berlangsung (bisa diberi ikon dino berbeda: 🦕 / 🦖 / 🥚 tanpa perlu mengetik nama panjang).

---

## 7. Keandalan, arsitektur teknis, dan privasi

- **Otoritas status di TV**: layar besar mengelola simulasi fisika, posisi dino, rintangan, skor, dan status ronde. HP hanya mengirim perintah/status yang telah diproses (`steer`, `jump`, `slide`, `pause`, `ready`) dengan *timestamp* dan nomor versi ronde. Perintah kedaluwarsa atau ganda diabaikan.
- **Transport real-time**: Node.js + Express + Socket.IO (atau `ws`) dengan pesan *volatile* untuk data kemiringan berkala (maks. ~30 Hz) dan pesan andal untuk event diskrit (`jump`, `slide`, `pause`, `start`).
- **Pemulihan koneksi**: jika HP terputus atau masuk latar belakang (`visibilitychange`), game di TV langsung **Jeda otomatis** dan mempertahankan sesi selama **60 detik**. Saat HP tersambung kembali memakai token sesi, tampilkan tombol **Lanjutkan** (dengan hitung mundur 3 detik). Jika melebihi 60 detik, kembali ke layar QR dengan kode baru.
- **Keamanan sesi**: kode 6 digit yang belum dipakai kedaluwarsa dalam 5 menit. Kode yang sedang dipakai menolak HP kedua. Tombol **Akhiri Sesi** di TV memutus kontroler dan menghapus rekor sesi.
- **Privasi**: semua data mentah giroskop dan akselerometer diproses secara lokal di peramban HP dan **tidak pernah dikirim atau disimpan** di server. Tidak ada kamera, mikrofon, akun, atau pelacakan pihak ketiga.
- **Target performa**:
  - Latensi respons visual TV ≤ **120 ms** (P95) sejak gestur dikenali di HP pada jaringan Wi-Fi rumah.
  - Frame rate TV ≥ **30 fps** pada perangkat target (termasuk mode Ringan di TV RAM 2 GB) dan 60 fps di laptop modern.

---

## 8. Pengembangan setelah MVP

1. **Pilihan Karakter Dino**: buka karakter baru (Triceratops yang bisa menabrak kayu kecil, Pteranodon kecil yang melompat lebih lama, Stegosaurus dengan perisai lebih awet) dari akumulasi telur sesi.
2. **Bioma Bertahap**: transisi mulus dari Hutan Purba → Jembatan Sungai → Lembah Gunung Berapi (lava & meteor) → Gua Fosil seiring jarak tempuh.
3. **Tikungan 90° (Mode Tantangan)**: persimpangan jalur ala Temple Run klasik di mana pemain harus memiringkan HP tajam tepat waktu untuk berbelok.
4. **Mode Co-op Penonton / Tebak Jalur**: sesekali muncul percabangan dua gerbang berhadiah (*Telur Emas* vs *Perisai*) supaya penonton di sofa ikut berteriak memilih jalur.
5. **Mode Estafet Keluarga**: satu lari panjang 1.000 meter yang diselesaikan bergantian; setiap 250 meter game jeda otomatis untuk oper HP ke anggota keluarga berikutnya.

---

## 9. Kriteria penerimaan MVP

| ID | Skenario uji | Hasil yang harus terlihat |
|---|---|---|
| A01 | Sambungkan HP via QR, lalu ulangi di sesi baru via kode manual 6 digit | Kedua cara berhasil terhubung. HP kedua ditolak dengan pesan jelas. |
| A02 | Tolak izin sensor atau buka di koneksi non-HTTPS | HP langsung menawarkan Mode Sentuh tanpa scan ulang; pemain bisa menyelesaikan 1 lari penuh. |
| A03 | Uji Mode Keyboard langsung di laptop tanpa HP | Pemain bisa pindah jalur, lompat, meluncur, jeda, dan bermain ulang dari awal sampai akhir. |
| A04 | Kalibrasi HP dalam posisi lanskap (baik diputar 90° maupun −90°), duduk atau berdiri, lalu putar setir kiri–kanan | Dino berpindah jalur secara akurat tanpa bergetar di batas jalur dan kembali ke tengah saat setir lurus. |
| A05 | Lakukan gestur lompat dan meluncur berulang | Dino melompat/meluncur tepat 1 kali per gestur; sentakan balik tidak memicu aksi ganda. |
| A06 | Uji Mode Anak vs Mode Klasik saat menabrak rintangan | Mode Anak mengurangi 1 dari 3 hati dan memberi kebal 2 detik; Mode Klasik memicu tersandung + T-Rex mendekat. |
| A07 | Ambil *Power-up* Perisai dan Magnet Telur | Perisai menahan 1 tabrakan lalu pecah; Magnet menarik telur dari 3 jalur selama 8 detik. |
| A08 | Putuskan koneksi HP atau pindah tab HP saat sedang berlari | TV langsung jeda otomatis tanpa membuat dino menabrak. Sambung ulang dalam 60 detik melanjutkan lari setelah hitung mundur 3 detik. |
| A09 | Pilih **Ganti Pemain** lalu gerakkan HP saat menyerahkan ke orang lain | Gerakan saat serah terima tidak memulai lari sampai tombol **Siap** ditekan. Rekor sesi tetap tampil. |
| A10 | Akhiri sesi dari TV lalu coba sambung ulang memakai kode lama | Kode lama ditolak dan rekor sesi sebelumnya terhapus. |
| A11 | Aktifkan mode **Ringan** (atau simulasikan perangkat lambat) | Lari tetap berjalan ≥ 30 fps dengan seluruh rintangan dan jalur tetap terbaca jelas. |
| A12 | Selesaikan lari dengan memenuhi beberapa syarat gelar sekaligus | Layar hasil menampilkan 1 gelar berprioritas tertinggi + skor + tombol Main Lagi langsung aktif. |

---

## 10. Rencana validasi dan keputusan rilis

Uji langsung bersama anak dan keluarga (minimal 5–8 sesi bermain, kombinasi HP Android dan iPhone) sebelum merilis versi stabil:

| Indikator | Target awal |
|---|---|
| Dari QR muncul hingga HP siap lari | ≥ 90% selesai dalam 60 detik tanpa bantuan teknis |
| Pemahaman 3 gerakan (miring, lompat, meluncur) setelah tutorial | Anak mampu melewati minimal 5 rintangan berturut-turut di lari pertama |
| Kesalahan pemicu gestur (*false trigger*) | < 1 kali per menit bermain (tidak sering lompat/miring sendiri saat pegang biasa) |
| Keterbacaan rintangan dari jarak 3 meter di TV | Penonton bisa membedakan rintangan lompat, meluncur, dan pindah jalur sejak jauh |
| Minat bermain ulang | Anak meminta minimal 1 ronde tambahan secara spontan |

### Pertanyaan kritis yang perlu dijawab pada tahap Prototipe

1. Untuk tangan anak usia 7 tahun dengan pegangan setir lanskap, apakah pindah jalur lebih nyaman memakai **sudut putar setir absolut** (putar kiri = jalur kiri, lurus = tengah, putar kanan = jalur kanan) atau **jentikan putar** (*flick* kiri/kanan)? *(Usulan awal: sudut absolut ±17° karena terasa alami seperti menyetir, namun perlu diuji langsung.)*
2. Berapa ambang akselerometer lompat & condong meluncur yang paling pas agar responsif di tangan anak 7 tahun tanpa salah picu saat memutar setir dengan cepat?
3. Apakah tata letak tombol **Mode Sentuh (gamepad lanskap)** sudah pas di jangkauan ibu jari anak usia 7 tahun pada ukuran layar HP yang digunakan?
