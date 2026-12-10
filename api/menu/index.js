// GET /api/menu — категории с блюдами (фото отдаётся ссылкой, не base64)
// POST /api/menu — новая категория (админ)
const jwt = require('jsonwebtoken');
const dbModule = require('../../lib/db');
const db = typeof dbModule.query === 'function' ? dbModule : (dbModule.pool || dbModule.default || dbModule);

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
  try {
    if (req.method === 'GET') {
      const admin = readAdmin(req);
      const showAll = req.query.all === '1' && !!admin;
      const { rows } = await db.query(`
        SELECT c.id AS cid, c.name AS cname, c.order_index AS corder,
               i.id, i.category_id, i.name, i.description, i.weight, i.price,
               i.image_url, i.available, i.order_index, i.image_updated_at,
               (i.image_data IS NOT NULL) AS has_photo
        FROM categories c
        LEFT JOIN items i ON i.category_id = c.id
        ORDER BY c.order_index, c.id, i.order_index, i.id
      `);

      const cats = [];
      const index = new Map();
      for (const r of rows) {
        if (!index.has(r.cid)) {
          const cat = { id: r.cid, name: r.cname, order_index: r.corder, items: [] };
          index.set(r.cid, cat);
          cats.push(cat);
        }
        if (!r.id) continue;
        if (!showAll && r.available === false) continue;
        index.get(r.cid).items.push({
          id: r.id,
          category_id: r.category_id,
          name: r.name,
          description: r.description,
          weight: r.weight,
          price: r.price,
          available: r.available,
          order_index: r.order_index,
          image_url: r.has_photo ? photoPath(r.id, r.image_updated_at) : (r.image_url || null)
        });
      }
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json(cats);
    }

    if (req.method === 'POST') {
      if (!readAdmin(req)) return res.status(401).json({ error: 'Требуется авторизация' });
      const name = String((req.body || {}).name || '').trim();
      if (name.length < 2 || name.length > 120) return res.status(400).json({ error: 'Название категории: 2–120 символов' });
      const order = parseInt((req.body || {}).order_index, 10);
      const { rows } = await db.query(
        `INSERT INTO categories (name, order_index)
         VALUES ($1, COALESCE($2, (SELECT COALESCE(MAX(order_index), -1) + 1 FROM categories)))
         RETURNING *`,
        [name, Number.isInteger(order) ? order : null]
      );
      return res.status(201).json({ ...rows[0], items: [] });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error('menu error:', e);
    return res.status(500).json({ error: 'Ошибка сервера' });
  }
};