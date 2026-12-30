/* AM8 styling board — cut build on board/. Every piece is cut out of his own product photo and
   sits on a white ground with one generated shadow. The board's height follows its content and
   every piece keeps one size in every state. His assets are untouched. */
(function () {
  'use strict';

  const CANON = ['jacket', 'top', 'bottom', 'shoes'];
  const TABS = [
    { zone: 'bottom', label: 'بناطيل وشروالات' },
    { zone: 'top', label: 'قمصان وهوديز' },
    { zone: 'jacket', label: 'جواكت' },
    { zone: 'shoes', label: 'كوتشيات' }
  ];
  /* ?raw=1 forces the generic photo cut on the original product photo instead of the pre-cut
     asset - that is how the fallback path is tested against real catalogue photos. */
  const RAW = new URLSearchParams(location.search).has('raw');
  const ALL = new URLSearchParams(location.search).has('all');
  const THUMB = p => (RAW ? p.img : (p.tryon || p.img));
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
      /* enclosed regions are refilled only when they are bright and small - that is the white tee
         under an open shirt. A grey studio background showing between an arm and a body is enclosed
         too, and filling it is what turns a cut into a rectangle with a garment on it. */
      const holes = holesOf(m, cw, ch);
      const seenH = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        if (!holes[i] || seenH[i]) continue;
        const stack2 = [i]; seenH[i] = 1;
        const comp2 = []; let sum = 0;
        while (stack2.length) {
          const k = stack2.pop(); comp2.push(k);
          sum += Math.min(px[k * 4], px[k * 4 + 1], px[k * 4 + 2]);
          const x = k % cw, y = (k - x) / cw;
          const push = j => { if (holes[j] && !seenH[j]) { seenH[j] = 1; stack2.push(j); } };
          if (x > 0) push(k - 1); if (x < cw - 1) push(k + 1);
          if (y > 0) push(k - cw); if (y < ch - 1) push(k + cw);
        }
        const mean = sum / comp2.length, share = comp2.length / n;
        if (mean >= 200 && share < 0.30) comp2.forEach(k => { alpha[k] = 1; });
      }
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

  /* One routine for the whole catalogue. A product that already has a cut asset (his own sync
     pipeline writes one for every product, including new ones) is trimmed and used as is. A raw
     photo is classified: a studio shot on an off-white card keys by luminance with enclosed holes
     refilled; a lifestyle shot keys by saturation with small components dropped. Anything that does
     not survive the quality gate falls back to the same deliberate tile for every photo. */
  /* the residue test: a cut that kept its background shows up as a bbox whose border lines are
     mostly opaque. A real garment touches its bbox on a handful of pixels per side, not most of them. */
  function edgeBlock(cv) {
    const w = cv.width, h = cv.height;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    const px = cx.getImageData(0, 0, w, h).data;
    const op = (x, y) => px[(y * w + x) * 4 + 3] > 128 ? 1 : 0;
    let top = 0, bot = 0, lft = 0, rgt = 0;
    for (let x = 0; x < w; x++) { top += op(x, 0); bot += op(x, h - 1); }
    for (let y = 0; y < h; y++) { lft += op(0, y); rgt += op(w - 1, y); }
    return Math.max(top / w, bot / w, lft / h, rgt / h);
  }

  function autoCut(im, precut) {
    const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(im, 0, 0);
    const d = cx.getImageData(0, 0, W, H);
    if (precut) { const t = trim(d); if (t) return { cv: t.cv, w: t.w, h: t.h, mode: 'alpha' }; }
    /* already has a silhouette? use it */
    let soft = 0;
    for (let j = 3; j < d.data.length; j += 4) if (d.data[j] < 250) soft++;
    const softFrac = soft / (W * H);
    if (softFrac > 0.05 && softFrac < 0.98) { const t = trim(d); if (t) return { cv: t.cv, w: t.w, h: t.h, mode: 'alpha' }; }
    let out = null;
    try { out = cutFrom(im); } catch (e) { out = null; }
    if (out) {
      const t = trim(out);
      if (t) {
        const frac = t.w * t.h / (W * H);
        /* gate 1: a real silhouette, not the whole frame and not a sliver */
        if (frac > 0.10 && frac < 0.80 && edgeBlock(t.cv) < 0.55) return { cv: t.cv, w: t.w, h: t.h, mode: 'cut' };
      }
    }
    return tile(im, W, H);
  }

  /* the one fallback: the photo on a soft cream tile, same shape and shadow for every photo */
  function tile(im, W, H) {
    const pad = Math.round(Math.max(W, H) * 0.06);
    const bw = W + pad * 2, bh = H + pad * 2, r = Math.round(Math.min(bw, bh) * 0.06);
    const cv = document.createElement('canvas'); cv.width = bw; cv.height = bh;
    const cx = cv.getContext('2d');
    cx.fillStyle = '#f7f4ee';
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(0, 0, bw, bh, r); else cx.rect(0, 0, bw, bh);
    cx.fill();
    cx.save();
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(pad, pad, W, H, Math.max(2, r - pad)); else cx.rect(pad, pad, W, H);
    cx.clip();
    cx.drawImage(im, pad, pad, W, H);
    cx.restore();
    return { cv: cv, w: bw, h: bh, mode: 'tile' };
  }

  function cut(p) {
    /* a precomputed matte (from the shop's own pipeline) wins over any runtime cut */
    if (typeof CUT_IMG !== 'undefined' && CUT_IMG[p.i]) {
      const k = 'cut:' + p.i;
      if (CUTS.has(k)) return Promise.resolve(CUTS.get(k));
      if (!LOADING.has(k)) {
        LOADING.set(k, new Promise(res => {
          const im = new Image();
          im.onload = () => {
            const cv = document.createElement('canvas');
            cv.width = im.naturalWidth; cv.height = im.naturalHeight;
            cv.getContext('2d').drawImage(im, 0, 0);
            const r = { cv: cv, w: cv.width, h: cv.height, mode: 'matte' };
            CUTS.set(k, r); res(r);
          };
          im.onerror = () => { CUTS.set(k, null); res(null); };
          im.src = CUT_IMG[p.i];
        }));
      }
      return LOADING.get(k);
    }
    const src = THUMB(p);
    if (CUTS.has(src)) return Promise.resolve(CUTS.get(src));
    if (!LOADING.has(src)) {
      LOADING.set(src, new Promise(res => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => {
          let r = null;
          try { r = autoCut(im, !RAW && !!p.tryon); } catch (e) { r = null; }
          if (!r) { try { r = tile(im, im.naturalWidth, im.naturalHeight); } catch (e2) { r = null; } }
          CUTS.set(src, r); res(r);
        };
        im.onerror = () => { CUTS.set(src, null); res(null); };
        im.src = src;
      }));
    }
    return LOADING.get(src);
  }

  /* ---------------- layout ----------------
     One grid, one scale per category, one tag rule - and the board's height follows its content,
     so a one-piece board is short and a four-piece board is tall. No piece is ever sized by its
     slot: the piece takes its category's width and the row is built around it. */
  const MARGIN = 0.048;    // board inset, all four sides
  const GUTTER = 0.05;     // between the two columns
  const SCALE = { jacket: 0.440, top: 0.390, bottom: 0.290, shoes: 0.335 };  // rendered width / board width
  const TAG_GAP = 9;       // piece bottom -> tag top
  const ROWGAP = 0.035;    // tag row -> next piece row
  const HEADGAP = 0.030;   // header block -> first piece row
  const FOOTGAP = 0.045;   // last tag row -> footer block
  const TAGW = 0.215;      // tag width / board width

  function tagHeight(W) {
    const p = document.createElement('div');
    p.className = 'tag';
    p.setAttribute('dir', 'rtl');
    p.style.width = Math.round(W * TAGW) + 'px';
    p.style.left = '-999px'; p.style.top = '0px';
    p.innerHTML = '<span class="nm">جاكت جلد</span><span class="pr" dir="rtl" style="unicode-bidi:isolate">2400 ج.م</span>';
    stage.appendChild(p);
    const h = p.offsetHeight;
    stage.removeChild(p);
    return h;
  }

  function rowsFor(n) {
    if (n <= 1) return [[0]];
    if (n === 2) return [[0, 1]];
    if (n === 3) return [[0, 1], [2]];
    return [[0, 1], [2, 3]];
  }


  /* the whole catalogue on one page: every product, same rules, no tags */
  function layoutAll() {
    const W = Math.round(board.getBoundingClientRect().width);
    const ins = Math.round(MARGIN * W);
    const contentW = W - 2 * ins;
    stage.innerHTML = '';
    const cols = 3, gut = Math.round(0.038 * W);
    const cellW = (contentW - gut * (cols - 1)) / cols;
    const items = PIECES.map(p => ({ p: p, im: CUTS.get('cut:' + p.i) || null })).filter(it => it.im);
    const BASE = { jacket: 0.470, top: 0.400, bottom: 0.380, suit: 0.470 };
    items.forEach(it => {
      if (it.p.zone === 'shoes') {
        let w = 0.330 * 0.80 * W, h = w * (it.im.h / it.im.w);
        if (h > 0.230 * 0.80 * W) { h = 0.230 * 0.80 * W; w = h * (it.im.w / it.im.h); }
        it.w = w; it.h = h; return;
      }
      const b = (BASE[it.p.zone] || 0.40) * 0.62;
      let h = b * W, w = h * (it.im.w / it.im.h);
      if (w > cellW * 0.94) { w = cellW * 0.94; h = w * (it.im.h / it.im.w); }
      it.w = w; it.h = h;
    });
    const tl = document.querySelector('.corner.tl'), tr = document.querySelector('.corner.tr');
    const foot = document.getElementById('footrow');
    const insetY = Math.round(ins * 0.66);
    [tl, tr].forEach(el => { if (el) el.style.top = insetY + 'px'; });
    if (tl) tl.style.left = ins + 'px';
    if (tr) tr.style.right = ins + 'px';
    foot.style.paddingLeft = ins + 'px'; foot.style.paddingRight = ins + 'px';
    foot.style.paddingBottom = insetY + 'px';
    const headH = Math.max(tl ? tl.offsetHeight : 0, tr ? tr.offsetHeight : 0);
    const cntEl = document.getElementById('count'), totalEl = document.getElementById('total');
    cntEl.innerHTML = '<span dir="rtl" style="unicode-bidi:isolate">' + items.length + ' قطعة</span>';
    totalEl.innerHTML = '';
    let y = Math.round(headH + HEADGAP * W);
    for (let r = 0; r * cols < items.length; r++) {
      const row = items.slice(r * cols, r * cols + cols);
      const rowH = Math.max.apply(null, row.map(it => it.h));
      row.forEach((it, ci) => {
        const cx = ins + cellW * (ci + 0.5) + gut * ci;
        const cv = document.createElement('canvas');
        cv.className = 'piece'; cv.width = it.im.w; cv.height = it.im.h;
        cv.style.width = it.w.toFixed(1) + 'px'; cv.style.height = it.h.toFixed(1) + 'px';
        cv.style.left = Math.round(cx - it.w / 2) + 'px';
        cv.style.top = Math.round(y + (rowH - it.h) / 2) + 'px';
        cv.getContext('2d').drawImage(it.im.cv, 0, 0);
        stage.appendChild(cv);
      });
      y += rowH + Math.round(0.030 * W);
    }
    const H = Math.round(y + FOOTGAP * W * 0.5) + foot.offsetHeight;
    board.style.height = H + 'px';
  }

  function layout() {
    if (ALL) return layoutAll();
    const W = Math.round(board.getBoundingClientRect().width);
    const sel = CANON.filter(z => state[z] != null).map(z => byId(state[z])).filter(Boolean);
    stage.innerHTML = '';
    const cntEl = document.getElementById('count');
    const totalEl = document.getElementById('total');
    const items = sel.map(p => ({ p: p, im: CUTS.get('cut:' + p.i) || CUTS.get(THUMB(p)) || null })).filter(it => it.im);

    if (!sel.length) { cntEl.innerHTML = 'لوحة فاضية'; totalEl.innerHTML = ''; return; }
    cntEl.innerHTML = '<span dir="rtl" style="unicode-bidi:isolate">' + ['٠', '١', '٢', '٣', '٤'][sel.length] + ' قطع</span>';
    if (!items.length) return;

    /* the footer text is set before anything is measured, so its height is final on the first pass */
    let total = 0;
    items.forEach(it => { total += it.p.price; });
    totalEl.innerHTML = '<span dir="rtl" style="unicode-bidi:isolate">' + total + ' ج.م</span>';

    const ins = Math.round(MARGIN * W);
    const gx = Math.round(GUTTER * W);
    const contentW = W - 2 * ins;
    const tagH = tagHeight(W);
    const TW = Math.round(W * TAGW);
    const rowGap = Math.round(ROWGAP * W);
    const insetY = Math.round(ins * 0.66);

    /* one inset for the header and the footer, so both ends of the board line up */
    const tl = document.querySelector('.corner.tl'), tr = document.querySelector('.corner.tr');
    const foot = document.getElementById('footrow');
    [tl, tr].forEach(el => { if (!el) return; el.style.top = insetY + 'px'; });
    if (tl) tl.style.left = ins + 'px';
    if (tr) tr.style.right = ins + 'px';
    foot.style.paddingLeft = ins + 'px';
    foot.style.paddingRight = ins + 'px';
    foot.style.paddingBottom = insetY + 'px';

    const headH = Math.max(tl ? tl.offsetHeight : 0, tr ? tr.offsetHeight : 0);
    const footH = foot.offsetHeight;

    /* every piece is sized by its rendered BODY HEIGHT within its category, not by its bbox width,
       so differently framed sources read as one system; width is clamped so a wide piece cannot
       collide with its neighbour */
    const SIZE = { jacket: { h: 0.470, wmax: 0.520 }, top: { h: 0.400, wmax: 0.470 },
                   bottom: { h: 0.380, wmax: 0.380 }, suit: { h: 0.470, wmax: 0.470 } };
    const SHOE_W = 0.330, SHOE_HMAX = 0.230;   /* a shoe is sized by its width, never its height */
    items.forEach(it => {
      if (it.p.zone === 'shoes') {
        let w = SHOE_W * W, h = w * (it.im.h / it.im.w);
        if (h > SHOE_HMAX * W) { h = SHOE_HMAX * W; w = h * (it.im.w / it.im.h); }
        it.w = w; it.h = h; it.k = w / it.im.w; return;
      }
      const s = SIZE[it.p.zone] || SIZE.top;
      let h = s.h * W, w = h * (it.im.w / it.im.h);
      if (w > s.wmax * W) { w = s.wmax * W; h = w * (it.im.h / it.im.w); }
      it.w = w; it.h = h;
      it.k = it.w / it.im.w;
    });

    const rows = rowsFor(items.length);
    const colC = [ins + contentW * 0.25, ins + contentW * 0.75];
    const boardC = W / 2;
    const placed = [];
    let y = Math.round(headH + HEADGAP * W);

    rows.forEach((row, ri) => {
      const rowH = Math.max.apply(null, row.map(i => items[i].h));
      const cells = row.length === 1 ? [boardC] : colC;
      const rowItems = row.map((idx, ci) => {
        const it = items[idx], c = cells[ci];
        it.x = Math.round(c - it.w / 2);
        it.y = Math.round(y + (rowH - it.h) / 2);
        it.cx = c;
        it.slot = { x: Math.round(c - it.w / 2), y: Math.round(y), w: Math.round(it.w), h: Math.round(rowH) };
        placed.push(it);
        return it;
      });
      y += rowH;
      rowItems.forEach(it => {
        it.tag = { x: Math.round(it.cx - TW / 2), y: Math.round(y + TAG_GAP), w: TW, h: tagH };
      });
      y += TAG_GAP + tagH;
      if (ri < rows.length - 1) y += rowGap;
    });

    /* the widest row is not symmetric on its own (the jacket is wider than the shirt), so the whole
       group is shifted until its bounding box sits on the board's optical centre */
    const minX = Math.min.apply(null, placed.map(it => it.x));
    const maxX = Math.max.apply(null, placed.map(it => it.x + it.w));
    const dx = Math.round(W / 2 - (minX + maxX) / 2);
    if (dx) placed.forEach(it => { it.x += dx; it.cx += dx; it.slot.x += dx; it.tag.x += dx; });

    const footTop = Math.round(y + FOOTGAP * W);
    const H = footTop + footH;
    if (Math.abs(board.getBoundingClientRect().height - H) > 1) board.style.height = H + 'px';

    placed.forEach(it => {
      const cv = document.createElement('canvas');
      cv.className = 'piece'; cv.width = it.im.w; cv.height = it.im.h;
      cv.style.width = it.w.toFixed(1) + 'px'; cv.style.height = it.h.toFixed(1) + 'px';
      cv.style.left = it.x + 'px'; cv.style.top = it.y + 'px';
      cv.getContext('2d').drawImage(it.im.cv, 0, 0);
      stage.appendChild(cv);
    });

    /* one tag rule: fixed box, centred on its piece's column, in the band below the piece */
    placed.forEach(it => {
      const tag = document.createElement('div');
      tag.className = 'tag';
      tag.setAttribute('dir', 'rtl');
      tag.style.width = TW + 'px';
      tag.style.left = Math.round(Math.max(ins, Math.min(it.tag.x, W - ins - TW))) + 'px';
      tag.style.top = it.tag.y + 'px';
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
      it.tag.h = tag.offsetHeight;
    });

    window.__boardMeasure = () => {
      const b = board.getBoundingClientRect();
      return {
        W: Math.round(b.width), H: Math.round(b.height), footTop: footTop,
        pieces: placed.map(it => ({
          name: it.p.name, zone: it.p.zone, mode: it.im.mode, k: +it.k.toFixed(4),
          x: Math.round(it.x), y: Math.round(it.y), w: Math.round(it.w), h: Math.round(it.h),
          lowest: Math.round(it.y + it.h),
          slot: it.slot,
          tag: { x: Math.round(it.tag.x), y: Math.round(it.tag.y), w: it.tag.w, h: it.tag.h },
          clear: Math.round(it.tag.y - (it.y + it.h))
        }))
      };
    };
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
    const need = ALL ? PIECES.slice() : CANON.map(z => byId(state[z])).filter(Boolean);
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
