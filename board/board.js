/* AM8 style board — preview build on its own path (board/).
   Reads only his own cut-outs from ../assets/tryon/. Touches nothing of the live page. */
(function () {
  'use strict';

  /* Every cut-out in assets/tryon is framed on the same 1024x1536 canvas: measured across the
     product set, tops and jackets put the shoulder line at y~240 and the hem at y~815, bottoms put
     the waistband at y~650-760 and the cuff at y~1390-1470, shoes put the sole at y~1514.
     So the board has exactly ONE scale and ONE origin for the whole figure. No per-piece numbers. */
  const FR = { w: 1024, h: 1536 };
  const SOLE_Y = 1514;     // sole line inside that frame
  const FIG_H = 1300;      // shoulder line (~215) to sole (1514), plus a little collar allowance
  const FIG_FRAC = 0.90;   // the figure fills 90% of the board's height
  const SOLE_FRAC = 0.97;  // and stands on the 97% line of the board

  const ZORDER = { shoes: 1, bottom: 2, top: 3, jacket: 4 };  // drawn bottom layer first
  const DRAW = ['shoes', 'bottom', 'top', 'jacket'];
  const ZLABEL = { top: 'علوي', jacket: 'جاكت', bottom: 'سفلي', shoes: 'كوتشي' };
  const TABS = [
    { zone: 'bottom', label: 'بناطيل وشروالات' },
    { zone: 'top', label: 'قمصان وهوديز' },
    { zone: 'jacket', label: 'جواكت' },
    { zone: 'shoes', label: 'كوتشيات' }
  ];

  const ASSET = p => new URL('../assets/tryon/' + p.file, location.href).href;
  const THUMB = p => new URL('../' + String(p.thumb).replace(/^\.?\//, ''), location.href).href;
  const byId = i => PIECES.find(p => p.i === i) || null;

  const state = { top: 18, jacket: 4, bottom: 9, shoes: 24 };
  let tab = 'bottom';

  const board = document.getElementById('board');
  const layers = document.getElementById('layers');
  const guide = document.getElementById('guide');
  const slots = {};

  DRAW.forEach(z => {
    const cv = document.createElement('canvas');
    cv.className = 'piece';
    cv.width = FR.w; cv.height = FR.h;
    cv.style.zIndex = ZORDER[z];
    cv.style.display = 'none';
    cv.style.opacity = 0;
    cv.style.transition = 'opacity .28s ease';
    layers.appendChild(cv);
    slots[z] = cv;
  });

  /* ---- cut-out cleanup -------------------------------------------------------
     The files in assets/tryon are already transparent 1024x1536 renders, so nothing
     has to be keyed. What they do carry is a baked light rim: the outer 1-2 px of the
     silhouette are fully opaque and much lighter than the garment (p00's rim ring
     averages luminance 172 against an interior of 25). On a dark board that rim reads
     as a cheap white outline. So: erode the alpha by 2 px so the rim drops off, then
     feather 1 px. The garment's own colour is never touched, and thin details inside
     the silhouette survive because only the outer edge moves. */
  const CLEAN = new Map(), LOADING = new Map();
  function cleanData(im) {
    const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, n = W * H;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(im, 0, 0);
    const d = cx.getImageData(0, 0, W, H), px = d.data;
    const a0 = new Uint8Array(n), a1 = new Uint8Array(n), a2 = new Uint8Array(n), a3 = new Uint8Array(n);
    for (let i = 0, j = 3; i < n; i++, j += 4) a0[i] = px[j];
    for (let y = 0; y < H; y++) {            // horizontal min, radius 2
      const r = y * W;
      for (let x = 0; x < W; x++) {
        let m = a0[r + x], v;
        v = a0[r + (x > 1 ? x - 2 : 0)]; if (v < m) m = v;
        v = a0[r + (x > 0 ? x - 1 : 0)]; if (v < m) m = v;
        v = a0[r + (x < W - 1 ? x + 1 : W - 1)]; if (v < m) m = v;
        v = a0[r + (x < W - 2 ? x + 2 : W - 1)]; if (v < m) m = v;
        a1[r + x] = m;
      }
    }
    for (let y = 0; y < H; y++) {            // vertical min, radius 2
      for (let x = 0; x < W; x++) {
        let m = a1[y * W + x], v;
        v = a1[(y > 1 ? y - 2 : 0) * W + x]; if (v < m) m = v;
        v = a1[(y > 0 ? y - 1 : 0) * W + x]; if (v < m) m = v;
        v = a1[(y < H - 1 ? y + 1 : H - 1) * W + x]; if (v < m) m = v;
        v = a1[(y < H - 2 ? y + 2 : H - 1) * W + x]; if (v < m) m = v;
        a2[y * W + x] = m;
      }
    }
    for (let y = 0; y < H; y++) {            // feather horizontally
      const r = y * W;
      for (let x = 0; x < W; x++) {
        const l = a2[r + (x > 0 ? x - 1 : 0)], c = a2[r + x], rr = a2[r + (x < W - 1 ? x + 1 : W - 1)];
        a3[r + x] = (l + 2 * c + rr) >> 2;
      }
    }
    for (let y = 0; y < H; y++) {            // feather vertically
      for (let x = 0; x < W; x++) {
        const u = a3[(y > 0 ? y - 1 : 0) * W + x], c = a3[y * W + x], dn = a3[(y < H - 1 ? y + 1 : H - 1) * W + x];
        a2[y * W + x] = (u + 2 * c + dn) >> 2;
      }
    }
    for (let i = 0, j = 3; i < n; i++, j += 4) px[j] = a2[i];
    return d;
  }
  function paint(z, p) {
    const cv = slots[z], cx = cv.getContext('2d');
    const src = ASSET(p);
    if (CLEAN.has(src)) { cx.putImageData(CLEAN.get(src), 0, 0); cv.style.opacity = 1; return; }
    cv.style.opacity = 0;
    if (!LOADING.has(src)) {
      LOADING.set(src, new Promise(res => {
        const im = new Image();
        im.onload = () => { try { const d = cleanData(im); CLEAN.set(src, d); res(d); } catch (e) { res(null); } };
        im.onerror = () => res(null);
        im.src = src;
      }));
    }
    cv.dataset.pending = src;
    LOADING.get(src).then(d => {
      if (cv.dataset.pending !== src) return;
      if (d) { cx.putImageData(d, 0, 0); cv.style.opacity = 1; }
    });
  }

  /* reference width per zone = median cut-out bbox width of that zone, used only as a guard so a
     future cut-out framed differently gets normalized instead of landing at the wrong size */
  const zoneW = {};
  Object.keys(ZORDER).forEach(z => {
    const ws = PIECES.filter(p => p.zone === z).map(p => p.bbox[2]).sort((a, b) => a - b);
    zoneW[z] = ws[Math.floor(ws.length / 2)] || 0;
  });

  function frame() {
    const r = board.getBoundingClientRect();
    const k = (FIG_FRAC * r.height) / FIG_H;
    return { k: k, x0: (r.width - FR.w * k) / 2, y0: SOLE_FRAC * r.height - SOLE_Y * k };
  }

  function place() {
    const f = frame();
    DRAW.forEach(z => {
      const im = slots[z];
      const p = state[z] != null ? byId(state[z]) : null;
      if (!p) { im.style.display = 'none'; return; }
      im.style.display = 'block';
      paint(z, p);
      im.style.left = f.x0 + 'px';
      im.style.top = f.y0 + 'px';
      im.style.width = FR.w * f.k + 'px';
      im.style.height = FR.h * f.k + 'px';
      const ref = zoneW[z], w = p.bbox[2];
      const s = ref && Math.abs(w - ref) / ref > 0.2 ? ref / w : 1;
      if (s === 1) { im.style.transform = 'none'; im.style.transformOrigin = ''; }
      else {
        im.style.transformOrigin = ((p.bbox[0] + w / 2) * f.k) + 'px ' + ((p.bbox[1] + p.bbox[3] / 2) * f.k) + 'px';
        im.style.transform = 'scale(' + s + ')';
      }
    });
    guide.style.left = f.x0 + 'px';
    guide.style.top = f.y0 + 'px';
    guide.style.width = FR.w * f.k + 'px';
    guide.style.height = FR.h * f.k + 'px';
  }

  function renderList() {
    const list = document.getElementById('selList');
    list.innerHTML = '';
    let total = 0, n = 0;
    ['top', 'jacket', 'bottom', 'shoes'].forEach(z => {
      const p = state[z] != null ? byId(state[z]) : null;
      const li = document.createElement('li');
      if (!p) {
        li.className = 'row is-empty';
        li.innerHTML = '<span class="zl">' + ZLABEL[z] + '</span><span class="nm">—</span>';
        list.appendChild(li);
        return;
      }
      total += p.price; n++;
      li.className = 'row';
      li.innerHTML = '<span class="zl">' + ZLABEL[z] + '</span><span class="nm">' + p.name + '</span>' +
        '<b class="pr">' + p.price + ' <small>ج.م</small></b>';
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'rm'; b.textContent = '×';
      b.setAttribute('aria-label', 'شيل القطعة');
      b.onclick = () => { state[z] = null; sync(); };
      li.appendChild(b);
      list.appendChild(li);
    });
    document.getElementById('total').innerHTML = total + ' <small>ج.م</small>';
    document.getElementById('fitCount').textContent = n ? (n === 1 ? 'قطعة واحدة' : n + ' قطع') : 'لسه ما اخترتش';
  }

  function renderTabs() {
    const nav = document.getElementById('tabs');
    nav.innerHTML = '';
    TABS.forEach(t => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab' + (t.zone === tab ? ' is-on' : '');
      b.textContent = t.label;
      b.onclick = () => { tab = t.zone; renderTabs(); renderGrid(); };
      nav.appendChild(b);
    });
  }

  function renderGrid() {
    const g = document.getElementById('grid');
    g.innerHTML = '';
    PIECES.filter(p => p.zone === tab).forEach(p => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card' + (state[tab] === p.i ? ' is-on' : '');
      b.innerHTML = '<img src="' + THUMB(p) + '" alt="" loading="lazy">' +
        '<span class="nm">' + p.name + '</span><span class="pr">' + p.price + ' ج.م</span>';
      b.onclick = () => { state[tab] = state[tab] === p.i ? null : p.i; sync(); };
      g.appendChild(b);
    });
  }

  function sync() { place(); renderList(); renderGrid(); }

  function setGuide(on) {
    document.body.classList.toggle('guide-on', !!on);
    document.getElementById('guideToggle').textContent = 'خط الجسم الإرشادي: ' + (on ? 'شغال' : 'مقفول');
  }

  document.getElementById('guideToggle').onclick = () => setGuide(!document.body.classList.contains('guide-on'));
  setGuide(new URLSearchParams(location.search).get('guide') === '1');

  window.addEventListener('resize', place);
  if (window.ResizeObserver) new ResizeObserver(place).observe(board);
  PIECES.forEach(p => { const im = new Image(); im.src = ASSET(p); });   // warm the raw files
  renderTabs();
  sync();

  window.__board = { state: state, place: place, sync: sync, setGuide: setGuide, tab: t => { tab = t; renderTabs(); renderGrid(); } };
})();
