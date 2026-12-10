const pool = require('../../lib/db');
const verifyToken = require('../../lib/auth');

// PUT - обновить категорию (только для админа)
// DELETE - удалить категорию (только для админа)
module.exports = async (req, res) => {
  const { id } = req.query;

  if (!verifyToken(req)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    if (req.method === 'PUT') {
      const { name, order_index } = req.body;

      const query = `
        UPDATE menu_categories
        SET name = $1, order_index = $2
        WHERE id = $3
        RETURNING *
      `;
      const result = await pool.query(query, [name, order_index, id]);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Category not found' });
      }

      res.status(200).json(result.rows[0]);
    } else if (req.method === 'DELETE') {
      // Сначала удаляем блюда категории, затем саму категорию
      await pool.query('DELETE FROM menu_items WHERE category_id = $1', [id]);
      const query = 'DELETE FROM menu_categories WHERE id = $1 RETURNING *';
      const result = await pool.query(query, [id]);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Category not found' });
      }

      res.status(200).json({ message: 'Category deleted successfully' });
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Category API error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
