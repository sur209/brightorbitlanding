(() => {
  'use strict';
  const box = document.getElementById('stage-box');
  const frame = document.getElementById('game-frame');
  const fsBtn = document.getElementById('fs-btn');
  const exitFsBtn = document.getElementById('exit-fs-btn');
  const shareBtn = document.getElementById('share-btn');

  // Forward URL hash (e.g., #join-CODE for online rooms) into the game iframe
  if (frame && location.hash) {
    const baseSrc = frame.getAttribute('src') || '';
    if (baseSrc && !baseSrc.includes('#')) {
      frame.setAttribute('src', baseSrc + location.hash);
    }
  }

  // Preserve URL hash when switching language from the top bar
  if (location.hash) {
    document.querySelectorAll('.lang-switch a[href]').forEach(a => {
      const h = a.getAttribute('href') || '';
      if (h && !h.includes('#')) a.setAttribute('href', h + location.hash);
    });
  }

  function focusGame() {
    try { frame?.contentWindow?.focus(); } catch {}
  }
  frame?.addEventListener('load', focusGame);

  function setCssFullscreen(on) {
    box?.classList.toggle('is-fullscreen', on);
    document.body.style.overflow = on ? 'hidden' : '';
    fsBtn?.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) focusGame();
  }

  async function toggleFullscreen() {
    if (!box) return;
    if (document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch {}
      setCssFullscreen(false);
      return;
    }
    if (box.classList.contains('is-fullscreen')) {
      setCssFullscreen(false);
      return;
    }
    if (box.requestFullscreen) {
      try {
        await box.requestFullscreen();
        fsBtn?.setAttribute('aria-pressed', 'true');
        focusGame();
        return;
      } catch {}
    }
    setCssFullscreen(true);
  }

  document.addEventListener('fullscreenchange', () => {
    const active = Boolean(document.fullscreenElement);
    fsBtn?.setAttribute('aria-pressed', active ? 'true' : 'false');
    if (!active) box?.classList.remove('is-fullscreen');
    focusGame();
  });

  fsBtn?.addEventListener('click', toggleFullscreen);
  exitFsBtn?.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    setCssFullscreen(false);
  });

  shareBtn?.addEventListener('click', async () => {
    const url = location.origin + location.pathname;
    const title = document.title;
    if (navigator.share) {
      try { await navigator.share({ title, url }); return; } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      const orig = shareBtn.textContent;
      shareBtn.textContent = shareBtn.dataset.copied || 'Copied!';
      setTimeout(() => { shareBtn.textContent = orig; }, 1800);
    } catch {}
  });
})();
