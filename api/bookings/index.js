// /api/bookings — создание заявки (публично) и список (только админ).
// Заказы еды через сайт отключены: никаких ссылок на меню и предзаказ.
const jwt = require('jsonwebtoken');

const dbModule = require('../../lib/db');
const db = typeof dbModule.query === 'function' ? dbModule : (dbModule.pool || dbModule.default || dbModule);

const SITE_PHONE = '+375 29 398-00-98';

function readAdmin(req) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token || !process.env.JWT_SECRET) return null;
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (e) { return null; }
}

function normalizePhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.length === 9) d = '375' + d;
  else if (d.startsWith('80') && d.length === 11) d = '375' + d.slice(2);
  return d.length >= 11 && d.length <= 13 ? '+' + d : null;
}

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleString('ru-RU', {
      timeZone: 'Europe/Minsk', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  } catch (e) { return String(iso); }
}

async function notifyTelegram(booking) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return;
  const text =
    '🔔 Новая бронь №' + booking.id + '\n\n' +
    '👤 ' + booking.name + '\n' +
    '📞 ' + booking.phone + '\n' +
    '👥 Гостей: ' + booking.guests + '\n' +
    '🗓 ' + fmtDate(booking.booking_date) + '\n\n' +
    'Подтвердите или отклоните кнопкой ниже.';
  try {
    await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chat,
        text,
        reply_markup: {
          inline_keyboard: [[
            { text: '✅ Подтвердить', callback_data: 'booking_approve_' + booking.id },
            { text: '❌ Отклонить', callback_data: 'booking_reject_' + booking.id }
          ]]
        }
      })
    });
  } catch (e) { /* уведомление не должно ломать создание брони */ }
}

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      if (!readAdmin(req)) return res.status(401).json({ error: 'Требуется авторизация' });
      const { rows } = await db.query('SELECT * FROM bookings ORDER BY booking_date DESC');
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      const body = req.body || {};
      const name = String(body.name || '').trim();
      const phone = normalizePhone(body.phone);
      const guests = parseInt(body.guests, 10);
      const when = new Date(body.booking_date);

      if (name.length < 2 || name.length > 100) return res.status(400).json({ error: 'Укажите имя (2–100 символов).' });
      if (!phone) return res.status(400).json({ error: 'Укажите корректный телефон.' });
      if (!Number.isInteger(guests) || guests < 1 || guests > 50) return res.status(400).json({ error: 'Количество гостей: от 1 до 50.' });
      if (isNaN(when.getTime())) return res.status(400).json({ error: 'Не удалось распознать дату и время.' });
      if (when.getTime() < Date.now() - 60000) return res.status(400).json({ error: 'Это время уже прошло — выберите другую дату.' });
      if (when.getTime() > Date.now() + 365 * 864e5) return res.status(400).json({ error: 'Слишком далёкая дата. Позвоните нам: ' + SITE_PHONE });

      const chatId = body.telegram_chat_id ? String(body.telegram_chat_id) : null;
      const { rows } = await db.query(
        `INSERT INTO bookings (name, phone, guests, booking_date, telegram_chat_id, status)
         VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING *`,
        [name, phone, guests, when.toISOString(), chatId]
      );
      const booking = rows[0];
      await notifyTelegram(booking);
      return res.status(201).json({ id: booking.id, status: booking.status, booking_date: booking.booking_date });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error('bookings error:', e);
    return res.status(500).json({ error: 'Не удалось сохранить заявку. Позвоните: ' + SITE_PHONE });
  }
};