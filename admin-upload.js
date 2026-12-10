/* ===== BESSONNICA · загрузка фото блюд в админке ===== */
(function () {
  const MAX_SIDE = 1400;
  const TARGET_BYTES = 600 * 1024;

  const style = document.createElement('style');
  style.textContent = `
    .photo-uploader{margin-top:14px;padding:14px;border:1px dashed var(--line);border-radius:var(--radius-sm);background:var(--surface-2)}
    .photo-uploader>label{font-size:12px;letter-spacing:1px;text-transform:uppercase;color:var(--muted);display:block;margin-bottom:10px}
    .photo-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
    .photo-pick{position:relative;overflow:hidden;cursor:pointer}
    .photo-preview{margin-top:12px;display:none}
    .photo-preview img{width:120px;height:120px;object-fit:cover;border-radius:10px;border:1px solid var(--line)}
    .photo-hint{font-size:12px;color:var(--muted);margin-top:8px}
    .photo-status{font-size:12.5px;color:var(--gold);margin-top:8px;min-height:1em}
  `;
  document.head.appendChild(style);

  const toast = (m, t) => (window.showToast ? window.showToast(m, t) : console.log(m));
  const token = () => localStorage.getItem('adminToken');

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
      img.src = url;
    });
  }

  function canvasToBlob(canvas, quality) {
    return new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
  }

  async function compress(file) {
    const img = await loadImage(file);
    let side = MAX_SIDE;
    for (let attempt = 0; attempt < 6; attempt++) {
      const scale = Math.min(1, side / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      const qualities = [0.85, 0.72, 0.6, 0.5];
      for (const q of qualities) {
        const blob = await canvasToBlob(canvas, q);
        if (blob && blob.size <= TARGET_BYTES) return blob;
      }
      side = Math.round(side * 0.75);
    }
    throw new Error('too large');
  }

  function toBase64(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1]);
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  }

  async function uploadBlob(blob, name) {
    const dataBase64 = await toBase64(blob);
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
      body: JSON.stringify({ filename: name, contentType: blob.type || 'image/webp', dataBase64 })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Ошибка загрузки');
    return data.url;
  }

  function buildUI(urlInput) {
    if (urlInput.dataset.uploaderReady) return;
    urlInput.dataset.uploaderReady = '1';

    const group = urlInput.closest('.form-group') || urlInput.parentElement;
    const box = document.createElement('div');
    box.className = 'photo-uploader';
    box.innerHTML = `
      <label>Фото блюда</label>
      <div class="photo-row">
        <label class="btn btn-secondary photo-pick">Выбрать фото<input type="file" accept="image/*" hidden></label>
        <button type="button" class="btn btn-secondary photo-clear">Убрать фото</button>
      </div>
      <div class="photo-preview"><img alt="Превью фото блюда"></div>
      <p class="photo-status"></p>
      <p class="photo-hint">JPG / PNG / WebP. Сжимается автоматически до ~600 КБ и загружается в хранилище.</p>
    `;
    group.insertAdjacentElement('afterend', box);

    const fileInput = box.querySelector('input[type=file]');
    const preview = box.querySelector('.photo-preview');
    const previewImg = preview.querySelector('img');
    const status = box.querySelector('.photo-status');

    function refreshPreview() {
      const url = urlInput.value.trim();
      if (url) { previewImg.src = url; preview.style.display = 'block'; }
      else { previewImg.removeAttribute('src'); preview.style.display = 'none'; }
    }
    refreshPreview();
    urlInput.addEventListener('input', refreshPreview);

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      status.textContent = 'Сжимаю и загружаю…';
      try {
        const blob = await compress(file);
        const baseName = (urlInput.closest('form')?.querySelector('[name=name], #editItemName')?.value || 'dish')
          .trim().replace(/\s+/g, '-').slice(0, 60);
        const url = await uploadBlob(blob, baseName);
        urlInput.value = url;
        urlInput.dispatchEvent(new Event('input'));
        status.textContent = '✅ Фото загружено';
        toast('Фото загружено', 'ok');
      } catch (e) {
        status.textContent = '❌ ' + (e.message === 'too large' ? 'Фото слишком большое даже после сжатия' : e.message);
        toast('Не удалось загрузить фото', 'err');
      }
      fileInput.value = '';
    });

    box.querySelector('.photo-clear').addEventListener('click', () => {
      urlInput.value = '';
      urlInput.dispatchEvent(new Event('input'));
      status.textContent = 'Фото убрано (сохраните блюдо, чтобы применить)';
    });

    // для модалки редактирования: обновлять превью при открытии
    const modal = document.getElementById('editItemModal');
    if (modal && urlInput.id === 'editItemImageUrl') {
      new MutationObserver(refreshPreview).observe(modal, { attributes: true, attributeFilter: ['class'] });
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
  setTimeout(scan, 800);
})();