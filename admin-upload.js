/* ===== BESSONNICA · загрузка фото блюд прямо в базу ===== */
(function () {
  const MAX_SIDE = 1200;
  const TARGET_BYTES = 160 * 1024;   // целевой размер после сжатия
  const MAX_BYTES = 3 * 1024 * 1024; // жёсткий лимит — как на сервере

  const style = document.createElement('style');
  style.textContent = `
    .photo-uploader{margin-top:14px;padding:16px;border:1px dashed var(--line);border-radius:var(--radius-sm);background:var(--surface-2)}
    .photo-uploader>.pu-title{font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:var(--muted);display:block;margin-bottom:12px}
    .photo-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
    .photo-pick{position:relative;overflow:hidden;cursor:pointer}
    .photo-preview{margin-top:12px;display:none}
    .photo-preview img{width:132px;height:132px;object-fit:cover;border-radius:11px;border:1px solid var(--line);box-shadow:var(--shadow)}
    .photo-hint{font-size:12px;color:var(--muted);margin-top:10px;line-height:1.5}
    .photo-status{font-size:12.5px;color:var(--gold);margin-top:10px;min-height:1.2em}
    .photo-uploader.busy{opacity:.75;pointer-events:none}
    .photo-drop{border-color:var(--accent)!important;background:var(--accent-soft)!important}
  `;
  document.head.appendChild(style);

  const toast = (m, t) => (window.showToast ? window.showToast(m, t) : console.log(m));
  const token = () => localStorage.getItem('adminToken');

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Не удалось прочитать изображение')); };
      img.src = url;
    });
  }

  const toBlob = (canvas, q) => new Promise(r => canvas.toBlob(r, 'image/webp', q));

  async function compress(file) {
    const img = await loadImage(file);
    let side = MAX_SIDE, best = null;
    for (let pass = 0; pass < 6; pass++) {
      const scale = Math.min(1, side / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      for (const q of [0.82, 0.72, 0.62, 0.52]) {
        const blob = await toBlob(canvas, q);
        if (!blob) continue;
        if (blob.size <= TARGET_BYTES) return blob;
        if (!best || blob.size < best.size) best = blob;
      }
      side = Math.round(side * 0.78);
    }
    // до целевого размера не дожали — берём самый лёгкий вариант, если влезает в лимит
    if (best && best.size <= MAX_BYTES) return best;
    throw new Error('Фото больше 3 МБ даже после сжатия — выберите файл поменьше');
  }

  const toBase64 = blob => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(new Error('Ошибка чтения файла'));
    r.readAsDataURL(blob);
  });

  async function api(payload) {
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) throw new Error('Сессия истекла — войдите заново');
    if (!res.ok) throw new Error(data.error || 'Ошибка загрузки');
    return data;
  }

  const kb = n => Math.max(1, Math.round(n / 1024)) + ' КБ';

  function buildUI(urlInput) {
    if (urlInput.dataset.uploaderReady) return;
    urlInput.dataset.uploaderReady = '1';

    const group = urlInput.closest('.form-group') || urlInput.parentElement;
    const box = document.createElement('div');
    box.className = 'photo-uploader';
    box.innerHTML = `
      <span class="pu-title">Фото блюда</span>
      <div class="photo-row">
        <label class="btn btn-secondary photo-pick">Выбрать фото<input type="file" accept="image/*" hidden></label>
        <button type="button" class="btn btn-secondary photo-clear">Убрать фото</button>
      </div>
      <div class="photo-preview"><img alt="Превью фото блюда"></div>
      <p class="photo-status"></p>
      <p class="photo-hint">JPG / PNG / WebP · до 3 МБ, можно перетащить файл прямо сюда.<br>Сжимается автоматически и сохраняется в базу сайта.</p>
    `;
    group.insertAdjacentElement('afterend', box);

    const fileInput = box.querySelector('input[type=file]');
    const preview = box.querySelector('.photo-preview');
    const previewImg = preview.querySelector('img');
    const status = box.querySelector('.photo-status');
    const clearBtn = box.querySelector('.photo-clear');

    const itemId = () => {
      if (urlInput.id === 'editItemImageUrl') {
        const v = parseInt(document.getElementById('editItemId')?.value, 10);
        return Number.isInteger(v) ? v : null;
      }
      return null;
    };

    function refreshPreview() {
      const url = urlInput.value.trim();
      if (url) { previewImg.src = url; preview.style.display = 'block'; }
      else { previewImg.removeAttribute('src'); preview.style.display = 'none'; }
    }
    refreshPreview();
    urlInput.addEventListener('input', refreshPreview);

    async function handleFile(file) {
      if (!file) return;
      if (!/^image\//.test(file.type)) { status.textContent = '❌ Это не изображение'; return; }
      box.classList.add('busy');
      status.textContent = 'Сжимаю…';
      try {
        const blob = await compress(file);
        status.textContent = 'Сохраняю…';
        const dataBase64 = await toBase64(blob);
        const id = itemId();
        const data = await api({ item_id: id, dataBase64, contentType: blob.type || 'image/webp' });
        urlInput.value = data.url || data.dataUrl || '';
        urlInput.dispatchEvent(new Event('input'));
        status.textContent = id
          ? `✅ Фото сохранено (${kb(blob.size)})`
          : `✅ Фото готово (${kb(blob.size)}) — сохранится вместе с блюдом`;
        toast('Фото загружено', 'ok');
      } catch (e) {
        status.textContent = '❌ ' + e.message;
        toast(e.message, 'err');
      }
      box.classList.remove('busy');
      fileInput.value = '';
    }

    fileInput.addEventListener('change', () => handleFile(fileInput.files && fileInput.files[0]));

    ['dragenter', 'dragover'].forEach(ev => box.addEventListener(ev, e => {
      e.preventDefault(); box.classList.add('photo-drop');
    }));
    ['dragleave', 'drop'].forEach(ev => box.addEventListener(ev, e => {
      e.preventDefault(); box.classList.remove('photo-drop');
    }));
    box.addEventListener('drop', e => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      handleFile(file);
    });

    clearBtn.addEventListener('click', async () => {
      const id = itemId();
      if (!id) {
        urlInput.value = '';
        urlInput.dispatchEvent(new Event('input'));
        status.textContent = 'Фото убрано';
        return;
      }
      box.classList.add('busy');
      try {
        await api({ item_id: id, remove: true });
        urlInput.value = '';
        urlInput.dispatchEvent(new Event('input'));
        status.textContent = 'Фото удалено';
        toast('Фото удалено', 'ok');
      } catch (e) {
        status.textContent = '❌ ' + e.message;
        toast(e.message, 'err');
      }
      box.classList.remove('busy');
    });

    const modal = document.getElementById('editItemModal');
    if (modal && urlInput.id === 'editItemImageUrl') {
      new MutationObserver(() => { refreshPreview(); status.textContent = ''; })
        .observe(modal, { attributes: true, attributeFilter: ['class'] });
    }
  }

  function scan() {
    document.querySelectorAll('form input[name="image_url"]').forEach(buildUI);
    const edit = document.getElementById('editItemImageUrl');
    if (edit) buildUI(edit);
  }

  document.addEventListener('DOMContentLoaded', () => {
    scan();
    const container = document.getElementById('menuContainer');
    if (container) new MutationObserver(scan).observe(container, { childList: true, subtree: true });
  });
  setTimeout(scan, 600);
  setTimeout(scan, 1800);
})();