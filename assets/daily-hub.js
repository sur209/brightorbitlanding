(() => {
  'use strict';

  const HUB_KEY = 'bog-daily-hub';
  const DAILY_SLUGS = [
    'daily-word-game',
    'sum-sleuth',
    'number-fences',
    'weight-chimes',
    'tangram',
    'solitaire',
    'spider-solitaire',
    'freecell'
  ];

  const SHARE_COPY = {
    en: {
      title: 'Bright Orbit Daily',
      streak: n => '🔥 ' + n + '-day streak',
      done: (c, t) => c + '/' + t + ' done',
      invite: 'Play today\'s free daily puzzles!'
    },
    es: {
      title: 'Retos Diarios · Bright Orbit',
      streak: n => '🔥 Racha de ' + n + (n === 1 ? ' día' : ' días'),
      done: (c, t) => c + '/' + t + ' completados',
      invite: '¡Jugá los retos diarios gratis!'
    },
    pt: {
      title: 'Desafios Diários · Bright Orbit',
      streak: n => '🔥 Sequência de ' + n + (n === 1 ? ' dia' : ' dias'),
      done: (c, t) => c + '/' + t + ' concluídos',
      invite: 'Jogue os desafios diários grátis!'
    }
  };

  const STREAK_SHORT = {
    en: n => '🔥 ' + n + 'd',
    es: n => '🔥 ' + n + 'd',
    pt: n => '🔥 ' + n + 'd'
  };

  function pad2(n) { return String(n).padStart(2, '0'); }

  function localDateParts(d) {
    const dt = d || new Date();
    return [dt.getFullYear(), dt.getMonth(), dt.getDate()];
  }

  function localYMD(d) {
    const [y, m, day] = localDateParts(d);
    return y + '-' + pad2(m + 1) + '-' + pad2(day);
  }

  function localDayOrdinal(d) {
    const [y, m, day] = localDateParts(d);
    return Math.round(Date.UTC(y, m, day) / 86400000);
  }

  function ymdToOrdinal(ymd) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
    if (!m) return NaN;
    return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000);
  }

  function dayNumberSince(epochYMD, d) {
    return localDayOrdinal(d) - ymdToOrdinal(epochYMD) + 1;
  }

  function readLS(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function readJSON(key) {
    const raw = readLS(key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }

  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  function checkGameDone(slug, now) {
    const ymd = localYMD(now);
    const ord = localDayOrdinal(now);
    switch (slug) {
      case 'daily-word-game': {
        const n = dayNumberSince('2026-12-08', now);
        for (const l of ['en', 'es', 'pt']) {
          const o = readJSON('wordburrow-day-' + l);
          if (o && o.n === n && o.done) return o.won ? 'won' : 'done';
        }
        return false;
      }
      case 'sum-sleuth': {
        const n = Math.max(1, dayNumberSince('2026-12-11', now));
        const o = readJSON('sumsleuth-day');
        return o && o.n === n && o.done ? (o.won ? 'won' : 'done') : false;
      }
      case 'number-fences': {
        const n = dayNumberSince('2026-12-11', now);
        const o = readJSON('numberfences-day');
        return o && o.n === n && o.done ? 'won' : false;
      }
      case 'weight-chimes': {
        const n = dayNumberSince('2026-12-11', now);
        const o = readJSON('weightchimes-day');
        return o && o.n === n && o.done ? 'won' : false;
      }
      case 'tangram': {
        const o = readJSON('tangram-day');
        return o && o[ymd] ? 'won' : false;
      }
      case 'solitaire': {
        const raw = readLS('solitaire-daily');
        return raw && raw.startsWith(ymd + ':') ? 'won' : false;
      }
      case 'spider-solitaire': {
        const o = readJSON('spidersolitaire-stats');
        if (!o) return false;
        for (const s of [1, 2, 4]) {
          if (o[s] && Array.isArray(o[s].dailyDates) && o[s].dailyDates.includes(ymd)) return 'won';
        }
        return false;
      }
      case 'freecell': {
        const o = readJSON('freecell-stats');
        return o && o.dailyResults && o.dailyResults[ord] ? 'won' : false;
      }
      default:
        return false;
    }
  }

  function computeStreak(days, todayOrd) {
    if (!days.length) return 0;
    const set = new Set(days.map(ymdToOrdinal).filter(Number.isFinite));
    let cur = set.has(todayOrd) ? todayOrd : (set.has(todayOrd - 1) ? todayOrd - 1 : -1);
    if (cur < 0) return 0;
    let streak = 0;
    while (set.has(cur)) {
      streak++;
      cur--;
    }
    return streak;
  }

  function readState(now) {
    const dt = now || new Date();
    const ymd = localYMD(dt);
    const ord = localDayOrdinal(dt);
    const status = {};
    let doneCount = 0;
    for (const slug of DAILY_SLUGS) {
      const res = checkGameDone(slug, dt);
      status[slug] = res;
      if (res) doneCount++;
    }

    const stored = readJSON(HUB_KEY) || {};
    const days = Array.isArray(stored.days) ? Array.from(new Set(stored.days.filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)))).sort() : [];
    let dirty = false;
    if (doneCount > 0 && !days.includes(ymd)) {
      days.push(ymd);
      days.sort();
      dirty = true;
    }
    const trimmedDays = days.slice(-400);
    const streak = computeStreak(trimmedDays, ord);
    const best = Math.max(Number(stored.best) || 0, streak);
    if (best !== stored.best) dirty = true;

    const tracked = stored.tracked && typeof stored.tracked === 'object' ? { ...stored.tracked } : {};
    const trackedToday = Array.isArray(tracked[ymd]) ? tracked[ymd].slice() : [];
    const newlyCompleted = [];
    for (const slug of DAILY_SLUGS) {
      if (status[slug] && !trackedToday.includes(slug)) {
        trackedToday.push(slug);
        newlyCompleted.push(slug);
        dirty = true;
      }
    }
    if (newlyCompleted.length) {
      for (const k of Object.keys(tracked)) {
        if (k !== ymd) delete tracked[k];
      }
      tracked[ymd] = trackedToday;
    }

    if (dirty) {
      writeJSON(HUB_KEY, { days: trimmedDays, best, tracked });
    }

    if (newlyCompleted.length && typeof window.bogTrack === 'function') {
      for (const slug of newlyCompleted) {
        window.bogTrack('daily_challenge_complete', {
          game_slug: slug,
          daily_count_today: doneCount,
          portal_streak: streak
        });
      }
    }

    return { ymd, ord, status, doneCount, total: DAILY_SLUGS.length, streak, best };
  }

  function buildShareText(root, state) {
    const lang = root.dataset.lang || document.documentElement.lang || 'en';
    const copy = SHARE_COPY[lang] || SHARE_COPY.en;
    const hubUrl = root.dataset.hubUrl || (location.origin + '/daily-games/');
    const items = Array.from(root.querySelectorAll('[data-daily-item]')).map(el => ({
      slug: el.dataset.dailyItem,
      label: el.dataset.dailyLabel || el.dataset.dailyItem
    }));
    const lines = [copy.title + ' · ' + state.ymd];
    if (state.doneCount > 0) {
      const meta = [];
      if (state.streak > 0) meta.push(copy.streak(state.streak));
      meta.push(copy.done(state.doneCount, state.total));
      lines.push(meta.join(' · '));
      const row1 = items.slice(0, 4).map(it => (state.status[it.slug] ? (state.status[it.slug] === 'won' ? '✅' : '🟨') : '⬜') + ' ' + it.label).join('  ');
      const row2 = items.slice(4, 8).map(it => (state.status[it.slug] ? (state.status[it.slug] === 'won' ? '✅' : '🟨') : '⬜') + ' ' + it.label).join('  ');
      if (row1) lines.push(row1);
      if (row2) lines.push(row2);
    } else {
      lines.push(copy.invite);
    }
    lines.push(hubUrl);
    return lines.join('\n');
  }

  async function handleShare(root, btn) {
    const state = readState();
    const text = buildShareText(root, state);
    const lang = root.dataset.lang || document.documentElement.lang || 'en';
    if (typeof window.bogTrack === 'function') {
      window.bogTrack('daily_hub_share', {
        daily_count_today: state.doneCount,
        portal_streak: state.streak,
        lang
      });
    }
    const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (navigator.share && isTouch) {
      try { await navigator.share({ text }); return; } catch {}
    }
    try {
      await navigator.clipboard.writeText(text);
      const orig = btn.textContent;
      btn.textContent = '✓ ' + (btn.dataset.copied || 'Copied!');
      setTimeout(() => { btn.textContent = orig; }, 1800);
    } catch {}
  }

  function formatCountdown(now) {
    const dt = now || new Date();
    const nextMid = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + 1, 0, 0, 0, 0);
    const sec = Math.max(0, Math.floor((nextMid.getTime() - dt.getTime()) / 1000));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return pad2(h) + ':' + pad2(m) + ':' + pad2(s);
  }

  let prevCurrentDone = null;
  let lastRenderedYMD = '';

  function renderHub(root, state) {
    const lang = root.dataset.lang || document.documentElement.lang || 'en';
    const countEl = root.querySelector('[data-daily-count]');
    if (countEl) {
      countEl.textContent = state.doneCount + '/' + state.total;
      countEl.classList.toggle('is-complete', state.doneCount === state.total);
    }
    const streakEl = root.querySelector('[data-daily-streak]');
    if (streakEl) {
      if (state.streak > 0) {
        streakEl.textContent = (STREAK_SHORT[lang] || STREAK_SHORT.en)(state.streak);
        streakEl.classList.add('has-streak');
      } else {
        streakEl.textContent = '🔥 ' + (streakEl.dataset.empty || 'Start a streak');
        streakEl.classList.remove('has-streak');
      }
    }
    const meterEl = root.querySelector('[data-daily-meter]');
    if (meterEl) meterEl.style.width = Math.round((state.doneCount / state.total) * 100) + '%';

    const shareBtn = root.querySelector('[data-daily-share]');
    if (shareBtn) shareBtn.classList.toggle('is-ready', state.doneCount > 0);

    let firstPendingMarked = false;
    root.querySelectorAll('[data-daily-item]').forEach(el => {
      const slug = el.dataset.dailyItem;
      const done = Boolean(state.status[slug]);
      el.classList.toggle('is-done', done);
      const isNext = !done && !firstPendingMarked;
      if (isNext) firstPendingMarked = true;
      el.classList.toggle('is-next', isNext);
      const mark = el.querySelector('.daily-mark');
      if (mark) mark.textContent = done ? '✓' : '○';
    });
  }

  function renderChain(root, state) {
    const lang = root.dataset.lang || document.documentElement.lang || 'en';
    const currentSlug = root.dataset.currentSlug || '';
    const currentDone = Boolean(state.status[currentSlug]);

    const countEl = root.querySelector('[data-daily-count]');
    if (countEl) countEl.textContent = state.doneCount + '/' + state.total;

    const streakEl = root.querySelector('[data-daily-streak]');
    if (streakEl) {
      if (state.streak > 0) {
        streakEl.hidden = false;
        streakEl.textContent = (STREAK_SHORT[lang] || STREAK_SHORT.en)(state.streak);
      } else {
        streakEl.hidden = true;
      }
    }

    const items = Array.from(root.querySelectorAll('[data-daily-item]'));
    items.forEach(el => {
      const slug = el.dataset.dailyItem;
      const done = Boolean(state.status[slug]);
      el.classList.toggle('is-done', done);
      const span = el.querySelector('span');
      if (span) span.textContent = done ? '✓' : (el.dataset.dailyLabel || slug).slice(0, 1);
    });

    const curIdx = items.findIndex(el => el.dataset.dailyItem === currentSlug);
    let nextEl = null;
    for (let step = 1; step <= items.length; step++) {
      const cand = items[(curIdx + step + items.length) % items.length];
      if (cand && cand.dataset.dailyItem !== currentSlug && !state.status[cand.dataset.dailyItem]) {
        nextEl = cand;
        break;
      }
    }

    const nextBtn = root.querySelector('[data-daily-next]');
    if (nextBtn) {
      if (nextEl) {
        const prefix = currentDone ? (root.dataset.labelDoneNext || 'Done! Next') : (root.dataset.labelNext || 'Next Daily');
        nextBtn.href = nextEl.getAttribute('href') || root.dataset.hubHref || '/daily-games/';
        nextBtn.dataset.targetSlug = nextEl.dataset.dailyItem || '';
        nextBtn.textContent = (currentDone ? '✓ ' : '') + prefix + ': ' + (nextEl.dataset.dailyLabel || '') + ' →';
        nextBtn.classList.toggle('is-done-cta', currentDone);
      } else {
        nextBtn.href = root.dataset.hubHref || '/daily-games/';
        nextBtn.dataset.targetSlug = 'daily-hub';
        nextBtn.textContent = '✓ ' + (root.dataset.labelAllDone || 'All 8 Done!');
        nextBtn.classList.add('is-done-cta');
      }
    }

    const shareBtn = root.querySelector('[data-daily-share]');
    if (shareBtn) shareBtn.classList.toggle('is-ready', state.doneCount > 0);

    if (prevCurrentDone === false && currentDone === true) {
      root.classList.add('is-celebrate');
      setTimeout(() => root.classList.remove('is-celebrate'), 4500);
    }
    prevCurrentDone = currentDone;
  }

  function refresh() {
    const now = new Date();
    const state = readState(now);
    lastRenderedYMD = state.ymd;
    document.querySelectorAll('[data-daily-hub]').forEach(el => renderHub(el, state));
    document.querySelectorAll('[data-daily-chain]').forEach(el => renderChain(el, state));
    return state;
  }

  function tickCountdown() {
    const now = new Date();
    const ymd = localYMD(now);
    if (lastRenderedYMD && ymd !== lastRenderedYMD) refresh();
    const txt = formatCountdown(now);
    document.querySelectorAll('[data-daily-countdown]').forEach(el => { el.textContent = '⏱ ' + txt; });
  }

  document.querySelectorAll('[data-daily-hub], [data-daily-chain]').forEach(root => {
    const shareBtn = root.querySelector('[data-daily-share]');
    shareBtn?.addEventListener('click', () => handleShare(root, shareBtn));

    const nextBtn = root.querySelector('[data-daily-next]');
    nextBtn?.addEventListener('click', () => {
      if (typeof window.bogTrack === 'function') {
        window.bogTrack('daily_hub_next_click', {
          from_slug: root.dataset.currentSlug || 'hub',
          to_slug: nextBtn.dataset.targetSlug || ''
        });
      }
    });
  });

  refresh();
  tickCountdown();

  if (document.querySelector('[data-daily-countdown]')) {
    setInterval(tickCountdown, 1000);
  }
  if (document.querySelector('[data-daily-chain]')) {
    setInterval(() => {
      if (!document.hidden) refresh();
    }, 2500);
  }

  window.addEventListener('storage', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

  window.bogDailyHub = { readState, buildShareText, refresh };
})();
