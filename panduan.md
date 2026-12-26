# Panduan Lengkap: Game Interaktif TikTok Live 3D Toon — SPMB Multi-Jalur

Panduan langkah demi langkah mulai dari **clone repository dari GitHub** sampai **berhasil tampil LIVE di TikTok LIVE Studio / OBS Studio** terhubung dengan **TikFinity**.

---

## 1. Persyaratan Sistem

Pastikan perangkat (Windows / macOS) sudah terpasang:
- **Node.js** versi 20 atau lebih baru ([nodejs.org](https://nodejs.org))
- **Git** ([git-scm.com](https://git-scm.com))
- **Browser modern** (Google Chrome / Microsoft Edge / Safari — disarankan Chrome/Edge untuk suara TTS Bahasa Indonesia terbaik)
- **TikFinity Desktop** ([tikfinity.zerody.one](https://tikfinity.zerody.one)) — sangat disarankan versi Desktop agar bisa koneksi 1-klik via WebSocket
- **TikTok LIVE Studio** atau **OBS Studio**

---

## 2. Clone Repository & Instalasi

Buka **Terminal** (macOS) atau **Command Prompt / PowerShell** (Windows), lalu jalankan perintah berikut:

```bash
git clone https://github.com/aminubilhuda/game-live-tiktok-SPMB.git
cd game-live-tiktok-SPMB
npm install
```

Tunggu hingga seluruh paket (`next`, `react`, `three`, `lucide-react`, dll.) selesai terpasang.

---

## 3. Menjalankan Server Lokal

Jalankan server pengembangan lokal:

```bash
npm run dev
```

*(Opsional untuk performa produksi yang lebih ringan saat Live berjam-jam:)*

```bash
npm run build
npm start
```

Server akan berjalan pada alamat **`0.0.0.0:3000`** dan dapat diakses melalui:
- **Studio Control (Halaman Operator):** `http://localtest.me:3000`
- **Overlay Bersih (Untuk TikTok LIVE Studio / OBS):** `http://localtest.me:3000/overlay`

> **Kenapa memakai `localtest.me:3000` bukan `localhost:3000`?**
> Domain `localtest.me` otomatis mengarah ke komputer lokal Anda (`127.0.0.1`), namun **lolos filter keamanan TikFinity** yang biasanya memblokir alamat `localhost`.

---

## 4. Mengenal Halaman Studio Control (`/`) & Kustomisasi

Buka **`http://localtest.me:3000`** di browser Anda.

### Panel Kiri (Admin Bicara Live, Kontrol Demo & Audio)
- **📢 Admin Bicara Live (Interupsi Prioritas) & Promo Daftar Asli:** Ketik pesan langsung (misal *"Stop dulu yaa, cek website sekolah!"*), pilih suara **👩 Cewek** / **👨 Cowok**, lalu tekan `Enter` atau klik **`Bicara Sekarang`**. Seluruh antrean & suara AI lain otomatis langsung dijeda, bunyi bel pengumuman, tampil banner **`📢 PENGUMUMAN ADMIN LIVE`** di `/` & `/overlay`, lalu pesan admin dibacakan tuntas. Dilengkapi tombol **`🎓 Promo Web`** (menampilkan banner resmi + **QR Code besar** menuju link pendaftaran asli), toggle cepat **`📱 QR Layar ON/OFF`**, serta **`⏱️ Auto-Promo Berkala`** (otomatis mengingatkan penonton daftar asli tiap beberapa menit saat antrean senggang).
- **Mode Demo Otomatis (`Stop` / `Santai` / `Ramai` / `Viral`):** Simulasi pendaftar otomatis untuk mengetes tampilan sebelum Live.
- **Tombol Tes Interaksi:**
  - `+BD`, `+AK`, `+PH`, `+RPL`, `+FARMASI` — tes komentar pendaftar per jurusan.
  - `👔 Diterima` — langsung memicu adegan diterima + seragam berubah **Putih Abu-Abu SMK** + **Kartu Pelajar SPMB**.
  - `🥾 Tendang` — adegan petugas melompat menendang (`POW!`) dan siswa melesat ke langit.
  - `⛓️ Penjara` — adegan **Kerangkeng Penjara Besi** jatuh dari langit mengurung pendaftar lalu amblas ke lantai.
  - `🛸 UFO Alien` — adegan **Piring Terbang UFO** menyedot pendaftar dengan sinar traktor hijau lalu kabur ke angkasa.
  - `🏍️ Ojol` — adegan **Abang Ojol (`GO-PULANG`)** datang ngebut pakai motor matic & helm hijau (klakson *tin-tin!*), pendaftar langsung dibonceng lalu kabur sambil *wheelie*!
  - `🚑 Ambulans` — adegan **Mobil Ambulans 3D** dengan sirine merah-biru (*wee-woo!*) membuka pintu belakang, menarik pendaftar masuk, lalu tancap gas!
  - `💥 Meriam` — adegan **Meriam Sirkus Raksasa** memasukkan pendaftar ke moncong sambil meronta, sumbu menyala, lalu **BOOM!** melesat ke langit!
  - `🧹 Guru BK` — adegan **Guru BK** berseragam khaki, kacamata galak, peluit *PRRRIIT!*, penggaris kayu 100cm, & **sapu lidi raksasa** yang menodong lalu mengejar pendaftar kabur keluar layar!
  - `⚡ Petir` — adegan **Awan Petir Komik** menyambar pendaftar (`ZZZT!`) hingga **tengkorak & tulang X-ray menyala kesetrum**, lalu berubah **gosong hitam** berambut jabrik elektrik & berasap tebal sebelum kabur!
  - `☁️ Kinton` — adegan **Awan Kinton Emas berekor** meluncur dari langit menjemput pendaftar (`FLY!`) lalu terbang spiral berkilau ke angkasa!
  - `👋 Alumni` — saat akun yang **sudah diterima** berkomentar lagi (terdeteksi anti-spam `1× diterima`), karakternya di kerumunan belakang **melompat melambai & memunculkan balon hijau `"Sudah keterima! 🎉"`**!
  - `🎆 Api 3D` — menembakkan **Pertunjukan Kembang Api Roket 3D Multi-Gelombang** (6 roket meluncur beruntun dengan jejak api ke langit senja otomatis, kilatan cahaya *flash halo*, meledak jadi bentuk **Krisan 3D, Hati 3D, Cincin Ganda, dan Willow Emas** berkilauan + suara peluncuran & dentuman langit; juga menyala otomatis saat **Follow VIP**, **Gift VIP**, atau **Streak Diterima ×3**!).
  - `Like` — memunculkan partikel hati/bintang & menaikkan **Mood Petugas**.
  - **Follow ★ & Gift Tiering (3 Tingkat Hadiah Otomatis sesuai Harga Koin):**
    - **Follow ★ (Jalur Prestasi VIP):** Membentangkan **Karpet Bintang Biru-Emas**, memunculkan **Gerbang Emas `★ JALUR PRESTASI VIP ★`** dengan 12 lampu berjalan & cincin portal berputar, **4 air mancur percikan kembang api dingin (*cold sparkler*)**, karakter bersayap bintang emas + toga emas + aura bintang mengorbit + spin 360° & kembang api 3D!
    - **🌹 Gift Kecil (1–9 koin):** Hujan mawar/bintang cepat + petugas joget (+1 poin jurusan).
    - **🎁 Gift Sedang / Karpet (10–99 koin):** Membuka **Adegan Karpet Merah Sultan VIP** lengkap dengan karpet merah berlis emas yang terbentang otomatis, tiang tali beludru emas, lampu sorot, **10 avatar penonton bersorak-sorai** dengan lightstick & balon sorakan (`SULTAN!!`, `WOOHOO!!`), blitz kamera paparazzi, hujan piala/konfeti, kembang api 3D, dan efek suara sorak-sorai & tepuk tangan (+2 poin jurusan).
    - **🚁 Gift Besar / Sultan (100+ koin):** **Helikopter Emas VIP (`★ SULTAN VIP ★`)** mendarat dari langit lengkap dengan baling-baling berputar, debu *rotor-wash*, lampu navigasi, alas emas, hujan piala, 7 roket kembang api 3D, efek suara baling-baling & *fanfare* (+5 poin jurusan)!
- **Toolbar Kamera Cepat & Tema Kampus (di atas Preview 9:16 — sinkron langsung ke `/overlay`):**
  - **Kamera Cepat:** `Auto` (kamera sinematik otomatis), `Wide` (sudut lebar seluruh kampus SMK), `Petugas` (fokus dekat meja petugas untuk obrolan host), dan `Kerumunan` (menyorot siswa Putih Abu-Abu di belakang petugas).
  - **Tema Waktu & Cuaca:** `☀️ Pagi Cerah`, `🌅 Sore Senja`, `🌙 Malam Lampu Taman` (bulan, bintang berkelip, jendela menyala hangat, & sorot lampu taman), dan `🌧️ Hujan Gerimis` (tetesan hujan 3D & riak genangan air).
- **Mode Petugas Panitia:**
  - **Normal ⚖️:** Mengikuti kepribadian asli 3 petugas (**Bu Ramah 😊** 80%, **Kak Teliti 🧐** 65%, **Pak Galak 😡** 45%) ditambah bonus dari **Mood Like** (hingga +18%).
  - **Galak 😡:** Peluang ditolak lebih tinggi (seru untuk memancing tawa & komentar ulang penonton).
  - **Baik 😊:** 100% semua pendaftar diterima.
- **Audio BGM Santai, SFX & TTS Neural HD Indonesia (`GadisNeural` & `ArdiNeural`):**
  - Dilengkapi **Musik Latar Santai (Lo-Fi Chill 88 BPM)** 100% lokal (bebas hak cipta TikTok Live!) dengan **Auto-Ducking** yang otomatis meredup halus saat TTS sedang berbicara.
  - **🎙️ Suara Neural HD Indonesia (Fasih & Natural — Gratis tanpa API Key!):** Secara default memakai **`id-ID-GadisNeural`** (Cewek super fasih untuk **Bu Ramah** & **Kak Teliti**) dan **`id-ID-ArdiNeural`** (Cowok lantang & tegas untuk **Pak Galak**), lengkap dengan percakapan 2 suara (komentar penonton dibacakan dulu, baru dibalas petugas!) dan fallback otomatis ke Browser Offline jika sedang tanpa internet. Tes langsung lewat tombol **`👩 Tes Bu Ramah`** dan **`👨 Tes Pak Galak`**.
  - **Semua Komentar Memunculkan Karakter 3D:** Komentar yang menyebut 5 jurusan dinilai Terima/Tolak oleh petugas, sedangkan komentar bebas/lucu (misal *seblak*, *dokter*, *gantiin Pak Galak*) tetap memunculkan karakter `TAMU` maju ke loket, dibalas kocak/bijak sesuai karakter petugas, lalu **diantar keluar** lewat tendangan / penjara besi / UFO!
  - Default **ON** di halaman `/` (Studio Control) dan **OFF** di `/overlay` agar suara tidak menggema/dobel di satu komputer (bisa diaktifkan di `/overlay` via `?audio=1` atau `?bgm=1`).

### Panel Kanan & Modal Pengaturan (1 Layar Tanpa Scroll)
- **Statistik & Log Real-Time:** Memantau jumlah siswa **Masuk**, **Tendang**, **Likes**, **VIP ★**, **Gift 🏆**, progres kuota 5 jurusan, tombol **Reset**, dan log komentar real-time yang menggulir rapi di dalam kotak tanpa perlu scroll seluruh halaman.
- **Modal `⚙️ Pengaturan` (5 Tab: `Sekolah & QR`, `AI & Prompt`, `3 Petugas`, `5 Jurusan`, `Anti-Spam`) & Modal `🎛️ Audio & TTS`:** Klik tombol **`Pengaturan`** atau **`Audio & TTS`** di bar atas Studio untuk membuka jendela pop-up yang rapi:
  - **Anti-Spam:** Atur **Cooldown per Akun** (default 25 detik — otomatis memblokir 1 user yang nyepam beruntun seperti `aku mau jurusan ak`, `aku`, `ph`, `bd`), **1 Akun Maksimal 1× Diterima** (anti-curang skor), **Mode Khusus Jurusan Saja** (juga tersedia toggle 1-klik di kolom kanan Studio), serta **Filter Kata Terlarang (Blacklist)** agar kata kasar/judol/link tidak tampil di 3D maupun dibacakan TTS. **Follow & Gift tetap langsung lolos VIP.**
  - **Sekolah & QR:** Mengubah **Nama Sekolah**, **Judul Papan 3D**, **Link Website Daftar Asli** (tampil di badge `🎓 DAFTAR ASLI`, QR Code, dan Kartu Pelajar SPMB), **Handle TikTok**, toggle **QR Code**, serta jadwal & teks **Auto-Promo**.
  - **AI & Prompt (Groq Gratis + Gemini Auto-Failover):** Mendukung **Groq AI Gratis** (`console.groq.com/keys`, kuota besar hingga ~14.400 req/hari & respon super cepat ~0,3 detik!) dan **Gemini AI** sekaligus, termasuk **multi-key (pisah koma)** dan **auto-failover** otomatis pindah model/provider saat kena limit `HTTP 429`. Edit **Custom Prompt & Data Sekolah** lalu klik **`Tes AI`**.
  - **3 Petugas:** Bebas ubah **Nama Petugas** (langsung berubah di papan meja 3D, HUD, dan panggilan AI), **Emoji**, **Suara Gender (`Cewek/Cowok/Netral`)**, **Warna Baju 3D**, **Peluang Terima (%)**, dan **Karakter / Gaya Bicara AI** untuk ketiga petugas!
  - **5 Jurusan:** Ubah kode, nama, warna, kuota, dan kata kunci deteksi komentar untuk 5 jurusan.
  - **Foto Profil User 3D & Ekspresi Petugas Dinamis:** Foto profil TikTok penonton otomatis tampil bulat di atas kepala karakter 3D, di kartu pendaftar, dan di Kartu Pelajar SPMB (melalui proxy lokal `/api/avatar`), sementara petugas 3D otomatis berganti 6 ekspresi wajah + balon emosi komik (`💢`, `🧐`, `✨`, `😱`, `😆`).
  - Klik **Simpan & Sinkron** — perubahan langsung tersimpan aman di file lokal `data/spmb-config.json` (tidak ikut ter-push ke GitHub) dan otomatis sinkron ke `/overlay`.

---

## 5. Menghubungkan TikFinity ke Game

Pilih salah satu dari 2 cara berikut (**Cara A jauh lebih cepat & direkomendasikan**):

### Cara A: TikFinity Desktop WebSocket (1 Klik — Paling Praktis)
1. Buka aplikasi **TikFinity Desktop** dan login ke akun TikTok Anda.
2. Masuk ke menu **Pengaturan (Settings)** → tab **Integrasi (Integrations)**.
3. Klik **`Event API`** (`ws://localhost:21213/`) dan pastikan statusnya **Aktif (ON)**.
4. Buka halaman Studio Control kita (`http://localtest.me:3000`), klik tombol kuning **`Setup TikFinity & OBS`** di pojok kanan atas.
5. Pada bagian **2. Koneksi Langsung TikFinity Desktop WebSocket**, klik tombol hijau **`Hubungkan WebSocket`** (`ws://localtest.me:21213/`).
   - *(Jika gagal dengan `localtest.me`, ubah kolom URL menjadi `ws://localhost:21213/` lalu klik Hubungkan lagi.)*
6. Jika berhasil, badge di header Studio Control akan berubah hijau menjadi **`TikFinity WS: Live`**.

### Cara B: Alternatif via Webhook (Untuk TikFinity Web Browser / Desktop)
1. Di Studio Control (`http://localtest.me:3000`), klik **`Setup TikFinity & OBS`** lalu salin 4 URL Webhook (**Comment**, **Like**, **Follow**, **Gift**).
2. Di TikFinity, buka menu **Tindakan (Actions & Events)** → pilih tab **`Tindakan`** → klik **`+ Tindakan Baru`**.
3. Buat 4 tindakan (misal: `SPMB Komentar`, `SPMB Like`, `SPMB Follow`, `SPMB Gift`), aktifkan opsi **`Trigger Webhook` / `Picu Webhook`**, lalu tempel URL yang sesuai dari langkah 1 dan **Simpan**.
4. Pindah ke tab **`Event`** → klik **`+ Event Baru`** → hubungkan masing-masing pemicu (**Komentar / Any comment**, **Like**, **Follow**, **Gift / Any gift**) ke tindakan yang baru dibuat → **Simpan**.

### Tes Koneksi Sebelum Live
Di TikFinity (menu **Tindakan → Event**), klik tombol **`Simulasi follow`** (atau pilih simulasi Chat/Like/Gift). Karakter 3D harus langsung muncul di Studio Control (`/`).

---

## 6. Memasang Overlay di TikTok LIVE Studio / OBS Studio

### Di TikTok LIVE Studio
1. Buka **TikTok LIVE Studio** dan pilih layout **Portrait / Vertikal (`1080 × 1920`)**.
2. Klik **`Add Source` (Tambah Sumber)** → pilih **`Link` / `Browser Source`**.
3. Masukkan URL:
   - **`http://localtest.me:3000/overlay`** *(Recommended — audio diambil dari halaman Studio Control `/` agar suara TTS Bahasa Indonesia penuh & tidak dobel)*.
   - Atau **`http://localtest.me:3000/overlay?audio=1`** *(jika ingin audio langsung keluar dari Browser Source dan Anda menutup/mute halaman `/`)*.
4. Atur ukuran Browser Source menjadi:
   - **Width (Lebar):** `1080`
   - **Height (Tinggi):** `1920`
   - **FPS:** `60`
5. Pastikan sumber audio browser Studio Control (`/`) masuk ke mixer audio LIVE Studio agar penonton mendengar SFX & TTS.

### Di OBS Studio
1. Atur **Settings → Video**: Base & Output Resolution ke **`1080x1920`**, FPS **`60`**.
2. Di panel **Sources**, klik **`+`** → pilih **`Browser`**.
3. Isi **URL:** `http://localtest.me:3000/overlay` (atau tambah `?audio=1`), **Width:** `1080`, **Height:** `1920`, **Custom FPS:** `60` → klik **OK**.

---

## 7. Checklist Sebelum Klik "Go LIVE"

- [ ] Server lokal berjalan (`npm run dev` atau `npm start`) dan tidak ditutup selama Live.
- [ ] Di `http://localtest.me:3000`, status **`SSE Aktif`** dan **`TikFinity WS: Live`** berwarna hijau.
- [ ] Klik **Reset Sesi** di tab Statistik agar seluruh skor jurusan & counter mulai dari `0`.
- [ ] Mode Demo Otomatis dalam posisi **`Stop`**.
- [ ] Klik **`👔 Tes Diterima`** dan **`🥾 Tes Ditendang`** sekali untuk memastikan animasi 3D, SFX, dan suara TTS terdengar di preview Live (lalu klik **Reset Sesi** lagi).
- [ ] Mulai Live di TikTok LIVE Studio — TikFinity akan otomatis tersambung begitu siaran dimulai!

### Aturan Main untuk Dibacakan Host ke Penonton
- **Daftar Jurusan (Komentar):**
  - `BD` / `bisnis` / `digital` / `bisdig` / `marketing` / `1` → **Bisnis Digital**
  - `AK` / `akl` / `akuntansi` / `keuangan` / `2` → **Akuntansi**
  - `PH` / `hotel` / `perhotelan` / `pariwisata` / `3` → **Perhotelan**
  - `RPL` / `pplg` / `coding` / `software` / `4` → **Rekayasa Perangkat Lunak**
  - `FARMASI` / `kefarmasian` / `lpkk` / `lpkkk` / `apotek` / `obat` / `5` → **Kefarmasian**
- **Tap-Tap Layar (Like):** Menaikkan **Mood Petugas** agar peluang lolos lebih tinggi!
- **Follow:** Langsung masuk **Jalur Prestasi VIP ★** (Anti-Tendang + Gerbang Bintang Emas + 4 Air Mancur Kembang Api Dingin + Sayap Emas + Topi Toga Emas + Kembang Api 3D).
- **Gift:** Langsung masuk **Jalur Beasiswa VIP 🏆** (+2 Poin Jurusan + Hujan Piala Emas + Petugas Joget!).

---

## 8. Update Kode Saat Sedang LIVE (Skor Aman Tanpa Reset!)

- **Auto-Save Sesi Live (`data/spmb-session.json`):** Seluruh skor 5 jurusan, total masuk/tolak, likes, VIP, gift, spam diblokir, dan log aktivitas otomatis tersimpan ke file lokal. Jika server perlu di-restart di tengah Live, **semua skor langsung kembali utuh persis seperti sebelum restart** — skor hanya kembali ke `0` saat Anda mengklik tombol **`Reset`**.
- **Update Tanpa Mematikan Server (`npm run dev`):** Buka terminal baru lalu jalankan `git pull origin master`. Next.js otomatis memuat perubahan (Hot Reload) tanpa memutus siaran.
- **Tombol `🔄 Sync` di Header Studio:** Jika setelah update kode ingin menyegarkan tampilan `/overlay` di TikTok LIVE Studio / OBS tanpa membongkar pengaturan Browser Source, cukup klik **`🔄 Sync`** di sebelah tombol **`/overlay`** pada header Studio Control (`/`).

---

## 9. Troubleshooting Singkat

| Masalah | Solusi |
| :--- | :--- |
| **`http://localtest.me:3000` tidak bisa dibuka** | Pastikan server sudah dijalankan (`npm run dev`) dan perangkat terhubung ke internet agar DNS `localtest.me` mengarah ke `127.0.0.1`. Sebagai cadangan lokal, buka `http://localhost:3000` di browser. |
| **Suara SFX / TTS terdengar dobel / menggema** | Jangan aktifkan audio di kedua halaman bersamaan. Gunakan `http://localtest.me:3000/overlay` (tanpa `?audio=1`) di OBS/TikTok LIVE Studio, dan biarkan audio aktif hanya di halaman Studio Control (`/`). |
| **Suara SFX belum bunyi saat baru buka `/`** | Browser memblokir audio otomatis sebelum ada interaksi. Klik tombol apa saja di halaman Studio Control (misal **Tes SFX & Suara TTS**) untuk membuka kunci audio. |
| **WebSocket TikFinity gagal terhubung** | Pastikan aplikasi **TikFinity Desktop** (bukan web browser) sedang terbuka, lalu aktifkan **Pengaturan → Integrasi → Event API (`ws://localhost:21213/`)**. Coba ubah URL di modal Setup menjadi `ws://localhost:21213/`. |
| **Port 3000 sudah dipakai aplikasi lain** | Tutup terminal/proses Node.js lain yang memakai port 3000, lalu jalankan ulang `npm run dev`. |
