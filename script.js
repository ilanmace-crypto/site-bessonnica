/* ============ BESSONNICA · script v2 ============ */

/* ---- Toasts (заменяют alert на всех страницах) ---- */
function showToast(text, type) {
  let box = document.querySelector('.toast-container');
  if (!box) {
    box = document.createElement('div');
    box.className = 'toast-container';
    document.body.appendChild(box);
  }
  const t = document.createElement('div');
  t.className = 'toast' + (type ? ' ' + type : '');
  t.textContent = text;
  box.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 3500);
}
window.alert = function (msg) { showToast(String(msg)); };

/* ---- Header: тень при скролле + бургер ---- */
const headerEl = document.querySelector('.header');
window.addEventListener('scroll', () => {
  if (headerEl) headerEl.classList.toggle('scrolled', window.scrollY > 10);
}, { passive: true });

document.addEventListener('DOMContentLoaded', () => {
  const navToggle = document.querySelector('.nav-toggle');
  if (navToggle) {
    document.body.classList.add('nav-enhanced');
    navToggle.addEventListener('click', () => document.body.classList.toggle('nav-open'));
    document.querySelectorAll('.nav-list a').forEach(a =>
      a.addEventListener('click', () => document.body.classList.remove('nav-open')));
  }
  document.querySelectorAll('.reveal').forEach(el => {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    io.observe(el);
  });
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();
  renderOpenStatus();
  loadHomeMenu();
  initChatSuggestions();
});

/* ---- Статус «открыто/закрыто» (для новой главной) ---- */
/* Пн, Вт — выходной. Вс до 00:00 — уточни, если иначе */
const SCHEDULE = { 0: [15, 24], 3: [12, 24], 4: [12, 24], 5: [12, 28], 6: [15, 28] };
function renderOpenStatus() {
  const el = document.getElementById('openStatus');
  if (!el) return;
  const now = new Date();
  const day = now.getDay(), hour = now.getHours() + now.getMinutes() / 60;
  let open = false, until = null;
  const today = SCHEDULE[day];
  if (today && hour >= today[0] && hour < today[1]) { open = true; until = today[1]; }
  const yesterday = SCHEDULE[(day + 6) % 7];
  if (!open && yesterday && yesterday[1] > 24 && hour < yesterday[1] - 24) { open = true; until = yesterday[1]; }
  el.classList.add(open ? 'open' : 'closed');
  const fmt = h => String(h % 24).padStart(2, '0') + ':00';
  el.innerHTML = '<span class="dot-live"></span>' + (open ? 'Открыто до ' + fmt(until) : 'Сейчас закрыто');
}

/* ---- Хиты меню на главной (из /api/menu) ---- */
function loadHomeMenu() {
  const grid = document.getElementById('homeMenuGrid');
  if (!grid) return;
  fetch('/api/menu').then(r => r.json()).then(menu => {
    if (!Array.isArray(menu)) return;
    const picks = [];
    menu.forEach(cat => {
      const item = (cat.items || []).find(i => i.available && i.image_url);
      if (item && picks.length < 8) picks.push(item);
    });
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    grid.innerHTML = picks.map(i => `
      <a class="dish-card reveal visible" href="menu.html" style="text-decoration:none">
        <img src="${esc(i.image_url)}" alt="${esc(i.name)}" loading="lazy">
        <div class="dish-card-body">
          <h4>${esc(i.name)}</h4>
          ${i.weight ? `<span class="weight">${esc(i.weight)}</span>` : ''}
          <div class="price">${esc(i.price)} BYN</div>
        </div>
      </a>`).join('');
  }).catch(() => {});
}

/* ---- Чат-бот бронирования ---- */
let reservationData = { name: '', guests: '', date: '', time: '', phone: '' };
let currentStep = 0;
const steps = [
  { field: 'name', question: 'Как вас зовут?', chips: [] },
  { field: 'guests', question: 'Сколько будет гостей?', chips: ['2', '4', '6', '8'] },
  { field: 'date', question: 'На какую дату? Например: 15.12 или «завтра».', chips: ['Сегодня', 'Завтра'] },
  { field: 'time', question: 'На какое время? Например: 19:00.', chips: ['19:00', '21:00', '23:00'] },
  { field: 'phone', question: 'Телефон для связи (+375 XX XXX-XX-XX):', chips: [] }
];

function toggleChat() {
  const c = document.getElementById('chatbot');
  if (!c) return;
  c.style.display = (c.style.display === 'none' || c.style.display === '') ? 'flex' : 'none';
  if (c.style.display === 'flex') { renderSuggestions(); scrollChat(); }
}
function openChat() {
  const c = document.getElementById('chatbot');
  if (c) { c.style.display = 'flex'; renderSuggestions(); scrollChat(); }
}
function closeChat() {
  const c = document.getElementById('chatbot');
  if (c) c.style.display = 'none';
}
function scrollChat() {
  const m = document.getElementById('chatMessages');
  if (m) setTimeout(() => { m.scrollTop = m.scrollHeight; }, 50);
}
function handleKeyPress(e) { if (e.key === 'Enter') sendMessage(); }
function sendMessage() {
  const input = document.getElementById('userInput');
  if (!input) return;
  const msg = input.value.trim();
  if (!msg) return;
  input.value = '';
  sendMessageText(msg);
}
function sendMessageText(msg) {
  addMessage(msg, 'user-message');
  processMessage(msg);
}
function addMessage(text, className) {
  const box = document.getElementById('chatMessages');
  if (!box) return;
  const div = document.createElement('div');
  div.className = 'message ' + className;
  const p = document.createElement('p');
  p.textContent = text;
  div.appendChild(p);
  box.appendChild(div);
  scrollChat();
}
function botSay(text, delay) {
  setTimeout(() => addMessage(text, 'bot-message'), delay || 400);
}

/* Подсказки-кнопки под чатом */
function initChatSuggestions() {
  const chat = document.getElementById('chatbot');
  if (!chat || chat.querySelector('.chat-suggestions')) return;
  const div = document.createElement('div');
  div.className = 'chat-suggestions';
  const inputRow = chat.querySelector('.chatbot-input');
  chat.insertBefore(div, inputRow);
  renderSuggestions();
}
function renderSuggestions() {
  const box = document.querySelector('.chat-suggestions');
  if (!box) return;
  const chips = currentStep < steps.length ? steps[currentStep].chips : ['Новое бронирование'];
  box.innerHTML = '';
  chips.forEach(text => {
    const b = document.createElement('button');
    b.className = 'chip';
    b.type = 'button';
    b.textContent = text;
    b.onclick = () => sendMessageText(text);
    box.appendChild(b);
  });
}

/* Парсинг даты и времени */
function parseDateStr(str) {
  const s = str.trim().toLowerCase();
  const now = new Date();
  if (s === 'сегодня') return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
  if (s === 'завтра') {
    const t = new Date(now.getTime() + 86400000);
    return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() };
  }
  const match = s.match(/^(\d{1,2})[.\/\-](\d{1,2})(?:[.\/\-](\d{2,4}))?$/);
  if (!match) return null;
  let y = match[3] ? parseInt(match[3]) : now.getFullYear();
  if (y < 100) y += 2000;
  const m = parseInt(match[2]), d = parseInt(match[1]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
}
function parseTimeStr(str) {
  const match = str.trim().match(/^(\d{1,2})(?:[:.\- ](\d{2}))?$/);
  if (!match) return null;
  const h = parseInt(match[1]), min = match[2] ? parseInt(match[2]) : 0;
  if (h > 23 || min > 59) return null;
  return { h, min };
}
function validPhone(str) {
  const digits = str.replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 13;
}

function processMessage(message) {
  const msg = message.trim();
  if (msg.toLowerCase() === 'новое бронирование') {
    reservationData = { name: '', guests: '', date: '', time: '', phone: '' };
    currentStep = 0;
    botSay('Отлично! Начнём заново. ' + steps[0].question);
    renderSuggestions();
    return;
  }
  if (currentStep >= steps.length) {
    botSay('Заявка уже оформлена. Напиши «новое бронирование», чтобы сделать ещё одну.');
    renderSuggestions();
    return;
  }
  const step = steps[currentStep];

  /* Валидация по шагу */
  if (step.field === 'name' && msg.length < 2) { botSay('Имя слишком короткое. ' + step.question); return; }
  if (step.field === 'guests') {
    const n = parseInt(msg);
    if (isNaN(n) || n < 1 || n > 50) { botSay('Укажи число гостей от 1 до 50.'); return; }
  }
  if (step.field === 'date' && !parseDateStr(msg)) { botSay('Не понял дату 🙈 Напиши, например, 15.12 или «завтра».'); return; }
  if (step.field === 'time' && !parseTimeStr(msg)) { botSay('Не понял время. Напиши, например, 19:00.'); return; }
  if (step.field === 'phone' && !validPhone(msg)) { botSay('Похоже, в номере ошибка. Формат: +375 29 123-45-67.'); return; }

  reservationData[step.field] = msg;
  currentStep++;
  renderSuggestions();
  if (currentStep < steps.length) {
    botSay(steps[currentStep].question);
  } else {
    confirmReservation();
  }
}

function confirmReservation() {
  const d = parseDateStr(reservationData.date);
  const t = parseTimeStr(reservationData.time);
  const dt = new Date(d.y, d.m - 1, d.d, t.h, t.min);
  if (dt.getTime() < Date.now()) {
    currentStep = steps.findIndex(s => s.field === 'date');
    botSay('Это время уже прошло 🙂 Выбери другую дату.');
    renderSuggestions();
    return;
  }
  botSay('Отправляю заявку…');
  fetch('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: reservationData.name,
      phone: reservationData.phone,
      guests: parseInt(reservationData.guests),
      booking_date: dt.toISOString(),
      telegram_chat_id: null
    })
  })
    .then(r => r.json().then(data => ({ ok: r.ok, data })))
    .then(({ ok, data }) => {
      if (ok) {
        const link = window.location.origin + '/menu.html?booking_id=' + data.id;
        botSay('✅ Заявка №' + data.id + ' отправлена!\n\n' +
          reservationData.name + ', гостей: ' + reservationData.guests + '\n' +
          reservationData.date + ' в ' + reservationData.time + '\n\n' +
          'Мы свяжемся с тобой для подтверждения. После подтверждения по ссылке можно будет собрать предзаказ:\n' + link);
        showToast('Заявка №' + data.id + ' отправлена!', 'ok');
      } else {
        botSay('❌ ' + (data.error || 'Ошибка при отправке. Попробуй ещё раз или позвони нам.'));
      }
      renderSuggestions();
    })
    .catch(() => {
      botSay('❌ Не удалось отправить заявку. Проверь интернет или позвони: +375 29 398-00-98.');
      renderSuggestions();
    });
}

/* ---- Аккордеон меню (menu.html / drinks.html) ---- */
function toggleAccordion(index) {
  const dynamicMenu = document.getElementById('dynamicMenu');
  const staticMenu = document.getElementById('staticMenu');
  let items;
  if (dynamicMenu && dynamicMenu.style.display !== 'none') {
    items = dynamicMenu.querySelectorAll('.accordion-item');
  } else if (staticMenu) {
    items = staticMenu.querySelectorAll('.accordion-item');
  } else {
    items = document.querySelectorAll('.accordion-item');
  }
  items.forEach((item, i) => { if (i !== index) item.classList.remove('active'); });
  if (items[index]) items[index].classList.toggle('active');
}

/* ---- Модалка акций (promotions.html) ---- */
const promotionsData = {
  1: { title: 'Акция 1', image: 'images/promotion1.jpg', description: 'Описание акции 1. Замени на реальный текст.' },
  2: { title: 'Акция 2', image: 'images/promotion2.jpg', description: 'Описание акции 2. Замени на реальный текст.' },
  3: { title: 'Акция 3', image: 'images/promotion3.jpg', description: 'Описание акции 3. Замени на реальный текст.' },
  4: { title: 'Акция 4', image: 'images/promotion4.jpg', description: 'Описание акции 4. Замени на реальный текст.' },
  5: { title: 'Акция 5', image: 'images/promotion5.jpg', description: 'Описание акции 5. Замени на реальный текст.' }
};
function openModal(id) {
  const modal = document.getElementById('promotionModal');
  const data = promotionsData[id];
  if (!modal || !data) return;
  document.getElementById('modalTitle').textContent = data.title;
  document.getElementById('modalImage').src = data.image;
  document.getElementById('modalDescription').textContent = data.description;
  modal.style.display = 'block';
  document.body.style.overflow = 'hidden';
}
function closeModal() {
  const modal = document.getElementById('promotionModal');
  if (modal) modal.style.display = 'none';
  document.body.style.overflow = 'auto';
}
document.addEventListener('click', e => {
  if (e.target && e.target.id === 'promotionModal') closeModal();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); closeChat(); document.body.classList.remove('nav-open'); }
});