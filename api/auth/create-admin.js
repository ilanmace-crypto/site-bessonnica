const pool = require('../../lib/db');
const bcrypt = require('bcryptjs');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Создавать админа можно только пока в системе нет ни одного админа
    const countResult = await pool.query('SELECT COUNT(*) FROM admins');
    if (parseInt(countResult.rows[0].count) > 0) {
      return res.status(403).json({ error: 'Admin already exists' });
    }

    // Проверяем, существует ли уже админ
    const checkQuery = 'SELECT * FROM admins WHERE username = $1';
    const checkResult = await pool.query(checkQuery, [username]);

    if (checkResult.rows.length > 0) {
      return res.status(400).json({ error: 'Admin already exists' });
    }

    // Хешируем пароль
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    // Создаем админа
    const query = `
      INSERT INTO admins (username, password_hash)
      VALUES ($1, $2)
      RETURNING id, username, created_at
    `;
    const result = await pool.query(query, [username, password_hash]);

    res.status(201).json({
      message: 'Admin created successfully',
      admin: result.rows[0]
    });
  } catch (error) {
    console.error('Create admin API error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
