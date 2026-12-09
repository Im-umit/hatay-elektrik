(() => {
  'use strict';

  const STORAGE_KEY = 'hatay-elektrik-theme';
  const root = document.documentElement;
  const systemPreference = window.matchMedia('(prefers-color-scheme: dark)');
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  function readPreference() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'light' || saved === 'dark' ? saved : 'system';
    } catch (error) {
      return 'system';
    }
  }

  let preference = readPreference();

  function getActiveTheme() {
    if (preference === 'system') {
      return systemPreference.matches ? 'dark' : 'light';
    }
    return preference;
  }

  function savePreference() {
    try {
      if (preference === 'system') {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, preference);
      }
    } catch (error) {
      // Tema bu sekme boyunca çalışmaya devam eder; yalnızca kalıcı kayıt kullanılamaz.
    }
  }

  function updateLogos(activeTheme) {
    document.querySelectorAll('img[data-logo-light][data-logo-dark]').forEach((image) => {
      const nextSource = activeTheme === 'dark'
        ? image.dataset.logoDark
        : image.dataset.logoLight;
      if (nextSource && image.getAttribute('src') !== nextSource) {
        image.setAttribute('src', nextSource);
      }
    });
  }

  function updateButton(activeTheme) {
    const button = document.getElementById('theme-toggle');
    if (!button) return;

    let label;
    if (preference === 'system') {
      label = activeTheme === 'dark'
        ? 'Açık temaya geç'
        : 'Koyu temaya geç';
    } else if (preference === 'light') {
      label = 'Koyu temaya geç';
    } else {
      label = 'Telefonun tema ayarını kullan';
    }

    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
    button.setAttribute('aria-pressed', String(activeTheme === 'dark'));
  }

  function applyTheme() {
    const activeTheme = getActiveTheme();
    root.setAttribute('data-theme', activeTheme);
    updateLogos(activeTheme);

    if (themeMeta) {
      themeMeta.setAttribute(
        'content',
        activeTheme === 'dark' ? '#0c1718' : '#f7fbfb'
      );
    }

    updateButton(activeTheme);
  }

  // İlk boyamadan önce tema belirlenir; böylece açık tema parlaması azaltılır.
  applyTheme();

  function initialiseThemeButton() {
    // Head içinden çalışan ilk tema uygulamasında body henüz oluşmamış olabilir.
    // DOM hazır olduğunda logoyu da mevcut temaya göre eşitle.
    updateLogos(getActiveTheme());
    const button = document.getElementById('theme-toggle');
    if (!button) return;

    button.addEventListener('click', () => {
      const activeTheme = getActiveTheme();

      // Akıllı moddan ilk tıklama, ekranda görünen temanın tersini seçer.
      // Açık -> koyu -> sistem; koyu sistemde ise koyu -> açık -> koyu -> sistem.
      if (preference === 'system') {
        preference = activeTheme === 'dark' ? 'light' : 'dark';
      } else if (preference === 'light') {
        preference = 'dark';
      } else {
        preference = 'system';
      }

      savePreference();
      applyTheme();
    });

    updateButton(getActiveTheme());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialiseThemeButton, { once: true });
  } else {
    initialiseThemeButton();
  }

  // Kullanıcı tercihi "sistem" ise telefonun tema değişimi siteye anında yansır.
  const handleSystemChange = () => {
    if (preference === 'system') applyTheme();
  };

  if (typeof systemPreference.addEventListener === 'function') {
    systemPreference.addEventListener('change', handleSystemChange);
  } else if (typeof systemPreference.addListener === 'function') {
    systemPreference.addListener(handleSystemChange);
  }

  // Aynı alan adındaki başka bir sekmede yapılan tema tercihini de eşitle.
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      preference = readPreference();
      applyTheme();
    }
  });
})();
