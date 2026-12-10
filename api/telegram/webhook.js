const TelegramBot = require('node-telegram-bot-api');
const pool = require('../../lib/db');

const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN);

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { message, callback_query } = req.body;

    console.log('Webhook received:', {
      message: message ? {
        chat_id: message.chat.id,
        text: message.text,
        from: message.from
      } : null,
      callback_query: callback_query ? {
        from: callback_query.from.id,
        data: callback_query.data
      } : null,
      env: {
        CHAT_ID: process.env.TELEGRAM_CHAT_ID
      }
    });

    // Определяем целевой чат
    const targetChatId = process.env.TELEGRAM_CHAT_ID;

    // Обработка команд (из группы или личного чата)
    if (message && message.chat.id.toString() === targetChatId) {
      console.log('Processing message from target chat');
      await handleAdminMessage(message);
    }

    // Обработка callback кнопок (из группы или личного чата)
    if (callback_query && callback_query.message && callback_query.message.chat.id.toString() === targetChatId) {
      console.log('Processing callback query from target chat');
      await handleCallbackQuery(callback_query);
    }

    res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Telegram webhook error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

async function handleAdminMessage(message) {
  const text = message.text;

  if (text === '/start' || text === '/help') {
    await bot.sendMessage(message.chat.id, `
🏠 BESSONNICA BAR - Панель управления

Доступные команды:
/bookings - показать все бронирования
/pending - показать ожидающие бронирования
/stats - статистика
/help - показать это сообщение
    `);
  } else if (text === '/bookings' || text === '/pending') {
    await showBookings(message.chat.id, text === '/pending');
  } else if (text === '/stats') {
    await showStats(message.chat.id);
  }
}

async function showBookings(chatId, onlyPending = false) {
  let query = 'SELECT * FROM bookings ORDER BY created_at DESC';
  let params = [];

  if (onlyPending) {
    query = 'SELECT * FROM bookings WHERE status = $1 ORDER BY created_at DESC';
    params = ['pending'];
  }

  const result = await pool.query(query, params);

  if (result.rows.length === 0) {
    await bot.sendMessage(chatId, 'Нет бронирований');
    return;
  }

  for (const booking of result.rows) {
    const statusEmoji = {
      'pending': '⏳',
      'approved': '✅',
      'rejected': '❌'
    };

    const message = `
${statusEmoji[booking.status]} Бронирование #${booking.id}

👤 Имя: ${booking.name}
📞 Телефон: ${booking.phone}
👥 Гостей: ${booking.guests}
📅 Дата: ${new Date(booking.booking_date).toLocaleString('ru-RU')}
Статус: ${booking.status}
    `;

    const keyboard = {
      inline_keyboard: [
        [
          { text: '✅ Одобрить', callback_data: `approve_${booking.id}` },
          { text: '❌ Отклонить', callback_data: `reject_${booking.id}` }
        ]
      ]
    };

    await bot.sendMessage(chatId, message, { reply_markup: keyboard });
  }
}

async function handleCallbackQuery(callbackQuery) {
  const data = callbackQuery.data;
  const chatId = callbackQuery.message.chat.id;
  const messageId = callbackQuery.message.message_id;

  const [action, bookingId] = data.split('_');

  if (action === 'approve') {
    await approveBooking(chatId, messageId, bookingId);
  } else if (action === 'reject') {
    await rejectBooking(chatId, messageId, bookingId);
  }

  // Подтверждаем callback
  await bot.answerCallbackQuery(callbackQuery.id);
}

async function approveBooking(chatId, messageId, bookingId) {
  // Получаем информацию о бронировании
  const bookingQuery = 'SELECT * FROM bookings WHERE id = $1';
  const bookingResult = await pool.query(bookingQuery, [bookingId]);

  if (bookingResult.rows.length === 0) {
    await bot.editMessageText('❌ Бронирование не найдено', {
      chat_id: chatId,
      message_id: messageId
    });
    return;
  }

  const booking = bookingResult.rows[0];

  // Обновляем статус
  await pool.query(
    'UPDATE bookings SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
    ['approved', bookingId]
  );

  // Отправляем подтверждение в группу/личный чат
  await bot.editMessageText(`
✅ Бронирование #${bookingId} ОДОБРЕНО

👤 Имя: ${booking.name}
📞 Телефон: ${booking.phone}
👥 Гостей: ${booking.guests}
📅 Дата: ${new Date(booking.booking_date).toLocaleString('ru-RU')}
  `, {
    chat_id: chatId,
    message_id: messageId
  });

  // Если есть telegram_chat_id клиента, отправляем ему сообщение
  if (booking.telegram_chat_id) {
    const menuUrl = `${process.env.SITE_URL}/menu.html?booking_id=${bookingId}`;

    const clientMessage = `
✅ Ваше бронирование одобрено!

📅 Дата: ${new Date(booking.booking_date).toLocaleString('ru-RU')}
👥 Количество гостей: ${booking.guests}

🍽️ Теперь вы можете сделать предварительный заказ:
${menuUrl}

Выберите блюда и добавьте их в корзину.
    `;

    await bot.sendMessage(booking.telegram_chat_id, clientMessage);
  } else {
    // Если нет telegram_chat_id, отправляем уведомление в группу
    await bot.sendMessage(chatId, `
⚠️ У клиента нет Telegram. Свяжитесь с ним по телефону: ${booking.phone}

Сообщите ему ссылку для заказа:
${process.env.SITE_URL}/menu.html?booking_id=${bookingId}
    `);
  }
}

async function rejectBooking(chatId, messageId, bookingId) {
  // Получаем информацию о бронировании
  const bookingQuery = 'SELECT * FROM bookings WHERE id = $1';
  const bookingResult = await pool.query(bookingQuery, [bookingId]);

  if (bookingResult.rows.length === 0) {
    await bot.editMessageText('❌ Бронирование не найдено', {
      chat_id: chatId,
      message_id: messageId
    });
    return;
  }

  const booking = bookingResult.rows[0];

  // Обновляем статус
  await pool.query(
    'UPDATE bookings SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
    ['rejected', bookingId]
  );

  // Отправляем подтверждение админу
  await bot.editMessageText(`
❌ Бронирование #${bookingId} ОТКЛОНЕНО

👤 Имя: ${booking.name}
📞 Телефон: ${booking.phone}
👥 Гостей: ${booking.guests}
📅 Дата: ${new Date(booking.booking_date).toLocaleString('ru-RU')}
  `, {
    chat_id: chatId,
    message_id: messageId
  });

  // Если есть telegram_chat_id клиента, отправляем ему уведомление
  if (booking.telegram_chat_id) {
    await bot.sendMessage(booking.telegram_chat_id, `
❌ К сожалению, ваше бронирование отклонено.

Свяжитесь с нами по телефону для уточнения деталей.
    `);
  }
}

async function showStats(chatId) {
  const totalQuery = 'SELECT COUNT(*) FROM bookings';
  const pendingQuery = 'SELECT COUNT(*) FROM bookings WHERE status = $1';
  const approvedQuery = 'SELECT COUNT(*) FROM bookings WHERE status = $2';
  const rejectedQuery = 'SELECT COUNT(*) FROM bookings WHERE status = $3';

  const [total, pending, approved, rejected] = await Promise.all([
    pool.query(totalQuery),
    pool.query(pendingQuery, ['pending']),
    pool.query(approvedQuery, ['approved']),
    pool.query(rejectedQuery, ['rejected'])
  ]);

  const message = `
📊 Статистика бронирований

Всего: ${total.rows[0].count}
⏳ Ожидающие: ${pending.rows[0].count}
✅ Одобренные: ${approved.rows[0].count}
❌ Отклонённые: ${rejected.rows[0].count}
  `;

  await bot.sendMessage(chatId, message);
}
