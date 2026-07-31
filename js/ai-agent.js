/**
 * FIGHTBOX BANDUNG — AI Agent Engine & Google API Integrator
 * Handles natural language inquiries for WhatsApp & Instagram
 */

// Mock Database / Google Sheets Sync State
let fightboxPrices = {
  "privat_single": { name: "Privat 1-on-1 Muay Thai / Boxing", price: "Rp 150.000 / sesi", detail: "1 Jam bersama Pelatih Pro + Pad Work & Sarung" },
  "privat_couple": { name: "Privat Couple / 2 Orang", price: "Rp 250.000 / sesi", detail: "1 Jam untuk 2 orang bersama 1 Pelatih" },
  "drop_in": { name: "Drop-In Regular Pass", price: "Rp 60.000 / sesi", detail: "Akses 1 kali latihan kelas Muay Thai / Boxing" },
  "member_1m": { name: "Membership 1 Bulan Unlimited", price: "Rp 500.000 / bulan", detail: "Latihan sepuasnya tanpa batas sesi selama 30 hari" },
  "member_student": { name: "Membership Pelajar / Mahasiswa", price: "Rp 400.000 / bulan", detail: "Tunjukkan Kartu Tanda Pelajar (KTP/KTM aktif)" }
};

// Mock Google Calendar Events for Coaches
let coachCalendars = {
  "alex": [
    { date: getFormattedDate(0), time: "10:00", duration: 60, status: "BUSY", title: "Privat Booking (Rian)" },
    { date: getFormattedDate(0), time: "16:00", duration: 60, status: "FREE", title: "Available Slot" },
    { date: getFormattedDate(1), time: "10:00", duration: 60, status: "FREE", title: "Available Slot" },
    { date: getFormattedDate(1), time: "16:00", duration: 60, status: "FREE", title: "Available Slot" },
    { date: getFormattedDate(1), time: "19:00", duration: 60, status: "BUSY", title: "Privat Booking (Budi)" }
  ],
  "rama": [
    { date: getFormattedDate(0), time: "09:00", duration: 60, status: "FREE", title: "Available Slot" },
    { date: getFormattedDate(0), time: "14:00", duration: 60, status: "BUSY", title: "Privat Booking (Dodi)" },
    { date: getFormattedDate(1), time: "10:00", duration: 60, status: "BUSY", title: "Privat Booking (Maya)" },
    { date: getFormattedDate(1), time: "14:00", duration: 60, status: "FREE", title: "Available Slot" },
    { date: getFormattedDate(1), time: "16:00", duration: 60, status: "FREE", title: "Available Slot" }
  ],
  "putri": [
    { date: getFormattedDate(0), time: "15:00", duration: 60, status: "FREE", title: "Available Slot" },
    { date: getFormattedDate(1), time: "11:00", duration: 60, status: "FREE", title: "Available Slot" },
    { date: getFormattedDate(1), time: "15:00", duration: 60, status: "BUSY", title: "Privat Booking (Siti)" }
  ]
};

// Helper date formatter: offset 0 = today, 1 = tomorrow, etc.
function getFormattedDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

function formatDateIndo(dateStr) {
  const dateObj = new Date(dateStr);
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  return dateObj.toLocaleDateString('id-ID', options);
}

/**
 * AI NLP Parser for incoming message
 */
function parseCustomerIntent(messageText) {
  const text = messageText.toLowerCase();
  
  // Detect Coach Name
  let coach = null;
  if (text.includes("alex")) coach = "alex";
  else if (text.includes("rama")) coach = "rama";
  else if (text.includes("putri")) coach = "putri";

  // Detect Date
  let date = getFormattedDate(0); // default today
  let dateLabel = "hari ini";
  if (text.includes("besok")) {
    date = getFormattedDate(1);
    dateLabel = "besok";
  } else if (text.includes("lusa")) {
    date = getFormattedDate(2);
    dateLabel = "lusa";
  }

  // Detect Time Slot (HH:00)
  let time = null;
  const timeMatch = text.match(/(jam|pukul)?\s*(\d{1,2})(:00|\.00)?\s*(pagi|siang|sore|malam)?/i);
  if (timeMatch) {
    let hour = parseInt(timeMatch[2]);
    const modifier = timeMatch[4];
    
    if (modifier === "sore" || modifier === "malam") {
      if (hour < 12) hour += 12;
    } else if (modifier === "siang") {
      if (hour < 12 && hour !== 12) hour += 12;
    }
    
    time = (hour < 10 ? '0' : '') + hour + ':00';
  }

  // Detect Inquiry Type
  let isScheduleQuery = text.includes("kosong") || text.includes("jadwal") || text.includes("bisa") || text.includes("ada") || text.includes("slot") || text.includes("privat");
  let isPriceQuery = text.includes("harga") || text.includes("biaya") || text.includes("pricelist") || text.includes("bayar") || text.includes("paket");

  return {
    raw: messageText,
    coach,
    date,
    dateLabel,
    time,
    isScheduleQuery,
    isPriceQuery
  };
}

/**
 * Main AI Agent Decision Logic
 */
function processFightboxAIAgent(messageText) {
  const parsed = parseCustomerIntent(messageText);

  // 1. Price Inquiry Only
  if (parsed.isPriceQuery && !parsed.coach && !parsed.time) {
    return generatePriceResponse();
  }

  // 2. Schedule Inquiry for Trainer
  if (parsed.coach) {
    const coachNameUpper = "Coach " + parsed.coach.charAt(0).toUpperCase() + parsed.coach.slice(1);
    const targetDate = parsed.date;
    const targetTime = parsed.time || "16:00"; // default sample hour

    // Check Google Calendar FreeBusy
    const availability = checkCalendarAvailability(parsed.coach, targetDate, targetTime);
    const priceInfo = fightboxPrices["privat_single"];

    if (availability.isFree) {
      return {
        status: "FREE",
        coach: coachNameUpper,
        dateStr: formatDateIndo(targetDate),
        time: targetTime,
        message: `Halo Kak! 👋\n\nUntuk **${coachNameUpper}** pada hari **${formatDateIndo(targetDate)} pukul ${targetTime} WIB** statusnya **KOSONG & TERSEDIA** 🥊✨\n\n` +
                 `💰 **Biaya Sesi Privat 1-on-1**: ${priceInfo.price}\n` +
                 `📌 *Fasilitas*: Ring boxing 2 lantai, pad work personal, sarung tangan & ruang ganti AC.\n\n` +
                 `Apakah Kakak berminat untuk **mengunci slot jadwal** ini sekarang sebelum terisi member lain? 😊`
      };
    } else {
      // Find Alternative Open Slots on the same date
      const alternatives = findAlternativeSlots(parsed.coach, targetDate);
      let altMsg = "";
      if (alternatives.length > 0) {
        altMsg = `Tentu kami ada rekomendasi slot kosong untuk ${coachNameUpper} pada hari tersebut:\n` +
                 alternatives.map(t => `• Jam **${t} WIB**`).join('\n') + `\n\nApakah Kakak ingin mengambil salah satu jam di atas?`;
      } else {
        altMsg = `Kakak bisa mencoba jadwal hari lain atau bersama pelatih pro kami yang lain (Coach Alex / Coach Rama / Coach Putri).`;
      }

      return {
        status: "BUSY",
        coach: coachNameUpper,
        dateStr: formatDateIndo(targetDate),
        time: targetTime,
        message: `Halo Kak! 👋\n\nMohon maaf, untuk **${coachNameUpper}** pada hari **${formatDateIndo(targetDate)} pukul ${targetTime} WIB** jadwalnya **SUDAH TERISI / BUSY** 🙏.\n\n${altMsg}`
      };
    }
  }

  // 3. General Greeting / Unrecognized Query Fallback
  return {
    status: "GENERAL",
    message: `Halo! Selamat datang di **FIGHTBOX BANDUNG** — Camp Muay Thai & Boxing Terbesar di Bandung 🔥🥊\n\n` +
             `Saya AI Assistant FIGHTBOX. Ada yang bisa saya bantu?\n` +
             `• *Cek ketersediaan Coach* (Contoh: "Apakah Coach Alex kosong besok jam 4 sore?")\n` +
             `• *Cek Pricelist & Paket* (Contoh: "Berapa harga privat Muay Thai?")`
  };
}

/**
 * Check Google Calendar mock / live state
 */
function checkCalendarAvailability(coachKey, date, time) {
  const events = coachCalendars[coachKey] || [];
  const busyEvent = events.find(e => e.date === date && e.time === time && e.status === "BUSY");
  
  return {
    isFree: !busyEvent,
    event: busyEvent
  };
}

/**
 * Find alternative free slots for a coach on a date
 */
function findAlternativeSlots(coachKey, date) {
  const possibleHours = ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00", "19:00"];
  const events = coachCalendars[coachKey] || [];
  
  return possibleHours.filter(h => {
    const isBusy = events.some(e => e.date === date && e.time === h && e.status === "BUSY");
    return !isBusy;
  });
}

function generatePriceResponse() {
  let text = `🔥 **PRICELIST FIGHTBOX BANDUNG** 🔥\n\n`;
  for (let key in fightboxPrices) {
    let item = fightboxPrices[key];
    text += `🥊 **${item.name}**\n   💰 ${item.price}\n   ℹ️ ${item.detail}\n\n`;
  }
  text += `Semua paket sudah termasuk fasilitas gym 2 lantai & locker room!\nIngin konsultasi jadwal privat dengan Coach tertentu?`;
  
  return {
    status: "PRICE_INFO",
    message: text
  };
}
