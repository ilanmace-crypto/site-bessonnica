// POST /api/upload — загрузка фото блюда в Vercel Blob (только для админа)
const jwt = require('jsonwebtoken');
const { put } = require('@vercel/blob');

const MAX_BYTES = 900 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

function readAdmin(req) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token || !process.env.JWT_SECRET) return null;
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (e) { return null; }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!readAdmin(req)) return res.status(401).json({ error: 'Требуется авторизация' });

  try {
    const { filename, contentType, dataBase64 } = req.body || {};
    if (!dataBase64) return res.status(400).json({ error: 'Файл не передан' });

    const type = String(contentType || 'image/webp').toLowerCase();
    if (!ALLOWED.includes(type)) return res.status(400).json({ error: 'Допустимы JPG, PNG, WebP, AVIF' });

    const base64 = String(dataBase64).replace(/^data:[^;]+;base64,/, '');
    const buf = Buffer.from(base64, 'base64');
    if (!buf.length) return res.status(400).json({ error: 'Пустой файл' });
    if (buf.length > MAX_BYTES) return res.status(413).json({ error: 'Файл слишком большой — выберите фото поменьше' });

    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return res.status(503).json({ error: 'Хранилище фото не подключено. Создайте Blob в Vercel → Storage.' });
    }

    const safe = String(filename || 'dish')
      .toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'dish';
    const ext = type === 'image/png' ? 'png' : type === 'image/avif' ? 'avif' : type === 'image/jpeg' ? 'jpg' : 'webp';

    const blob = await put(`menu/${safe}-${Date.now()}.${ext}`, buf, {
      access: 'public',
      contentType: type,
      addRandomSuffix: true
    });

    return res.status(200).json({ url: blob.url });
  } catch (e) {
    console.error('upload error:', e);
    return res.status(500).json({ error: 'Не удалось загрузить фото' });
  }
};