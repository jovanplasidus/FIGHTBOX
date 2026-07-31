# Panduan Setup AI Agent Otomatisasi FIGHTBOX Bandung

Panduan lengkap untuk Jovan & tim FIGHTBOX Bandung dalam mengaktifkan AI Agent yang terhubung dengan **Google Calendar** (cek jadwal pelatih), **Google Sheets** (cek harga), **WhatsApp**, dan **Instagram**.

---

## BAB 1: Setup Google Cloud Console (Google Calendar & Sheets API)

 agar AI Agent bisa membaca Google Calendar pelatih dan Google Sheets secara otomatis, kita perlu membuat **Service Account** di Google Cloud:

### Langkah 1: Buat Project & Service Account
1. Buka [Google Cloud Console](https://console.cloud.google.com/).
2. Buat Project Baru: Klik **Select a Project** -> **New Project** -> Beri nama `Fightbox-AI-Agent`.
3. Aktifkan APIs:
   - Buka **APIs & Services** -> **Library**.
   - Cari & Aktifkan **Google Calendar API**.
   - Cari & Aktifkan **Google Sheets API**.
4. Buat Service Account:
   - Buka **APIs & Services** -> **Credentials** -> Klik **Create Credentials** -> **Service Account**.
   - Beri nama `fightbox-agent` lalu klik **Create and Continue**.
   - Setelah Service Account dibuat, klik email Service Account tersebut (contoh: `fightbox-agent@fightbox-bandung.iam.gserviceaccount.com`).
5. Download Private Key JSON:
   - Masuk ke tab **Keys** -> **Add Key** -> **Create New Key** -> Pilih **JSON**.
   - File JSON akan terdownload. Simpan baik-baik file ini.

---

## BAB 2: Hubungkan Google Calendar Pelatih

Agar AI Agent dapat membaca kalender masing-masing coach (misal: Coach Alex, Coach Rama, Coach Putri):

1. Buka [Google Calendar](https://calendar.google.com/).
2. Di sebelah kiri bawah (My Calendars), pilih atau buat kalender khusus untuk pelatih (misal: `Jadwal Coach Alex`).
3. Masuk ke **Settings and Sharing** (Pengaturan dan Berbagi) kalender pelatih tersebut.
4. Pada bagian **Share with specific people or groups** (Bagikan dengan orang tertentu), klik **Add people**.
5. Masukkan email **Service Account** (contoh: `fightbox-agent@fightbox-bandung.iam.gserviceaccount.com`).
6. Berikan izin akses: **See all event details** (Lihat semua detail acara).
7. Copy **Calendar ID** yang terdapat di bagian *Integrate calendar* (biasanya berbentuk `xxx@group.calendar.google.com` atau email coach).
8. Paste Calendar ID ini ke file `.env` di variabel `CALENDAR_ID_COACH_ALEX`.

---

## BAB 3: Hubungkan Google Sheets (Pricelist)

1. Buka Google Sheets tabel harga FIGHTBOX yang biasa diupdate oleh mamah.
2. Klik tombol **Share** (Bagikan) di pojok kanan atas.
3. Tambahkan email **Service Account** (`fightbox-agent@fightbox-bandung.iam.gserviceaccount.com`) dengan akses **Viewer** (Pelihat).
4. Copy **Spreadsheet ID** dari URL Google Sheet tersebut:
   - URL: `https://docs.google.com/spreadsheets/d/1ABC123XYZ_THIS_IS_THE_ID/edit`
   - Salin kode `1ABC123XYZ_THIS_IS_THE_ID` dan paste ke file `.env` di variabel `GOOGLE_SHEET_ID`.

---

## BAB 4: Hubungkan WhatsApp Business & Instagram Webhook

### Pilihan A: Meta WhatsApp & Instagram Cloud API (Resmi)
1. Buka [Meta for Developers](https://developers.facebook.com/).
2. Buat App bertipe **Business**.
3. Tambahkan produk **WhatsApp** dan **Instagram Graph API**.
4. Di bagian **Webhook**:
   - Set Callback URL: `https://your-domain.com/webhook` (bisa menggunakan domain Vercel/Heroku/Railway tempat server Node.js di-deploy).
   - Set Verify Token: `fightbox_secret_token_123` (sesuai `.env`).
   - Subscribe ke event `messages`.

### Pilihan B: Tanpa Coding Kompleks (Menggunakan n8n / Make.com / Whapi)
Jika ingin menggunakan WhatsApp nomor HP biasa tanpa Meta API Resmi:
1. Anda bisa menggunakan provider WhatsApp Webhook seperti **Whapi.cloud** atau **WPPConnect**.
2. Arahkan webhook dari Whapi.cloud ke endpoint server Node.js `/webhook`.

---

## BAB 5: Jalankan Server Backend

1. Buka Terminal / PowerShell di folder `agent-backend`.
2. Install dependensi:
   ```bash
   npm install
   ```
3. Copy file `.env.example` menjadi `.env` dan lengkapi datanya:
   ```bash
   cp .env.example .env
   ```
4. Jalankan server:
   ```bash
   npm start
   ```
   Server akan berjalan di `http://localhost:3000`.

---

## FITUR UNGGULAN AI AGENT UNTUK FIGHTBOX:

1. **Natural Indonesian Conversation**: AI mengerti pertanyaan santai seperti *"Coach Alex kosong besok jam 4 sore?"*, *"Coach Rama jam 10 pagi kosong ga?"*, dll.
2. **Cek Slot Otomatis**: 
   - Jika **KOSONG**: AI akan menjawab ramah bahwa slot kosong, menyertakan biaya privat dari Google Sheets, dan menanyakan apakah pelanggan mau kuncikan (book) slot tersebut.
   - Jika **TERISI**: AI akan menjawab sopan bahwa slot jam tersebut terisi/busy, dan otomatis merekomendasikan jam lain di hari yang sama yang masih kosong.
3. **Harga Selalu Update**: AI mengambil pricelist langsung dari Google Sheets mamah secara real-time.
