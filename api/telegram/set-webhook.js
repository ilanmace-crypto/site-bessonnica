const TelegramBot = require('node-telegram-bot-api');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN);

    const webhookUrl = `${process.env.SITE_URL}/api/telegram/webhook`;

    await bot.setWebHook(webhookUrl);

    res.status(200).json({
      message: 'Webhook установлен успешно',
      webhook_url: webhookUrl
    });
  } catch (error) {
    console.error('Set webhook error:', error);
    res.status(500).json({ error: 'Failed to set webhook' });
  }
};
