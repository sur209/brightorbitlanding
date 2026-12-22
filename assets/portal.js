(() => {
  'use strict';
  const input = document.getElementById('game-search');
  if (input) {
    const cards = Array.from(document.querySelectorAll('#all-hall .cab'));
    const empty = document.getElementById('search-empty');
    const featured = document.getElementById('featured-section');
    const dailyHub = document.getElementById('daily-hub-section');
    const countEl = document.getElementById('catalog-count');
    const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const index = cards.map(c => ({ el: c, text: norm(c.dataset.search) }));

    input.addEventListener('input', () => {
      const q = norm(input.value.trim());
      if (featured) featured.hidden = Boolean(q);
      if (dailyHub) dailyHub.hidden = Boolean(q);
      let shown = 0;
      for (const item of index) {
        const ok = !q || item.text.includes(q);
        item.el.hidden = !ok;
        if (ok) shown++;
      }
      if (empty) empty.classList.toggle('is-visible', shown === 0);
      if (countEl) countEl.textContent = String(shown);
    });
  }
})();
