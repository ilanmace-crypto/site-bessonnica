// GET    /api/menu/:id — категория с блюдами
// PUT    /api/menu/:id — переименовать / изменить порядок (админ)
// DELETE /api/menu/:id — удалить категорию вместе с блюдами (админ)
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

module.exports = async (req, res) => {
  const id = parseInt(req.query.id, 10);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Некорректный ID' });

  try {
    if (req.method === 'GET') {
      const { rows: cats } = await db.query('SELECT * FROM categories WHERE id = $1', [id]);
      if (!cats.length) return res.status(404).json({ error: 'Категория не найдена' });
      const { rows: items } = await db.query(
        'SELECT * FROM items WHERE category_id = $1 ORDER BY order_index, id', [id]);
      return res.status(200).json({ ...cats[0], items });
    }

    if (req.method === 'PUT') {
      if (!readAdmin(req)) return res.status(401).json({ error: 'Требуется авторизация' });
      const b = req.body || {};
      const name = String(b.name || '').trim();
      const order = parseInt(b.order_index, 10);
      if (name && (name.length < 2 || name.length > 120)) {
        return res.status(400).json({ error: 'Название категории: 2–120 символов' });
      }
      const { rows } = await db.query(
        `UPDATE categories SET
           name = COALESCE($2, name),
           order_index = COALESCE($3, order_index)
         WHERE id = $1 RETURNING *`,
        [id, name || null, Number.isInteger(order) ? order : null]
      );
      if (!rows.length) return res.status(404).json({ error: 'Категория не найдена' });
      return res.status(200).json({ ...rows[0], items: [] });
    }

    if (req.method === 'DELETE') {
      if (!readAdmin(req)) return res.status(401).json({ error: 'Требуется авторизация' });
      const { rowCount } = await db.query('DELETE FROM categories WHERE id = $1', [id]);
      if (!rowCount) return res.status(404).json({ error: 'Категория не найдена' });
      return res.status(200).json({ ok: true });
    }

    res.setHeader('Allow', 'GET, PUT, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error('category [id] error:', e);
    return res.status(500).json({ error: 'Ошибка сервера' });
  }
};
