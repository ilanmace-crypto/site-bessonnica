const pool = require('../../../lib/db');
const verifyToken = require('../../../lib/auth');

// PUT - обновить блюдо (только для админа)
// DELETE - удалить блюдо (только для админа)
module.exports = async (req, res) => {
  const { id } = req.query;

  if (!verifyToken(req)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    if (req.method === 'PUT') {
      const { category_id, name, description, weight, price, image_url, available, order_index } = req.body;

      const query = `
        UPDATE menu_items
        SET category_id = $1, name = $2, description = $3, weight = $4, price = $5,
            image_url = $6, available = $7, order_index = $8, updated_at = CURRENT_TIMESTAMP
        WHERE id = $9
        RETURNING *
      `;
      const result = await pool.query(query, [
        category_id,
        name,
        description,
        weight,
        price,
        image_url,
        available,
        order_index,
        id
      ]);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Item not found' });
      }

      res.status(200).json(result.rows[0]);
    } else if (req.method === 'DELETE') {
      const query = 'DELETE FROM menu_items WHERE id = $1 RETURNING *';
      const result = await pool.query(query, [id]);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Item not found' });
      }

      res.status(200).json({ message: 'Item deleted successfully' });
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Menu item API error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
