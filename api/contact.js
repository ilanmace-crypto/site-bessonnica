// POST /api/contact — сообщение с формы «Напишите нам» → в Telegram бара
module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const { name, phone, message, website } = req.body || {};

    // Honeypot: боты заполняют скрытое поле — молча "принимаем"
    if (website) return res.status(200).json({ ok: true });

    const n = String(name || '').trim();
    const p = String(phone || '').trim();
    const m = String(message || '').trim();
    if (n.length < 2 || n.length > 100 || m.length < 5 || m.length > 2000 || p.length > 30) {
      return res.status(400).json({ error: 'Проверьте поля: имя и сообщение обязательны.' });
    }

    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chat = process.env.TELEGRAM_CHAT_ID;
    if (!token || !chat) {
      return res.status(503).json({ error: 'Форма временно недоступна. Позвоните: +375 29 398-00-98' });
    }

    const text = '✉️ Сообщение с сайта BESSONNICA\n\n👤 ' + n + '\n📞 ' + (p || '—') + '\n\n' + m;
    const tg = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text })
    });
    if (!tg.ok) throw new Error('Telegram error');

    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: 'Не удалось отправить. Позвоните: +375 29 398-00-98' });
  }
};