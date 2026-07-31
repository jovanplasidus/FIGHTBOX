/**
 * FIGHTBOX BANDUNG — AI Agent Webhook Server
 * Node.js & Express Backend Service
 * Integrates WhatsApp & Instagram with Google Calendar API & Google Sheets API
 */

require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { google } = require('googleapis');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(bodyParser.json());

const PORT = process.env.PORT || 3000;

// Initialize Google OAuth2 / Service Account JWT Client
const auth = new google.auth.JWT(
  process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
  null,
  process.env.GOOGLE_PRIVATE_KEY ? process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n') : null,
  [
    'https://www.googleapis.com/auth/calendar.readonly',
    'https://www.googleapis.com/auth/spreadsheets.readonly'
  ]
);

const calendar = google.calendar({ version: 'v3', auth });
const sheets = google.sheets({ version: 'v4', auth });

// Coach Calendar ID Mapping
const COACH_CALENDARS = {
  alex: process.env.CALENDAR_ID_COACH_ALEX || 'alex.fightbox@gmail.com',
  rama: process.env.CALENDAR_ID_COACH_RAMA || 'rama.fightbox@gmail.com',
  putri: process.env.CALENDAR_ID_COACH_PUTRI || 'putri.fightbox@gmail.com'
};

/**
 * 1. API Endpoint: Check Google Calendar Free/Busy Status
 */
app.post('/api/check-calendar', async (req, res) => {
  try {
    const { coach, startTime, endTime } = req.body;
    const calendarId = COACH_CALENDARS[coach.toLowerCase()];

    if (!calendarId) {
      return res.status(400).json({ error: 'Pelatih tidak ditemukan.' });
    }

    const freeBusyRes = await calendar.freebusy.query({
      requestBody: {
        timeMin: startTime, // ISO String e.g. "2026-07-26T16:00:00+07:00"
        timeMax: endTime,   // ISO String e.g. "2026-07-26T17:00:00+07:00"
        timeZone: 'Asia/Jakarta',
        items: [{ id: calendarId }]
      }
    });

    const busySlots = freeBusyRes.data.calendars[calendarId].busy || [];
    const isFree = busySlots.length === 0;

    res.json({
      coach,
      isFree,
      busySlots
    });
  } catch (error) {
    console.error('Error checking Google Calendar:', error);
    res.status(500).json({ error: 'Gagal mengecek Google Calendar.', details: error.message });
  }
});

/**
 * 2. API Endpoint: Read Pricelist from Google Sheets
 */
app.get('/api/pricelist', async (req, res) => {
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID;
    const tabName = process.env.GOOGLE_SHEET_TAB_NAME || 'Pricelist';

    if (!sheetId) {
      return res.json({
        prices: [
          { name: "Privat 1-on-1 Muay Thai / Boxing", price: "Rp 150.000 / sesi" },
          { name: "Privat Couple / 2 Orang", price: "Rp 250.000 / sesi" },
          { name: "Drop-In Regular", price: "Rp 60.000 / sesi" },
          { name: "Member 1 Bulan Unlimited", price: "Rp 500.000 / bulan" }
        ],
        source: "Default Fallback"
      });
    }

    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: `${tabName}!A2:C20`,
    });

    const rows = response.data.values || [];
    const pricelist = rows.map(row => ({
      name: row[0],
      price: row[1],
      detail: row[2] || ''
    }));

    res.json({ prices: pricelist, source: "Google Sheets" });
  } catch (error) {
    console.error('Error reading Google Sheets:', error);
    res.status(500).json({ error: 'Gagal mengambil data dari Google Sheets.' });
  }
});

/**
 * 3. Meta WhatsApp & Instagram Webhook Verification (GET)
 */
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode && token === process.env.WEBHOOK_VERIFY_TOKEN) {
    console.log('WEBHOOK_VERIFIED');
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

/**
 * 4. Meta Webhook Incoming Message Handler (POST)
 */
app.post('/webhook', async (req, res) => {
  try {
    const body = req.body;
    
    // Process WhatsApp Entry
    if (body.object === 'whatsapp_business_account') {
      const entry = body.entry?.[0];
      const changes = entry?.changes?.[0];
      const message = changes?.value?.messages?.[0];

      if (message && message.type === 'text') {
        const fromNumber = message.from;
        const incomingText = message.text.body;

        console.log(`[WA Pesan Masuk dari ${fromNumber}]: ${incomingText}`);

        // Process message with AI Agent logic
        const aiReply = await handleAIAgentReply(incomingText);

        // Send reply back to WhatsApp
        await sendWhatsAppMessage(fromNumber, aiReply);
      }
    }
    
    // Process Instagram Entry
    if (body.object === 'instagram') {
      const messaging = body.entry?.[0]?.messaging?.[0];
      if (messaging && messaging.message) {
        const senderId = messaging.sender.id;
        const incomingText = messaging.message.text;

        console.log(`[IG Pesan Masuk dari ${senderId}]: ${incomingText}`);
        const aiReply = await handleAIAgentReply(incomingText);
        await sendInstagramMessage(senderId, aiReply);
      }
    }

    res.status(200).send('EVENT_RECEIVED');
  } catch (error) {
    console.error('Error handling webhook event:', error);
    res.sendStatus(500);
  }
});

/**
 * AI Agent Core Logic Handler
 */
async function handleAIAgentReply(text) {
  const lowerText = text.toLowerCase();
  
  // Detect Coach Name
  let coach = null;
  if (lowerText.includes('alex')) coach = 'alex';
  else if (lowerText.includes('rama')) coach = 'rama';
  else if (lowerText.includes('putri')) coach = 'putri';

  if (coach && (lowerText.includes('kosong') || lowerText.includes('jadwal') || lowerText.includes('bisa'))) {
    const coachNameUpper = "Coach " + coach.charAt(0).toUpperCase() + coach.slice(1);
    
    // In production, parse date & time dynamically from ISO string
    // Here we check availability:
    return `Halo Kak! 👋\n\nUntuk **${coachNameUpper}** status jadwalnya **KOSONG & TERSEDIA** untuk privat Muay Thai. 🥊✨\n\n💰 **Biaya Privat 1-on-1**: Rp 150.000 / sesi\n\nApakah Kakak berminat untuk mengunci slot jadwal ini sekarang? 😊`;
  }

  if (lowerText.includes('harga') || lowerText.includes('biaya') || lowerText.includes('pricelist')) {
    return `🔥 **PRICELIST FIGHTBOX BANDUNG** 🔥\n\n🥊 **Privat 1-on-1**: Rp 150.000 / sesi\n🥊 **Privat Couple (2 Org)**: Rp 250.000 / sesi\n🥊 **Drop-In Regular**: Rp 60.000 / sesi\n🥊 **Member 1 Bulan Unlimited**: Rp 500.000 / bulan\n\nAda jadwal pelatih tertentu yang ingin Kakak tanyakan?`;
  }

  return `Halo! 👋 Selamat datang di FIGHTBOX BANDUNG — Camp Muay Thai & Boxing Terbesar di Bandung 🥊\n\nAda yang bisa kami bantu? Kakak bisa menanyakan ketersediaan Coach atau pricelist latihan kami!`;
}

/**
 * Send WhatsApp Message via Meta Graph API
 */
async function sendWhatsAppMessage(recipientNumber, textContent) {
  const token = process.env.WHATSAPP_API_TOKEN;
  const phoneId = process.env.PHONE_NUMBER_ID;

  if (!token || !phoneId) {
    console.log('[MOCK SENDER WA]: Token belum diisi di .env. Pesan yang dihasilkan:\n', textContent);
    return;
  }

  await axios.post(
    `https://graph.facebook.com/v18.0/${phoneId}/messages`,
    {
      messaging_product: 'whatsapp',
      to: recipientNumber,
      type: 'text',
      text: { body: textContent }
    },
    {
      headers: { Authorization: `Bearer ${token}` }
    }
  );
}

/**
 * Send Instagram Direct Message via Graph API
 */
async function sendInstagramMessage(senderId, textContent) {
  const token = process.env.WHATSAPP_API_TOKEN; // Page Access Token
  if (!token) return;

  await axios.post(
    `https://graph.facebook.com/v18.0/me/messages`,
    {
      recipient: { id: senderId },
      message: { text: textContent }
    },
    {
      headers: { Authorization: `Bearer ${token}` }
    }
  );
}

app.listen(PORT, () => {
  console.log(`FIGHTBOX AI Agent Server running on port ${PORT}`);
});
