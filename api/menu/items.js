const pool = require('../../lib/db');
const verifyToken = require('../../lib/auth');

// GET - получить все блюда (?all=1 — включая недоступные, только для админа)
// POST - создать новое блюдо (только для админа)
module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const { category_id } = req.query;
      const isAdmin = !!verifyToken(req);

      let query = 'SELECT * FROM menu_items';
      const conditions = [];
      let params = [];
      let paramIndex = 1;

      if (category_id) {
        conditions.push(`category_id = $${paramIndex++}`);
        params.push(category_id);
      }

      if (!(req.query.all === '1' && isAdmin)) {
        conditions.push('available = true');
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      query += ' ORDER BY order_index ASC';

      const result = await pool.query(query, params);
      res.status(200).json(result.rows);
    } else if (req.method === 'POST') {
      if (!verifyToken(req)) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      const { category_id, name, description, weight, price, image_url, available, order_index } = req.body;

      const query = `
        INSERT INTO menu_items (category_id, name, description, weight, price, image_url, available, order_index)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
      `;
      const result = await pool.query(query, [
        category_id,
        name,
        description,
        weight,
        price,
        image_url,
        available !== undefined ? available : true,
        order_index || 0
      ]);

      res.status(201).json(result.rows[0]);
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Menu items API error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
