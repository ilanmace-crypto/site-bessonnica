const pool = require('../../lib/db');
const TelegramBot = require('node-telegram-bot-api');
const verifyToken = require('../../lib/auth');

// GET - получить все бронирования (только для админа)
// POST - создать новое бронирование (публичный)
module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      if (!verifyToken(req)) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      const { status } = req.query;

      let query = 'SELECT * FROM bookings';
      let params = [];

      if (status) {
        query += ' WHERE status = $1';
        params.push(status);
      }

      query += ' ORDER BY created_at DESC';

      const result = await pool.query(query, params);
      res.status(200).json(result.rows);
    } else if (req.method === 'POST') {
      const { name, phone, guests, booking_date, telegram_chat_id } = req.body;

      const query = `
        INSERT INTO bookings (name, phone, guests, booking_date, telegram_chat_id)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `;
      const result = await pool.query(query, [
        name,
        phone,
        guests,
        booking_date,
        telegram_chat_id
      ]);

      const booking = result.rows[0];

      // Уведомляем админа в Telegram (ошибка не должна ломать создание брони)
      try {
        const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN);
        const adminChatId = process.env.TELEGRAM_CHAT_ID;
        if (adminChatId) {
          await bot.sendMessage(adminChatId, `
📩 Новая заявка на бронирование #${booking.id}

👤 Имя: ${name}
📞 Телефон: ${phone}
👥 Гостей: ${guests}
📅 Дата: ${new Date(booking_date).toLocaleString('ru-RU')}

Команда /pending — показать ожидающие заявки.
          `);
        }
      } catch (telegramError) {
        console.error('Telegram notify error:', telegramError);
      }

      res.status(201).json(booking);
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Bookings API error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
