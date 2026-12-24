(() => {
  const key = 'carkit:tema';
  const legacyKey = 'castud:tema';
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  let storage;
  let mode = 'Sistem';
  try {
    storage = window.localStorage;
    const saved = storage.getItem(key) ?? storage.getItem(legacyKey);
    if (saved === 'Sistem' || saved === 'Terang' || saved === 'Gelap') mode = saved;
  } catch { /* Preferences remain available for this session. */ }

  function apply() {
    const dark = mode === 'Gelap' || (mode === 'Sistem' && media.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#141c17' : '#f5f5ed');
  }

  window.carkitTheme = {
    getMode: () => mode,
    setMode(value) {
      if (value !== 'Sistem' && value !== 'Terang' && value !== 'Gelap') return;
      mode = value;
      try { storage?.setItem(key, value); } catch { /* Preference stays in memory. */ }
      apply();
    },
  };
  // Compatibility with the previous product name.
  window.castudTheme = window.carkitTheme;
  media.addEventListener('change', () => { if (mode === 'Sistem') apply(); });
  window.addEventListener('storage', event => {
    if (event.storageArea === storage && (event.key === key || event.key === legacyKey || event.key === null)) {
      const value = event.newValue;
      mode = value === 'Terang' || value === 'Gelap' ? value : 'Sistem';
      apply();
    }
  });
  apply();
})();