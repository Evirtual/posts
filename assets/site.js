// Theme switch and the publishing kit's copy buttons. No dependencies.
// Copy feedback is only ever what happened: "Copied" appears after the clipboard promise resolves;
// if it rejects, the text is selected and the page says so.
(() => {
  const root = document.documentElement;
  const KEY = 'articles-theme';
  const toastEl = document.getElementById('toast');
  let toastTimer;

  function toast(message, bad = false) {
    if (!toastEl) return;
    clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.classList.toggle('bad', bad);
    toastEl.classList.add('show');
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), bad ? 9000 : 3200);
  }

  // --- theme: Auto follows the system; Light and Dark are remembered when storage allows it ---
  const readTheme = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const saveTheme = (value) => {
    try {
      if (value === 'system') localStorage.removeItem(KEY); else localStorage.setItem(KEY, value);
      return true;
    } catch { return false; }
  };
  const applyTheme = (value) => {
    if (value === 'light' || value === 'dark') root.setAttribute('data-theme', value);
    else root.removeAttribute('data-theme');
  };
  // One button that cycles, rather than three that mostly say what you did not pick. The state is
  // carried on the button (data-mode) for the CSS to show one icon, and in its accessible name,
  // which says where you are AND what pressing it does -- an icon alone says neither.
  const ORDER = ['system', 'light', 'dark'];
  const SAYS = { system: 'following the system', light: 'light', dark: 'dark' };
  const switcher = document.querySelector('.theme-switch');
  if (switcher) {
    const sync = () => {
      const current = root.getAttribute('data-theme') || 'system';
      const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
      const label = `Colour theme: ${SAYS[current]}. Click for ${SAYS[next]}.`;
      switcher.dataset.mode = current;
      switcher.setAttribute('aria-label', label);
      switcher.title = label;
    };
    applyTheme(readTheme());
    switcher.hidden = false;
    sync();
    switcher.addEventListener('click', () => {
      const current = root.getAttribute('data-theme') || 'system';
      const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
      applyTheme(next);
      sync();
      if (!saveTheme(next)) toast('Theme changed for this page only: this browser blocks saving it.');
    });
  }

  // --- the kit: closed on every visit, everywhere; the header button shows or hides it. Nothing is
  // remembered: the article is the main thing. Closing leaves the reader where they were. ---
  const kit = document.getElementById('kit');
  const kitSwitch = document.querySelector('.kit-switch');
  try { localStorage.removeItem('kit'); } catch (e) { /* nothing saved to remove */ }
  if (kitSwitch && kit) {
    const sync = () => { const open = root.dataset.kit === 'open'; kitSwitch.setAttribute('aria-expanded', String(open)); kit.open = open; };
    sync();
    // the reader keeps their place: on a wide screen the text gets narrower or wider, so the first
    // thing at the top of the screen is put back where it was
    const atTop = () => { const head = document.querySelector('.site-head')?.offsetHeight ?? 0; const s = document.getElementById('story'); if (!s) return null;
      const el = [...s.querySelectorAll('p, li, h2, h3, figure, table, pre')].find((e) => e.getBoundingClientRect().bottom > head + 4);
      return el && { el, y: el.getBoundingClientRect().top }; };
    kitSwitch.addEventListener('click', () => {
      const was = matchMedia('(min-width: 1100px)').matches && atTop();
      root.dataset.kit = root.dataset.kit === 'open' ? 'closed' : 'open';
      sync();
      if (was) scrollBy(0, was.el.getBoundingClientRect().top - was.y);
      if (root.dataset.kit === 'open' && !matchMedia('(min-width: 1100px)').matches) document.getElementById('kit-aside').scrollIntoView({ block: 'start' });
    });
  } else if (kit) kit.open = false; // a page from an older build: its kit folds closed too

  // --- copying ---
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const FAIL = `Couldn't copy — text selected, press ${isMac ? '⌘C' : 'Ctrl+C'}`;

  function select(el) {
    for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    el.scrollIntoView({ block: 'nearest' });
    if ('select' in el && typeof el.select === 'function') { el.focus(); el.select(); return; }
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function copied(btn, message) {
    const label = btn.dataset.label || btn.textContent;
    btn.dataset.label = label;
    btn.textContent = 'Copied ✓';
    btn.classList.add('is-done');
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.textContent = label; btn.classList.remove('is-done'); }, 2200);
    toast(message);
  }

  function failed(el) {
    select(el);
    toast(FAIL, true);
  }

  async function writeText(text) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('No clipboard access');
    await navigator.clipboard.writeText(text);
  }

  async function copyPlain(btn) {
    const el = document.getElementById(btn.dataset.copy);
    if (!el) return;
    const text = ('value' in el && el.tagName === 'TEXTAREA' ? el.value : el.textContent).trim();
    const what = (btn.getAttribute('aria-label') || btn.textContent).replace(/^Copy\s*/i, '');
    try {
      await writeText(text);
      copied(btn, `Copied ${what || 'text'} (${text.length.toLocaleString('en-US')} characters).`);
    } catch {
      failed(el);
    }
  }

  async function copyRich(btn) {
    const data = JSON.parse(document.getElementById('kit-data').textContent);
    // a page with version tabs copies the version that is open
    const open = document.documentElement.dataset.openVersion;
    if (open && data.versions?.[open]) data.richHtml = data.versions[open].richHtml;
    // Plain-text twin of the rich copy, as the browser lays it out.
    const holder = document.createElement('div');
    holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:680px;white-space:normal';
    holder.innerHTML = data.richHtml;
    document.body.append(holder);
    const text = holder.innerText.trim();
    holder.remove();
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
      try {
        await navigator.clipboard.write([new ClipboardItem({
          'text/html': new Blob([data.richHtml], { type: 'text/html' }),
          'text/plain': new Blob([text], { type: 'text/plain' }),
        })]);
        copied(btn, 'Copied as rich text. Images aren’t included: a bold line marks each one, with its address.');
        return;
      } catch { /* try plain text below */ }
    }
    try {
      await writeText(text);
      copied(btn, 'Copied as plain text only: this browser would not copy rich text.');
    } catch {
      failed(document.getElementById('article-body'));
    }
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-copy], button[data-copy-rich]');
    if (!btn) return;
    if (btn.hasAttribute('data-copy-rich')) copyRich(btn); else copyPlain(btn);
  });

  // --- game cards: a step shows its screen; swiping the screens moves the step ----------------
  document.querySelectorAll('.game:not(.dash)').forEach((card) => {
    const track = card.querySelector('.game-shots');
    const steps = [...card.querySelectorAll('[data-step]')];
    const prev = card.querySelector('.game-nav.prev'), next = card.querySelector('.game-nav.next');
    const count = steps.length;
    let current = 0;
    const mark = (k) => {
      current = k;
      steps.forEach((b, j) => (j === k ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
      prev.disabled = k === 0; next.disabled = k === count - 1;
    };
    const go = (k) => { k = Math.max(0, Math.min(count - 1, k)); track.scrollTo({ left: k * track.clientWidth, behavior: 'smooth' }); mark(k); };
    steps.forEach((b, k) => b.addEventListener('click', () => go(k)));
    prev.addEventListener('click', () => go(current - 1));
    next.addEventListener('click', () => go(current + 1));
    track.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(current + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(current - 1); } });
    let t; track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => mark(Math.round(track.scrollLeft / track.clientWidth)), 80); });
    mark(0);
  });

  // --- a picture, opened ---------------------------------------------------------------------
  // A chart or a diagram at the width of a column on a phone is a picture of a chart, not a chart.
  // Clicking one opens it over the page, fitted to the screen; clicking it again shows it at its own
  // size and the box scrolls, which is the only way to read small labels on a small screen.
  // Escape closes it, the backdrop closes it, and focus comes back to the picture that opened it.
  let box = null;
  let opener = null;

  function closeBox() {
    if (!box) return;
    box.remove();
    box = null;
    document.documentElement.classList.remove('has-box');
    if (opener) { opener.focus({ preventScroll: true }); opener = null; }
  }

  function openBox(img) {
    closeBox();
    opener = img;
    box = document.createElement('div');
    box.className = 'shot';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', img.alt ? `Picture: ${img.alt.slice(0, 120)}` : 'Picture');
    box.innerHTML = `<button type="button" class="shot__x" aria-label="Close the picture">✕</button>
      <div class="shot__pane"><img src="${img.currentSrc || img.src}" alt="${img.alt.replace(/"/g, '&quot;')}"></div>
      <p class="shot__hint">Click the picture for its full size · Esc closes</p>`;
    if (img.classList.contains('dash-img') && innerWidth < 1000) {
      // a whole desktop screen on a phone: open it at a size its text can be read at, to look around in
      box.classList.add('is-full', 'is-dash');
      box.querySelector('.shot__hint').textContent = 'Swipe to look around · tap to see it whole';
    }
    document.body.appendChild(box);
    document.documentElement.classList.add('has-box');
    box.querySelector('.shot__x').focus({ preventScroll: true });
    box.addEventListener('click', (e) => {
      if (e.target.closest('.shot__x')) return closeBox();
      const shown = e.target.closest('.shot__pane img');
      if (shown) { box.classList.toggle('is-full'); return; }
      closeBox();
    });
  }

  document.addEventListener('click', (e) => {
    const img = e.target.closest('.fig .frame img, .img-row > img, .dash-img');
    if (!img || box) return;
    openBox(img);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && box) closeBox();
    // a picture is reachable from the keyboard: Enter or Space on a focused one opens it
    if ((e.key === 'Enter' || e.key === ' ') && !box && e.target.matches?.('.fig .frame img, .img-row > img, .dash-img')) {
      e.preventDefault();
      openBox(e.target);
    }
  });
})();

// "More build stories" scrolls sideways by swiping; these buttons do the same for a mouse. They stay
// hidden without JavaScript, and each turns off at its end of the row.
(() => {
  for (const nav of document.querySelectorAll('.more')) {
    const row = nav.querySelector('.more-row');
    const btns = nav.querySelector('.more-btns');
    if (!row || !btns) continue;
    const [back, fwd] = btns.querySelectorAll('button');
    const sync = () => {
      const max = row.scrollWidth - row.clientWidth;
      btns.hidden = max < 4;
      back.disabled = row.scrollLeft < 4;
      fwd.disabled = row.scrollLeft > max - 4;
    };
    btns.addEventListener('click', (e) => {
      const b = e.target.closest('[data-more]');
      if (!b) return;
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      row.scrollBy({ left: Number(b.dataset.more) * row.clientWidth * 0.9, behavior: smooth ? 'smooth' : 'auto' });
    });
    row.addEventListener('scroll', sync, { passive: true });
    addEventListener('resize', sync);
    sync();
  }
})();

// [bars] charts: a button picks the measure; bars resize and re-sort, biggest first
document.querySelectorAll('.bars').forEach((chart) => {
  const list = chart.querySelector('.bars-list');
  const items = [...list.children];
  const show = (k) => {
    const v = items.map((li) => +li.dataset.v.split(',')[k]);
    const max = Math.max(...v) || 1;
    items.forEach((li, i) => { li.style.setProperty('--w', (v[i] / max * 100).toFixed(1) + '%'); li.querySelector('.bar-val').textContent = li.dataset.t.split('|')[k]; });
    [...items].sort((x, y) => +y.dataset.v.split(',')[k] - +x.dataset.v.split(',')[k]).forEach((li) => list.appendChild(li));
    chart.querySelectorAll('[data-metric]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.metric === k)));
  };
  chart.addEventListener('click', (e) => { const b = e.target.closest('[data-metric]'); if (b) show(+b.dataset.metric); });
  show(0);
});

// [stages]: one stage open at a time
document.querySelectorAll('.stages').forEach((c) => c.addEventListener('click', (e) => {
  const row = e.target.closest('.st-row'); if (!row) return;
  c.querySelectorAll('.st-row').forEach((r) => { const on = r === row && r.getAttribute('aria-expanded') !== 'true'; r.setAttribute('aria-expanded', String(on)); document.getElementById(r.getAttribute('aria-controls')).hidden = !on; });
}));

// [split] and [flow]: tap a part to pick it (again to let go); the rest dims
const pickable = (sel, attr, items, onPick) => document.querySelectorAll(sel).forEach((c) => c.addEventListener('click', (e) => {
  const t = e.target.closest(`[${attr}]`); if (!t) return;
  const k = t.getAttribute(attr);
  const now = c.dataset.pick === k ? '' : k;
  c.dataset.pick = now; c.classList.toggle('has-pick', now !== '');
  c.querySelectorAll(items).forEach((el) => el.classList.toggle('is-on', el.getAttribute(attr) === now));
  onPick(c, now);
}));
pickable('.split', 'data-part', '[data-part]', (c, k) => c.querySelectorAll('.sp-item').forEach((b) => {
  const on = b.dataset.part === k; b.setAttribute('aria-pressed', String(on));
  const d = b.parentElement.querySelector('.sp-d'); if (d) d.hidden = !on;
}));
pickable('.flow', 'data-g', '[data-g]', (c, k) => c.querySelectorAll('.fl-legend button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.g === k))));

// the sticky header's height, for what sticks below it (tabs, kit) and for jumps to a heading
{
  const head = document.querySelector('.site-head');
  if (head) {
    const set = () => document.documentElement.style.setProperty('--head-h', head.offsetHeight + 'px');
    set();
    if ('ResizeObserver' in window) new ResizeObserver(set).observe(head); else addEventListener('resize', set);
  }
}

/* The home pages' search and sort. Every word typed must appear somewhere on a card (title,
   summary, kicker, project); the count says how many show and how many are hidden, with one click
   to see them all again. The order is by the date each card was added, newest first by default. */
(() => {
  const finder = document.querySelector('.finder');
  const list = document.querySelector('.cards');
  if (!finder || !list) return;
  finder.hidden = false;
  const input = finder.querySelector('#find'); const sort = finder.querySelector('#sort');
  const status = document.getElementById('find-status');
  const cards = [...list.children].filter((c) => c.matches('.card'));
  const text = new Map(cards.map((c) => [c, c.textContent.toLowerCase().replace(/\s+/g, ' ')]));
  const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const noun = list.closest('main')?.querySelector('h1')?.textContent.trim().toLowerCase() || 'items';
  let saved = 'new'; try { saved = localStorage.getItem('home-sort') || 'new'; } catch {}
  const label = { new: ['Newest first', 'Order: newest first. Click for oldest first.'], old: ['Oldest first', 'Order: oldest first. Click for newest first.'] };
  const setSort = (v) => { sort.dataset.sort = v; sort.title = label[v][0]; sort.setAttribute('aria-label', label[v][1]); };
  setSort(saved === 'old' ? 'old' : 'new');
  const order = () => {
    const dir = sort.dataset.sort === 'old' ? 1 : -1;
    const by = (a, b) => (a.dataset.added || '').localeCompare(b.dataset.added || '') * dir || (+a.dataset.order - +b.dataset.order);
    for (const c of [...cards].sort(by)) list.appendChild(c);
  };
  const apply = () => {
    const words = fold(input.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const c of cards) { const hit = words.every((w) => fold(text.get(c)).includes(w)); c.hidden = !hit; shown += hit; }
    if (!words.length) { status.hidden = true; status.textContent = ''; return; }
    status.hidden = false;
    status.textContent = shown
      ? `Showing ${shown} of ${cards.length} ${noun} for “${input.value.trim()}”. ${cards.length - shown} hidden.`
      : `No ${noun} match “${input.value.trim()}”. All ${cards.length} are hidden.`;
    const clear = document.createElement('button'); clear.type = 'button'; clear.textContent = `Show all ${cards.length}`;
    clear.addEventListener('click', () => { input.value = ''; apply(); input.focus(); });
    status.append(' ', clear);
  };
  order();
  input.addEventListener('input', apply);
  sort.addEventListener('click', () => { setSort(sort.dataset.sort === 'old' ? 'new' : 'old'); try { localStorage.setItem('home-sort', sort.dataset.sort); } catch {} order(); });
  // "/" jumps to the search, as on most sites with one; not while typing somewhere else
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) { e.preventDefault(); input.focus(); }
    if (e.key === 'Escape' && document.activeElement === input && input.value) { input.value = ''; apply(); }
  });
})();

// A [dash] piece (build.mjs): one picture of the dashboard per game and stage. A game button or a step
// changes only that one; the other stays. Only the picture shown is loaded; once the piece is near the
// screen, the others for the same game and stage are fetched quietly, one at a time, when the browser
// is idle. The picture is swapped only once the new one is decoded, so nothing flashes or jumps.
(() => {
  for (const card of document.querySelectorAll('.dash[data-dash]')) {
    const D = JSON.parse(card.dataset.dash);
    const img = card.querySelector('.dash-img');
    const said = card.querySelector('[data-dash-said]');
    let game = card.dataset.game, stage = +card.dataset.stage, turn = 0;
    const src = (g, s) => `dash/${g}-${s}.webp`;
    const got = new Set([src(game, stage)]);
    const fetchQuietly = (g, s) => { const u = src(g, s); if (got.has(u)) return; got.add(u); const i = new Image(); i.decoding = 'async'; i.src = u; };
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
    const warm = () => {
      // the other stages of this game first, then this stage of the other games
      const next = [...D.steps.map((_, s) => [game, s]), ...Object.keys(D.names).map((g) => [g, stage])];
      const step = () => { const n = next.shift(); if (!n) return; fetchQuietly(...n); idle(step); };
      idle(step);
    };
    const mark = () => {
      for (const b of card.querySelectorAll('[data-game]')) if (b !== card) b.setAttribute('aria-pressed', String(b.dataset.game === game));
      card.querySelectorAll('[data-stage]').forEach((b) => (+b.dataset.stage === stage ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    };
    const show = async (g, s, tell = true) => {
      game = g; stage = s; mark();
      const me = ++turn, u = src(g, s), alt = D.alts[`${g}-${s}`];
      got.add(u);
      const next = new Image(); next.src = u;
      try { await next.decode(); } catch { /* shown anyway: the browser will draw it when it can */ }
      if (me !== turn) return; // a later choice won
      img.src = u; img.alt = alt; img.setAttribute('aria-label', `Open larger: ${alt}`);
      if (tell) said.textContent = `${D.names[g]}, ${D.steps[s]}`;
      warm();
    };
    card.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-game], button[data-stage]');
      if (!b) return;
      if (b.dataset.game) show(b.dataset.game, stage); else show(game, +b.dataset.stage);
    });
    // arrows on the picture or a step move between stages, as on the game cards
    card.addEventListener('keydown', (e) => {
      if (!e.target.matches('.dash-img, [data-stage]')) return;
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const s = Math.max(0, Math.min(D.steps.length - 1, stage + d));
      if (s !== stage) { show(game, s); if (e.target.dataset.stage) card.querySelector(`[data-stage="${s}"]`).focus(); }
    });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); warm(); } }, { rootMargin: '400px' });
      io.observe(card);
    }
    mark();
  }
})();
