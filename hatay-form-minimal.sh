#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

# Hatay Elektrik - minimalist servis talep formu güncellemesi
# Yalnızca public/index.html, public/app.js, functions/api/requests/index.js
# ve public/styles.css dosyalarını düzenler. Önce yedek alır.

if [[ ! -d .git || ! -f public/index.html || ! -f public/app.js || ! -f functions/api/requests/index.js ]]; then
  echo "HATA: Bu scripti hatay-elektrik deposunun ana klasöründe çalıştırmalısın."
  exit 1
fi

command -v python3 >/dev/null 2>&1 || {
  echo "HATA: Python bulunamadı. Termux'ta: pkg install python -y"
  exit 1
}

STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="backups/minimal-form-$STAMP"
mkdir -p "$BACKUP"
cp public/index.html public/app.js public/admin.js functions/api/requests/index.js public/styles.css "$BACKUP/"
echo "Yedek oluşturuldu: $BACKUP"

python3 - <<'PY'
from pathlib import Path
import re

index_path = Path('public/index.html')
app_path = Path('public/app.js')
admin_path = Path('public/admin.js')
api_path = Path('functions/api/requests/index.js')
css_path = Path('public/styles.css')

index = index_path.read_text(encoding='utf-8')
app = app_path.read_text(encoding='utf-8')
admin = admin_path.read_text(encoding='utf-8')
api = api_path.read_text(encoding='utf-8')
css = css_path.read_text(encoding='utf-8')

# 1) Ana sayfadaki uzun talep bölümünü dört temel alanlı sade forma çevir.
start_marker = '<section class="request-section section" id="request">'
end_marker = '    </section>'
start = index.find(start_marker)
if start < 0:
    raise SystemExit('HATA: Ana sayfadaki servis talep bölümü bulunamadı.')
end = index.find(end_marker, start)
if end < 0:
    raise SystemExit('HATA: Servis talep bölümünün bitişi bulunamadı.')
end += len(end_marker)

minimal_section = '''<section class="request-section section" id="request">
      <div class="container request-layout">
        <div class="request-intro">
          <span class="section-kicker">SERVİS TALEBİ</span>
          <h2>Size nasıl <span>yardımcı olalım?</span></h2>
          <p>Bilgilerinizi bırakın, sizinle iletişime geçelim.</p>
        </div>

        <form class="request-form" id="service-form" novalidate>
          <label>
            Ad soyad
            <input name="name" autocomplete="name" maxlength="90" required placeholder="Adınız ve soyadınız">
          </label>

          <label>
            Telefon
            <input name="phone" autocomplete="tel" inputmode="tel" maxlength="20" required placeholder="05XX XXX XX XX">
          </label>

          <label class="full-width">
            Hizmet türü
            <select name="service" required>
              <option value="" selected disabled>Hizmet seçin</option>
              <option>Elektrik tesisatı</option>
              <option>Su tesisatı</option>
              <option>Uydu sistemleri</option>
              <option>İnternet ve bağlantı</option>
              <option>Diğer teknik işler</option>
            </select>
          </label>

          <label class="full-width">
            Adres
            <textarea name="address" autocomplete="street-address" rows="2" maxlength="500" minlength="8" required placeholder="İlçe, mahalle, cadde / sokak, bina ve daire no"></textarea>
          </label>

          <label class="consent full-width">
            <input type="checkbox" name="privacyConsent" required>
            <span><a href="/kvkk.html" target="_blank" rel="noopener">KVKK Aydınlatma Metni</a>'ni okudum.</span>
          </label>

          <div class="honeypot" aria-hidden="true">
            <label>Bu alanı boş bırakın<input name="website" tabindex="-1" autocomplete="off"></label>
          </div>
          <input type="hidden" name="formStartedAt" id="form-started-at">

          <button class="btn btn-yellow form-submit full-width" type="submit">
            <span>Servis talebi gönder</span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
          </button>
          <p class="form-help full-width" id="form-help" aria-live="polite">Talebiniz kaydedilince WhatsApp açılır. Mesajı kontrol edip gönderebilirsiniz.</p>
          <div class="form-result full-width" id="form-result" role="status" aria-live="polite" hidden></div>
        </form>
      </div>
    </section>'''

# Re-running the script is safe: replace the current section whenever its markers exist.
index = index[:start] + minimal_section + index[end:]

# 2) WhatsApp mesajını yeni dört alanlı forma uyarla.
summary_pattern = re.compile(r"    const requestSummary = \{.*?\n    \};", re.S)
summary_replacement = '''    const requestSummary = {
      name: String(details.get('name') || '').trim(),
      phone: String(details.get('phone') || '').trim(),
      province: 'Hatay',
      service: String(details.get('service') || '').trim(),
      address: String(details.get('address') || '').trim(),
      description: String(details.get('details') || '').trim()
    };'''
app, count = summary_pattern.subn(summary_replacement, app, count=1)
if count != 1:
    raise SystemExit('HATA: app.js içindeki talep özeti bölümü beklenen biçimde değil.')

message_pattern = re.compile(r"      const messageLines = \[.*?\n      \];", re.S)
message_replacement = '''      const messageLines = [
        'Merhaba Hatay Elektrik, web sitesi üzerinden servis talebi oluşturdum.',
        `Talep numaram: ${reference}`,
        `Ad Soyad: ${requestSummary.name}`,
        `Telefon: ${requestSummary.phone}`,
        `İl: ${requestSummary.province}`,
        `Hizmet: ${requestSummary.service}`,
        `Adres: ${requestSummary.address}`
      ];

      if (requestSummary.description) {
        messageLines.push(`Ek not: ${requestSummary.description}`);
      }
      messageLines.push('Varsa arıza fotoğrafını bu WhatsApp sohbetine ekleyebilirsiniz.');'''
app, count = message_pattern.subn(message_replacement, app, count=1)
if count != 1:
    raise SystemExit('HATA: app.js içindeki WhatsApp mesajı bölümü beklenen biçimde değil.')

# Yönetim panelinde eski kayıtların ilçe/mahalle bilgileri korunurken yeni kayıtlarda
# kullanılan açıklayıcı varsayılan metinler müşteriye gösterilmesin.
admin_helper = '''  function formatAddress(item) {
    return [item.district, item.neighborhood, item.address]
      .map((part) => String(part || '').trim())
      .filter((part) => part && part !== 'Adres içinde belirtilmiş')
      .join(' / ') || 'Adres belirtilmedi';
  }

'''
if 'function formatAddress(item)' not in admin:
    admin = admin.replace('  function buildWhatsAppUrl(item) {', admin_helper + '  function buildWhatsAppUrl(item) {', 1)

old_admin_message = '''    const message = [
      'Merhaba, Hatay Elektrik servis talebiniz hakkında iletişime geçiyoruz.',
      `Talep numarası: ${item.reference || ''}`,
      `Ad Soyad: ${item.name || ''}`,
      `Hizmet: ${item.service || ''}`,
      `Adres: Hatay / ${item.district || ''} / ${item.neighborhood || ''} / ${item.address || ''}`,
      `Açıklama: ${item.details || ''}`
    ].join('\n');'''
new_admin_message = '''    const messageLines = [
      'Merhaba, Hatay Elektrik servis talebiniz hakkında iletişime geçiyoruz.',
      `Talep numarası: ${item.reference || ''}`,
      `Ad Soyad: ${item.name || ''}`,
      `Hizmet: ${item.service || ''}`,
      `Adres: Hatay / ${formatAddress(item)}`
    ];
    if (item.details && item.details !== 'Ek açıklama girilmedi.') {
      messageLines.push(`Açıklama: ${item.details}`);
    }
    const message = messageLines.join('\n');'''
if old_admin_message in admin:
    admin = admin.replace(old_admin_message, new_admin_message, 1)
elif 'formatAddress(item)' not in admin:
    raise SystemExit('HATA: admin.js WhatsApp mesajı beklenen biçimde değil.')

old_admin_render = '''          <b>Adres:</b> Hatay / ${escapeHtml(item.district)} / ${escapeHtml(item.neighborhood)} / ${escapeHtml(item.address)}<br>
          <b>Açıklama:</b> ${escapeHtml(item.details)}'''
new_admin_render = '''          <b>Adres:</b> Hatay / ${escapeHtml(formatAddress(item))}
          ${item.details && item.details !== 'Ek açıklama girilmedi.' ? `<br><b>Açıklama:</b> ${escapeHtml(item.details)}` : ''}'''
if old_admin_render in admin:
    admin = admin.replace(old_admin_render, new_admin_render, 1)
elif 'formatAddress(item)' not in admin:
    raise SystemExit('HATA: admin.js talep kartı beklenen biçimde değil.')

# 3) D1 şeması eski kayıtlarla uyumlu kalsın: kaldırılan ilçe/mahalle/not alanlarına
# sunucu tarafında açıklayıcı varsayılan metinler yaz; adresi zorunlu tut.
old_fields = '''    const district = clean(form.get('district'), 40);
    const neighborhood = clean(form.get('neighborhood'), 100);
    const address = clean(form.get('address'), 500);
    const details = clean(form.get('details'), 2000);'''
new_fields = '''    const districtInput = clean(form.get('district'), 40);
    const district = allowedDistricts.includes(districtInput)
      ? districtInput
      : 'Adres içinde belirtilmiş';
    const neighborhood = clean(form.get('neighborhood'), 100) || 'Adres içinde belirtilmiş';
    const address = clean(form.get('address'), 500);
    const details = clean(form.get('details'), 2000) || 'Ek açıklama girilmedi.';'''
if old_fields in api:
    api = api.replace(old_fields, new_fields, 1)
elif "'Adres içinde belirtilmiş'" not in api:
    raise SystemExit('HATA: API alanları beklenen biçimde bulunamadı; güvenlik için işlem durduruldu.')

old_validation = '''      name.length < 3 || !validPhone(phone) || !allowedServices.includes(service)
      || !allowedDistricts.includes(district) || neighborhood.length < 2
      || address.length < 5 || details.length < 5 || form.get('privacyConsent') !== 'on'
'''
new_validation = '''      name.length < 3 || !validPhone(phone) || !allowedServices.includes(service)
      || address.length < 8 || form.get('privacyConsent') !== 'on'
'''
if old_validation in api:
    api = api.replace(old_validation, new_validation, 1)
elif 'address.length < 8' not in api:
    raise SystemExit('HATA: API doğrulama koşulu beklenen biçimde bulunamadı.')

# 4) Formun görünümünü sade, dengeli ve mobil uyumlu hâle getir.
if '/* Minimal servis talep formu */' not in css:
    css += '''\n\n/* Minimal servis talep formu */
.request-section {
  padding: clamp(48px, 7vw, 76px) 0;
}
.request-layout {
  display: block;
  width: min(100%, 680px);
  margin: 0 auto;
}
.request-intro {
  position: static;
  max-width: 560px;
  margin: 0 auto 24px;
  text-align: center;
}
.request-intro h2 {
  margin: 9px 0 10px;
  font-size: clamp(1.85rem, 4vw, 2.55rem);
  letter-spacing: -1.2px;
}
.request-intro > p {
  margin: 0 auto;
  max-width: 440px;
  font-size: 13px;
}
.request-form {
  width: 100%;
  max-width: 620px;
  margin: 0 auto;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  padding: clamp(18px, 3vw, 26px);
  border-radius: 18px;
}
.request-form > label:not(.consent) {
  gap: 7px;
  font-size: 12px;
  font-weight: 700;
}
.request-form input:not([type=checkbox]):not([type=file]),
.request-form select,
.request-form textarea {
  min-height: 48px;
  border-radius: 11px;
  font-size: 14px;
}
.request-form textarea {
  min-height: 78px;
}
.request-form input::placeholder,
.request-form textarea::placeholder {
  font-size: 12px;
}
.request-form .consent {
  align-items: center;
  margin-top: 2px;
  font-size: 11px !important;
}
.request-form .form-submit {
  min-height: 50px;
  margin-top: 2px;
  border-radius: 11px;
  font-size: 13px;
}
.request-form .form-help {
  max-width: 440px;
  margin: 0 auto;
  font-size: 10px;
}
@media (max-width: 720px) {
  .request-layout { width: 100%; }
  .request-intro { margin-bottom: 19px; }
  .request-form {
    grid-template-columns: minmax(0, 1fr);
    gap: 13px;
    padding: 17px;
  }
  .request-form .full-width { grid-column: 1; }
}
'''

# Tüm dosyaları yazmadan önce temel bütünlük kontrolleri.
if 'id="service-form"' not in index or 'name="privacyConsent"' not in index:
    raise SystemExit('HATA: Yeni form HTML kontrolünden geçemedi.')
if 'requestSummary.address' not in app or 'requestSummary.district' in app or 'requestSummary.neighborhood' in app:
    raise SystemExit('HATA: WhatsApp mesajı yeni form alanlarıyla eşleşmiyor.')
if 'function formatAddress(item)' not in admin or "'Ek açıklama girilmedi.'" not in api or "address.length < 8" not in api:
    raise SystemExit('HATA: API yeni form alanlarıyla eşleşmiyor.')

index_path.write_text(index, encoding='utf-8')
app_path.write_text(app, encoding='utf-8')
admin_path.write_text(admin, encoding='utf-8')
api_path.write_text(api, encoding='utf-8')
css_path.write_text(css, encoding='utf-8')
print('Form, WhatsApp mesajı, API doğrulaması ve tasarım güncellendi.')
PY

echo
echo "Tamamlandı. Yedek: $BACKUP"
echo "Değiştirilen dosyalar:"
printf '%s\n' " - public/index.html" " - public/app.js" " - public/admin.js" " - functions/api/requests/index.js" " - public/styles.css"
echo
echo "Şimdi kontrol için: git diff --stat"
echo "Hazır olduğunda: git add -A && git commit -m 'Simplify service request form' && git push origin main"
