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
  /* Layout boxes. The bottom band is reserved for the footer (label + total + piece count), so
     no garment is ever drawn over it, and the top band does the same for the board title. The
     two bands are equal, which leaves the rows breathing evenly instead of pinning to the
     edges. */
  const PAD = 0.055, GAP = 0.05, BAND_MIN = PAD * 1.9;
  /* The footer band is measured, not guessed: the footer's own height plus a gap of air, so the
     total can never creep up under a hem when the type scale changes. */
  function bandFrac(H) {
    const f = document.querySelector('.corner.bl');
    const fh = f ? f.offsetHeight : 0;
    return Math.max(BAND_MIN, (fh + H * 0.072) / H);
  }
  function cellsFor(n, top, bot) {
    const p = PAD, g = GAP;
    if (n <= 1) return [{ x: p, y: top, w: 1 - 2 * p, h: 1 - top - bot }];
    const w = (1 - 2 * p - g) / 2, h = (1 - top - bot - g) / 2;
    if (n === 2) return [
      { x: p, y: top, w: w, h: 1 - top - bot },
      { x: p + w + g, y: top, w: w, h: 1 - top - bot }];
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
    const boxes = cellsFor(sel.length, bandFrac(H), bandFrac(H));
    if (sel.length === 2) {
      /* the columns take the pieces' own widths, so both end up at the same scale and neither
         is shrunk by the other's cell */
      const w0 = byId(state[sel[0]]).bbox[2], w1 = byId(state[sel[1]]).bbox[2];
      const gap = 0.05, avail = boxes[0].w + boxes[1].w;
      boxes[0].w = avail * w0 / (w0 + w1);
      boxes[1].x = boxes[0].x + boxes[0].w + gap;
      boxes[1].w = avail - boxes[0].w;
    }
    stage.innerHTML = '';
    let total = 0;
    /* one scale for the whole board, taken from the piece that constrains it, so the garments keep
       their true relative sizes instead of each one ballooning to fill its own cell */
    const fitOf = (z, b) => { const p = byId(state[z]); return Math.min(b.w * W * 0.90 / p.bbox[2], b.h * H * 0.90 / p.bbox[3]); };
    const K = sel.length ? Math.min.apply(null, sel.map((z, i) => fitOf(z, boxes[i]))) : 1;
    /* on a two-piece board, keep the two rendered heights within 15% of each other, so a top and a
       bottom read as one pair instead of one of them looking like the small item */
    const hMin = sel.length ? Math.min.apply(null, sel.map((z, i) => byId(state[z]).bbox[3] * fitOf(z, boxes[i]))) : 1;
    sel.forEach((z, i) => {
      const p = byId(state[z]); if (!p) return;
      total += p.price;
      const b = boxes[i], bw = p.bbox[2], bh = p.bbox[3];
      const cw = b.w * W, ch = b.h * H;
      /* one common scale keeps the garments true to each other; a roomy piece may grow a
         little past it. On a two-piece board the height cap above applies instead. */
      const flat = bh / bw < 0.62;                      // a pair of sneakers, a flat lay object
      const kFit = Math.min(cw * 0.90 / bw, ch * 0.90 / bh);
      /* a flat item takes its cell width instead of the common scale, so it never reads as a
         small object in a big empty box */
      const k = flat ? Math.min(cw * 0.96 / bw, ch * 0.96 / bh)
        : (sel.length === 2 ? Math.min(kFit, hMin * 1.15 / bh) : Math.min(kFit, K * 1.35));
      const gx = b.x * W + (cw - bw * k) / 2;          // garment box inside the board
      /* a flat item sits a little below the cell's centre, so the sneakers land in the corner
         rather than floating in the middle of the box */
      const gy = flat ? b.y * H + (ch - bh * k) / 2 + ch * 0.10 : b.y * H + (ch - bh * k) / 2;
      const cv = document.createElement('canvas');
      cv.className = 'piece'; cv.width = FR.w; cv.height = FR.h;
      cv.style.width = (FR.w * k) + 'px'; cv.style.height = (FR.h * k) + 'px';
      cv.style.left = (gx - p.bbox[0] * k) + 'px';
      cv.style.top = (gy - p.bbox[1] * k) + 'px';
      cv.style.opacity = 0;
      cv.style.transform = 'rotate(' + TILT[i % TILT.length] + 'deg)';
      stage.appendChild(cv);
      paint(cv, p);
      /* the tag: a small label hung off the garment's OUTER edge, so the left-hand piece hangs
         its tag to the left and the right-hand piece to the right. They can never meet in the
         middle. The name is shortened until the label fits; the label never grows. */
      const side = (b.x + b.w / 2) < 0.5 ? 'L' : 'R';
      const tag = document.createElement('div');
      tag.className = 'tag' + (side === 'L' ? ' hang-l' : ' hang-r');
      stage.appendChild(tag);
      let nm = p.name;
      const maxW = Math.max(44, W * 0.20);
      const setTxt = () => { tag.innerHTML = '<b>' + nm + '</b><i>' + p.price + ' ج.م</i>'; };
      setTxt();
      for (let g = 0; g < 14 && tag.offsetWidth > maxW; g++) {
        if (nm.indexOf(' ') > 0) nm = nm.slice(0, nm.lastIndexOf(' '));
        else if (nm.length > 2) nm = nm.slice(0, -1);
        else break;
        setTxt();
      }
      const tw = tag.offsetWidth, th = tag.offsetHeight;
      const anchor = gx + bw * k * (side === 'L' ? 0.06 : 0.94);
      let tleft = side === 'L' ? anchor - tw : anchor;
      tleft = Math.max(5, Math.min(tleft, W - 5 - tw));
      /* a flat garment is only a few pixels tall, so its tag rests just above it rather than
         across the shoe */
      let ttop = flat ? gy - th - 3 : gy + bh * k * 0.08;
      ttop = Math.max(34, Math.min(ttop, H - 20 - th));
      tag.style.left = tleft + 'px';
      tag.style.top = ttop + 'px';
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
