// Telegram-бот бара: только бронирования. Заказы еды через сайт отключены.
const dbModule = require('../../lib/db');
const db = typeof dbModule.query === 'function' ? dbModule : (dbModule.pool || dbModule.default || dbModule);

const SITE_PHONE = '+375 29 398-00-98';
const ADDRESS = 'Ошмяны, ул. Строителей, 36';

function tg(token, method, payload) {
  return fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }).then(r => r.json()).catch(() => null);
}

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleString('ru-RU', {
      timeZone: 'Europe/Minsk', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  } catch (e) { return String(iso); }
}

function isAllowed(chatId) {
  const main = String(process.env.TELEGRAM_CHAT_ID || '');
  const extra = String(process.env.TELEGRAM_ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
  return !main || String(chatId) === main || extra.includes(String(chatId));
}

function bookingLine(b) {
  const mark = b.status === 'approved' ? '✅' : b.status === 'rejected' ? '❌' : '⏳';
  return mark + ' №' + b.id + ' · ' + b.name + ' · ' + b.guests + ' гост. · ' + fmtDate(b.booking_date) + ' · ' + b.phone;
}

function keyboardFor(b) {
  if (b.status !== 'pending') return undefined;
  return {
    inline_keyboard: [[
      { text: '✅ Подтвердить', callback_data: 'booking_approve_' + b.id },
      { text: '❌ Отклонить', callback_data: 'booking_reject_' + b.id }
    ]]
  };
}

const HELP =
  '🌙 BESSONNICA · управление бронями\n\n' +
  '/bookings — последние брони\n' +
  '/pending — только ожидающие\n' +
  '/stats — статистика\n' +
  '/help — эта справка\n\n' +
  'Кнопки под бронью подтверждают или отклоняют столик. Гость получает уведомление автоматически.';

async function sendList(token, chatId, onlyPending) {
  const sql = onlyPending
    ? "SELECT * FROM bookings WHERE status = 'pending' ORDER BY booking_date ASC LIMIT 15"
    : 'SELECT * FROM bookings ORDER BY booking_date DESC LIMIT 15';
  const { rows } = await db.query(sql);
  if (!rows.length) {
    await tg(token, 'sendMessage', { chat_id: chatId, text: onlyPending ? 'Ожидающих броней нет 🎉' : 'Броней пока нет.' });
    return;
  }
  await tg(token, 'sendMessage', {
    chat_id: chatId,
    text: onlyPending ? '⏳ Ожидают подтверждения: ' + rows.length : '📋 Последние брони: ' + rows.length
  });
  for (const b of rows) {
    await tg(token, 'sendMessage', { chat_id: chatId, text: bookingLine(b), reply_markup: keyboardFor(b) });
  }
}

async function sendStats(token, chatId) {
  const { rows } = await db.query(`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
      COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
      COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected,
      COUNT(*) FILTER (WHERE booking_date >= NOW())::int AS upcoming
    FROM bookings
  `);
  const s = rows[0] || {};
  await tg(token, 'sendMessage', {
    chat_id: chatId,
    text: '📊 Статистика броней\n\n' +
      'Всего: ' + (s.total || 0) + '\n' +
      '⏳ Ожидают: ' + (s.pending || 0) + '\n' +
      '✅ Подтверждено: ' + (s.approved || 0) + '\n' +
      '❌ Отклонено: ' + (s.rejected || 0) + '\n' +
      '🗓 Предстоящих: ' + (s.upcoming || 0)
  });
}

async function notifyGuest(token, b) {
  if (!b.telegram_chat_id) return;
  const text = b.status === 'approved'
    ? '✅ Столик подтверждён!\n\n' + b.name + ', гостей: ' + b.guests + '\n🗓 ' + fmtDate(b.booking_date) +
      '\n📍 ' + ADDRESS + '\n\nЖдём вас! Если планы изменятся — позвоните: ' + SITE_PHONE
    : '❌ Столик на ' + fmtDate(b.booking_date) + ' подтвердить не удалось.\n\nПозвоните, подберём другое время: ' + SITE_PHONE;
  await tg(token, 'sendMessage', { chat_id: b.telegram_chat_id, text });
}

async function handleCallback(token, cq) {
  const data = String(cq.data || '');
  const m = data.match(/^(?:booking[_:])?(approve|approved|reject|rejected)[_:](\d+)$/i);
  if (!m) { await tg(token, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Неизвестное действие' }); return; }

  const chatId = cq.message && cq.message.chat ? cq.message.chat.id : null;
  if (chatId && !isAllowed(chatId)) {
    await tg(token, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Нет доступа', show_alert: true });
    return;
  }

  const status = /^approve/i.test(m[1]) ? 'approved' : 'rejected';
  const id = parseInt(m[2], 10);
  const { rows } = await db.query('UPDATE bookings SET status = $1 WHERE id = $2 RETURNING *', [status, id]);
  if (!rows.length) {
    await tg(token, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Бронь не найдена', show_alert: true });
    return;
  }
  const b = rows[0];
  await tg(token, 'answerCallbackQuery', {
    callback_query_id: cq.id,
    text: status === 'approved' ? 'Столик подтверждён' : 'Бронь отклонена'
  });
  if (cq.message) {
    await tg(token, 'editMessageText', {
      chat_id: cq.message.chat.id,
      message_id: cq.message.message_id,
      text: bookingLine(b)
    });
  }
  await notifyGuest(token, b);
  if (chatId) {
    await tg(token, 'sendMessage', {
      chat_id: chatId,
      text: (status === 'approved' ? '✅ Бронь №' : '❌ Бронь №') + b.id + ' обработана.' +
        (b.telegram_chat_id ? ' Гость уведомлён.' : ' Гость без Telegram — свяжитесь по телефону ' + b.phone + '.')
    });
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).json({ ok: true });

  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (secret && req.headers['x-telegram-bot-api-secret-token'] !== secret) {
    return res.status(401).json({ ok: false });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return res.status(200).json({ ok: true });

  try {
    const update = req.body || {};

    if (update.callback_query) {
      await handleCallback(token, update.callback_query);
      return res.status(200).json({ ok: true });
    }

    const msg = update.message || update.edited_message;
    if (!msg || !msg.text) return res.status(200).json({ ok: true });

    const chatId = msg.chat.id;
    const text = msg.text.trim();
    if (!text.startsWith('/')) return res.status(200).json({ ok: true });

    if (!isAllowed(chatId)) {
      await tg(token, 'sendMessage', { chat_id: chatId, text: 'Доступ ограничен. Этот бот — для администрации BESSONNICA.' });
      return res.status(200).json({ ok: true });
    }

    const cmd = text.split(/\s+/)[0].split('@')[0].toLowerCase();
    if (cmd === '/start' || cmd === '/help') await tg(token, 'sendMessage', { chat_id: chatId, text: HELP });
    else if (cmd === '/bookings') await sendList(token, chatId, false);
    else if (cmd === '/pending') await sendList(token, chatId, true);
    else if (cmd === '/stats') await sendStats(token, chatId);
    else await tg(token, 'sendMessage', { chat_id: chatId, text: 'Неизвестная команда. Напиши /help' });

    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('webhook error:', e);
    return res.status(200).json({ ok: true });
  }
};