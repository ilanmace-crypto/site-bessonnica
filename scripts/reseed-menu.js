/* Полная замена меню в Neon на данные из menu-data.js.
   Запуск: node scripts/reseed-menu.js   (нужен DATABASE_URL в .env / .env.local) */
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const MENU = require('../menu-data.js');

function loadEnv() {
  for (const f of ['.env.local', '.env']) {
    const p = path.join(__dirname, '..', f);
    if (!fs.existsSync(p)) continue;
    fs.readFileSync(p, 'utf8').split(/\r?\n/).forEach(line => {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    });
  }
}
loadEnv();

if (!process.env.DATABASE_URL) {
  console.error('Нет DATABASE_URL. Создай .env в корне проекта и вставь строку подключения из Neon.');
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

(async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('TRUNCATE TABLE menu_items, menu_categories RESTART IDENTITY CASCADE');

    let catIdx = 0, itemTotal = 0;
    for (const cat of MENU) {
      const catRes = await client.query(
        'INSERT INTO menu_categories (name, order_index) VALUES ($1, $2) RETURNING id',
        [cat.name, catIdx++]
      );
      const categoryId = catRes.rows[0].id;
      let itemIdx = 0;
      for (const it of cat.items || []) {
        await client.query(
          `INSERT INTO menu_items (category_id, name, description, weight, price, image_url, available, order_index)
           VALUES ($1, $2, $3, $4, $5, NULL, TRUE, $6)`,
          [categoryId, it.name, it.description || null, it.weight || null, String(it.price), itemIdx++]
        );
        itemTotal++;
      }
    }
    await client.query('COMMIT');
    console.log(`✅ Готово: категорий — ${catIdx}, позиций — ${itemTotal}.`);
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('❌ Ошибка, изменения отменены:', e.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
})();