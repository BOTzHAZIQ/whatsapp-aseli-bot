# 🤖 Aseli_BOT — WhatsApp Multi-Function Bot

![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18.0.0-339933?style=flat-square&logo=node.js&logoColor=white)
![Baileys](https://img.shields.io/badge/WhatsApp-Baileys%20v7-25D366?style=flat-square&logo=whatsapp&logoColor=white)
![Gemini AI](https://img.shields.io/badge/AI-Gemini%202.5%20Flash-4285F4?style=flat-square&logo=google&logoColor=white)
![FFmpeg](https://img.shields.io/badge/Media-FFmpeg-007808?style=flat-square&logo=ffmpeg&logoColor=white)

**Aseli_BOT** ialah sebuah projek **WhatsApp Multi-Function Bot** berstruktur modular yang dibangunkan menggunakan **Node.js (ESM)** dan pustaka [`@whiskeysockets/baileys`](https://github.com/WhiskeySockets/Baileys). Bot ini menyepadukan AI generatif **Google Gemini 2.5 Flash**, pemprosesan media **FFmpeg** (termasuk **Animated Sound Sticker** berasaskan protobuf `StickerMessage` medan 26), serta permainan mini interaktif dengan sistem penyimpanan skor tempatan.

---

## ✨ Ciri-Ciri Utama

| Arahan | Alias | Penerangan |
| :--- | :--- | :--- |
| `.menu` | `.help`, `.bantuan` | Memaparkan senarai semua arahan secara dinamik beserta maklumat bot, pemilik, dan uptime. |
| `.profile` | `.status`, `.me` | Memaparkan kad **Panel Status Peribadi** pengguna (Nama & Tag, Status Owner/Member, Pangkat/Level, Skor Game, Jumlah Arahan, Bio & Tarikh Daftar). |
| `.setbio <teks>` | `.bio` | Menetapkan bio/status peribadi anda sendiri (maksimum 100 aksara) yang dipaparkan dalam `.profile`. |
| `.ai <soalan>` | `.gemini`, `.tanya` | Berinteraksi dengan **Google Gemini AI** melalui SDK rasmi `@google/genai` (dilengkapi cuba semula automatik & model sandaran jika ralat 503). |
| `.s` | `.sticker` | Menukar gambar atau video pendek yang dihantar/dibalas kepada sticker WhatsApp (`WebP 512x512`) lengkap dengan metadata EXIF. |
| `.sa` | `.asticker`, `.soundsticker` | Menukar video beraudio kepada **WhatsApp Animated Sound Sticker** dengan menggabungkan animasi `WebP` dan audio `Ogg/Opus` melalui protobuf `StickerMessage` medan `26`. |
| `.tebakata` | `.tekakata` | Permainan teka kata interaktif dalam chat dengan sistem skor & papan pendahulu yang disimpan dalam `database.json`. |
| `.hint` / `.nyerah` / `.skor` | `.tebakata hint\|nyerah\|skor` | Minta petunjuk huruf, tamatkan pusingan, atau lihat papan pendahulu Top 10 pemain. |

---

## 📁 Struktur Projek

```text
Whatsapp-bot-aseli/
├── commands/                  # Folder arahan modular (dimuatkan secara automatik)
│   ├── ai.js                  # Integrasi Google Gemini AI + retry 503 & fallback (.ai)
│   ├── menu.js                # Paparan menu dinamik & info bot (.menu)
│   ├── profile.js             # Panel Status Peribadi pengguna (.profile / .status / .me)
│   ├── setbio.js              # Tetapan bio peribadi pengguna (.setbio)
│   ├── soundsticker.js        # Pembuat Animated Sound Sticker (.sa / .asticker)
│   ├── sticker.js             # Pembuat Sticker gambar & video (.s / .sticker)
│   └── tebakata.js            # Mini game Teka Kata & sistem skor (.tebakata)
├── utils/                     # Modul utiliti boleh guna semula
│   ├── database.js            # Rekod automatik profil, bio, pangkat & skor dalam database.json
│   ├── exif.js                # Suntikan metadata EXIF sticker WhatsApp (packname & author)
│   ├── ffmpeg.js              # Penukaran media WebP & pengekstrakan audio Ogg/Opus
│   ├── media.js               # Pengesanan & muat turun media terus atau quoted message
│   └── soundStickerProto.js   # Patch runtime protobuf StickerMessage medan 26 (audioMessage)
├── .env.example               # Templat konfigurasi persekitaran untuk GitHub
├── .gitignore                 # Melindungi fail sensitif daripada dimuat naik ke GitHub
├── config.js                  # Konfigurasi pusat bot daripada fail .env
├── index.js                   # Titik masuk utama Baileys, pemuat arahan & paparan QR
├── package.json               # Kebergantungan dan skrip projek
└── README.md                  # Dokumentasi projek
```

---

## 🪪 Panel Status Peribadi & Sistem Pangkat (`database.json`)

Setiap kali pengguna menghantar arahan yang sah, profil mereka direkodkan dan dikemas kini secara automatik dalam `database.json` (Nama, JID, Tarikh Daftar, Jumlah Arahan Digunakan, Skor `.tebakata`, dan Bio).

Pangkat dan tahap (*level*) dikira secara automatik berdasarkan formula **`XP = Skor Game + (Jumlah Arahan × 10)`**:
- 🌱 **Pemula** — `0 – 99 XP`
- ⚡ **Aktif** — `100 – 349 XP`
- 🔥 **Veteran** — `350 – 799 XP`
- 🏆 **Legenda** — `800+ XP`

---

## 🛠️ Keperluan Sistem

Pastikan persekitaran anda mempunyai perisian berikut sebelum memasang projek ini:

1. **Node.js** versi `18.0.0` atau lebih baharu (disyorkan LTS terkini).
2. **FFmpeg & FFprobe** dipasang dan boleh diakses melalui `PATH` sistem.
   - **Windows (Winget):** `winget install Gyan.FFmpeg`
   - **macOS (Homebrew):** `brew install ffmpeg`
   - **Linux (Ubuntu/Debian):** `sudo apt install ffmpeg`
3. **Kunci API Google Gemini** yang sah daripada [Google AI Studio](https://aistudio.google.com/).

---

## 🚀 Cara Pemasangan & Menjalankan Bot

1. **Klon repositori ini:**
   ```bash
   git clone https://github.com/<username-anda>/Whatsapp-bot-aseli.git
   cd Whatsapp-bot-aseli
   ```

2. **Pasang semua kebergantungan (dependencies):**
   ```bash
   npm install
   ```

3. **Sediakan fail konfigurasi `.env`:**
   Salin `.env.example` kepada `.env`:
   ```bash
   cp .env.example .env
   ```
   Kemaskini nilai dalam fail `.env`:
   ```env
   GEMINI_API_KEY=masukkan_kunci_api_gemini_anda
   BOT_NAME=Aseli_BOT
   OWNER_NAME=BOTzHAZIQ
   OWNER_NUMBER=601116595988
   PREFIX=.
   AUTH_FOLDER=auth_info
   ```

4. **Jalankan bot:**
   ```bash
   npm start
   ```

5. **Imbas Kod QR:**
   Buka aplikasi **WhatsApp** di telefon anda → **Peranti Dipautkan (Linked Devices)** → **Pautkan Peranti (Link a Device)** → Imbas kod QR yang dipaparkan pada terminal.

---

## 🔧 Nota Teknikal: Animated Sound Sticker (Medan 26)

WhatsApp melaksanakan *Animated Sound Sticker* dengan menyisipkan objek protobuf `AudioMessage` (`audio/ogg; codecs=opus`) pada **medan 26** di dalam `StickerMessage` (`wire tag = (26 << 3) | 2 = 210`).

Modul [`utils/soundStickerProto.js`](utils/soundStickerProto.js) mengemas kini `proto.Message.StickerMessage` pada masa jalan (*runtime*) tanpa perlu mengubah fail di dalam `node_modules`. Apabila pengguna menghantar `.sa` atau `.asticker`:
1. `FFmpeg` menjana fail animasi **WebP 512×512** (dioptimumkan bawah 900KB) serta mengekstrak audio **Ogg/Opus 48kHz**.
2. Kedua-dua aset dimuat naik ke pelayan media WhatsApp menggunakan `prepareWAMessageMedia`.
3. `AudioMessage` disisipkan ke medan `26` dalam `StickerMessage` dan dihantar melalui `sock.relayMessage()`.

---

## 🔒 Keselamatan GitHub

Fail `.gitignore` telah dikonfigurasikan siap sedia untuk menghalang fail sensitif daripada terdedah di repositori awam:
- `.env` — Kunci API & maklumat konfigurasi peribadi
- `auth_info/` & `session/` — Kredensial sesi log masuk WhatsApp
- `database.json` — Data skor tempatan pengguna
- `node_modules/` & `temp/` — Kebergantungan dan fail sementara media

---

## 👤 Pemilik & Kredit

- **Nama Bot:** Aseli_BOT
- **Pemilik / Pembangun:** BOTzHAZIQ
- **Lesen:** MIT
