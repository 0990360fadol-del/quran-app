(() => {
  const PRAYER_CACHE_KEY = 'rafiq_last_prayer_v1';
  const SURAHS_CACHE_KEY = 'cached_surahs';

  function savePrayerSnapshot(lat, lon, label, timings) {
    if (!timings) return;
    try {
      localStorage.setItem(PRAYER_CACHE_KEY, JSON.stringify({
        lat,
        lon,
        label,
        timings,
        savedAt: new Date().toISOString().slice(0, 10)
      }));
    } catch (_) {}
  }

  function restorePrayerSnapshotIfOffline() {
    const timesBox = document.getElementById('prayer-times');
    if (!timesBox || timesBox.innerHTML.trim()) return;
    try {
      const raw = localStorage.getItem(PRAYER_CACHE_KEY);
      if (!raw) return;
      const snap = JSON.parse(raw);
      if (!snap || !snap.timings) return;
      const t = snap.timings;
      const prayers = [
        ['الفجر', t.Fajr],
        ['الشروق', t.Sunrise],
        ['الظهر', t.Dhuhr],
        ['العصر', t.Asr],
        ['المغرب', t.Maghrib],
        ['العشاء', t.Isha]
      ];
      const locEl = document.getElementById('prayer-location');
      if (locEl) locEl.innerText = `${snap.label || 'آخر موقع محفوظ'} (محفوظ ${snap.savedAt || ''})`;
      timesBox.innerHTML = prayers.map(([n, v]) => `<div class="prayer-row"><span>${n}</span><strong>${v}</strong></div>`).join('');
      const cdEl = document.getElementById('prayer-countdown');
      if (cdEl && !navigator.onLine) cdEl.innerText = 'عرض آخر مواقيت محفوظة (بدون إنترنت)';
    } catch (_) {}
  }

  function hookFetchForPrayerSnapshot() {
    if (typeof window.fetch !== 'function' || window.__rafiqOfflineFetchHooked) return;
    window.__rafiqOfflineFetchHooked = true;
    const origFetch = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const res = await origFetch(...args);
      try {
        const url = typeof args[0] === 'string' ? args[0] : (args[0]?.url || '');
        if (url.includes('api.aladhan.com/v1/timings') && res.ok) {
          const clone = res.clone();
          clone.json().then((json) => {
            const timings = json?.data?.timings;
            const label = document.getElementById('prayer-location')?.innerText || 'الخرطوم / شرق النيل';
            const u = new URL(url);
            const lat = Number(u.searchParams.get('latitude') || 15.5007);
            const lon = Number(u.searchParams.get('longitude') || 32.5599);
            savePrayerSnapshot(lat, lon, label, timings);
          }).catch(() => {});
        }
      } catch (_) {}
      return res;
    };
  }

  function ensureSurahsFallback() {
    const grid = document.getElementById('surah-grid');
    if (!grid || grid.children.length > 0) return;
    const cached = localStorage.getItem(SURAHS_CACHE_KEY);
    if (cached && typeof window.renderSurahs === 'function') {
      try { window.renderSurahs(JSON.parse(cached)); } catch (_) {}
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    hookFetchForPrayerSnapshot();
    restorePrayerSnapshotIfOffline();
    setTimeout(ensureSurahsFallback, 600);
  });
  window.addEventListener('offline', restorePrayerSnapshotIfOffline);
})();
