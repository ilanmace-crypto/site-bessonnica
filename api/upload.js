// POST /api/upload — фото блюда в Neon (только админ). Внешние сервисы не нужны.
const jwt = require('jsonwebtoken');
const dbModule = require('../lib/db');
const db = typeof dbModule.query === 'function' ? dbModule : (dbModule.pool || dbModule.default || dbModule);

const MAX_BYTES = 3 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

function readAdmin(req) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token || !process.env.JWT_SECRET) return null;
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (e) { return null; }
}

function photoPath(id, ts) {
  const v = ts ? new Date(ts).getTime() : Date.now();
  return `/api/menu/items/${id}?photo=1&v=${v}`;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!readAdmin(req)) return res.status(401).json({ error: 'Требуется авторизация' });

  try {
    const { item_id, dataBase64, contentType, remove } = req.body || {};
    const id = parseInt(item_id, 10);

    if (remove) {
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Не указан id блюда' });
      const { rows } = await db.query(
        `UPDATE items SET image_data = NULL, image_mime = NULL, image_url = NULL, image_updated_at = NOW()
         WHERE id = $1 RETURNING id`, [id]
      );
      if (!rows.length) return res.status(404).json({ error: 'Блюдо не найдено' });
      return res.status(200).json({ ok: true, url: null });
    }

    if (!dataBase64) return res.status(400).json({ error: 'Файл не передан' });
    const type = String(contentType || 'image/webp').toLowerCase();
    if (!ALLOWED.includes(type)) return res.status(400).json({ error: 'Допустимы JPG, PNG, WebP, AVIF' });

    const base64 = String(dataBase64).replace(/^data:[^;]+;base64,/, '');
    const buf = Buffer.from(base64, 'base64');
    if (!buf.length) return res.status(400).json({ error: 'Пустой файл' });
    if (buf.length > MAX_BYTES) return res.status(413).json({ error: 'Файл слишком большой' });

    if (Number.isInteger(id)) {
      const { rows } = await db.query(
        `UPDATE items SET image_data = $1, image_mime = $2, image_url = NULL, image_updated_at = NOW()
         WHERE id = $3 RETURNING id, image_updated_at`,
        [base64, type, id]
      );
      if (!rows.length) return res.status(404).json({ error: 'Блюдо не найдено' });
      return res.status(200).json({ url: photoPath(rows[0].id, rows[0].image_updated_at), bytes: buf.length });
    }

    // новое блюдо ещё не создано — фото временно едет как data URL и сохранится вместе с ним
    return res.status(200).json({ dataUrl: `data:${type};base64,${base64}`, bytes: buf.length });
  } catch (e) {
    console.error('upload error:', e);
    return res.status(500).json({ error: 'Не удалось сохранить фото' });
  }
};