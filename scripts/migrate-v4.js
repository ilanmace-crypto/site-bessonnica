/* Миграция v4: menu_categories → categories, menu_items → items,
   фото блюд хранятся в базе (image_data/image_mime/image_updated_at).
   Идемпотентна — можно запускать повторно.
   Запуск: node scripts/migrate-v4.js   (нужен DATABASE_URL в .env / .env.local) */
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

for (const envFile of ['.env.local', '.env']) {
  const envPath = path.join(__dirname, '..', envFile);
  if (!fs.existsSync(envPath)) continue;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL не задан (.env/.env.local)');
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

const SQL = `
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'menu_categories') THEN
    ALTER TABLE menu_categories RENAME TO categories;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'menu_items') THEN
    ALTER TABLE menu_items RENAME TO items;
  END IF;
END $$;

ALTER TABLE items ADD COLUMN IF NOT EXISTS image_data TEXT;
ALTER TABLE items ADD COLUMN IF NOT EXISTS image_mime VARCHAR(50);
ALTER TABLE items ADD COLUMN IF NOT EXISTS image_updated_at TIMESTAMP;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_menu_items_category') THEN
    ALTER INDEX idx_menu_items_category RENAME TO idx_items_category;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.table_constraints
             WHERE constraint_name = 'menu_items_category_id_fkey') THEN
    ALTER TABLE items DROP CONSTRAINT menu_items_category_id_fkey;
    ALTER TABLE items ADD CONSTRAINT items_category_id_fkey
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE;
  END IF;
END $$;
`;

(async () => {
  try {
    await pool.query(SQL);
    const { rows } = await pool.query(`
      SELECT (SELECT COUNT(*) FROM categories) AS cats,
             (SELECT COUNT(*) FROM items) AS items,
             (SELECT COUNT(*) FROM items WHERE image_data IS NOT NULL) AS with_photo
    `);
    console.log('✅ Миграция применена:', rows[0]);
  } catch (e) {
    console.error('❌ Ошибка миграции:', e.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
})();
