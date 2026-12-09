HATAY ELEKTRİK — OTOMATİK / MANUEL KOYU MOD

Paket:
- public/dark-mode.css
- public/theme.js

Bu çözüm mevcut public/app.js dosyasını değiştirmez. Servis formu, D1 API, konum ve WhatsApp akışı aynı kalır.

1) İki dosyayı Git deposunda public/ klasörüne yerleştir.

2) public/index.html dosyasını aç.

A) <head> içinde mevcut satırı bul:
  <meta name="theme-color" content="#090b0d">

Şununla değiştir:
  <meta name="theme-color" content="#f7fbfb">

B) Mevcut styles.css bağlantısının hemen öncesine theme.js ekle:
  <script src="/theme.js"></script>

Mevcut CSS bağlantısının hemen sonrasına dark-mode.css ekle:
  <link rel="stylesheet" href="/dark-mode.css">

Örnek sıralama:
  <script src="/theme.js"></script>
  <link rel="stylesheet" href="/styles.css">
  <link rel="stylesheet" href="/dark-mode.css">

C) Header içindeki .brand-tag paragrafının hemen arkasına, .menu-toggle butonunun önüne tema düğmesini ekle:

  <button class="theme-toggle" id="theme-toggle" type="button"
          aria-label="Koyu temaya geç" title="Koyu temaya geç">
    <svg class="theme-icon-moon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z"/>
    </svg>
    <svg class="theme-icon-sun" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="4"/>
      <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>
    </svg>
  </button>

3) Kaydet ve kontrol et:
  git diff --check
  git status

4) Commit / push:
  git add public/index.html public/styles.css public/dark-mode.css public/theme.js
  git commit -m "Add automatic and manual dark mode"
  git push origin main

ÇALIŞMA ŞEKLİ
- İlk ziyaret: telefon/işletim sistemi tema tercihi kullanılır.
- Telefon açık moddaysa site açık; koyu moddaysa site koyu açılır.
- Güneş/ay düğmesiyle elle tema seçilebilir.
- Elle seçilen tercih localStorage içinde saklanır.
- "Telefonun tema ayarını kullan" seçimiyle otomatiğe dönülür.
- Sistem tercihi otomatikteyken telefonun tema değişimi siteye anında yansır.
- WhatsApp'ın yeşil rengi korunur.

NOT
- public/app.js değiştirilmez.
- Mevcut HTML form ID/name değerleri değiştirilmez.
- API, D1, yönetim paneli ve veritabanı kodlarına dokunulmaz.
- Canlı siteye hiçbir değişiklik yapılmadı; dosyaları sen GitHub'a göndereceksin.
