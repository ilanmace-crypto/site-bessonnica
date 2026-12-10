# BESSONNICA BAR - Инструкция по настройке

## Что реализовано:

✅ Статический сайт с меню
✅ Backend API на Vercel Functions
✅ База данных Neon PostgreSQL
✅ Админ-панель для управления меню и бронированиями (JWT-авторизация)
✅ Интеграция с Telegram Bot API
✅ **Управление бронированиями через личный Telegram бот**
✅ Корзина для заказа блюд
✅ Система одобрения бронирований с отправкой ссылки на меню
✅ Динамическая загрузка меню из БД (menu.html берёт данные из /api/menu)
✅ Заказы можно просматривать в админ-панели (вкладка «Заказы»)

## Требования для развертывания:

### 1. Neon Database (PostgreSQL)

1. Зарегистрируйтесь на https://neon.tech
2. Создайте новый проект
3. Скопируйте Connection String (DATABASE_URL)

### 2. Telegram Bot

1. Найдите @BotFather в Telegram
2. Создайте нового бота командой `/newbot`
3. Скопируйте токен бота (TELEGRAM_BOT_TOKEN)

### 2.1 Настройка чата для бронирований и заказов

**Вариант А: Группа (рекомендуется)**
1. Создайте группу в Telegram
2. Добавьте туда нужных людей (программистов и т.д.)
3. Добавьте бота в группу
4. Дайте боту права администратора
5. Получите Chat ID группы:
   - Добавьте @userinfobot в группу
   - Напишите любое сообщение
   - Бот ответит с Chat ID (обычно начинается с `-100`)
6. Сохраните как TELEGRAM_CHAT_ID

**Вариант Б: Личный чат**
1. Получите ваш Chat ID через @userinfobot
2. Сохраните как TELEGRAM_CHAT_ID

### 3. Vercel Deployment

1. Установите Vercel CLI:
   ```bash
   npm install -g vercel
   ```

2. Войдите в Vercel:
   ```bash
   vercel login
   ```

3. Разверните проект:
   ```bash
   vercel
   ```

4. Добавьте environment variables в Vercel:
   - DATABASE_URL (из Neon)
   - TELEGRAM_BOT_TOKEN (из BotFather)
   - TELEGRAM_CHAT_ID (Chat ID группы или личный чат)
   - JWT_SECRET (сгенерируйте случайную строку)
   - SITE_URL (URL вашего сайта после развертывания)

5. Инициализируйте базу данных (один раз, локально):
   ```bash
   node scripts/init-db.js
   ```
   Скрипт читает DATABASE_URL из .env/.env.local и применяет lib/schema.sql.
   (Эндпоинт /api/database/init убран — лимит Hobby-плана Vercel: макс. 12 функций)

6. Загрузите меню из статики в БД (один раз):
   ```bash
   npm run seed:menu
   ```
   Скрипт распознаёт menu.html и заполняет таблицы. Проверить без записи: `npm run seed:menu:dry`.
   Повторная загрузка с очисткой: `node scripts/seed-menu.js --force`.

7. Создайте админа (только пока в системе нет ни одного админа):
   ```bash
   curl -X POST https://your-site.com/api/auth/create-admin \
     -H "Content-Type: application/json" \
     -d '{"username":"admin","password":"your_password"}'
   ```

8. **Настройте Telegram Webhook** (важно!):
   ```bash
   curl -X POST https://your-site.com/api/telegram/set-webhook
   ```

## Использование:

### Для клиентов:

1. Посетите сайт
2. Забронируйте столик через чат-бот на сайте
3. Бронирование отправится вам в Telegram бота
4. После одобрения вы получите ссылку на меню
5. Добавьте блюда в корзину
6. Оформите заказ
7. Заказ автоматически отправится в Telegram

### Для админа (через Telegram):

1. Откройте ваш чат (группу или личный)
2. Используйте команды:
   - `/start` или `/help` - показать меню команд
   - `/bookings` - показать все бронирования
   - `/pending` - показать только ожидающие бронирования
   - `/stats` - показать статистику
3. Нажимайте кнопки "✅ Одобрить" или "❌ Отклонить" для управления бронированиями
4. При одобрении автоматически отправится ссылка на меню клиенту (если у него есть Telegram)
5. Если у клиента нет Telegram, свяжитесь с ним по телефону

### Заказы:

- Все заказы автоматически отправляются в настроенный чат (группу или личный)
- Если используется группа, все участники видят заказы

### Для админа (через веб-панель):

1. Перейдите на /admin.html
2. Войдите с созданными учетными данными
3. Управляйте меню (добавляйте/редактируйте блюда)
4. Получайте заказы в Telegram

## API Endpoints:

### Меню:
- GET /api/menu - получить всё меню
- POST /api/menu - создать категорию
- PUT /api/menu/:id - обновить категорию
- DELETE /api/menu/:id - удалить категорию
- GET /api/menu/items - получить все блюда
- POST /api/menu/items - создать блюдо
- PUT /api/menu/items/:id - обновить блюдо
- DELETE /api/menu/items/:id - удалить блюдо

### Бронирования:
- GET /api/bookings - получить все бронирования
- POST /api/bookings - создать бронирование
- PUT /api/bookings/:id - обновить статус бронирования

### Авторизация:
- POST /api/auth/login - вход админа
- POST /api/auth/create-admin - создать админа

### Заказы:
- POST /api/orders - создать заказ

### Telegram:
- POST /api/telegram/webhook - webhook для Telegram бота
- POST /api/telegram/set-webhook - установить webhook

### База данных:
- `node scripts/init-db.js` - инициализировать схему БД локально

## Структура проекта:

```
/
├── api/
│   ├── auth/
│   │   ├── login.js
│   │   └── create-admin.js
│   ├── bookings/
│   │   ├── index.js
│   │   └── [id].js
│   ├── menu/
│   │   ├── index.js
│   │   ├── [id].js
│   │   ├── items.js
│   │   └── items/[id].js
│   ├── orders/
│   │   └── index.js
│   └── telegram/
│       ├── webhook.js
│       └── set-webhook.js
├── lib/
│   ├── auth.js        (проверка JWT, общий код вне api/)
│   ├── db.js          (пул подключений к Neon)
│   └── schema.sql     (схема БД)
├── scripts/
│   ├── init-db.js     (применить схему локально)
│   └── seed-menu.js   (загрузить меню из menu.html в БД)
├── admin.html
├── menu.html
├── index.html
├── style.css
├── script.js
├── package.json
├── vercel.json
└── .env.example
```

## Команды Telegram бота:

- `/start` - Показать меню команд
- `/bookings` - Показать все бронирования с кнопками управления
- `/pending` - Показать только ожидающие бронирования
- `/stats` - Показать статистику бронирований

## Примечания:

- menu.html загружает меню из /api/menu; если в БД пусто — показывает статичную вёрстку как фолбэк
- Изображения блюд задаются через URL (image_url) — загрузка файлов не реализована, используйте внешний хостинг или images/menu/
- Все изменяющие эндпоинты (меню, бронирования, заказы) требуют JWT-токен из /api/auth/login
- Заказ можно оформить только при одобренном бронировании (status = approved)
- **Webhook должен быть установлен после каждого деплоя на Vercel**
- Для клиентов без Telegram админ должен связаться с ними по телефону и отправить ссылку на меню вручную
