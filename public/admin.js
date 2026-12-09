(() => {
  const $ = (selector) => document.querySelector(selector);
  const login = $('#login-card');
  const dashboard = $('#dashboard');
  const message = $('#login-message');
  const list = $('#requests');
  const statuses = {
    new: 'Yeni',
    contacted: 'İletişime geçildi',
    completed: 'Tamamlandı',
    cancelled: 'İptal edildi'
  };

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  function formatAddress(item) {
    return [item.district, item.neighborhood, item.address]
      .map((part) => String(part || '').trim())
      .filter((part) => part && part !== 'Adres içinde belirtilmiş')
      .join(' / ') || 'Adres belirtilmedi';
  }

  function buildWhatsAppUrl(item) {
    const rawPhone = String(item.phone || '').replace(/\D/g, '');
    let whatsappPhone = rawPhone;
    if (rawPhone.startsWith('0')) whatsappPhone = `90${rawPhone.slice(1)}`;
    else if (rawPhone.length === 10 && rawPhone.startsWith('5')) whatsappPhone = `90${rawPhone}`;

    const message = [
      'Merhaba, Hatay Elektrik servis talebiniz hakkında iletişime geçiyoruz.',
      `Talep numarası: ${item.reference || ''}`,
      `Ad Soyad: ${item.name || ''}`,
      `Hizmet: ${item.service || ''}`,
      `Adres: Hatay / ${item.district || ''} / ${item.neighborhood || ''} / ${item.address || ''}`,
      `Açıklama: ${item.details || ''}`
    ].join('\n');

    if (!/^\d{10,15}$/.test(whatsappPhone)) return '#';
    return `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(message)}`;
  }

  async function api(url, options = {}) {
    const response = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers: {
        ...(options.body instanceof FormData ? {} : { 'content-type': 'application/json' }),
        ...(options.headers || {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'İşlem başarısız.');
    return data;
  }

  async function load() {
    try {
      const data = await api('/api/admin/requests', { method: 'GET' });
      login.classList.add('hidden');
      dashboard.classList.remove('hidden');
      render(data.requests || []);
    } catch (error) {
      login.classList.remove('hidden');
      dashboard.classList.add('hidden');
      if (message && error.message !== 'Oturum gerekli.') message.textContent = error.message;
    }
  }

  function render(items) {
    if (!items.length) {
      list.innerHTML = '<div class="admin-card">Henüz servis talebi bulunmuyor.</div>';
      return;
    }

    list.innerHTML = items.map((item) => `
      <article class="request-item">
        <div class="request-top">
          <strong>${escapeHtml(item.reference)} · ${escapeHtml(item.name)}</strong>
          <span class="muted">${new Date(item.created_at).toLocaleString('tr-TR')}</span>
        </div>
        <p>
          <b>Telefon:</b> <a href="tel:${escapeHtml(item.phone)}">${escapeHtml(item.phone)}</a><br>
          <b>Hizmet:</b> ${escapeHtml(item.service)}<br>
          <b>Adres:</b> Hatay / ${escapeHtml(formatAddress(item))}
          ${item.details && item.details !== 'Ek açıklama girilmedi.' ? `<br><b>Açıklama:</b> ${escapeHtml(item.details)}` : ''}
        </p>
        ${item.latitude !== null && item.longitude !== null
          ? `<a href="https://www.google.com/maps?q=${encodeURIComponent(`${item.latitude},${item.longitude}`)}" target="_blank" rel="noopener noreferrer">Konumu haritada aç ↗</a>`
          : ''}
        <div class="request-top request-status-row">
          <label>Durum
            <select data-ref="${escapeHtml(item.reference)}">
              ${Object.entries(statuses).map(([key, label]) => `<option value="${key}" ${item.status === key ? 'selected' : ''}>${label}</option>`).join('')}
            </select>
          </label>
          <span class="muted" data-status-message>Durumu değiştirince kaydedilir.</span>
        </div>
        <div class="admin-actions">
          <a class="admin-btn admin-whatsapp" href="${escapeHtml(buildWhatsAppUrl(item))}" target="_blank" rel="noopener noreferrer">WhatsApp'ta mesaj gönder</a>
          <button class="admin-btn admin-danger" type="button" data-delete-ref="${escapeHtml(item.reference)}">Talebi sil</button>
        </div>
      </article>
    `).join('');

    list.querySelectorAll('select[data-ref]').forEach((select) => {
      select.addEventListener('change', async () => {
        const statusMessage = select.closest('.request-status-row')?.querySelector('[data-status-message]');
        select.disabled = true;
        if (statusMessage) statusMessage.textContent = 'Kaydediliyor…';
        try {
          await api('/api/admin/requests', {
            method: 'PATCH',
            body: JSON.stringify({ reference: select.dataset.ref, status: select.value })
          });
          if (statusMessage) statusMessage.textContent = 'Kaydedildi';
          select.classList.add('saved');
        } catch (error) {
          if (statusMessage) statusMessage.textContent = error.message;
          alert(error.message);
        } finally {
          select.disabled = false;
        }
      });
    });

    list.querySelectorAll('button[data-delete-ref]').forEach((button) => {
      button.addEventListener('click', async () => {
        const reference = button.dataset.deleteRef;
        if (!window.confirm(`${reference} numaralı talep kalıcı olarak silinsin mi? Bu işlem geri alınamaz.`)) {
          return;
        }

        button.disabled = true;
        button.textContent = 'Siliniyor…';
        try {
          await api(`/api/admin/requests?reference=${encodeURIComponent(reference)}`, {
            method: 'DELETE'
          });
          await load();
        } catch (error) {
          alert(error.message || 'Talep silinemedi.');
          button.disabled = false;
          button.textContent = 'Talebi sil';
        }
      });
    });

  }

  $('#login-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (message) message.textContent = 'Kontrol ediliyor…';
    try {
      const password = new FormData(event.currentTarget).get('password');
      await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) });
      if (message) message.textContent = '';
      await load();
    } catch (error) {
      if (message) {
        message.textContent = error.message;
        message.className = 'admin-error';
      }
    }
  });

  $('#logout')?.addEventListener('click', async () => {
    await api('/api/admin/logout', { method: 'POST', body: '{}' }).catch(() => {});
    dashboard.classList.add('hidden');
    login.classList.remove('hidden');
  });

  load();
})();
