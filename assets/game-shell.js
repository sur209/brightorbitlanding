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
    track('game_share', baseParams());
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

  // --- Per-game retention & active-play analytics (consent-gated via privacy-choices.js) ---
  const gameSlug = document.body?.dataset?.gameSlug || '';
  const gameCat = document.body?.dataset?.gameCat || '';
  const gameLang = document.documentElement.lang || 'en';
  const deviceType = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || window.innerWidth < 768 ? 'mobile' : 'desktop';

  function baseParams(extra) {
    return Object.assign({
      game_slug: gameSlug,
      game_category: gameCat,
      game_lang: gameLang,
      device_type: deviceType
    }, extra || {});
  }

  function track(name, params) {
    if (!gameSlug) return;
    if (typeof window.bogTrack === 'function') {
      window.bogTrack(name, params);
    }
  }

  function hasAnalyticsConsent() {
    if (typeof window.bogAnalyticsEnabled === 'function') {
      try { return Boolean(window.bogAnalyticsEnabled()); } catch { return false; }
    }
    try { return localStorage.getItem('bright-orbit-analytics') === 'granted'; } catch { return false; }
  }

  function localDayNumber() {
    const d = new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }

  function readRetentionStats() {
    const today = localDayNumber();
    const fallback = { is_returning_game: false, days_since_first_play: 0, days_since_last_play: 0, game_session_num: 1 };
    if (!gameSlug || !hasAnalyticsConsent()) return fallback;
    const key = 'bog-ret-' + gameSlug;
    try {
      const raw = localStorage.getItem(key);
      const prev = raw ? JSON.parse(raw) : null;
      const firstDay = prev && Number.isFinite(prev.f) ? prev.f : today;
      const lastDay = prev && Number.isFinite(prev.l) ? prev.l : today;
      const sessions = prev && Number.isFinite(prev.s) ? prev.s + 1 : 1;
      const isReturning = Boolean(prev && prev.s >= 1);
      localStorage.setItem(key, JSON.stringify({ f: firstDay, l: today, s: sessions }));
      return {
        is_returning_game: isReturning,
        days_since_first_play: Math.max(0, today - firstDay),
        days_since_last_play: isReturning ? Math.max(0, today - lastDay) : 0,
        game_session_num: sessions
      };
    } catch {
      return fallback;
    }
  }

  let started = false;
  let retentionRecorded = false;
  let lastActivityAt = 0;
  let activeSeconds = 0;
  let interactionBursts = 0;
  let endedSent = false;
  const milestones = [30, 120, 300, 600, 1200];
  let nextMilestoneIdx = 0;

  function recordActivity() {
    const now = Date.now();
    lastActivityAt = now;
    interactionBursts++;
    if (!started) {
      started = true;
      const stats = readRetentionStats();
      if (hasAnalyticsConsent()) retentionRecorded = true;
      track('game_start', baseParams(stats));
    } else if (!retentionRecorded && hasAnalyticsConsent()) {
      retentionRecorded = true;
      readRetentionStats();
    }
  }

  window.addEventListener('message', ev => {
    if (ev.origin !== location.origin) return;
    if (ev.data && ev.data.bogEvent === 'activity') recordActivity();
  });

  // Fallback if user interacts with stage or clicks fullscreen
  box?.addEventListener('pointerdown', recordActivity, { passive: true });
  fsBtn?.addEventListener('click', () => track('game_fullscreen', baseParams()));

  // Tick every 5s: count active play only while tab is visible and player interacted within last 30s
  setInterval(() => {
    if (!started || document.hidden) return;
    if (Date.now() - lastActivityAt > 30000) return;
    activeSeconds += 5;
    while (nextMilestoneIdx < milestones.length && activeSeconds >= milestones[nextMilestoneIdx]) {
      const sec = milestones[nextMilestoneIdx++];
      track('game_play_milestone', baseParams({ milestone_sec: sec }));
    }
  }, 5000);

  function sendSessionEnd() {
    if (endedSent || !started || activeSeconds < 10) return;
    endedSent = true;
    track('game_session_end', baseParams({
      active_seconds: activeSeconds,
      interaction_bursts: interactionBursts
    }));
  }

  window.addEventListener('pagehide', sendSessionEnd);
})();
