const pool = require('../../lib/db');
const TelegramBot = require('node-telegram-bot-api');
const verifyToken = require('../../lib/auth');

// GET - получить все заказы (только для админа)
// POST - создать новый заказ (публичный, для клиентов с одобренным бронированием)
module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      if (!verifyToken(req)) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const result = await pool.query(`
        SELECT o.*, b.name AS booking_name, b.phone AS booking_phone, b.booking_date, b.guests
        FROM orders o
        LEFT JOIN bookings b ON b.id = o.booking_id
        ORDER BY o.created_at DESC
      `);

      res.status(200).json(result.rows);
    } else if (req.method === 'POST') {
      const { booking_id, items, total_price } = req.body;

      if (!booking_id || !Array.isArray(items) || items.length === 0 || !total_price) {
        return res.status(400).json({ error: 'booking_id, items и total_price обязательны' });
      }

      // Получаем информацию о бронировании
      const bookingResult = await pool.query('SELECT * FROM bookings WHERE id = $1', [booking_id]);

      if (bookingResult.rows.length === 0) {
        return res.status(404).json({ error: 'Booking not found' });
      }

      const booking = bookingResult.rows[0];

      if (booking.status !== 'approved') {
        return res.status(403).json({ error: 'Бронирование не одобрено' });
      }

      // Создаем заказ
      const orderResult = await pool.query(`
        INSERT INTO orders (booking_id, items, total_price)
        VALUES ($1, $2, $3)
        RETURNING *
      `, [booking_id, JSON.stringify(items), total_price]);

      const order = orderResult.rows[0];

      // Отправляем заказ в Telegram (ошибка Telegram не должна ломать заказ)
      try {
        const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN);
        const targetChatId = process.env.TELEGRAM_CHAT_ID;

        let orderText = `
📋 Новый заказ #${order.id}

👤 Имя: ${booking.name}
📞 Телефон: ${booking.phone}
📅 Дата бронирования: ${new Date(booking.booking_date).toLocaleString('ru-RU')}
👥 Гостей: ${booking.guests}

🍽️ Состав заказа:
        `;

        items.forEach((item, index) => {
          orderText += `\n${index + 1}. ${item.name} - ${item.price} BYN`;
          if (item.quantity > 1) {
            orderText += ` x${item.quantity}`;
          }
        });

        orderText += `\n\n💰 Итого: ${total_price} BYN`;

        const message = await bot.sendMessage(targetChatId, orderText);

        await pool.query(
          'UPDATE orders SET telegram_message_id = $1 WHERE id = $2',
          [message.message_id, order.id]
        );
      } catch (telegramError) {
        console.error('Telegram send error:', telegramError);
      }

      res.status(201).json(order);
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Orders API error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
