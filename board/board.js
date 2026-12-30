/* AM8 styling board — flat-lay build on board/. Reads his own cut-outs from ../assets/tryon/. */
(function () {
  'use strict';

  const FR = { w: 1024, h: 1536 };          // every try-on cut-out is framed on this same canvas
  const CANON = ['jacket', 'top', 'bottom', 'shoes'];   // flat-lay order: outerwear upper left first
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
  const stage = document.getElementById('stage');

  /* ---- cut-out cleanup: the files are already transparent, so nothing is keyed.
     They carry a baked 1-2 px light rim (p00's rim ring averages luminance 172 against an
     interior of 25), so erode the alpha by 2 px and feather 1 px. Colour is untouched. */
  const CLEAN = new Map(), LOADING = new Map();
  function cleanData(im) {
    const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, n = W * H;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(im, 0, 0);
    const d = cx.getImageData(0, 0, W, H), px = d.data;
    const a0 = new Uint8Array(n), a1 = new Uint8Array(n), a2 = new Uint8Array(n), a3 = new Uint8Array(n);
    for (let i = 0, j = 3; i < n; i++, j += 4) a0[i] = px[j];
    for (let y = 0; y < H; y++) {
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
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let m = a1[y * W + x], v;
        v = a1[(y > 1 ? y - 2 : 0) * W + x]; if (v < m) m = v;
        v = a1[(y > 0 ? y - 1 : 0) * W + x]; if (v < m) m = v;
        v = a1[(y < H - 1 ? y + 1 : H - 1) * W + x]; if (v < m) m = v;
        v = a1[(y < H - 2 ? y + 2 : H - 1) * W + x]; if (v < m) m = v;
        a2[y * W + x] = m;
      }
    }
    for (let y = 0; y < H; y++) {
      const r = y * W;
      for (let x = 0; x < W; x++) {
        const l = a2[r + (x > 0 ? x - 1 : 0)], c = a2[r + x], rr = a2[r + (x < W - 1 ? x + 1 : W - 1)];
        a3[r + x] = (l + 2 * c + rr) >> 2;
      }
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = a3[(y > 0 ? y - 1 : 0) * W + x], c = a3[y * W + x], dn = a3[(y < H - 1 ? y + 1 : H - 1) * W + x];
        a2[y * W + x] = (u + 2 * c + dn) >> 2;
      }
    }
    for (let i = 0, j = 3; i < n; i++, j += 4) px[j] = a2[i];
    return d;
  }
  function paint(cv, p) {
    const src = ASSET(p), cx = cv.getContext('2d');
    const done = d => { if (d) { cx.putImageData(d, 0, 0); cv.style.opacity = 1; } };
    if (CLEAN.has(src)) { done(CLEAN.get(src)); return; }
    cv.style.opacity = 0;
    if (!LOADING.has(src)) {
      LOADING.set(src, new Promise(res => {
        const im = new Image();
        im.onload = () => { try { const d = cleanData(im); CLEAN.set(src, d); res(d); } catch (e) { res(null); } };
        im.onerror = () => res(null);
        im.src = src;
      }));
    }
    LOADING.get(src).then(d => { if (cv.isConnected) done(d); });
  }

  /* ---- the flat lay: a loose 2x2 that reflows to how many pieces are on it ---- */
  function cellsFor(n) {
    const p = 0.055, g = 0.05, top = p * 1.9;
    if (n <= 1) return [{ x: p, y: top, w: 1 - 2 * p, h: 1 - top - p }];
    const w = (1 - 2 * p - g) / 2, h = (1 - top - p - g) / 2;
    if (n === 2) return [
      { x: p, y: top, w: w, h: 1 - top - p },
      { x: p + w + g, y: top, w: w, h: 1 - top - p }];
    if (n === 3) return [
      { x: p, y: top, w: w, h: h },
      { x: p + w + g, y: top, w: w, h: h },
      { x: p, y: top + h + g, w: 1 - 2 * p, h: h }];
    return [
      { x: p, y: top, w: w, h: h },
      { x: p + w + g, y: top, w: w, h: h },
      { x: p, y: top + h + g, w: w, h: h },
      { x: p + w + g, y: top + h + g, w: w, h: h }];
  }

  const TILT = [-2.2, 1.8, 1.5, -1.7];   // a hand-placed tilt, small enough never to reach the next cell

  function layout() {
    const r = board.getBoundingClientRect(), W = r.width, H = r.height;
    const sel = CANON.filter(z => state[z] != null);
    const boxes = cellsFor(sel.length);
    stage.innerHTML = '';
    let total = 0;
    /* one scale for the whole board, taken from the piece that constrains it, so the garments keep
       their true relative sizes instead of each one ballooning to fill its own cell */
    const K = sel.length ? Math.min.apply(null, sel.map((z, i) => {
      const p = byId(state[z]), b = boxes[i];
      return Math.min(b.w * W * 0.90 / p.bbox[2], b.h * H * 0.90 / p.bbox[3]);
    })) : 1;
    sel.forEach((z, i) => {
      const p = byId(state[z]); if (!p) return;
      total += p.price;
      const b = boxes[i], bw = p.bbox[2], bh = p.bbox[3];
      const cw = b.w * W, ch = b.h * H;
      /* keep the true relative scale, but let a roomy piece grow at most 1.35x the most
         constrained one, so a lone tall garment doesn't dwarf its neighbour */
      const k = Math.min(Math.min(cw * 0.90 / bw, ch * 0.90 / bh), K * 1.35);
      const gx = b.x * W + (cw - bw * k) / 2;          // garment box inside the board
      const gy = b.y * H + (ch - bh * k) / 2;
      const cv = document.createElement('canvas');
      cv.className = 'piece'; cv.width = FR.w; cv.height = FR.h;
      cv.style.width = (FR.w * k) + 'px'; cv.style.height = (FR.h * k) + 'px';
      cv.style.left = (gx - p.bbox[0] * k) + 'px';
      cv.style.top = (gy - p.bbox[1] * k) + 'px';
      cv.style.opacity = 0;
      cv.style.transform = 'rotate(' + TILT[i % TILT.length] + 'deg)';
      stage.appendChild(cv);
      paint(cv, p);
      /* the tag, hung on the garment's upper edge */
      const tag = document.createElement('div');
      tag.className = 'tag';
      tag.innerHTML = '<b>' + p.name + '</b><i>' + p.price + ' ج.م</i>';
      tag.style.top = (gy + Math.max(0, bh * k * 0.10)) + 'px';
      let tl = gx + bw * k * 0.52;
      tag.style.left = tl + 'px';
      stage.appendChild(tag);
      const tw = tag.offsetWidth;
      if (tl + tw > W - 8) tag.style.left = Math.max(6, W - 8 - tw) + 'px';
      if (tl + tw > W - 8 && gx + bw * k < W - 8 - tw) tag.style.left = (gx + bw * k - tw * 0.35) + 'px';
    });
    document.getElementById('total').textContent = total + ' ج.م';
    document.getElementById('count').textContent = sel.length ? sel.length + ' قطع' : 'لوحة فاضية';
  }

  function renderTabs() {
    const nav = document.getElementById('tabs');
    nav.innerHTML = '';
    TABS.forEach(t => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab' + (t.zone === tab ? ' is-on' : '');
      b.textContent = t.label;
      b.onclick = () => { tab = t.zone; renderTabs(); renderPick(); };
      nav.appendChild(b);
    });
  }
  function renderPick() {
    const g = document.getElementById('pick');
    g.innerHTML = '';
    PIECES.filter(p => p.zone === tab).forEach(p => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card' + (state[tab] === p.i ? ' is-on' : '');
      b.innerHTML = '<img src="' + THUMB(p) + '" alt="" loading="lazy">' +
        '<span class="nm">' + p.name + '</span><span class="pr">' + p.price + ' ج.م</span>';
      b.onclick = () => { state[tab] = state[tab] === p.i ? null : p.i; layout(); renderPick(); };
      g.appendChild(b);
    });
  }

  window.addEventListener('resize', layout);
  if (window.ResizeObserver) new ResizeObserver(layout).observe(board);
  PIECES.forEach(p => { const im = new Image(); im.src = ASSET(p); });
  renderTabs(); renderPick(); layout();

  window.__board = { state: state, layout: layout, tab: t => { tab = t; renderTabs(); renderPick(); } };
})();
