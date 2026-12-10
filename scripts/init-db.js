#!/usr/bin/env node
/**
 * Применяет lib/schema.sql к базе данных.
 * Использование: node scripts/init-db.js
 * Читает DATABASE_URL из .env / .env.local (или переменной окружения).
 */
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const ROOT = path.join(__dirname, '..');

// Минимальный парсер .env (без зависимости dotenv)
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

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL не задан (.env/.env.local или окружение)');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });

  try {
    const schema = fs.readFileSync(path.join(ROOT, 'lib', 'schema.sql'), 'utf8');
    await pool.query(schema);
    console.log('Схема базы данных применена');
  } finally {
    await pool.end();
  }
}

main().catch(error => {
  console.error('Ошибка:', error.message);
  process.exit(1);
});
