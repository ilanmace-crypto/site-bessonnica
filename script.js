/* ===== BESSONNICA · script v4 — только бронирование, без заказов еды ===== */

const SITE = {
  phone: '+375 29 398-00-98',
  tel: '+375293980098',
  address: 'Ошмяны, ул. Строителей, 36',
  /* Расписание по действующим постерам: кофе Пн–Пт 12–16, счастливые часы Вс–Чт 19–21, Пт коктейли 22–01 */
  schedule: { 0:[15,24], 1:[12,24], 2:[12,24], 3:[12,24], 4:[12,24], 5:[12,28], 6:[15,28] },
  hoursFull: ['Пн–Чт: 12:00 – 00:00', 'Пт: 12:00 – 04:00', 'Сб: 15:00 – 04:00', 'Вс: 15:00 – 00:00'],
  hoursShort: ['Пн–Чт 12:00–00:00 · Пт 12:00–04:00', 'Сб 15:00–04:00 · Вс 15:00–00:00']
};

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

/* ---------- toasts ---------- */
function showToast(text, type) {
  let box = $('.toast-container');
  if (!box) { box = document.createElement('div'); box.className = 'toast-container'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast' + (type ? ' ' + type : '');
  t.textContent = text;
  box.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, 3600);
}
window.alert = m => showToast(String(m));

/* ---------- расписание ---------- */
const fmtHour = h => String(Math.floor(h) % 24).padStart(2, '0') + ':' + String(Math.round((h % 1) * 60)).padStart(2, '0');
function openState(at) {
  const now = at || new Date();
  const day = now.getDay(), hour = now.getHours() + now.getMinutes() / 60;
  const today = SITE.schedule[day];
  if (today && hour >= today[0] && hour < today[1]) return { open: true, until: today[1] };
  const y = SITE.schedule[(day + 6) % 7];
  if (y && y[1] > 24 && hour < y[1] - 24) return { open: true, until: y[1] };
  if (today && hour < today[0]) return { open: false, next: today[0] };
  for (let i = 1; i <= 7; i++) {
    const d = SITE.schedule[(day + i) % 7];
    if (d) return { open: false, next: d[0], inDays: i };
  }
  return { open: false };
}
function renderStatus() {
  const el = document.getElementById('openStatus');
  if (!el) return;
  const s = openState();
  el.classList.add(s.open ? 'open' : 'closed');
  el.innerHTML = '<span class="dot-live"></span>' + (s.open
    ? 'Открыто до ' + fmtHour(s.until)
    : 'Сейчас закрыто' + (s.next != null ? ' · откроемся в ' + fmtHour(s.next) : ''));
}
function renderHours() {
  document.querySelectorAll('[data-hours]').forEach(el => {
    const lines = el.dataset.hours === 'short' ? SITE.hoursShort : SITE.hoursFull;
    el.innerHTML = lines.map(l => '<p>' + esc(l) + '</p>').join('');
  });
  document.querySelectorAll('[data-phone]').forEach(el => {
    el.innerHTML = '<a href="tel:' + SITE.tel + '">' + SITE.phone + '</a>';
  });
}

/* ---------- хиты меню на главной (без корзины) ---------- */
function loadHomeMenu() {
  const grid = document.getElementById('homeMenuGrid');
  if (!grid) return;
  fetch('/api/menu').then(r => r.json()).then(menu => {
    if (!Array.isArray(menu) || !menu.length) throw new Error('empty');
    const picks = [];
    menu.forEach(cat => {
      const it = (cat.items || []).find(i => i.available !== false);
      if (it && picks.length < 8) picks.push({ ...it, cat: cat.name });
    });
    if (!picks.length) throw new Error('empty');
    grid.innerHTML = picks.map(i => `
      <a class="dish-card" href="menu.html" style="text-decoration:none">
        <div class="dish-body">
          <div class="dish-cat">${esc(i.cat)}</div>
          <h4>${esc(i.name)}</h4>
          <div class="dish-meta">
            ${i.weight ? `<span class="dish-weight">${esc(i.weight)}</span>` : ''}
            <span class="dish-price">${esc(i.price)} BYN</span>
          </div>
        </div>
      </a>`).join('');
  }).catch(() => {
    grid.innerHTML = '<div class="empty-state">Меню обновляется. Загляните в раздел «Меню» или позвоните нам.</div>';
  });
}

/* ---------- галерея с лайтбоксом ---------- */
function initGallery() {
  const wrap = document.querySelector('[data-gallery]');
  if (!wrap) return;
  const figs = Array.from(wrap.querySelectorAll('figure'));
  if (!figs.length) return;
  const box = document.createElement('div');
  box.className = 'lightbox';
  box.innerHTML = '<button class="lightbox-close" aria-label="Закрыть">×</button>' +
    '<button class="lightbox-nav prev" aria-label="Предыдущее">‹</button>' +
    '<img alt=""><button class="lightbox-nav next" aria-label="Следующее">›</button>' +
    '<div class="lightbox-caption"></div>';
  document.body.appendChild(box);
  const img = box.querySelector('img'), cap = box.querySelector('.lightbox-caption');
  let idx = 0;
  const show = i => {
    idx = (i + figs.length) % figs.length;
    const src = figs[idx].querySelector('img');
    img.src = src.src; img.alt = src.alt || '';
    cap.textContent = (idx + 1) + ' / ' + figs.length;
  };
  const open = i => { show(i); box.classList.add('active'); document.body.style.overflow = 'hidden'; };
  const close = () => { box.classList.remove('active'); document.body.style.overflow = ''; };
  figs.forEach((f, i) => f.addEventListener('click', () => open(i)));
  box.querySelector('.lightbox-close').addEventListener('click', close);
  box.querySelector('.prev').addEventListener('click', e => { e.stopPropagation(); show(idx - 1); });
  box.querySelector('.next').addEventListener('click', e => { e.stopPropagation(); show(idx + 1); });
  box.addEventListener('click', e => { if (e.target === box) close(); });
  document.addEventListener('keydown', e => {
    if (!box.classList.contains('active')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(idx - 1);
    if (e.key === 'ArrowRight') show(idx + 1);
  });
}

/* ---------- чат бронирования ---------- */
let reservationData = { name: '', guests: '', date: '', time: '', phone: '' };
let currentStep = 0;
let sending = false;
const steps = [
  { field: 'name',    question: 'Как вас зовут?', chips: [] },
  { field: 'guests',  question: 'Сколько будет гостей?', chips: ['2', '4', '6', '8'] },
  { field: 'date',    question: 'На какую дату? Например: 15.12 или «завтра».', chips: ['Сегодня', 'Завтра'] },
  { field: 'time',    question: 'На какое время? Например: 19:00.', chips: ['19:00', '21:00', '23:00'] },
  { field: 'phone',   question: 'Телефон для связи (+375 XX XXX-XX-XX):', chips: [] }
];

function toggleChat() {
  const c = document.getElementById('chatbot');
  if (!c) return;
  const opening = c.style.display !== 'flex';
  c.style.display = opening ? 'flex' : 'none';
  if (opening) { renderSuggestions(); scrollChat(); const i = document.getElementById('userInput'); if (i) i.focus(); }
}
function openChat() {
  const c = document.getElementById('chatbot');
  if (!c) return;
  c.style.display = 'flex';
  renderSuggestions(); scrollChat();
  const i = document.getElementById('userInput'); if (i) i.focus();
}
function closeChat() { const c = document.getElementById('chatbot'); if (c) c.style.display = 'none'; }
function scrollChat() { const m = document.getElementById('chatMessages'); if (m) setTimeout(() => { m.scrollTop = m.scrollHeight; }, 40); }
function handleKeyPress(e) { if (e.key === 'Enter') sendMessage(); }
function sendMessage() {
  const input = document.getElementById('userInput');
  if (!input) return;
  const msg = input.value.trim();
  if (!msg) return;
  input.value = '';
  sendMessageText(msg);
}
function sendMessageText(msg) { addMessage(msg, 'user-message'); processMessage(msg); }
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
function botSay(text, delay) { setTimeout(() => addMessage(text, 'bot-message'), delay || 380); }
function initChatSuggestions() {
  const chat = document.getElementById('chatbot');
  if (!chat || chat.querySelector('.chat-suggestions')) return;
  const div = document.createElement('div');
  div.className = 'chat-suggestions';
  chat.insertBefore(div, chat.querySelector('.chatbot-input'));
  renderSuggestions();
}
function renderSuggestions() {
  const box = document.querySelector('.chat-suggestions');
  if (!box) return;
  const chips = currentStep < steps.length ? steps[currentStep].chips : ['Новое бронирование'];
  box.innerHTML = '';
  chips.forEach(text => {
    const b = document.createElement('button');
    b.className = 'chip'; b.type = 'button'; b.textContent = text;
    b.onclick = () => sendMessageText(text);
    box.appendChild(b);
  });
}
function parseDateStr(str) {
  const s = str.trim().toLowerCase(), now = new Date();
  if (s === 'сегодня') return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
  if (s === 'завтра') { const t = new Date(now.getTime() + 864e5); return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() }; }
  const mt = s.match(/^(\d{1,2})[.\/\-](\d{1,2})(?:[.\/\-](\d{2,4}))?$/);
  if (!mt) return null;
  let y = mt[3] ? parseInt(mt[3]) : now.getFullYear();
  if (y < 100) y += 2000;
  const m = parseInt(mt[2]), d = parseInt(mt[1]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const probe = new Date(y, m - 1, d);
  if (probe.getMonth() !== m - 1 || probe.getDate() !== d) return null;
  return { y, m, d };
}
function parseTimeStr(str) {
  const mt = str.trim().match(/^(\d{1,2})(?:[:.\- ](\d{2}))?$/);
  if (!mt) return null;
  const h = parseInt(mt[1]), min = mt[2] ? parseInt(mt[2]) : 0;
  if (h > 23 || min > 59) return null;
  return { h, min };
}
function normalizePhone(str) {
  let d = String(str).replace(/\D/g, '');
  if (d.length === 9) d = '375' + d;
  else if (d.startsWith('80') && d.length === 11) d = '375' + d.slice(2);
  return d.length >= 11 && d.length <= 13 ? '+' + d : null;
}
function withinHours(dt) {
  const s = openState(dt);
  return s.open;
}
function processMessage(message) {
  const msg = message.trim();
  if (sending) { botSay('Секунду, отправляю предыдущую заявку…'); return; }
  if (msg.toLowerCase() === 'новое бронирование' || msg.toLowerCase() === 'заново') {
    reservationData = { name: '', guests: '', date: '', time: '', phone: '' };
    currentStep = 0;
    botSay('Начнём заново. ' + steps[0].question);
    renderSuggestions();
    return;
  }
  if (currentStep >= steps.length) {
    botSay('Заявка уже оформлена. Напиши «новое бронирование», чтобы сделать ещё одну.');
    renderSuggestions();
    return;
  }
  const step = steps[currentStep];
  if (step.field === 'name' && msg.length < 2) { botSay('Имя слишком короткое. ' + step.question); return; }
  if (step.field === 'guests') {
    const n = parseInt(msg);
    if (isNaN(n) || n < 1 || n > 50) { botSay('Укажи число гостей от 1 до 50.'); return; }
  }
  if (step.field === 'date' && !parseDateStr(msg)) { botSay('Не понял дату 🙈 Напиши, например, 15.12 или «завтра».'); return; }
  if (step.field === 'time') {
    const t = parseTimeStr(msg);
    if (!t) { botSay('Не понял время. Напиши, например, 19:00.'); return; }
    const d = parseDateStr(reservationData.date);
    const probe = new Date(d.y, d.m - 1, d.d, t.h, t.min);
    if (!withinHours(probe)) {
      botSay('В это время мы закрыты. Расписание:\n' + SITE.hoursFull.join('\n') + '\n\nВыбери другое время.');
      return;
    }
  }
  if (step.field === 'phone' && !normalizePhone(msg)) { botSay('Похоже, в номере ошибка. Формат: +375 29 123-45-67.'); return; }

  reservationData[step.field] = msg;
  currentStep++;
  renderSuggestions();
  if (currentStep < steps.length) botSay(steps[currentStep].question);
  else confirmReservation();
}
function confirmReservation() {
  const d = parseDateStr(reservationData.date), t = parseTimeStr(reservationData.time);
  const dt = new Date(d.y, d.m - 1, d.d, t.h, t.min);
  if (dt.getTime() < Date.now()) {
    currentStep = steps.findIndex(s => s.field === 'date');
    botSay('Это время уже прошло 🙂 Выбери другую дату.');
    renderSuggestions();
    return;
  }
  sending = true;
  botSay('Отправляю заявку…');
  fetch('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: reservationData.name,
      phone: normalizePhone(reservationData.phone),
      guests: parseInt(reservationData.guests),
      booking_date: dt.toISOString()
    })
  })
    .then(r => r.json().then(data => ({ ok: r.ok, data })))
    .then(({ ok, data }) => {
      sending = false;
      if (ok) {
        botSay('✅ Заявка №' + data.id + ' принята!\n\n' +
          reservationData.name + ' · гостей: ' + reservationData.guests + '\n' +
          reservationData.date + ' в ' + reservationData.time + '\n\n' +
          'Столик держим после подтверждения — мы перезвоним на ' + normalizePhone(reservationData.phone) + '.\n' +
          'Если нужно быстрее: ' + SITE.phone);
        showToast('Заявка №' + data.id + ' принята', 'ok');
      } else {
        botSay('❌ ' + (data.error || 'Не удалось отправить заявку. Позвони нам: ' + SITE.phone));
        showToast('Ошибка отправки заявки', 'err');
      }
      renderSuggestions();
    })
    .catch(() => {
      sending = false;
      botSay('❌ Нет связи с сервером. Позвони нам: ' + SITE.phone);
      renderSuggestions();
    });
}

/* ---------- инициализация ---------- */
window.addEventListener('scroll', () => {
  const h = document.querySelector('.header');
  if (h) h.classList.toggle('scrolled', window.scrollY > 10);
}, { passive: true });

document.addEventListener('DOMContentLoaded', () => {
  const navToggle = document.querySelector('.nav-toggle');
  if (navToggle) {
    document.body.classList.add('nav-enhanced');
    navToggle.addEventListener('click', () => document.body.classList.toggle('nav-open'));
    document.querySelectorAll('.nav-list a').forEach(a =>
      a.addEventListener('click', () => document.body.classList.remove('nav-open')));
  }
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } });
    }, { threshold: 0.1 });
    document.querySelectorAll('.reveal').forEach(el => io.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
  }
  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
  renderHours();
  renderStatus();
  setInterval(renderStatus, 60000);
  loadHomeMenu();
  initChatSuggestions();
  initGallery();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeChat(); document.body.classList.remove('nav-open'); }
});