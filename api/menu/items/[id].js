// GET  /api/menu/items/:id?photo=1 — отдаёт само изображение с длинным кэшем
// GET  /api/menu/items/:id         — данные блюда
// PUT / DELETE                      — админ
const jwt = require('jsonwebtoken');
const dbModule = require('../../../lib/db');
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
  const id = parseInt(req.query.id, 10);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Некорректный ID' });

  try {
    if (req.method === 'GET') {
      if (req.query.photo) {
        const { rows } = await db.query('SELECT image_data, image_mime, image_updated_at FROM items WHERE id = $1', [id]);
        if (!rows.length || !rows[0].image_data) {
          res.setHeader('Cache-Control', 'public, max-age=60');
          return res.status(404).end();
        }
        const buf = Buffer.from(rows[0].image_data, 'base64');
        const etag = '"' + id + '-' + new Date(rows[0].image_updated_at || 0).getTime() + '"';
        if (req.headers['if-none-match'] === etag) return res.status(304).end();
        res.setHeader('Content-Type', rows[0].image_mime || 'image/webp');
        res.setHeader('Content-Length', buf.length);
        res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
        res.setHeader('ETag', etag);
        return res.status(200).end(buf);
      }
      const { rows } = await db.query('SELECT * FROM items WHERE id = $1', [id]);
      if (!rows.length) return res.status(404).json({ error: 'Блюдо не найдено' });
      return res.status(200).json(shape(rows[0]));
    }

    if (req.method === 'PUT') {
      if (!readAdmin(req)) return res.status(401).json({ error: 'Требуется авторизация' });
      const b = req.body || {};
      const name = String(b.name || '').trim();
      const price = parseFloat(b.price);
      const categoryId = parseInt(b.category_id, 10);
      if (name.length < 2 || name.length > 200) return res.status(400).json({ error: 'Название: 2–200 символов' });
      if (!isFinite(price) || price < 0) return res.status(400).json({ error: 'Некорректная цена' });
      if (!Number.isInteger(categoryId)) return res.status(400).json({ error: 'Не указана категория' });

      const current = await db.query('SELECT image_data, image_url FROM items WHERE id = $1', [id]);
      if (!current.rows.length) return res.status(404).json({ error: 'Блюдо не найдено' });

      let imageData = current.rows[0].image_data;
      let imageMime = null;
      let externalUrl = current.rows[0].image_url;
      let touch = false;

      if (b.image_url !== undefined) {
        const raw = String(b.image_url || '').trim();
        const photo = parseDataUrl(raw);
        if (photo) { imageData = photo.base64; imageMime = photo.mime; externalUrl = null; touch = true; }
        else if (!raw) { imageData = null; imageMime = null; externalUrl = null; touch = true; }
        else if (/^\/api\/menu\/items\/\d+\?photo/.test(raw)) { externalUrl = null; }
        else { imageData = null; imageMime = null; externalUrl = raw; touch = true; }
      }

      const order = parseInt(b.order_index, 10);
      const { rows } = await db.query(
        `UPDATE items SET category_id=$1, name=$2, description=$3, weight=$4, price=$5,
                          image_url=$6, available=$7, order_index=$8,
                          image_data=$9,
                          image_mime=COALESCE($10, image_mime),
                          image_updated_at=CASE WHEN $11 THEN NOW() ELSE image_updated_at END,
                          updated_at=NOW()
         WHERE id=$12 RETURNING *`,
        [categoryId, name, String(b.description || '').trim() || null, String(b.weight || '').trim() || null,
         price.toFixed(2), externalUrl, b.available !== false, Number.isInteger(order) ? order : 0,
         imageData, imageMime, touch, id]
      );
      return res.status(200).json(shape(rows[0]));
    }

    if (req.method === 'DELETE') {
      if (!readAdmin(req)) return res.status(401).json({ error: 'Требуется авторизация' });
      const { rowCount } = await db.query('DELETE FROM items WHERE id = $1', [id]);
      if (!rowCount) return res.status(404).json({ error: 'Блюдо не найдено' });
      return res.status(200).json({ ok: true });
    }

    res.setHeader('Allow', 'GET, PUT, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error('item [id] error:', e);
    return res.status(500).json({ error: 'Ошибка сервера' });
  }
};
