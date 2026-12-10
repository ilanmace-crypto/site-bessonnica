// /api/bookings/:id — статус заявки (публично, минимум данных) и смена статуса (админ).
// Подтверждение брони больше НЕ отправляет ссылку на меню: заказы еды через сайт отключены.
const jwt = require('jsonwebtoken');

const dbModule = require('../../lib/db');
const db = typeof dbModule.query === 'function' ? dbModule : (dbModule.pool || dbModule.default || dbModule);

const STATUSES = ['pending', 'approved', 'rejected'];
const SITE_PHONE = '+375 29 398-00-98';
const ADDRESS = 'Ошмяны, ул. Строителей, 36';

function readAdmin(req) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token || !process.env.JWT_SECRET) return null;
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (e) { return null; }
}

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleString('ru-RU', {
      timeZone: 'Europe/Minsk', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  } catch (e) { return String(iso); }
}

async function notifyGuest(booking) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !booking.telegram_chat_id) return;
  const text = booking.status === 'approved'
    ? '✅ Столик подтверждён!\n\n' + booking.name + ', гостей: ' + booking.guests + '\n🗓 ' + fmtDate(booking.booking_date) +
      '\n📍 ' + ADDRESS + '\n\nЖдём вас! Если планы изменятся — позвоните: ' + SITE_PHONE
    : '❌ К сожалению, столик на ' + fmtDate(booking.booking_date) + ' подтвердить не удалось.\n\nПозвоните нам, подберём другое время: ' + SITE_PHONE;
  try {
    await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: booking.telegram_chat_id, text })
    });
  } catch (e) { /* не критично */ }
}

module.exports = async (req, res) => {
  const id = parseInt(req.query.id, 10);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Некорректный ID' });

  try {
    if (req.method === 'GET') {
      const { rows } = await db.query('SELECT id, status, booking_date, guests FROM bookings WHERE id = $1', [id]);
      if (!rows.length) return res.status(404).json({ error: 'Бронирование не найдено' });
      return res.status(200).json(rows[0]);
    }

    if (req.method === 'PUT') {
      if (!readAdmin(req)) return res.status(401).json({ error: 'Требуется авторизация' });
      const status = String((req.body || {}).status || '').trim();
      if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Недопустимый статус' });
      const { rows } = await db.query('UPDATE bookings SET status = $1 WHERE id = $2 RETURNING *', [status, id]);
      if (!rows.length) return res.status(404).json({ error: 'Бронирование не найдено' });
      if (status === 'approved' || status === 'rejected') await notifyGuest(rows[0]);
      return res.status(200).json(rows[0]);
    }

    res.setHeader('Allow', 'GET, PUT');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error('booking [id] error:', e);
    return res.status(500).json({ error: 'Ошибка сервера' });
  }
};