const TelegramBot = require('node-telegram-bot-api');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN);

    // Тестовая отправка в целевой чат
    if (process.env.TELEGRAM_CHAT_ID) {
      await bot.sendMessage(process.env.TELEGRAM_CHAT_ID, '🧪 Тестовое сообщение в целевой чат');
    }

    res.status(200).json({
      message: 'Тестовое сообщение отправлено',
      chat_id: process.env.TELEGRAM_CHAT_ID
    });
  } catch (error) {
    console.error('Test message error:', error);
    res.status(500).json({ error: error.message });
  }
};
