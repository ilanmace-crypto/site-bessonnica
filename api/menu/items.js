// GET /api/menu/items — все блюда плоским списком
// POST /api/menu/items — новое блюдо (админ); data URL фото сохраняется в базу
const jwt = require('jsonwebtoken');
const dbModule = require('../../lib/db');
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

function parseDataUrl(value) {
  const m = String(value || '').match(/^data:([^;]+);base64,(.+)$/);
  if (!m) return null;
  const mime = m[1].toLowerCase();
  if (!ALLOWED.includes(mime)) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length || buf.length > MAX_BYTES) return null;
  return { mime, base64: m[2] };
}

function shape(r) {
  return {
    id: r.id, category_id: r.category_id, name: r.name, description: r.description,
    weight: r.weight, price: r.price, available: r.available, order_index: r.order_index,
    image_url: r.image_data ? photoPath(r.id, r.image_updated_at) : (r.image_url || null)
  };
}

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const showAll = req.query.all === '1' && !!readAdmin(req);
      const { rows } = await db.query(
        showAll ? 'SELECT * FROM items ORDER BY category_id, order_index, id'
                : 'SELECT * FROM items WHERE available = TRUE ORDER BY category_id, order_index, id'
      );
      return res.status(200).json(rows.map(shape));
    }

    if (req.method === 'POST') {
      if (!readAdmin(req)) return res.status(401).json({ error: 'Требуется авторизация' });
      const b = req.body || {};
      const categoryId = parseInt(b.category_id, 10);
      const name = String(b.name || '').trim();
      const price = parseFloat(b.price);
      if (!Number.isInteger(categoryId)) return res.status(400).json({ error: 'Не указана категория' });
      if (name.length < 2 || name.length > 200) return res.status(400).json({ error: 'Название: 2–200 символов' });
      if (!isFinite(price) || price < 0) return res.status(400).json({ error: 'Некорректная цена' });

      const photo = parseDataUrl(b.image_url);
      const externalUrl = photo ? null : (String(b.image_url || '').trim() || null);
      const order = parseInt(b.order_index, 10);

      const { rows } = await db.query(
        `INSERT INTO items (category_id, name, description, weight, price, image_url, available, order_index, image_data, image_mime, image_updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,
                 COALESCE($8, (SELECT COALESCE(MAX(order_index), -1) + 1 FROM items WHERE category_id = $1)),
                 $9,$10,NOW())
         RETURNING *`,
        [categoryId, name, String(b.description || '').trim() || null, String(b.weight || '').trim() || null,
         price.toFixed(2), externalUrl, b.available !== false, Number.isInteger(order) ? order : null,
         photo ? photo.base64 : null, photo ? photo.mime : null]
      );
      return res.status(201).json(shape(rows[0]));
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error('items error:', e);
    return res.status(500).json({ error: 'Ошибка сервера' });
  }
};