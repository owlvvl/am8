/* AM8 styling board — flat-lay build on board/. Every piece is his own product photo, uncut,
   placed at its photo rectangle on a white ground. His assets are untouched. */
(function () {
  'use strict';

  const CANON = ['jacket', 'top', 'bottom', 'shoes'];
  const TABS = [
    { zone: 'bottom', label: 'بناطيل وشروالات' },
    { zone: 'top', label: 'قمصان وهوديز' },
    { zone: 'jacket', label: 'جواكت' },
    { zone: 'shoes', label: 'كوتشيات' }
  ];
  const THUMB = p => new URL('../' + String(p.thumb).replace(/^\.?\//, ''), location.href).href;
  const byId = i => PIECES.find(p => p.i === i) || null;

  const state = { top: 18, jacket: 4, bottom: 9, shoes: 24 };
  let tab = 'bottom';

  const board = document.getElementById('board');
  const stage = document.getElementById('stage');

  /* ---------------- cutting a piece out of its own photo ----------------
     Nothing is composited from another frame: the garment comes out of his own product photo.
     Product shots sit on a white card, so they key by distance from white and every enclosed
     region is filled back in (the white tee under the maroon shirt, the grey waistband on the
     trousers). The three shoe shots are lifestyle photos on a wood floor; the shoe is the only
     low-saturation thing in the frame, so those key by saturation and any component shorter than
     13% of the frame (the burned-in logo) is dropped. */
  const CUTS = new Map(), LOADING = new Map();

  function smoothstep(x, e0, e1) { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }

  function fillEnclosed(m, w, h) {
    const out = new Uint8Array(w * h), q = [];
    for (let x = 0; x < w; x++) { if (!m[x]) { out[x] = 1; q.push(x); } if (!m[(h - 1) * w + x]) { out[(h - 1) * w + x] = 1; q.push((h - 1) * w + x); } }
    for (let y = 0; y < h; y++) { if (!m[y * w]) { out[y * w] = 1; q.push(y * w); } if (!m[y * w + w - 1]) { out[y * w + w - 1] = 1; q.push(y * w + w - 1); } }
    while (q.length) {
      const i = q.pop(), x = i % w, y = (i - x) / w;
      if (x > 0 && !m[i - 1] && !out[i - 1]) { out[i - 1] = 1; q.push(i - 1); }
      if (x < w - 1 && !m[i + 1] && !out[i + 1]) { out[i + 1] = 1; q.push(i + 1); }
      if (y > 0 && !m[i - w] && !out[i - w]) { out[i - w] = 1; q.push(i - w); }
      if (y < h - 1 && !m[i + w] && !out[i + w]) { out[i + w] = 1; q.push(i + w); }
    }
    for (let i = 0; i < m.length; i++) if (!m[i] && !out[i]) m[i] = 1;
  }

  function floodOut(m, w, h) {
    const out = new Uint8Array(w * h), q = [];
    const seed = i => { if (!m[i] && !out[i]) { out[i] = 1; q.push(i); } };
    for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
    while (q.length) {
      const i = q.pop(), x = i % w, y = (i - x) / w;
      if (x > 0 && !m[i - 1] && !out[i - 1]) { out[i - 1] = 1; q.push(i - 1); }
      if (x < w - 1 && !m[i + 1] && !out[i + 1]) { out[i + 1] = 1; q.push(i + 1); }
      if (y > 0 && !m[i - w] && !out[i - w]) { out[i - w] = 1; q.push(i - w); }
      if (y < h - 1 && !m[i + w] && !out[i + w]) { out[i + w] = 1; q.push(i + w); }
    }
    return out;
  }
  function holesOf(m, w, h) {
    const out = floodOut(m, w, h), r = new Uint8Array(w * h);
    for (let i = 0; i < m.length; i++) if (!out[i] && !m[i]) r[i] = 1;
    return r;
  }
  function close1(m, w, h) {
    const a = new Uint8Array(m), b = new Uint8Array(m);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if ((y > 0 && m[i - w]) || (y < h - 1 && m[i + w]) || (x > 0 && m[i - 1]) || (x < w - 1 && m[i + 1])) a[i] = 1;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      b[i] = ((y === 0 || m[i - w]) && (y === h - 1 || m[i + w]) && (x === 0 || m[i - 1]) && (x === w - 1 || m[i + 1])) ? 1 : 0;
    }
    return b;
  }
  function comps(m, w, h, minH, minArea) {
    const seen = new Uint8Array(w * h), keep = new Uint8Array(w * h), stack = [];
    for (let i = 0; i < w * h; i++) {
      if (!m[i] || seen[i]) continue;
      stack.length = 0; stack.push(i); seen[i] = 1;
      const comp = []; let minY = h, maxY = 0;
      while (stack.length) {
        const k = stack.pop(); comp.push(k);
        const x = k % w, y = (k - x) / w;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (x > 0 && m[k - 1] && !seen[k - 1]) { seen[k - 1] = 1; stack.push(k - 1); }
        if (x < w - 1 && m[k + 1] && !seen[k + 1]) { seen[k + 1] = 1; stack.push(k + 1); }
        if (y > 0 && m[k - w] && !seen[k - w]) { seen[k - w] = 1; stack.push(k - w); }
        if (y < h - 1 && m[k + w] && !seen[k + w]) { seen[k + w] = 1; stack.push(k + w); }
      }
      if (maxY - minY > minH && comp.length > minArea) comp.forEach(k => { keep[k] = 1; });
    }
    return keep;
  }

  function cutFrom(im) {
    const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(im, 0, 0);
    const full = cx.getImageData(0, 0, W, H).data;

    /* product shot = the garment on a white studio area. lifestyle shot = worn, on a wood floor.
       The threshold is relative to the card's own tone, so a colour-managed decode cannot flip it. */
    const cardMin = Math.min(full[0], full[1], full[2]);
    const thr = cardMin + 9;
    let bright = 0;
    for (let j = 0; j < full.length; j += 4) if (Math.min(full[j], full[j + 1], full[j + 2]) >= thr) bright++;
    const isProduct = bright / (W * H) >= 0.05;
    window.__cutInfo = window.__cutInfo || [];

    let x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1;
    if (isProduct) {
      x0 = W; y0 = H; x1 = 0; y1 = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const j = (y * W + x) * 4;
        if (Math.min(full[j], full[j + 1], full[j + 2]) >= thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
    } else {
      x0 = W; y0 = H; x1 = 0; y1 = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const j = (y * W + x) * 4, r = full[j], g = full[j + 1], b = full[j + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        if (mx > 0 && (mx - mn) / mx > 0.35) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
    }
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    if (cw < 60 || ch < 60) return null;

    const out = document.createElement('canvas'); out.width = cw; out.height = ch;
    const ox = out.getContext('2d', { willReadFrequently: true });
    ox.drawImage(cv, x0, y0, cw, ch, 0, 0, cw, ch);
    const d = ox.getImageData(0, 0, cw, ch), px = d.data;
    const n = cw * ch;

    /* the photo's own background level, measured on the crop's border ring */
    let bgv = 255;
    if (isProduct) {
      let sum = 0, cnt = 0;
      for (let x = 0; x < cw; x++) for (const y of [0, 1, ch - 2, ch - 1]) { const j = (y * cw + x) * 4; sum += Math.min(px[j], px[j + 1], px[j + 2]); cnt++; }
      for (let y = 0; y < ch; y++) for (const x of [0, 1, cw - 2, cw - 1]) { const j = (y * cw + x) * 4; sum += Math.min(px[j], px[j + 1], px[j + 2]); cnt++; }
      bgv = sum / cnt;
    }
    let alpha;
    if (isProduct) {
      alpha = new Float32Array(n);
      const m = new Uint8Array(n);
      for (let i = 0, j = 0; i < n; i++, j += 4) {
        alpha[i] = smoothstep(bgv - Math.min(px[j], px[j + 1], px[j + 2]), 8, 28);
        m[i] = alpha[i] > 0.5 ? 1 : 0;
      }
      for (let x = 0; x < cw; x++) { m[x] = 0; m[(ch - 1) * cw + x] = 0; }
      for (let y = 0; y < ch; y++) { m[y * cw] = 0; m[y * cw + cw - 1] = 0; }
      const holes = holesOf(m, cw, ch);
      for (let i = 0; i < n; i++) if (holes[i]) alpha[i] = 1;
    } else {
      const m = new Uint8Array(n);
      for (let i = 0, j = 0; i < n; i++, j += 4) {
        const r = px[j], g = px[j + 1], b = px[j + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        m[i] = ((mx ? (mx - mn) / mx : 0) < 0.30 && mx > 105) ? 1 : 0;
      }
      let k = comps(m, cw, ch, ch * 0.13, n * 0.004);
      k = close1(close1(k, cw, ch), cw, ch);
      const holes = holesOf(k, cw, ch);
      alpha = new Float32Array(n);
      for (let i = 0; i < n; i++) alpha[i] = (k[i] || holes[i]) ? 1 : 0;
    }
    for (let i = 0, j = 3; i < n; i++, j += 4) px[j] = (alpha[i] * 255) | 0;
    window.__cutInfo.push({ product: isProduct, brightFrac: +(bright / (W * H)).toFixed(3), thr: thr, bgv: Math.round(bgv), cw: cw, ch: ch, alphaFrac: +(Array.prototype.reduce.call(alpha, (a, v) => a + (v > 0.5 ? 1 : 0), 0) / n).toFixed(3) });
    return d;
  }

  function trim(d) {
    const W = d.width, H = d.height, px = d.data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) {
      const r = y * W;
      for (let x = 0; x < W; x++) {
        if (px[(r + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
    }
    if (x1 < 0) return null;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d').putImageData(d, -x0, -y0);
    return { cv: cv, w: w, h: h };
  }

  function cut(p) {
    const src = THUMB(p);
    if (CUTS.has(src)) return Promise.resolve(CUTS.get(src));
    if (!LOADING.has(src)) {
      LOADING.set(src, new Promise(res => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => {
          let r = null;
          try { const d = cutFrom(im); r = d ? trim(d) : null; } catch (e) { r = null; }
          CUTS.set(src, r); res(r);
        };
        im.onerror = () => { CUTS.set(src, null); res(null); };
        im.src = src;
      }));
    }
    return LOADING.get(src);
  }

  /* ---------------- layout ---------------- */
  const PAD = 0.055, GAPX = 0.055, GAPY = 0.05;
  function bandFrac(H) {
    const f = document.querySelector('.corner.bl');
    const fh = f ? f.offsetHeight : 0;
    return Math.max(PAD * 1.9, (fh + H * 0.070) / H);
  }

  function boxesFor(n, W, H, band, gut) {
    const x0 = PAD * W, x1 = W - PAD * W, y0 = band * H, y1 = H - band * H;
    const mid = W / 2, gx = GAPX * W, gy = GAPY * H;
    const L = (x, w, y, h) => ({ x: x, y: y, w: w, h: h, side: 'L' });
    const R = (x, w, y, h) => ({ x: x, y: y, w: w, h: h, side: 'R' });
    if (n <= 1) return [L(x0 + gut, (x1 - gut) - (x0 + gut), y0, y1 - y0)];
    const colW = (x1 - x0 - gx) / 2;
    const rowH = (y1 - y0 - gy) / 2;
    if (n === 2) return [
      L(x0 + gut, colW - gut, y0, y1 - y0),
      R(mid + gx / 2, colW - gut, y0, y1 - y0)
    ];
    if (n === 3) return [
      L(x0 + gut, colW - gut, y0, rowH),
      R(mid + gx / 2, colW - gut, y0, rowH),
      L(x0 + gut, (x1 - gut) - (x0 + gut), y0 + rowH + gy, rowH)
    ];
    return [
      L(x0 + gut, colW - gut, y0, rowH),
      R(mid + gx / 2, colW - gut, y0, rowH),
      L(x0 + gut, colW - gut, y0 + rowH + gy, rowH),
      R(mid + gx / 2, colW - gut, y0 + rowH + gy, rowH)
    ];
  }

  let LAST = null;

  /* One grid, one scale rule per category, one tag rule - identical in every state. */
  const MARGIN = 0.055;
  const GUTTER = 0.05;
  const SCALE = { top: 0.400, jacket: 0.400, bottom: 0.290, shoes: 0.270 };  // garment width / board width
  const TAG_GAP = 9;

  function bands(W, H) {
    const tag = document.querySelector('.tag');
    const tagH = tag ? tag.offsetHeight : 13;
    const foot = document.querySelector('.corner.bl');
    const footH = foot ? foot.offsetHeight : 38;
    const head = document.querySelector('.corner.tr');
    const headH = head ? head.offsetHeight : 31;
    const top = (headH + 22) / H;
    const bot = (footH + TAG_GAP + tagH + 18) / H;
    return { top: top, bot: bot, tagH: tagH, footH: footH };
  }

  function layout() {
    const r = board.getBoundingClientRect(), W = r.width, H = r.height;
    const sel = CANON.filter(z => state[z] != null).map(z => byId(state[z])).filter(Boolean);
    const bd = bands(W, H);
    stage.innerHTML = '';
    document.getElementById('count').innerHTML = sel.length ? '<bdi>٤</bdi>' : 'لوحة فاضية';
    document.getElementById('count').innerHTML = sel.length ? '<span dir="rtl" style="unicode-bidi:isolate">' + ['٠','١','٢','٣','٤'][sel.length] + ' قطع</span>' : 'لوحة فاضية';
    if (!sel.length) { document.getElementById('total').innerHTML = ''; return; }

    const items = sel.map(p => ({ p: p, im: CUTS.get(THUMB(p)) || null })).filter(it => it.im);
    if (!items.length) return;

    const n = items.length, rows = n <= 2 ? 1 : 2, cols = n === 1 ? 1 : 2;
    const x0 = MARGIN * W, x1 = W - MARGIN * W;
    const y0 = bd.top * H, y1 = H - bd.bot * H;
    const gx = GUTTER * W, gy = TAG_GAP + bd.tagH + 10;
    const colW = (x1 - x0 - (cols - 1) * gx) / cols;
    const rowH = (y1 - y0 - (rows - 1) * gy) / rows;

    const slots = [];
    for (let ri = 0; ri < rows; ri++) {
      for (let ci = 0; ci < cols; ci++) {
        if (slots.length >= n) break;
        const x = x0 + ci * (colW + gx);
        const y = y0 + ri * (rowH + gy);
        slots.push({ x: x, y: y, w: colW, h: rowH });
      }
    }
    /* the last piece on a 3-piece board takes the whole second row */
    if (n === 3) slots[2] = { x: x0, y: y0 + rowH + gy, w: x1 - x0, h: rowH };

    items.forEach((it, i) => {
      const sl = slots[i];
      const target = (SCALE[it.p.zone] || 0.38) * W;
      it.k = Math.min(target / it.im.w, (sl.h * 0.97) / it.im.h);
      it.w = it.im.w * it.k; it.h = it.im.h * it.k;
      it.slot = sl;
    });

    /* centre the group on the board */
    const bx0 = Math.min.apply(null, items.map(it => it.slot.x + (it.slot.w - it.w) / 2));
    const bx1 = Math.max.apply(null, items.map(it => it.slot.x + (it.slot.w + it.w) / 2));
    const by0 = Math.min.apply(null, items.map(it => it.slot.y + (it.slot.h - it.h) / 2));
    const by1 = Math.max.apply(null, items.map(it => it.slot.y + (it.slot.h + it.h) / 2));
    const dx = W / 2 - (bx0 + bx1) / 2;
    let dy = (y0 + y1) / 2 - (by0 + by1) / 2;
    /* the tag row hangs below the last slot: never let it reach the footer band */
    const slotBottom = Math.max.apply(null, slots.map(sl => sl.y + sl.h));
    dy = Math.min(dy, (H - bd.footH - 8 - bd.tagH - TAG_GAP) - slotBottom);
    dy = Math.max(dy, y0 - by0);

    let total = 0;
    items.forEach(it => {
      total += it.p.price;
      const x = it.slot.x + (it.slot.w - it.w) / 2 + dx;
      const y = it.slot.y + (it.slot.h - it.h) / 2 + dy;
      it.x = x; it.y = y;
      const cv = document.createElement('canvas');
      cv.className = 'piece'; cv.width = it.im.w; cv.height = it.im.h;
      cv.style.width = it.w + 'px'; cv.style.height = it.h + 'px';
      cv.style.left = x + 'px'; cv.style.top = y + 'px';
      cv.getContext('2d').drawImage(it.im.cv, 0, 0);
      stage.appendChild(cv);
    });

    /* one tag rule: fixed box, centred under its piece, clear of the whole slot */
    const TW = Math.round(W * 0.215);
    items.forEach(it => {
      const tag = document.createElement('div');
      tag.className = 'tag';
      tag.setAttribute('dir', 'rtl');
      tag.style.width = TW + 'px';
      stage.appendChild(tag);
      let nm = it.p.name;
      const setTxt = () => {
        tag.innerHTML = '<span class="nm">' + nm + '</span>' +
          '<span class="pr" dir="rtl" style="unicode-bidi:isolate">' + it.p.price + ' ج.م</span>';
      };
      setTxt();
      for (let g = 0; g < 16 && tag.scrollWidth > TW; g++) {
        if (nm.indexOf(' ') > 0) nm = nm.slice(0, nm.lastIndexOf(' '));
        else if (nm.length > 2) nm = nm.slice(0, -1);
        else break;
        setTxt();
      }
      const th = tag.offsetHeight;
      let tx = it.slot.x + (it.slot.w - TW) / 2 + dx;
      let ty = it.slot.y + it.slot.h + TAG_GAP + dy;
      tx = Math.max(6, Math.min(tx, W - 6 - TW));
      ty = Math.min(ty, H - 6 - th);
      tag.style.left = Math.round(tx) + 'px';
      tag.style.top = Math.round(ty) + 'px';
      it.tag = { x: tx, y: ty, w: TW, h: th };
    });

    window.__boardMeasure = () => {
      const b = board.getBoundingClientRect(), f = document.querySelector('.corner.bl').getBoundingClientRect();
      return {
        W: Math.round(b.width), H: Math.round(b.height), footTop: Math.round(f.top - b.top),
        pieces: items.map(it => ({
          name: it.p.name, zone: it.p.zone, k: +it.k.toFixed(4),
          x: Math.round(it.x), y: Math.round(it.y), w: Math.round(it.w), h: Math.round(it.h),
          slot: { x: Math.round(it.slot.x + dx), y: Math.round(it.slot.y + dy), w: Math.round(it.slot.w), h: Math.round(it.slot.h) },
          tag: { x: Math.round(it.tag.x), y: Math.round(it.tag.y), w: Math.round(it.tag.w), h: Math.round(it.tag.h) }
        }))
      };
    };
    document.getElementById('total').innerHTML = '<span dir="rtl" style="unicode-bidi:isolate">' + total + ' ج.م</span>';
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

  function boot() {
    const need = CANON.map(z => byId(state[z])).filter(Boolean);
    Promise.all(need.map(p => cut(p))).then(() => { layout(); setTimeout(layout, 400); });
  }

  window.addEventListener('resize', layout);
  if (window.ResizeObserver) new ResizeObserver(() => layout()).observe(board);
  renderTabs(); renderPick(); boot();

  window.__board = {
    state: state,
    layout: function () {
      const need = CANON.map(z => byId(state[z])).filter(Boolean);
      return Promise.all(need.map(p => cut(p))).then(layout);
    },
    tab: t => { tab = t; renderTabs(); renderPick(); }
  };
})();
