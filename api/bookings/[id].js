const pool = require('../../lib/db');
const TelegramBot = require('node-telegram-bot-api');
const verifyToken = require('../../lib/auth');

// GET - публичный статус бронирования (только id, статус и детали — без имени/телефона)
// PUT - обновить статус бронирования (только для админа)
module.exports = async (req, res) => {
  const { id } = req.query;

  try {
    if (req.method === 'GET') {
      const result = await pool.query(
        'SELECT id, status, booking_date, guests, created_at FROM bookings WHERE id = $1',
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Booking not found' });
      }

      res.status(200).json(result.rows[0]);
      return;
    }

    if (!verifyToken(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (req.method === 'PUT') {
      const { status } = req.body;

      // Получаем информацию о бронировании
      const bookingQuery = 'SELECT * FROM bookings WHERE id = $1';
      const bookingResult = await pool.query(bookingQuery, [id]);

      if (bookingResult.rows.length === 0) {
        return res.status(404).json({ error: 'Booking not found' });
      }

      const booking = bookingResult.rows[0];

      // Обновляем статус
      const updateQuery = `
        UPDATE bookings
        SET status = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
        RETURNING *
      `;
      const result = await pool.query(updateQuery, [status, id]);

      // Если бронирование одобрено и есть telegram_chat_id, отправляем сообщение
      if (status === 'approved' && booking.telegram_chat_id) {
        const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN);

        const menuUrl = `${process.env.SITE_URL}/menu.html?booking_id=${id}`;

        const message = `
✅ Ваше бронирование одобрено!

📅 Дата: ${new Date(booking.booking_date).toLocaleString('ru-RU')}
👥 Количество гостей: ${booking.guests}

🍽️ Теперь вы можете сделать предварительный заказ:
${menuUrl}

Выберите блюда и добавьте их в корзину.
        `;

        await bot.sendMessage(booking.telegram_chat_id, message);
      }

      res.status(200).json(result.rows[0]);
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Booking update API error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
