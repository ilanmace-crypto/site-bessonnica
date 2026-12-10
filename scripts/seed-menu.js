#!/usr/bin/env node
/**
 * Импорт статичного меню из menu.html в базу данных Neon.
 * Использование: node scripts/seed-menu.js [--force]
 * Читает DATABASE_URL из .env (или переменной окружения).
 * Без --force ничего не делает, если в menu_categories уже есть записи.
 */
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const ROOT = path.join(__dirname, '..');

// Минимальный парсер .env (без зависимости dotenv)
function loadEnv() {
  for (const envFile of ['.env.local', '.env']) {
    const envPath = path.join(ROOT, envFile);
    if (!fs.existsSync(envPath)) continue;
    for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match && !process.env[match[1]]) {
        process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
      }
    }
  }
}

function parseMenuHtml(html) {
  const categories = [];
  // Разбиваем по заголовкам аккордеона
  const headerRegex = /<div class="accordion-header"[^>]*>\s*<h3>([\s\S]*?)<\/h3>/g;
  const headers = [];
  let m;
  while ((m = headerRegex.exec(html)) !== null) {
    headers.push({ name: m[1].trim(), start: m.index, contentStart: headerRegex.lastIndex });
  }

  headers.forEach((header, i) => {
    // Пропускаем заголовки из JS-шаблонов динамического меню
    if (header.name.includes('${') || header.name.includes('<')) return;
    const nextHeader = i + 1 < headers.length ? headers[i + 1].start : -1;
    let end = nextHeader !== -1 ? nextHeader : html.indexOf('</main>', header.start);
    if (end === -1) end = html.length;
    const section = html.slice(header.contentStart, end);

    const items = [];
    const chunks = section.split('<div class="menu-item">').slice(1);
    for (const chunk of chunks) {
      // Обрезаем хвост после закрытия menu-item-info (первый кнопочный блок)
      const endIdx = chunk.indexOf('</button>');
      const block = endIdx === -1 ? chunk : chunk.slice(0, endIdx);

      const nameMatch = block.match(/<h4>([\s\S]*?)<\/h4>/);
      const descMatch = block.match(/<p class="description">([\s\S]*?)<\/p>/);
      const weightMatch = block.match(/<span class="weight">([\s\S]*?)<\/span>/);
      const priceMatch = block.match(/<span class="price">([\d.,\s]+)\s*BYN<\/span>/);
      const imgMatch = block.match(/<img src="([^"]+)"/);

      if (!nameMatch || !priceMatch) continue;

      items.push({
        name: nameMatch[1].replace(/<[^>]+>/g, '').trim(),
        description: descMatch ? descMatch[1].replace(/<[^>]+>/g, '').trim() : null,
        weight: weightMatch ? weightMatch[1].trim() : null,
        price: parseFloat(priceMatch[1].replace(',', '.').replace(/\s/g, '')),
        image_url: imgMatch ? imgMatch[1] : null
      });
    }

    categories.push({ name: header.name, order_index: i, items });
  });

  return categories;
}

async function main() {
  const force = process.argv.includes('--force');
  const dryRun = process.argv.includes('--dry-run');
  loadEnv();

  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL не задан (.env или окружение)');
    process.exit(1);
  }

  const html = fs.readFileSync(path.join(ROOT, 'menu.html'), 'utf8');
  const categories = parseMenuHtml(html);

  const totalItems = categories.reduce((sum, c) => sum + c.items.length, 0);
  console.log(`Распознано категорий: ${categories.length}, блюд: ${totalItems}`);
  categories.forEach(c => console.log(`  - ${c.name}: ${c.items.length} блюд`));

  if (totalItems === 0) {
    console.error('Не удалось распознать меню в menu.html');
    process.exit(1);
  }

  if (dryRun) {
    console.log('Dry-run: меню распознано корректно, в БД ничего не записано.');
    categories.forEach(c => c.items.forEach(i =>
      console.log(`    ${i.name} | ${i.weight || '-'} | ${i.price} BYN | img: ${i.image_url || '-'}`)
    ));
    process.exit(0);
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });

  try {
    const count = await pool.query('SELECT COUNT(*) FROM menu_categories');
    if (parseInt(count.rows[0].count) > 0 && !force) {
      console.log('В базе уже есть категории. Используйте --force для повторной загрузки (старые данные будут удалены).');
      process.exit(0);
    }

    if (force) {
      await pool.query('DELETE FROM menu_items');
      await pool.query('DELETE FROM menu_categories');
    }

    for (const category of categories) {
      const catResult = await pool.query(
        'INSERT INTO menu_categories (name, order_index) VALUES ($1, $2) RETURNING id',
        [category.name, category.order_index]
      );
      const categoryId = catResult.rows[0].id;

      for (let i = 0; i < category.items.length; i++) {
        const item = category.items[i];
        await pool.query(
          `INSERT INTO menu_items (category_id, name, description, weight, price, image_url, order_index)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [categoryId, item.name, item.description, item.weight, item.price, item.image_url, i]
        );
      }
    }

    console.log('Меню успешно загружено в базу данных');
  } finally {
    await pool.end();
  }
}

main().catch(error => {
  console.error('Ошибка:', error);
  process.exit(1);
});
