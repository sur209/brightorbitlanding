(() => {
  'use strict';
  const canvas = document.getElementById('xmas-snow');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const toggleBtn = document.getElementById('snow-toggle');
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STORAGE_KEY = 'bog_holiday_snow';
  let snowEnabled = true;
  try {
    if (localStorage.getItem(STORAGE_KEY) === 'off') snowEnabled = false;
  } catch {}

  let width = 0;
  let height = 0;
  let dpr = 1;
  let flakes = [];
  let sparkles = [];
  let rafId = 0;
  let lastT = 0;

  function makeFlake(randomY) {
    const depth = Math.random();
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -10 - Math.random() * 40,
      r: 1.1 + depth * 2.5,
      vy: 18 + depth * 36,
      vx: -6 + Math.random() * 12,
      swayAmp: 8 + Math.random() * 18,
      swayFreq: 0.5 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + depth * 0.55,
      crystal: depth > 0.78 && Math.random() < 0.45
    };
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const targetCount = Math.max(24, Math.min(68, Math.round(width / 22)));
    while (flakes.length < targetCount) flakes.push(makeFlake(true));
    if (flakes.length > targetCount) flakes.length = targetCount;
    if (reducedMotion && snowEnabled) drawFrame(0, 0);
  }

  function spawnSparkles(x, y) {
    if (!snowEnabled || reducedMotion) return;
    const colors = ['#ffd166', '#ff5964', '#4ee896', '#7ce8ff', '#fff7e0'];
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.35;
      const spd = 45 + Math.random() * 115;
      sparkles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        r: 1.8 + Math.random() * 2.2,
        life: 0.65 + Math.random() * 0.45,
        age: 0,
        color: colors[i % colors.length]
      });
    }
  }

  function drawCrystal(x, y, r, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(226,246,255,' + alpha.toFixed(3) + ')';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (Math.PI / 3) * i;
      const dx = Math.cos(a) * r * 1.45;
      const dy = Math.sin(a) * r * 1.45;
      ctx.moveTo(-dx, -dy);
      ctx.lineTo(dx, dy);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawFrame(dt, nowSec) {
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      if (dt > 0) {
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(nowSec * f.swayFreq + f.phase) * f.swayAmp) * dt;
        if (f.y > height + 14) {
          f.y = -12;
          f.x = Math.random() * width;
        }
        if (f.x < -16) f.x = width + 14;
        else if (f.x > width + 16) f.x = -14;
      }
      if (f.crystal) {
        drawCrystal(f.x, f.y, f.r, f.alpha);
      } else {
        ctx.fillStyle = 'rgba(235,247,255,' + f.alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const s = sparkles[i];
      s.age += dt;
      if (s.age >= s.life) {
        sparkles.splice(i, 1);
        continue;
      }
      s.vy += 170 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const a = 1 - s.age / s.life;
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * a + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function loop(ts) {
    if (!snowEnabled || document.hidden || reducedMotion) {
      rafId = 0;
      return;
    }
    const dt = lastT ? Math.min(0.05, (ts - lastT) / 1000) : 0.016;
    lastT = ts;
    drawFrame(dt, ts / 1000);
    rafId = requestAnimationFrame(loop);
  }

  function applyToggleState() {
    document.body.classList.toggle('is-snow-off', !snowEnabled);
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', snowEnabled ? 'true' : 'false');
      const label = snowEnabled ? toggleBtn.dataset.labelOn : toggleBtn.dataset.labelOff;
      if (label) {
        toggleBtn.setAttribute('aria-label', label);
        toggleBtn.title = label;
      }
    }
    if (snowEnabled) {
      if (reducedMotion) {
        drawFrame(0, 0);
      } else if (!rafId) {
        lastT = 0;
        rafId = requestAnimationFrame(loop);
      }
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  toggleBtn?.addEventListener('click', () => {
    snowEnabled = !snowEnabled;
    try { localStorage.setItem(STORAGE_KEY, snowEnabled ? 'on' : 'off'); } catch {}
    applyToggleState();
  });

  document.addEventListener('click', (e) => {
    const target = e.target && e.target.closest ? e.target.closest('.xmas-badge, .xmas-bulb') : null;
    if (target) spawnSparkles(e.clientX, e.clientY);
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && snowEnabled && !reducedMotion && !rafId) {
      lastT = 0;
      rafId = requestAnimationFrame(loop);
    }
  });

  window.addEventListener('resize', resize, { passive: true });
  resize();
  applyToggleState();
})();
