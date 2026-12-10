const pool = require('../../lib/db');
const verifyToken = require('../../lib/auth');

// GET - получить всё меню (?all=1 — включая недоступные, только для админа)
// POST - создать новую категорию (только для админа)
module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const includeUnavailable = req.query.all === '1' && verifyToken(req);
      const categoriesQuery = `
        SELECT * FROM menu_categories
        ORDER BY order_index ASC
      `;
      const categoriesResult = await pool.query(categoriesQuery);

      const menu = await Promise.all(
        categoriesResult.rows.map(async (category) => {
          const itemsQuery = includeUnavailable
            ? 'SELECT * FROM menu_items WHERE category_id = $1 ORDER BY order_index ASC'
            : 'SELECT * FROM menu_items WHERE category_id = $1 AND available = true ORDER BY order_index ASC';
          const itemsResult = await pool.query(itemsQuery, [category.id]);

          return {
            ...category,
            items: itemsResult.rows
          };
        })
      );

      res.status(200).json(menu);
    } else if (req.method === 'POST') {
      if (!verifyToken(req)) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { name, order_index } = req.body;

      const query = `
        INSERT INTO menu_categories (name, order_index)
        VALUES ($1, $2)
        RETURNING *
      `;
      const result = await pool.query(query, [name, order_index || 0]);

      res.status(201).json(result.rows[0]);
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Menu API error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
