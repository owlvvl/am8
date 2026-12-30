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

  /* ---------------- his photo, prepared ----------------
     His thumbnails are a cream card with the product photo inside it. Nothing is cut: the photo
     rectangle is found inside the card, and if its own background is bright but not neutral
     (his product shots sit on a warm 255/253/250 white) it is white-point corrected so the
     rectangle edge cannot show against the white ground. A photo whose background is not white
     at all (the worn-shoe shots on a wood floor) is left exactly as it is. */
  const PHOTOS = new Map(), LOADING = new Map();

  function photoFrom(im) {
    const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(im, 0, 0);
    const d = cx.getImageData(0, 0, W, H), px = d.data;
    const card = [px[0], px[1], px[2]];          // the card colour, from its own corner
    const isCard = j => Math.abs(px[j] - card[0]) < 10 && Math.abs(px[j + 1] - card[1]) < 10 && Math.abs(px[j + 2] - card[2]) < 10;

    const rows = new Int32Array(H), cols = new Int32Array(W);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!isCard((y * W + x) * 4)) { rows[y]++; cols[x]++; }
      }
    }
    let y0 = 0, y1 = H - 1, x0 = 0, x1 = W - 1;
    while (y0 < H - 1 && rows[y0] < W * 0.5) y0++;
    while (y1 > y0 && rows[y1] < W * 0.5) y1--;
    while (x0 < W - 1 && cols[x0] < (y1 - y0) * 0.5) x0++;
    while (x1 > x0 && cols[x1] < (y1 - y0) * 0.5) x1--;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (w < 40 || h < 40) return null;

    /* the photo's own background, sampled from a thin ring just inside its edge */
    let r = 0, g = 0, b = 0, n = 0;
    for (let x = x0; x <= x1; x++) {
      for (const y of [y0 + 1, y0 + 3, y1 - 3, y1 - 1]) {
        const j = (y * W + x) * 4; r += px[j]; g += px[j + 1]; b += px[j + 2]; n++;
      }
    }
    for (let y = y0; y <= y1; y++) {
      for (const x of [x0 + 1, x0 + 3, x1 - 3, x1 - 1]) {
        const j = (y * W + x) * 4; r += px[j]; g += px[j + 1]; b += px[j + 2]; n++;
      }
    }
    const mr = r / n, mg = g / n, mb = b / n;
    const bright = Math.min(mr, mg, mb) > 225;    // a white-ish background that can be matched
    const gr = bright ? 255 / Math.max(mr, 1) : 1;
    const gg = bright ? 255 / Math.max(mg, 1) : 1;
    const gb = bright ? 255 / Math.max(mb, 1) : 1;

    const out = document.createElement('canvas'); out.width = w; out.height = h;
    const ox = out.getContext('2d');
    ox.putImageData(d, -x0, -y0);
    if (bright) {
      const id = ox.getImageData(0, 0, w, h), q = id.data;
      for (let i = 0; i < q.length; i += 4) {
        q[i] = Math.min(255, q[i] * gr);
        q[i + 1] = Math.min(255, q[i + 1] * gg);
        q[i + 2] = Math.min(255, q[i + 2] * gb);
      }
      ox.putImageData(id, 0, 0);
    }
    /* where the garment actually sits inside its photo: pixels that differ from the photo's own
       background. A lifestyle shot on a wood floor has no such reference, so its rect is the box. */
    let gbox = { x: 0, y: 0, w: w, h: h };
    if (bright) {
      const q = ox.getImageData(0, 0, w, h).data;
      let gx0 = w, gy0 = h, gx1 = -1, gy1 = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const j = (y * w + x) * 4;
          const dmin = Math.min(q[j], q[j + 1], q[j + 2]);
          if (dmin < 232) { if (x < gx0) gx0 = x; if (x > gx1) gx1 = x; if (y < gy0) gy0 = y; if (y > gy1) gy1 = y; }
        }
      }
      if (gx1 > gx0 && gy1 > gy0) gbox = { x: gx0, y: gy0, w: gx1 - gx0 + 1, h: gy1 - gy0 + 1 };
    }
    return { cv: out, w: w, h: h, white: bright, bg: [Math.round(mr), Math.round(mg), Math.round(mb)], gb: gbox };
  }

  function photo(p) {
    const src = THUMB(p);
    if (PHOTOS.has(src)) return Promise.resolve(PHOTOS.get(src));
    if (!LOADING.has(src)) {
      LOADING.set(src, new Promise(res => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => {
          let r = null;
          try { r = photoFrom(im); } catch (e) { r = null; }
          PHOTOS.set(src, r); res(r);
        };
        im.onerror = () => { PHOTOS.set(src, null); res(null); };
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

  /* One grid, one scale rule, one tag rule - the same in every state. */
  const MARGIN = 0.055;                    // outer margin, both sides
  const GUTTER = 0.05;                     // between columns and between rows
  const SCALE = { top: 0.455, jacket: 0.455, bottom: 0.315, shoes: 0.300 };  // garment width / board width

  function bandFrac(H) {
    const f = document.querySelector('.corner.bl');
    const fh = f ? f.offsetHeight : 0;
    return Math.max(MARGIN * 1.9, (fh + H * 0.070) / H);
  }

  function slotsFor(n, W, H, band) {
    const x0 = MARGIN * W, x1 = W - MARGIN * W;
    const y0 = band * H, y1 = H - band * H;
    const gx = GUTTER * W, gy = GUTTER * H;
    const colW = (x1 - x0 - gx) / 2, rowH = (y1 - y0 - gy) / 2;
    const cA = x0 + colW / 2, cB = x1 - colW / 2;
    const rA = y0 + rowH / 2, rB = y1 - rowH / 2;
    const cx = W / 2, cy = (y0 + y1) / 2;
    if (n <= 1) return [{ x: cx, y: cy, side: 'L' }];
    if (n === 2) return [{ x: cA, y: cy, side: 'L' }, { x: cB, y: cy, side: 'R' }];
    if (n === 3) return [{ x: cA, y: rA, side: 'L' }, { x: cB, y: rA, side: 'R' }, { x: cx, y: rB, side: 'L' }];
    return [{ x: cA, y: rA, side: 'L' }, { x: cB, y: rA, side: 'R' }, { x: cA, y: rB, side: 'L' }, { x: cB, y: rB, side: 'R' }];
  }

  function layout() {
    const r = board.getBoundingClientRect(), W = r.width, H = r.height;
    const sel = CANON.filter(z => state[z] != null).map(z => byId(state[z])).filter(Boolean);
    const band = bandFrac(H);
    const slots = slotsFor(sel.length, W, H, band);
    stage.innerHTML = '';
    document.getElementById('count').innerHTML = sel.length ? '<bdi>' + sel.length + '</bdi> <bdi>قطع</bdi>' : 'لوحة فاضية';
    if (!sel.length) { document.getElementById('total').innerHTML = ''; return; }

    const items = sel.map((p, i) => ({ p: p, slot: slots[i], im: PHOTOS.get(THUMB(p)) || null })).filter(it => it.im);
    if (!items.length) return;

    /* one scale per category, from the garment's own size in its photo, not from the slot */
    items.forEach(it => {
      const target = (SCALE[it.p.zone] || 0.40) * W;
      it.k = target / it.im.gb.w;
      it.gw = it.im.gb.w * it.k;
      it.gh = it.im.gb.h * it.k;
      it.w = it.im.w * it.k;
      it.h = it.im.h * it.k;
    });

    /* the garment box sits on the slot; the photo rect follows it */
    items.forEach(it => {
      it.gx = it.slot.x - it.gw / 2;
      it.gy = it.slot.y - it.gh / 2;
    });
    /* centre the group on the board */
    const ux0 = Math.min.apply(null, items.map(it => it.gx));
    const ux1 = Math.max.apply(null, items.map(it => it.gx + it.gw));
    const uy0 = Math.min.apply(null, items.map(it => it.gy));
    const uy1 = Math.max.apply(null, items.map(it => it.gy + it.gh));
    let dx = W / 2 - (ux0 + ux1) / 2, dy = (band * H + (H - band * H)) / 2 - (uy0 + uy1) / 2;
    dx = Math.max(MARGIN * W - ux0, Math.min(dx, W - MARGIN * W - ux1));
    dy = Math.max(band * H - uy0, Math.min(dy, H - band * H - uy1));
    items.forEach(it => {
      it.gx += dx; it.gy += dy;
      it.x = it.gx - it.im.gb.x * it.k;
      it.y = it.gy - it.im.gb.y * it.k;
    });

    let total = 0;
    items.forEach(it => {
      total += it.p.price;
      const cv = document.createElement('canvas');
      cv.className = 'piece'; cv.width = it.im.w; cv.height = it.im.h;
      cv.style.width = it.w + 'px'; cv.style.height = it.h + 'px';
      cv.style.left = it.x + 'px'; cv.style.top = it.y + 'px';
      cv.getContext('2d').drawImage(it.im.cv, 0, 0);
      stage.appendChild(cv);
    });

    /* one tag rule: same box for every tag, hung on the outer side of the garment box, same gap.
       If that position cannot fit for every piece in this state, every tag moves below its piece
       instead - the rule changes for all of them, never for one. */
    const TW = Math.round(W * 0.205), LEAD = 9;
    const mk = (it) => {
      const tag = document.createElement('div');
      tag.className = 'tag';
      tag.dir = 'rtl';
      tag.style.width = TW + 'px';
      stage.appendChild(tag);
      let nm = it.p.name;
      const setTxt = () => { tag.innerHTML = '<bdi class="nm">' + nm + '</bdi><bdi class="pr">' + it.p.price + '</bdi><bdi class="cur">ج.م</bdi>'; };
      setTxt();
      for (let g = 0; g < 16 && tag.scrollWidth > TW; g++) {
        if (nm.indexOf(' ') > 0) nm = nm.slice(0, nm.lastIndexOf(' '));
        else if (nm.length > 2) nm = nm.slice(0, -1);
        else break;
        setTxt();
      }
      return tag;
    };
    const place = (it, tag, below) => {
      const tw = TW, th = tag.offsetHeight;
      if (!below) {
        const left = it.slot.side === 'L' ? it.gx - LEAD - tw : it.gx + it.gw + LEAD;
        return { x: left, y: it.gy + it.gh * 0.14, w: tw, h: th, side: it.slot.side };
      }
      const left = it.gx + (it.gw - tw) / 2;
      return { x: left, y: it.gy + it.gh + LEAD, w: tw, h: th, side: 'B' };
    };
    const tags = items.map(it => mk(it));
    let below = false;
    items.forEach((it, i) => {
      const q = place(it, tags[i], false);
      if (q.x < 4 || q.x + q.w > W - 4 || q.y + q.h > H - 4) below = true;
    });
    items.forEach((it, i) => {
      const tag = tags[i], q = place(it, tag, below);
      tag.style.left = Math.round(q.x) + 'px';
      tag.style.top = Math.round(q.y) + 'px';
      tag.className = 'tag hang-' + (q.side === 'L' ? 'l' : q.side === 'R' ? 'r' : 'b');
      const ln = document.createElement('i');
      ln.className = 'lead';
      if (q.side !== 'B') {
        ln.style.left = (q.side === 'L' ? q.x + q.w : it.gx + it.gw) + 'px';
        ln.style.top = (q.y + q.h / 2 - 0.5) + 'px';
        ln.style.width = LEAD + 'px';
      } else {
        ln.style.left = (q.x + q.w / 2) + 'px';
        ln.style.top = (it.gy + it.gh) + 'px';
        ln.style.height = LEAD + 'px';
      }
      stage.appendChild(ln);
      it.tag = q;
    });

    window.__boardMeasure = () => {
      const b = board.getBoundingClientRect(), f = document.querySelector('.corner.bl').getBoundingClientRect();
      return {
        W: Math.round(b.width), H: Math.round(b.height), footTop: Math.round(f.top - b.top),
        below: below,
        pieces: items.map(it => ({
          name: it.p.name, zone: it.p.zone, k: +it.k.toFixed(4),
          g: { x: Math.round(it.gx), y: Math.round(it.gy), w: Math.round(it.gw), h: Math.round(it.gh) },
          tag: { x: Math.round(it.tag.x), y: Math.round(it.tag.y), w: Math.round(it.tag.w), h: Math.round(it.tag.h), side: it.tag.side },
          white: it.im.white, bg: it.im.bg
        }))
      };
    };
    document.getElementById('total').innerHTML = '<bdi>' + total + '</bdi> <bdi>ج.م</bdi>';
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
    Promise.all(need.map(p => photo(p))).then(() => { layout(); setTimeout(layout, 400); });
  }

  window.addEventListener('resize', layout);
  if (window.ResizeObserver) new ResizeObserver(() => layout()).observe(board);
  renderTabs(); renderPick(); boot();

  window.__board = {
    state: state,
    layout: function () {
      const need = CANON.map(z => byId(state[z])).filter(Boolean);
      return Promise.all(need.map(p => photo(p))).then(layout);
    },
    tab: t => { tab = t; renderTabs(); renderPick(); }
  };
})();
