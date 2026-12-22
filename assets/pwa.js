(() => {
  'use strict';
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }

  let deferredPrompt = null;
  const btn = document.getElementById('pwa-install-btn');

  window.addEventListener('beforeinstallprompt', ev => {
    ev.preventDefault();
    deferredPrompt = ev;
    if (btn) btn.hidden = false;
  });

  btn?.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    const promptEv = deferredPrompt;
    deferredPrompt = null;
    try {
      await promptEv.prompt();
      const res = await promptEv.userChoice;
      if (typeof window.bogTrack === 'function') {
        window.bogTrack('pwa_install_prompt', { outcome: res?.outcome || 'unknown' });
      }
      if (res?.outcome === 'accepted') btn.hidden = true;
    } catch {}
  });

  window.addEventListener('appinstalled', () => {
    if (btn) btn.hidden = true;
    deferredPrompt = null;
    if (typeof window.bogTrack === 'function') {
      window.bogTrack('pwa_installed', { lang: document.documentElement.lang || 'en' });
    }
  });
})();
