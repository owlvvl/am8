(function(root){
'use strict';

/* جدول المقاسات — بدّله بجدول المحل من هنا */
const SIZE_TABLE = {
  order: ['S','M','L','XL','2XL','3XL'],
  byWeight: [[45,62,'S'],[63,72,'M'],[73,82,'L'],[83,92,'XL'],[93,105,'2XL'],[106,120,'3XL']],
  tallFrom: 185, maxBump: 1
};
/* ============ data ============ */
const PRODUCTS = [{"name": "جاكت جلد", "price": 1500, "slug": "Jacket", "img": "https://owlvvl.github.io/am8/assets/products/p15.webp", "cat": "JACKET", "w": 720, "h": 720, "catname": "جواكت", "i": 0, "cut": false, "sizes": null, "gallery": ["https://owlvvl.github.io/am8/assets/products/p15.webp", "https://owlvvl.github.io/am8/assets/gallery/p00-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p00-detail.webp"]}, {"name": "جاكت جينز فرو", "price": 1500, "slug": "JACKET", "img": "https://owlvvl.github.io/am8/assets/products/p17.webp", "cat": "JACKET", "w": 720, "h": 720, "catname": "جواكت", "i": 1, "cut": false, "sizes": null, "gallery": ["https://owlvvl.github.io/am8/assets/products/p17.webp", "https://owlvvl.github.io/am8/assets/gallery/p01-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p01-detail.webp"]}, {"name": "جاكت جينز", "price": 1200, "slug": "JACKETT", "img": "https://owlvvl.github.io/am8/assets/products/p18.webp", "cat": "JACKET", "w": 720, "h": 1080, "catname": "جواكت", "i": 2, "cut": false, "sizes": null, "gallery": ["https://owlvvl.github.io/am8/assets/products/p18.webp", "https://owlvvl.github.io/am8/assets/gallery/p02-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p02-detail.webp"]}, {"name": "جاكت بافر - بامب - منفوخ", "price": 1150, "slug": "JACKETTT", "img": "https://owlvvl.github.io/am8/assets/products/p21.webp", "cat": "JACKET", "w": 720, "h": 960, "catname": "جواكت", "i": 3, "cut": true, "sizes": null, "gallery": ["https://owlvvl.github.io/am8/assets/products/p21.webp", "https://owlvvl.github.io/am8/assets/gallery/p03-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p03-detail.webp"]}, {"name": "جاكت جلد مستورد", "price": 2400, "slug": "JACKETTTTT", "img": "https://owlvvl.github.io/am8/assets/products/p22.webp", "cat": "JACKET", "w": 720, "h": 900, "catname": "جواكت", "i": 4, "cut": true, "sizes": null, "gallery": ["https://owlvvl.github.io/am8/assets/products/p22.webp", "https://owlvvl.github.io/am8/assets/gallery/p04-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p04-4.webp", "https://owlvvl.github.io/am8/assets/gallery/p04-detail.webp"]}, {"name": "جاكت جبردين سوفت", "price": 1500, "slug": "JAKETTTT", "img": "https://owlvvl.github.io/am8/assets/products/p24.webp", "cat": "JACKET", "w": 720, "h": 824, "catname": "جواكت", "i": 5, "cut": true, "sizes": ["M", "L", "XL", "2XL"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p24.webp", "https://owlvvl.github.io/am8/assets/gallery/p05-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p05-detail.webp"]}, {"name": "هودي ربع سوسته قطن", "price": 800, "slug": "hoodiee", "img": "https://owlvvl.github.io/am8/assets/products/p01.webp", "cat": "HOODIE", "w": 720, "h": 720, "catname": "هوديز وسويت شيرت", "i": 6, "cut": true, "sizes": ["M", "L", "XL", "2XL"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p01.webp", "https://owlvvl.github.io/am8/assets/gallery/p06-styled.webp", "https://owlvvl.github.io/am8/assets/gallery/p06-detail.webp"]}, {"name": "كرونيك - راوند HOODIE", "price": 750, "slug": "HOODDIE", "img": "https://owlvvl.github.io/am8/assets/products/p20.webp", "cat": "HOODIE", "w": 720, "h": 815, "catname": "هوديز وسويت شيرت", "i": 7, "cut": true, "sizes": ["M", "L", "XL", "2XL"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p20.webp", "https://owlvvl.github.io/am8/assets/gallery/p07-styled.webp", "https://owlvvl.github.io/am8/assets/gallery/p07-detail.webp"]}, {"name": "هودي سوسته كامله", "price": 850, "slug": "HOODIE", "img": "https://owlvvl.github.io/am8/assets/products/p23.webp", "cat": "HOODIE", "w": 720, "h": 480, "catname": "هوديز وسويت شيرت", "i": 8, "cut": false, "sizes": ["M", "L", "XL", "2XL"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p23.webp", "https://owlvvl.github.io/am8/assets/gallery/p08-styled.webp", "https://owlvvl.github.io/am8/assets/gallery/p08-detail.webp"]}, {"name": "شروال رقم 3", "price": 720, "slug": "333", "img": "https://owlvvl.github.io/am8/assets/products/p00.webp", "cat": "SWEAT----PANTS", "w": 720, "h": 864, "catname": "شروالات", "i": 9, "cut": true, "sizes": null, "gallery": ["https://owlvvl.github.io/am8/assets/products/p00.webp", "https://owlvvl.github.io/am8/assets/gallery/p09-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p09-detail.webp"]}, {"name": "شروال لاين ريفلكت", "price": 720, "slug": "REF", "img": "https://owlvvl.github.io/am8/assets/products/p02.webp", "cat": "SWEAT----PANTS", "w": 720, "h": 1280, "catname": "شروالات", "i": 10, "cut": true, "sizes": ["M", "L", "XL", "2XL"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p02.webp", "https://owlvvl.github.io/am8/assets/gallery/p10-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p10-detail.webp"]}, {"name": "شروال STWD", "price": 720, "slug": "STWD", "img": "https://owlvvl.github.io/am8/assets/products/p03.webp", "cat": "SWEAT----PANTS", "w": 720, "h": 960, "catname": "شروالات", "i": 11, "cut": true, "sizes": ["M", "L", "XL", "2XL"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p03.webp", "https://owlvvl.github.io/am8/assets/gallery/p11-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p11-detail.webp"]}, {"name": "SWEAT PANTS Wide-Leg Cotton — رمادي", "price": 720, "slug": "Sweat-pants", "img": "https://owlvvl.github.io/am8/assets/products/p07.webp", "cat": "SWEAT----PANTS", "w": 720, "h": 857, "catname": "شروالات", "i": 12, "cut": true, "sizes": ["M", "L", "XL", "2XL"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p07.webp", "https://owlvvl.github.io/am8/assets/gallery/p12-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p12-detail.webp"]}, {"name": "SWEAT PANTS Wide-Leg Cotton — كحلي", "price": 720, "slug": "SWEAT----PANTS", "img": "https://owlvvl.github.io/am8/assets/products/p13.webp", "cat": "SWEAT----PANTS", "w": 720, "h": 857, "catname": "شروالات", "i": 13, "cut": true, "sizes": ["M", "L", "XL", "2XL"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p13.webp", "https://owlvvl.github.io/am8/assets/gallery/p13-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p13-detail.webp"]}, {"name": "بنطلون جبردين جينز", "price": 950, "slug": "p", "img": "https://owlvvl.github.io/am8/assets/products/p04.webp", "cat": "PANTS", "w": 720, "h": 949, "catname": "بناطيل", "i": 14, "cut": true, "sizes": ["30", "32", "34", "36", "38", "40"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p04.webp", "https://owlvvl.github.io/am8/assets/gallery/p14-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p14-detail.webp"]}, {"name": "OLD MONEY PANTS", "price": 940, "slug": "old-money-pants", "img": "https://owlvvl.github.io/am8/assets/products/p06.webp", "cat": "PANTS", "w": 720, "h": 720, "catname": "بناطيل", "i": 15, "cut": false, "sizes": null, "gallery": ["https://owlvvl.github.io/am8/assets/products/p06.webp", "https://owlvvl.github.io/am8/assets/gallery/p15-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p15-detail.webp"]}, {"name": "بنطلون جينز وايد ليج شبابي", "price": 940, "slug": "WIDELEG", "img": "https://owlvvl.github.io/am8/assets/products/p08.webp", "cat": "PANTS", "w": 720, "h": 960, "catname": "بناطيل", "i": 16, "cut": true, "sizes": null, "gallery": ["https://owlvvl.github.io/am8/assets/products/p08.webp", "https://owlvvl.github.io/am8/assets/gallery/p16-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p16-detail.webp"]}, {"name": "WIDE LEG FIT OLD MONEY", "price": 720, "slug": "WID--LEG-FIT-OLD-MONEY", "img": "https://owlvvl.github.io/am8/assets/products/p09.webp", "cat": "PANTS", "w": 720, "h": 1080, "catname": "بناطيل", "i": 17, "cut": false, "sizes": ["M", "L", "XL", "2XL", "3XL"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p09.webp", "https://owlvvl.github.io/am8/assets/gallery/p17-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p17-detail.webp"]}, {"name": "قميص جبردين", "price": 720, "slug": "shirt", "img": "https://owlvvl.github.io/am8/assets/products/p05.webp", "cat": "Shirts", "w": 720, "h": 720, "catname": "قمصان", "i": 18, "cut": true, "sizes": ["M", "L", "XL", "2XL", "3XL"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p05.webp", "https://owlvvl.github.io/am8/assets/gallery/p18-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p18-detail.webp"]}, {"name": "قميص قطيفه مضلع", "price": 720, "slug": "SHIIRT", "img": "https://owlvvl.github.io/am8/assets/products/p19.webp", "cat": "Shirts", "w": 720, "h": 937, "catname": "قمصان", "i": 19, "cut": true, "sizes": ["M", "L", "XL", "2XL"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p19.webp", "https://owlvvl.github.io/am8/assets/gallery/p19-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p19-detail.webp"]}, {"name": "سوت قطيفه جينز", "price": 2250, "slug": "suit-jeans", "img": "https://owlvvl.github.io/am8/assets/products/p16.webp", "cat": "SUIT", "w": 720, "h": 720, "catname": "سوت وترنجات", "i": 20, "cut": false, "sizes": null, "gallery": ["https://owlvvl.github.io/am8/assets/products/p16.webp", "https://owlvvl.github.io/am8/assets/gallery/p20-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p20-detail.webp"]}, {"name": "سوت قطن", "price": 1500, "slug": "SUIT", "img": "https://owlvvl.github.io/am8/assets/products/p25.webp", "cat": "SUIT", "w": 720, "h": 1280, "catname": "سوت وترنجات", "i": 21, "cut": true, "sizes": ["M", "L", "XL", "2XL"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p25.webp", "https://owlvvl.github.io/am8/assets/gallery/p21-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p21-detail.webp"]}, {"name": "كوتشي NIKE AIRFORCE اسود", "price": 550, "slug": "Black-NIKE-AIRFORCE-Shoes", "img": "https://owlvvl.github.io/am8/assets/products/p10.webp", "cat": "shoes", "w": 720, "h": 720, "catname": "كوتشيات", "i": 22, "cut": false, "sizes": ["41", "42", "43", "44", "45", "46"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p10.webp", "https://owlvvl.github.io/am8/assets/gallery/p22-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p22-detail.webp"]}, {"name": "كوتشي ألكسندر  اسود", "price": 550, "slug": "Alexander-Black-Shoes", "img": "https://owlvvl.github.io/am8/assets/products/p11.webp", "cat": "shoes", "w": 720, "h": 720, "catname": "كوتشيات", "i": 23, "cut": false, "sizes": ["41", "42", "43", "44", "45", "46"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p11.webp", "https://owlvvl.github.io/am8/assets/gallery/p23-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p23-detail.webp"]}, {"name": "كوتشي  NIKE AIRFORCE ابيض", "price": 550, "slug": "White-NIKE-AIRFORCE-Shoes", "img": "https://owlvvl.github.io/am8/assets/products/p12.webp", "cat": "shoes", "w": 720, "h": 720, "catname": "كوتشيات", "i": 24, "cut": false, "sizes": ["41", "42", "43", "44", "45", "46"], "gallery": ["https://owlvvl.github.io/am8/assets/products/p12.webp", "https://owlvvl.github.io/am8/assets/gallery/p24-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p24-3.webp", "https://owlvvl.github.io/am8/assets/gallery/p24-back.webp"]}, {"name": "TANK TOP", "price": 250, "slug": "Tank-Top", "img": "https://owlvvl.github.io/am8/assets/products/p14.webp", "cat": "HOME", "w": 720, "h": 923, "catname": "داخلي", "i": 25, "cut": false, "sizes": null, "gallery": ["https://owlvvl.github.io/am8/assets/products/p14.webp", "https://owlvvl.github.io/am8/assets/gallery/p25-2.webp", "https://owlvvl.github.io/am8/assets/gallery/p25-detail.webp"]}];
const CATS = [{"name": "جاكت - JACKET", "slug": "JACKET", "img": "https://owlvvl.github.io/am8/assets/products/cat-JACKET.webp", "label": "جواكت"}, {"name": "سويت شيرت - هودي HOODIES", "slug": "HOODIE", "img": "https://owlvvl.github.io/am8/assets/products/cat-HOODIE.webp", "label": "هوديز وسويت شيرت"}, {"name": "شروال SWEATPANTS", "slug": "SWEAT----PANTS", "img": "https://owlvvl.github.io/am8/assets/products/cat-SWEAT----PANTS.webp", "label": "شروالات"}, {"name": "بنطلون PANTS", "slug": "PANTS", "img": "https://owlvvl.github.io/am8/assets/products/cat-PANTS.webp", "label": "بناطيل"}, {"name": "قميص Shirt", "slug": "Shirts", "img": "https://owlvvl.github.io/am8/assets/products/cat-Shirts.webp", "label": "قمصان"}, {"name": "سوت  -  ترنج    - بدله", "slug": "SUIT", "img": "https://owlvvl.github.io/am8/assets/products/cat-SUIT.webp", "label": "سوت وترنجات"}, {"name": "shoes كوتشي", "slug": "shoes", "img": "https://owlvvl.github.io/am8/assets/products/cat-shoes.webp", "label": "كوتشيات"}, {"name": "داخلي", "slug": "HOME", "img": "https://owlvvl.github.io/am8/assets/products/cat-HOME.webp", "label": "داخلي"}];

/* ============ helpers ============ */
const $ = s => root.querySelector(s);
const fmt = n => n.toLocaleString('en-US');
const pad2 = n => (n < 10 ? '0' : '') + n;
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isShoe = p => p.cat === 'shoes';
const sizesFor = p => p.sizes || [];
const sizeLabel = s => s === 'يتأكد عند الطلب' ? 'المقاس: يتأكد عند الطلب' : 'مقاس ' + s;
const colourFor = p => /اسود/.test(p.name) ? 'أسود' : /ابيض/.test(p.name) ? 'أبيض' : 'زي الصورة';
const fitFor = p => 'cut'; /* كل الصور موحدة 5:6 */

/* ============ state ============ */
const strip = $('#strip'), view = $('#railview'), dbar = $('#dbar');
let list = [], sel = 0, off = 0, vel = 0, offMax = 0;
let viewW = 0, cw = 190, step = 214, PAD = 24;
let dragging = false, moved = 0, lastX = 0, downEl = null, downAdd = null, downSize = null, downT = 0;
let hangs = [], sizePick = {}, inView = true, raf = null, lastT = 0, prevOff = 0, prevVel = 0;
let priceMode = 'all';
const favs = new Set((() => { try { const a = JSON.parse(localStorage.getItem('am8-favs-v1') || '[]'); return Array.isArray(a) ? a.filter(i => PRODUCTS[i]) : []; } catch (e) { return []; } })());
const saveFavs = () => { try { localStorage.setItem('am8-favs-v1', JSON.stringify([...favs])); } catch (e) {} };
const priceOK = p => priceMode === 'all' ? true : priceMode === 'heavy' ? p.price > 1500 : p.price <= +priceMode;
let tug = null, glide = null, settle = false;

/* ============ build ============ */
function hangerHTML(p, k) {
  const sz = sizesFor(p);
  return '<div class="hanger" data-k="' + k + '" data-i="' + p.i + '">' +
    '<div class="swing">' +
      '<div class="hook"></div><div class="shoulder"></div>' +
      '<span class="tag">' + fmt(p.price) + '</span>' +
      '<div class="card">' +
        '<div class="face front ' + fitFor(p) + '">' +
          '<img src="' + p.img + '" alt="' + esc(p.name) + '" draggable="false" decoding="async"' + (k < 3 ? '' : ' loading="lazy"') + '>' +
        '</div>' +
        '<div class="face back">' +
          '<div class="bk-cat">' + esc(p.cat) + '</div>' +
          '<div class="bk-name">' + esc(p.name) + '</div>' +
          '<div class="bk-rule"></div>' +
          '<div class="bk-price">' + fmt(p.price) + '<small>ج.م</small></div>' +
          '<div class="bk-sizes">' + (sz.length ? sz.map(s => '<button type="button" data-bksize="' + s + '" data-i="' + p.i + '" class="' + (sizePick[p.i] === s ? 'pick' : '') + '">' + s + '</button>').join('') : '<span class="bknote">المقاس يتأكد عند الطلب</span>') + '</div>' +
          '<div class="bk-col">اللون: ' + colourFor(p) + '</div>' +
          '<button class="bk-add" data-add="' + p.i + '">ضيف للسلة</button>' +
        '</div>' +
      '</div>' +
    '</div>' +
  '</div>';
}

function build() {
  strip.innerHTML = list.map(hangerHTML).join('');
  hangs = [...strip.children].map((el, k) => ({
    el, swing: el.querySelector('.swing'),
    th: 0, om: 0, phase: k * 0.9,
    L: (cw * 1.2) * (0.86 + (k % 5) * 0.06),
    damp: 1.62 + (k % 4) * 0.13,
    x: 0, rot: 0
  }));
  measure();
  sel = 0; off = 0; vel = 0; glide = null;
  layout(true);
  setSel(0, 'plain');
  kick();
}

function measure() {
  viewW = view.clientWidth || 600;
  const first = strip.firstElementChild;
  if (first) cw = first.getBoundingClientRect().width || 190;
  step = cw + Math.max(14, Math.min(28, innerWidth * 0.02));
  offMax = Math.max(0, (list.length - 1) * step + cw + 2 * PAD - viewW);
}

function layout(force) {
  for (let k = 0; k < hangs.length; k++) {
    const x = viewW - PAD - cw - k * step + off;
    const h = hangs[k];
    if (force || h.x !== x) { h.el.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)'; h.x = x; }
  }
}

/* ============ physics loop ============ */
const G = 8000;
function loop(t) {
  raf = requestAnimationFrame(loop);
  if (!lastT) lastT = t;
  let dt = (t - lastT) / 1000; lastT = t;
  if (dt > 0.05) dt = 0.05;
  if (dt <= 0) return;

  if (tug) {
    const p = (t - tug.t0) / tug.dur;
    if (p >= 1) { off = 0; tug = null; }
    else off = tug.amp * Math.sin(Math.PI * p);
  } else if (glide) {
    const p = Math.min(1, (t - glide.t0) / glide.dur);
    const e = 1 - Math.pow(1 - p, 3);
    off = glide.from + (glide.to - glide.from) * e;
    if (p >= 1) glide = null;
  } else if (!dragging) {
    off += vel * dt;
    vel *= Math.exp(-2.4 * dt);
    if (off < 0) { off = 0; vel = -vel * 0.2; }
    if (off > offMax) { off = offMax; vel = -vel * 0.2; }
    if (Math.abs(vel) < 1.5) vel = 0;
  }

  if (settle && !dragging && !glide && !tug && Math.abs(vel) < 40) {
    const k = Math.max(0, Math.min(list.length - 1, Math.round(off / step)));
    const tgt = Math.min(offMax, k * step);
    if (Math.abs(tgt - off) > 0.5) glide = { t0: t, dur: 260, from: off, to: tgt };
    setSel(k, 'plain');
    settle = false;
  }

  const v = (off - prevOff) / dt;
  const a = (v - prevVel) / dt;
  prevOff = off; prevVel = v;
  const ac = Math.max(-70000, Math.min(70000, a * 1.7));

  let moving = Math.abs(vel) > 1 || tug || glide;
  for (let k = 0; k < hangs.length; k++) {
    const h = hangs[k];
    const idle = REDUCED ? 0 : Math.sin(t * 0.00085 + h.phase) * 0.0075;
    h.om += (-(G / h.L) * Math.sin(h.th) - (ac / h.L) * Math.cos(h.th) - h.damp * h.om) * dt;
    if (h.om > 7) h.om = 7; if (h.om < -7) h.om = -7;
    h.th += h.om * dt;
    if (h.th > 0.52) { h.th = 0.52; h.om *= -0.42; }
    if (h.th < -0.52) { h.th = -0.52; h.om *= -0.42; }
    if (Math.abs(h.om) < 0.004 && Math.abs(h.th) < 0.004 && Math.abs(ac) < 40) { h.om = 0; h.th = 0; }
    else moving = true;
    const rot = h.th + idle;
    if (Math.abs(rot - h.rot) > 0.0004) { h.swing.style.transform = 'rotate(' + rot.toFixed(4) + 'rad)'; h.rot = rot; }
  }
  layout(false);
  if (!moving && !inView) { cancelAnimationFrame(raf); raf = null; lastT = 0; }
}

function kick() { if (!raf) { lastT = 0; raf = requestAnimationFrame(loop); } }

window.am8 = {
  state: () => ({ off: +off.toFixed(1), offMax: +offMax.toFixed(1), sel, count: list.length,
    angles: hangs.slice(0, 8).map(h => +h.th.toFixed(3)), flipped: hangs.map(h => h.el.classList.contains('flip')) }),
  go: k => go(k), filter: s => setFilter(s)
};

/* ============ interaction ============ */
function setSel(k, mode) {
  if (k < 0 || k >= list.length) return;
  sel = k;
  for (let j = 0; j < hangs.length; j++) {
    const h = hangs[j], on = j === k;
    h.el.classList.toggle('on', on);
    if (!on) h.el.classList.remove('flip');
    else if (mode === 'flip') h.el.classList.add('flip');
    else if (mode === 'unflip') h.el.classList.remove('flip');
  }
  if (mode === 'flip' || mode === 'unflip') {
    hangs[k].om += (mode === 'flip' ? 1 : -0.9) * 1.6;
    kick();
  }
  paint();
}

function paint() {
  const p = list[sel]; if (!p) return;
  const cn = $('#cNow');
  cn.textContent = pad2(sel + 1);
  cn.classList.remove('tick'); void cn.offsetWidth; cn.classList.add('tick');
  $('#cAll').textContent = list.length;
  $('#dCat').textContent = p.catname;
  $('#dName').textContent = p.name;
  $('#dPrice').textContent = fmt(p.price);
  $('#dCol').textContent = 'اللون: ' + colourFor(p);
  $('#dGallery').textContent = 'صور القطعة (' + ((p.gallery && p.gallery.length) || 1) + ')';
  const fb = $('#dFav'); if (fb) { const on = favs.has(p.i); fb.textContent = on ? '♥ متعلّمة' : '♡ علّمها'; fb.classList.toggle('on', on); fb.setAttribute('aria-pressed', on); }
  const sz = sizesFor(p);
  if (sz.length && sizePick[p.i] == null) sizePick[p.i] = sz[Math.min(1, sz.length - 1)];
  $('#dSizes').innerHTML = sz.length ? sz.map(s =>
    '<button type="button" class="' + (sizePick[p.i] === s ? 'pick' : '') + '" data-size="' + s + '" aria-pressed="' + (sizePick[p.i] === s) + '">' + s + '</button>').join('')
    : '<span class="sizenote">المقاس يتأكد عند الطلب</span>';
  dbar.classList.remove('swap'); void dbar.offsetWidth; dbar.classList.add('swap');
}

function nearest() {
  return Math.max(0, Math.min(list.length - 1, Math.round(off / step)));
}

view.addEventListener('pointerdown', e => {
  if (e.button != null && e.button !== 0) return;
  dragging = true; moved = 0; lastX = e.clientX; downT = performance.now();
  downEl = e.target.closest('.hanger');
  downAdd = e.target.closest ? e.target.closest('[data-add]') : null;
  downSize = e.target.closest ? e.target.closest('[data-bksize]') : null;
  tug = null; glide = null; vel = 0;
  view.classList.add('grabbing');
  try { view.setPointerCapture(e.pointerId); } catch (err) {}
  kick();
});
view.addEventListener('pointermove', e => {
  if (!dragging) return;
  const dx = e.clientX - lastX; lastX = e.clientX;
  moved += Math.abs(dx);
  off += dx;
  if (off < 0) off *= 0.5;
  if (off > offMax) off = offMax + (off - offMax) * 0.5;
  if (moved > 3) kick();
});
function endDrag(e) {
  if (!dragging) return;
  dragging = false;
  view.classList.remove('grabbing');
  const quick = performance.now() - downT < 620;
  if (moved < 9 && quick) {
    if (downAdd) { addToCart(+downAdd.dataset.add); downAdd = null; return; }
    if (downSize) { sizePick[+downSize.dataset.i] = downSize.dataset.bksize;
      downSize.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('pick', b === downSize));
      paint(); downSize = null; return; }
    if (downEl) {
      const k = +downEl.dataset.k;
      const h = hangs[k];
      const open = h && h.el.classList.contains('on') && h.el.classList.contains('flip');
      setSel(k, open ? 'unflip' : 'flip');
      return;
    }
  }
  if (off < 0) { glide = { t0: performance.now(), dur: 320, from: off, to: 0 }; kick(); }
  if (off > offMax) { glide = { t0: performance.now(), dur: 320, from: off, to: offMax }; kick(); }
  settle = true;
  setSel(nearest(), 'plain');
  kick();
}
view.addEventListener('pointerup', endDrag);
view.addEventListener('pointercancel', endDrag);

view.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') { e.preventDefault(); go(sel - 1); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); go(sel + 1); }
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    const h = hangs[sel]; if (h) setSel(sel, h.el.classList.contains('flip') ? 'unflip' : 'flip');
  }
});

function go(k) {
  k = Math.max(0, Math.min(list.length - 1, k));
  glide = { t0: performance.now(), dur: 420, from: off, to: Math.min(offMax, k * step) };
  setSel(k, 'plain');
  kick();
}
$('#nextBtn').onclick = () => go(sel + 1);
$('#prevBtn').onclick = () => go(sel - 1);

/* ============ filters ============ */
let filter = 'all';
function renderFilters() {
  const all = [{ slug: 'all', label: 'الكل' }].concat(CATS.map(c => ({ slug: c.slug, label: c.label })))
    .concat([{ slug: 'fav', label: '♥ المعلّمة' + (favs.size ? ' · ' + favs.size : '') }]);
  $('#filters').innerHTML = all.map(c =>
    '<button role="tab" data-f="' + c.slug + '" class="' + (filter === c.slug ? 'on' : '') + '" aria-selected="' +
    (filter === c.slug) + '">' + c.label + '</button>').join('');
  $('#filters').querySelectorAll('button').forEach(b => b.onclick = () => setFilter(b.dataset.f));
}
function renderPriceLens() {
  root.querySelectorAll('#priceLens [data-price]').forEach(b => {
    const on = b.dataset.price === priceMode;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
  });
}
function applyList() {
  const pick = () => PRODUCTS.filter(p =>
    (filter === 'all' || (filter === 'fav' ? favs.has(p.i) : p.cat === filter)) && priceOK(p));
  list = pick();
  if (!list.length && priceMode !== 'all') {
    priceMode = 'all'; renderPriceLens(); list = pick();
    toast('مفيش قطع في شريحة السعر دي هنا — رجّعنا كل الأسعار');
  }
  if (!list.length) {
    filter = 'all'; list = PRODUCTS.slice();
    toast('علّم قطعة بـ♡ الأول عشان تظهر هنا');
  }
  renderFilters();
  build();
}
function setFilter(slug) { filter = slug; applyList(); }

/* ============ categories ============ */
function renderCats() {
  $('#catGrid').innerHTML = CATS.map(c => {
    const k = PRODUCTS.filter(p => p.cat === c.slug).length;
    return '<button class="cat" data-c="' + c.slug + '">' +
      '<img src="' + c.img + '" alt="' + esc(c.label) + '" decoding="async" loading="lazy">' +
      '<span class="arrow" aria-hidden="true">↖</span>' +
      '<span class="catmeta"><b>' + (c.slug === 'HOODIE' ? 'هوديز' : c.label) + '</b><small>' + (k === 1 ? 'قطعة واحدة' : k === 2 ? 'قطعتين' : k <= 10 ? k + ' قطع' : k + ' قطعة') + '</small></span></button>';
  }).join('');
  $('#catGrid').querySelectorAll('.cat').forEach(el => el.onclick = () => {
    setFilter(el.dataset.c);
    root.getElementById('rail').scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
  });
}

/* ============ cart ============ */
/* رقم واتساب المحل بصيغة دولية من غير + أو مسافات — مثال: 201012345678
   سيبه فاضي لحد ما صاحب المحل يأكد الرقم: الزر هينسخ الطلب بدل ما يبعت لرقم غلط */
const AM8_WHATSAPP = '201008130140';
const CART_KEY = 'am8-cart-v1';
let cart = [];
try {
  const savedCart = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
  if (Array.isArray(savedCart)) cart = savedCart.filter(c => c && PRODUCTS[c.i] && typeof c.size === 'string' && c.q > 0)
    .map(c => ({ i: c.i, size: c.size, q: Math.min(99, Math.floor(c.q)) }));
} catch (err) { cart = []; }
function saveCart() { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (err) {} }
function syncCartCount() {
  const n = cart.reduce((sum, c) => sum + c.q, 0);
  $('#cartN').textContent = n;
  const mb = $('#mbarN'); if (mb) mb.textContent = n;
}
const toastEl = $('#toast');
let toastT;
function toast(msg) {
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2300);
}
function addToCart(i, size) {
  const p = PRODUCTS[i]; if (!p) return;
  const sz = size || sizePick[i] || sizesFor(p)[0] || 'يتأكد عند الطلب';
  const hit = cart.find(c => c.i === i && c.size === sz);
  if (hit) hit.q++; else cart.push({ i, size: sz, q: 1 });
  renderCart(); syncCartCount(); openCart(true);
  $('#cartBtn').classList.add('pop'); setTimeout(() => $('#cartBtn').classList.remove('pop'), 380);
  toast('اتضافت للسلة: ' + p.name + ' · ' + sizeLabel(sz));
}
function renderCart() {
  const box = $('#cartItems');
  if (!cart.length) { box.innerHTML = '<div class="cempty">السلة فاضية · دوس على أي قطعة في الريل</div>'; }
  else {
    box.innerHTML = cart.map((c, n) => {
      const p = PRODUCTS[c.i];
      return '<div class="citem"><img src="' + p.img + '" alt=""><div class="cn">' + esc(p.name) +
        '<div style="font-size:11px;color:#a39b90;font-weight:500">' + sizeLabel(c.size) + ' · ' + c.q + '×</div></div>' +
        '<div class="cp">' + fmt(p.price * c.q) + '</div>' +
        '<button class="cx" data-rm="' + n + '" aria-label="شيل">×</button></div>';
    }).join('');
    box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => {
      cart.splice(+b.dataset.rm, 1); renderCart(); syncCartCount();
    });
  }
  $('#cartTotal').textContent = fmt(cart.reduce((s, c) => s + PRODUCTS[c.i].price * c.q, 0));
  saveCart();
}
function openCart(on) {
  $('#cartPanel').classList.toggle('on', on);
  $('#scrim').classList.toggle('on', on);
}
function orderText() {
  if (!cart.length) return '';
  const lines = cart.map(c => {
    const p = PRODUCTS[c.i];
    return '• ' + p.name + ' — ' + sizeLabel(c.size) + ' × ' + c.q + ' — ' + fmt(p.price * c.q) + ' ج.م';
  });
  const total = cart.reduce((sum, c) => sum + PRODUCTS[c.i].price * c.q, 0);
  return 'طلب جديد من موقع AM8:\n' + lines.join('\n') + '\nإجمالي المنتجات: ' + fmt(total) + ' ج.م\nسعر الشحن: يتأكد حسب العنوان\nالاسم:\nالعنوان:\nرقم الموبايل:';
}
async function copyOrderText() {
  const text = orderText();
  if (!text) { toast('السلة فاضية — ضيف قطعة الأول'); return false; }
  try { await navigator.clipboard.writeText(text); }
  catch (err) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }
  return true;
}
$('#copyOrder').onclick = async () => { if (await copyOrderText()) toast('اتنسخ الطلب — الصقه في أي مكان'); };
$('#waOrder').onclick = async () => {
  if (!cart.length) { toast('السلة فاضية — ضيف قطعة الأول'); return; }
  if (!AM8_WHATSAPP) {
    if (await copyOrderText()) toast('رقم واتساب المحل لسه ما اتحطش — نسختلك الطلب تبعته بنفسك');
    return;
  }
  open('https://wa.me/' + AM8_WHATSAPP + '?text=' + encodeURIComponent(orderText()), '_blank', 'noopener');
};
$('#mbarCart').onclick = () => openCart(true);
const mbarLinks = [...root.querySelectorAll('[data-mnav]')];
const mbarIO = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) mbarLinks.forEach(a => a.classList.toggle('on', a.dataset.mnav === e.target.id));
}), { rootMargin: '-35% 0px -55% 0px' });
['rail','fit','cats'].forEach(id => { const el = root.getElementById(id); if (el) mbarIO.observe(el); });
$('#cartBtn').onclick = () => openCart(true);
$('#cartClose').onclick = () => openCart(false);
$('#scrim').onclick = () => openCart(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape') openCart(false); });


/* ============ product gallery ============ */
let galleryProduct = null, galleryIndex = 0;
function paintGallery() {
  if (!galleryProduct) return;
  const imgs = galleryProduct.gallery && galleryProduct.gallery.length ? galleryProduct.gallery : [galleryProduct.img];
  galleryIndex = (galleryIndex + imgs.length) % imgs.length;
  const img = $('#galleryImg');
  img.parentElement.classList.remove('noimg');
  img.src = imgs[galleryIndex];
  img.alt = galleryProduct.name + ' — صورة ' + (galleryIndex + 1);
  $('#galleryTitle').textContent = galleryProduct.name;
  $('#gallerySub').textContent = galleryProduct.catname + ' · ' + fmt(galleryProduct.price) + ' ج.م · صور القطعة وتفاصيلها';
  $('#galleryCount').textContent = (galleryIndex + 1) + ' / ' + imgs.length;
  $('#galleryThumbs').innerHTML = imgs.map((src, n) =>
    '<button type="button" data-gthumb="' + n + '" class="' + (n === galleryIndex ? 'on' : '') + '" aria-label="اعرض الصورة ' + (n + 1) + '">' +
    '<img src="' + src + '" alt="" loading="lazy" decoding="async"></button>').join('');
  $('#galleryThumbs').querySelectorAll('[data-gthumb]').forEach(b => b.onclick = () => {
    galleryIndex = +b.dataset.gthumb; paintGallery();
  });
  const single = imgs.length < 2;
  $('#galleryPrev').style.display = single ? 'none' : '';
  $('#galleryNext').style.display = single ? 'none' : '';
}
function openGallery(p) {
  galleryProduct = p; galleryIndex = 0; paintGallery();
  $('#galleryModal').classList.add('on');
  document.body.style.overflow = 'hidden';
}
function closeGallery() {
  $('#galleryModal').classList.remove('on');
  document.body.style.overflow = '';
}
$('#dGallery').onclick = () => { const p = list[sel]; if (p) openGallery(p); };
$('#galleryClose').onclick = closeGallery;
$('#galleryPrev').onclick = () => { galleryIndex--; paintGallery(); };
$('#galleryNext').onclick = () => { galleryIndex++; paintGallery(); };
$('#galleryModal').addEventListener('click', e => { if (e.target === e.currentTarget) closeGallery(); });
document.addEventListener('keydown', e => {
  if (!$('#galleryModal').classList.contains('on')) return;
  if (e.key === 'Escape') closeGallery();
  if (e.key === 'ArrowLeft') { galleryIndex++; paintGallery(); }
  if (e.key === 'ArrowRight') { galleryIndex--; paintGallery(); }
});
let galleryTouchX = null;
$('#galleryModal').addEventListener('touchstart', e => { galleryTouchX = e.touches[0].clientX; }, { passive: true });
$('#galleryModal').addEventListener('touchend', e => {
  if (galleryTouchX == null) return;
  const dx = e.changedTouches[0].clientX - galleryTouchX;
  if (Math.abs(dx) > 45) { galleryIndex += dx < 0 ? 1 : -1; paintGallery(); }
  galleryTouchX = null;
}, { passive: true });

/* ============ misc wiring ============ */
$('#dAdd').onclick = () => { if (list[sel]) addToCart(list[sel].i); };
$('#dSizes').addEventListener('click', e => {
  const t = e.target.closest('[data-size]'); if (!t || !list[sel]) return;
  sizePick[list[sel].i] = t.dataset.size;
  paint();
});

addEventListener('scroll', () => {
  root.querySelector('header').classList.toggle('small', scrollY > 30);
}, { passive: true });

/* reveal */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: 0.12 });
root.querySelectorAll('.rev, #cats, #info').forEach(el => io.observe(el));
setTimeout(() => root.querySelectorAll('.rev, #cats, #info').forEach(el => el.classList.add('in')), 2500);

/* pause physics when the panel is off-screen */
const io2 = new IntersectionObserver(es => {
  inView = es[0].isIntersecting;
  if (inView) kick();
}, { threshold: 0.02 });
io2.observe(view);

/* resize */
let rz;
addEventListener('resize', () => {
  clearTimeout(rz);
  rz = setTimeout(() => {
    const oldMax = offMax;
    measure();
    if (off > offMax) off = offMax;
    layout(true);
  }, 120);
});

document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastT = 0; kick(); } });

/* ============ init ============ */
renderFilters();
renderCats();
list = PRODUCTS.slice();
build();
renderCart(); syncCartCount();

setTimeout(() => {
  if (!REDUCED && !dragging && !moved) {
    tug = { t0: performance.now(), dur: 1500, amp: Math.min(88, offMax || 88) };
    kick();
  }
}, 700);

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => { measure(); layout(true); });
}

/* broken images */
const miss = im => im.parentElement.classList.add('noimg');
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') miss(e.target); }, true);
root.querySelectorAll('img').forEach(im => { if (im.complete && !im.naturalWidth) miss(im); });
/* ===== try-on outfit builder (all 26 pieces) ===== */
const TRYON = {
  9:  { file: 'https://owlvvl.github.io/am8/assets/tryon/p00.webp', type: 'bottom', z: 2 },
  10: { file: 'https://owlvvl.github.io/am8/assets/tryon/p02.webp', type: 'bottom', z: 2 },
  11: { file: 'https://owlvvl.github.io/am8/assets/tryon/p03.webp', type: 'bottom', z: 2 },
  14: { file: 'https://owlvvl.github.io/am8/assets/tryon/p04.webp', type: 'bottom', z: 2 },
  12: { file: 'https://owlvvl.github.io/am8/assets/tryon/p07.webp', type: 'bottom', z: 2 },
  16: { file: 'https://owlvvl.github.io/am8/assets/tryon/p08.webp', type: 'bottom', z: 2 },
  13: { file: 'https://owlvvl.github.io/am8/assets/tryon/p13.webp', type: 'bottom', z: 2 },
  18: { file: 'https://owlvvl.github.io/am8/assets/tryon/p05.webp', type: 'top',    z: 3 },
  19: { file: 'https://owlvvl.github.io/am8/assets/tryon/p19.webp', type: 'top',    z: 3 },
  6:  { file: 'https://owlvvl.github.io/am8/assets/tryon/p01.webp', type: 'top',    z: 3 },
  8:  { file: 'https://owlvvl.github.io/am8/assets/tryon/p23.webp', type: 'top',    z: 3 },
  4:  { file: 'https://owlvvl.github.io/am8/assets/tryon/p22.webp', type: 'jacket', z: 4 },
  3:  { file: 'https://owlvvl.github.io/am8/assets/tryon/p21.webp', type: 'jacket', z: 4 },
  5:  { file: 'https://owlvvl.github.io/am8/assets/tryon/p24.webp', type: 'jacket', z: 4 },
  24: { file: 'https://owlvvl.github.io/am8/assets/tryon/p12.webp', type: 'shoes',  z: 1 },
  0:  { file: 'https://owlvvl.github.io/am8/assets/tryon/p15.webp', type: 'jacket', z: 4 },
  1:  { file: 'https://owlvvl.github.io/am8/assets/tryon/p17.webp', type: 'jacket', z: 4 },
  2:  { file: 'https://owlvvl.github.io/am8/assets/tryon/p18.webp', type: 'jacket', z: 4 },
  7:  { file: 'https://owlvvl.github.io/am8/assets/tryon/p20.webp', type: 'top',    z: 3 },
  25: { file: 'https://owlvvl.github.io/am8/assets/tryon/p14.webp', type: 'top',    z: 3 },
  15: { file: 'https://owlvvl.github.io/am8/assets/tryon/p06.webp', type: 'bottom', z: 2 },
  17: { file: 'https://owlvvl.github.io/am8/assets/tryon/p09.webp', type: 'bottom', z: 2 },
  22: { file: 'https://owlvvl.github.io/am8/assets/tryon/p10.webp', type: 'shoes',  z: 1 },
  23: { file: 'https://owlvvl.github.io/am8/assets/tryon/p11.webp', type: 'shoes',  z: 1 },
  20: { file: 'https://owlvvl.github.io/am8/assets/tryon/p16.webp', type: 'suit',   z: 3 },
  21: { file: 'https://owlvvl.github.io/am8/assets/tryon/p25.webp', type: 'suit',   z: 3 }
};
const TRY_TABS = [
  { type: 'bottom', label: 'بناطيل وشروالات' },
  { type: 'top',    label: 'قمصان وهوديز' },
  { type: 'jacket', label: 'جواكت' },
  { type: 'shoes',  label: 'كوتشيات' },
  { type: 'suit',   label: 'سوت كامل' }
].filter(t => Object.values(TRYON).some(x => x.type === t.type));
let tryTab = TRY_TABS[0].type;
const worn = { bottom: 9, top: 18, jacket: 4, shoes: 24, suit: null };
const READY_OUTFITS = [
  { id: 'outing', name: 'خروجة', note: 'وايد ليج + قطيفة + جلد', pieces: { bottom: 16, top: 19, jacket: 4, shoes: 24 } },
  { id: 'uni', name: 'جامعة', note: 'شروال + هودي خفيف', pieces: { bottom: 9, top: 6, jacket: null, shoes: 24 } },
  { id: 'winter', name: 'شتا تقيل', note: 'هودي + بافر منفوخ', pieces: { bottom: 10, top: 8, jacket: 3, shoes: 24 } }
];
let activeOutfit = null;
const layerEls = {};
function ensureLayer(i) {
  if (layerEls[i]) return layerEls[i];
  const im = new Image();
  im.loading = 'lazy'; im.decoding = 'async'; im.src = TRYON[i].file; im.alt = ''; im.className = 'layer'; im.style.zIndex = TRYON[i].z;
  im.width = 1024; im.height = 1536;
  $('#modelBox').append(im);
  layerEls[i] = im;
  return im;
}
function layerSrc(i) {
  /* قطعة علوية تحت الجاكيت الجبردين الأسود p24: نسخة مقصوصة على قد الجاكيت عشان حوافها ما تبانش من جنابه */
  if (TRYON[i].type === 'top' && worn.jacket === 5) return TRYON[i].file.replace('.webp', '-under-p24.webp');
  return TRYON[i].file;
}
function syncLayers() {
  wornIdx().forEach(i => ensureLayer(i));
  Object.keys(layerEls).forEach(k => {
    const i = +k, el = layerEls[i], src = layerSrc(i);
    if (el.getAttribute('src') !== src) el.src = src;
    el.classList.toggle('on', worn[TRYON[i].type] === i);
  });
}
function wornIdx() { return Object.values(worn).filter(i => i != null); }
function renderTryon() {
  $('#readyOutfits').innerHTML = READY_OUTFITS.map(o => {
    const total = Object.values(o.pieces).filter(i => i != null).reduce((sum, i) => sum + PRODUCTS[i].price, 0);
    return '<button type="button" data-outfit="' + o.id + '" class="' + (activeOutfit === o.id ? 'on' : '') +
      '" aria-pressed="' + (activeOutfit === o.id) + '"><b>' + o.name + '</b><small>' + o.note +
      '</small><span class="rprice">' + fmt(total) + ' ج.م</span></button>';
  }).join('');
  $('#readyOutfits').querySelectorAll('[data-outfit]').forEach(b => b.onclick = () => applyOutfit(b.dataset.outfit));
  $('#tryTabs').innerHTML = TRY_TABS.map(t =>
    '<button type="button" role="tab" data-trytab="' + t.type + '" class="' + (tryTab === t.type ? 'on' : '') +
    '" aria-selected="' + (tryTab === t.type) + '">' + t.label + '</button>').join('');
  $('#tryTabs').querySelectorAll('[data-trytab]').forEach(b => b.onclick = () => { tryTab = b.dataset.trytab; renderTryon(); });
  const pieces = Object.keys(TRYON).map(Number).filter(i => TRYON[i].type === tryTab);
  $('#tryPieces').innerHTML = pieces.map(i => {
    const p = PRODUCTS[i], on = worn[TRYON[i].type] === i;
    return '<button type="button" class="trypiece' + (on ? ' on' : '') + '" data-try="' + i + '" aria-pressed="' + on + '">' +
      '<img src="' + p.img + '" alt="' + esc(p.name) + '" loading="lazy"><b>' + esc(p.name) + '</b>' +
      '<small>' + fmt(p.price) + ' ج.م</small><span class="wear">' + (on ? 'ملبوسة · دوس تقلعها' : 'دوس تلبّسها') + '</span></button>';
  }).join('');
  $('#tryPieces').querySelectorAll('[data-try]').forEach(b => b.onclick = () => toggleWear(+b.dataset.try));
  const listW = wornIdx().sort((a, b) => TRYON[a].z - TRYON[b].z);
  $('#wornList').innerHTML = listW.length ? listW.map(i => {
    const p = PRODUCTS[i], sz = sizesFor(p);
    if (sz.length && sizePick[p.i] == null) sizePick[p.i] = sz[Math.min(1, sz.length - 1)];
    return '<div class="wornrow"><img class="wornthumb" src="' + p.img + '" alt="" loading="lazy">' +
      '<div class="wornmain"><b title="' + esc(p.name) + '">' + esc(p.name) + '</b>' +
      '<span class="fitsizes">' + (sz.length ? sz.map(x =>
        '<button type="button" data-wornsize="' + x + '" data-i="' + p.i + '" class="' + (sizePick[p.i] === x ? 'pick' : '') +
        '" aria-pressed="' + (sizePick[p.i] === x) + '" aria-label="مقاس ' + x + '">' + x + '</button>').join('')
        : '<span class="sizenote">المقاس يتأكد عند الطلب</span>') + '</span></div>' +
      '<div class="wornside"><span class="wp">' + fmt(p.price) + ' <small>ج.م</small></span>' +
      '<button type="button" class="wornrm" data-wornrm="' + p.i + '" aria-label="اقلع ' + esc(p.name) + '">×</button></div></div>';
  }).join('') : '<div class="wornempty">الموديل من غير قطع — اختار قطعة تلبّسها له</div>';
  $('#wornList').querySelectorAll('[data-wornsize]').forEach(b => b.onclick = () => {
    sizePick[+b.dataset.i] = b.dataset.wornsize; renderTryon(); paint();
  });
  $('#wornList').querySelectorAll('[data-wornrm]').forEach(b => b.onclick = () => toggleWear(+b.dataset.wornrm));
  $('#fitCount').textContent = listW.length ? listW.length + ' قطع مختارة' : 'لسه ما اخترتش قطع';
  $('#fitSummary').classList.toggle('is-empty', !listW.length);
  $('#fitSum').innerHTML = fmt(listW.reduce((sum, i) => sum + PRODUCTS[i].price, 0)) + ' <small>ج.م</small>';
}
function toggleWear(i) {
  const type = TRYON[i].type;
  worn[type] = worn[type] === i ? null : i;
  /* السوت طقم كامل: يلبس لوحده، وأي قطعة علوية/سفلية/جاكيت تقلعه */
  if (type === 'suit' && worn.suit != null) { worn.bottom = null; worn.top = null; worn.jacket = null; }
  if (type !== 'suit' && type !== 'shoes' && worn[type] != null) worn.suit = null;
  activeOutfit = null;
  syncLayers();
  renderTryon();
}
function applyOutfit(id) {
  const o = READY_OUTFITS.find(x => x.id === id); if (!o) return;
  Object.keys(worn).forEach(t => { worn[t] = o.pieces[t] != null ? o.pieces[t] : null; });
  activeOutfit = id;
  syncLayers();
  renderTryon();
  const total = wornIdx().reduce((sum, i) => sum + PRODUCTS[i].price, 0);
  toast('طقم «' + o.name + '» جاهز — ' + fmt(total) + ' ج.م');
  if (innerWidth <= 800) $('#modelBox').scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
}
syncLayers();
renderTryon();
$('#stripAll').onclick = () => {
  Object.keys(worn).forEach(t => { worn[t] = null; });
  activeOutfit = null;
  syncLayers();
  renderTryon();
};
$('#shuffle').onclick = () => {
  TRY_TABS.forEach(t => {
    const opts = Object.keys(TRYON).map(Number).filter(i => TRYON[i].type === t.type);
    worn[t.type] = Math.random() < 0.8 ? opts[Math.floor(Math.random() * opts.length)] : null;
  });
  if (worn.suit != null && Math.random() < 0.5) { worn.bottom = null; worn.top = null; worn.jacket = null; }
  else worn.suit = null;
  if (!wornIdx().length) worn.bottom = 9;
  activeOutfit = null;
  syncLayers();
  renderTryon();
};
$('#fitAdd').onclick = () => {
  const listW = wornIdx();
  if (!listW.length) { toast('لبّس الموديل قطعة الأول'); return; }
  let unknown = false;
  listW.forEach(i => { if (!sizesFor(PRODUCTS[i]).length) unknown = true; addToCart(i); });
  toast(unknown ? 'الطقم في السلة — مقاس قطعة هيتأكد عند الطلب' : 'الطقم كله في السلة بالمقاسات المختارة');
};


/* ===== شارك طقمك: صورة الموديل بالطقم المختار ===== */
function loadImg(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
}
let shareDataPromise = null;
function loadShareData() {
  if (window.AM8_SHARE_DATA) return Promise.resolve(window.AM8_SHARE_DATA);
  if (!shareDataPromise) shareDataPromise = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'https://owlvvl.github.io/am8/assets/share-data.js';
    sc.onload = () => res(window.AM8_SHARE_DATA);
    sc.onerror = rej;
    document.head.append(sc);
  });
  return shareDataPromise;
}
const shareKey = src => src.split('/').pop().replace('.webp', '');
async function outfitImageBlob() {
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#0c0b0a'; ctx.fillRect(0, 0, W, H);
  const SD = await loadShareData();
  const base = await loadImg(SD.base);
  const layers = wornIdx().sort((a, b) => TRYON[a].z - TRYON[b].z);
  const imgs = [];
  for (const i of layers) imgs.push({ i, im: await loadImg(SD[shareKey(layerSrc(i))]) });
  /* الموديل في الجزء العلوي، والبيانات تحت */
  const boxH = 1020, scale = Math.min(W / base.width, boxH / base.height);
  const dw = base.width * scale, dh = base.height * scale, dx = (W - dw) / 2, dy = 0;
  ctx.fillStyle = '#d9d9d9'; ctx.fillRect(dx, dy, dw, dh);
  ctx.drawImage(base, dx, dy, dw, dh);
  for (const { im } of imgs) ctx.drawImage(im, dx, dy, dw, dh);
  try { const logo = await loadImg(SD.logo); ctx.drawImage(logo, W - 210, 28, 180, 180 * logo.height / logo.width); } catch (err) {}
  ctx.fillStyle = '#FF5800'; ctx.fillRect(0, boxH, W, 6);
  ctx.direction = 'rtl'; ctx.textAlign = 'right';
  ctx.fillStyle = '#f6f2ea'; ctx.font = '900 54px Alexandria, sans-serif';
  const title = activeOutfit ? 'طقم «' + READY_OUTFITS.find(o => o.id === activeOutfit).name + '» من AM8' : 'طقمي من AM8';
  ctx.fillText(title, W - 48, boxH + 78);
  ctx.font = '500 31px "IBM Plex Sans Arabic", sans-serif'; ctx.fillStyle = '#cfc3b0';
  const names = layers.map(i => PRODUCTS[i].name).join(' + ');
  const words = names.split(' '); const lines = [''];
  for (const wd of words) {
    const trial = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + wd : wd;
    if (ctx.measureText(trial).width > W - 96 && lines.length < 2) lines.push(wd);
    else lines[lines.length - 1] = trial;
  }
  lines.forEach((ln, n) => ctx.fillText(ln, W - 48, boxH + 138 + n * 42));
  const total = layers.reduce((sum, i) => sum + PRODUCTS[i].price, 0);
  ctx.fillStyle = '#FF5800'; ctx.font = '900 48px Alexandria, sans-serif';
  ctx.fillText(fmt(total) + ' ج.م', W - 48, boxH + 138 + lines.length * 42 + 58);
  ctx.fillStyle = '#a39b90'; ctx.font = '500 27px "IBM Plex Sans Arabic", sans-serif';
  ctx.textAlign = 'left'; ctx.fillText('magdikabeel.github.io/am8', 48, H - 26);
  return new Promise(res => cv.toBlob(res, 'image/jpeg', 0.88));
}
$('#shareFit').onclick = async () => {
  if (!wornIdx().length) { toast('لبّس الموديل قطعة الأول'); return; }
  toast('بنجهز صورة طقمك…');
  try {
    const blob = await outfitImageBlob();
    const file = new File([blob], 'am8-outfit.jpg', { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'طقمي من AM8', text: 'إيه رأيك في الطقم ده من AM8؟' });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'am8-outfit.jpg'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('اتنزلت صورة طقمك — ابعتها لصاحبك');
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    toast('معرفناش نعمل الصورة، جرب تاني');
  }
};

/* ===== اعرف مقاسك ===== */
let sizePref = 'fit';
function recommendSize(height, weight, pref) {
  const row = SIZE_TABLE.byWeight.find(r => weight >= r[0] && weight <= r[1]);
  if (!row) return null;
  let idx = SIZE_TABLE.order.indexOf(row[2]);
  const bump = (height >= SIZE_TABLE.tallFrom || pref === 'loose') ? SIZE_TABLE.maxBump : 0;
  idx = Math.min(SIZE_TABLE.order.length - 1, idx + bump);
  return SIZE_TABLE.order[idx];
}
function recommendWaist(waist) {
  if (waist == null || isNaN(waist)) return null;
  return String(Math.ceil(waist / 2) * 2);
}
function applyRecommendation(rec, waistRec) {
  PRODUCTS.forEach(p => {
    const sz = sizesFor(p);
    if (!sz.length || isShoe(p)) return;
    const numeric = sz.every(x => /^\d+$/.test(x));
    const want = numeric ? waistRec : rec;
    if (want && sz.includes(want)) sizePick[p.i] = want;
  });
  paint(); renderTryon();
}
let sizeContext = 'rail';
function openSizeFinder(on) {
  if (on) { // clear any stale result from a previous product/context
    $('#sizeResult').classList.remove('on'); $('#sizeResult').innerHTML = '';
    ['#errHeight','#errWeight','#errWaist'].forEach(id => $(id).textContent = '');
  }
  $('#sizeModal').classList.toggle('on', on);
}
root.querySelectorAll('[data-sizefinder]').forEach(b => b.onclick = () => { sizeContext = b.dataset.sizefinder || 'rail'; openSizeFinder(true); });
$('#sizeClose').onclick = () => openSizeFinder(false);
$('#sizeModal').addEventListener('click', e => { if (e.target === $('#sizeModal')) openSizeFinder(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') openSizeFinder(false); });
$('#fitPref').querySelectorAll('[data-pref]').forEach(b => b.onclick = () => {
  sizePref = b.dataset.pref;
  $('#fitPref').querySelectorAll('[data-pref]').forEach(x => {
    x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b);
  });
});
try {
  const saved = JSON.parse(localStorage.getItem('am8-size') || 'null');
  if (saved) {
    if (saved.height) $('#szHeight').value = saved.height;
    if (saved.weight) $('#szWeight').value = saved.weight;
    if (saved.waist) $('#szWaist').value = saved.waist;
    if (saved.pref) root.querySelector('[data-pref="' + saved.pref + '"]').click();
  }
} catch (err) {}
$('#sizeClear').onclick = () => {
  try { localStorage.removeItem('am8-size'); } catch (err) {}
  $('#szHeight').value = ''; $('#szWeight').value = ''; $('#szWaist').value = '';
  $('#sizeResult').classList.remove('on'); $('#sizeResult').innerHTML = '';
  toast('اتمسحت بياناتك من الجهاز');
};
$('#sizeGo').onclick = () => {
  const h = parseFloat($('#szHeight').value), w = parseFloat($('#szWeight').value);
  const waistRaw = $('#szWaist').value.trim(), waist = waistRaw === '' ? null : parseFloat(waistRaw);
  let ok = true;
  $('#errHeight').textContent = (isNaN(h) || h < 150 || h > 205) ? (ok = false, 'اكتب طول من 150 لـ205 سم') : '';
  $('#errWeight').textContent = (isNaN(w) || w < 45 || w > 120) ? (ok = false, 'اكتب وزن من 45 لـ120 كجم') : '';
  $('#errWaist').textContent = (waist != null && (isNaN(waist) || waist < 20 || waist > 60)) ? (ok = false, 'اكتب مقاس وسط صحيح أو سيبه فاضي') : '';
  if (!ok) return;
  const rec = recommendSize(h, w, sizePref);
  const waistRec = recommendWaist(waist);
  applyRecommendation(rec, waistRec);
  try { localStorage.setItem('am8-size', JSON.stringify({ height: h, weight: w, waist: waistRaw, pref: sizePref })); } catch (err) {}
  const cur = sizeContext === 'rail' ? list[sel] : null;
  let extra = '';
  if (cur) {
    const sz = sizesFor(cur);
    if (!sz.length) extra = 'قطعة «' + cur.name + '»: المقاس يتأكد عند الطلب.';
    else if (isShoe(cur)) extra = 'الكوتشيات مالهاش ترشيح بالطول والوزن.';
    else if (sz.every(x => /^\d+$/.test(x))) extra = waistRec
      ? (sz.includes(waistRec) ? 'مقاس البنطلون المقترح: ' + waistRec + ' واتحدد لك في قطعة «' + cur.name + '».' : 'مقاسك المقترح مش متاح في قطعة «' + cur.name + '».')
      : 'للبنطلون ده اكتب مقاس وسطك عشان نرشّحلك.';
    else extra = sz.includes(rec) ? 'واتحدد لك في قطعة «' + cur.name + '».' : 'مقاسك المقترح مش متاح في قطعة «' + cur.name + '».';
  }
  const box = $('#sizeResult');
  box.innerHTML = 'مقاسك المقترح: <b>' + rec + '</b>' +
    (waistRec ? '<br>مقاس البنطلون المقترح: <b>' + waistRec + '</b>' : '') +
    (extra ? '<br>' + extra : '') +
    '<br><small>ترشيح تقريبي، راجع جدول المقاسات قبل الطلب</small>';
  box.classList.add('on');
};
/* parallax + scroll tapes */
if (!REDUCED) {
  addEventListener('pointermove', e => {
    $('#pile').style.setProperty('--mx', (e.clientX / innerWidth - .5).toFixed(3));
    $('#pile').style.setProperty('--my', (e.clientY / innerHeight - .5).toFixed(3));
  }, { passive: true });
}
const tapes = root.querySelectorAll('.tape span');
tapes.forEach((t, n) => t.textContent = (n ? 'شتا ٢٠٢٧ ✦ خامات تقيلة ✦ وايد ليج ✦ ' : 'AM8 ✦ دروب جديد ✦ جواكت ✦ هوديز ✦ ').repeat(6));
const slide = () => tapes.forEach((t, n) => t.style.transform = 'translateX(' + (n ? -900 + scrollY * .35 : -200 - scrollY * .35) + 'px)');
if (!REDUCED) addEventListener('scroll', slide, { passive: true });
slide();
/* fly to cart */
const baseAdd = addToCart;
addToCart = function (i, size) {
  baseAdd(i, size);
  if (REDUCED) return;
  const im = new Image(); im.src = PRODUCTS[i].img; im.className = 'fly'; im.alt = '';
  im.onerror = () => im.remove();
  root.append(im);
  const to = $('#cartBtn').getBoundingClientRect();
  im.animate([{ left: innerWidth / 2 - 40 + 'px', top: innerHeight / 2 + 'px' },
    { left: to.left + 'px', top: to.top + 'px', transform: 'scale(.15) rotate(20deg)' }],
    { duration: 700, easing: 'cubic-bezier(.5,-.2,.3,1)', fill: 'forwards' }).onfinish = () => im.remove();
};


/* ===== الخروجة على قدّك: mood tickets + budget composer + price lens + favourites ===== */
const MOODS = {
  coffee:  { name: 'قهوة بعد الشغل', pieces: { bottom: 15, top: 18, jacket: 5, shoes: 23, suit: null } },
  lecture: { name: 'محاضرة بدري',    pieces: { bottom: 11, top: 7,  jacket: null, shoes: 22, suit: null } },
  night:   { name: 'سهرة',           pieces: { bottom: null, top: null, jacket: null, shoes: 22, suit: 20 } },
  errand:  { name: 'مشوار خفيف',     pieces: { bottom: 12, top: 25, jacket: null, shoes: 24, suit: null } }
};
function wearPieces(pieces, label) {
  Object.keys(worn).forEach(t => { worn[t] = pieces[t] != null ? pieces[t] : null; });
  activeOutfit = null;
  syncLayers(); renderTryon();
  const total = wornIdx().reduce((s, i) => s + PRODUCTS[i].price, 0);
  toast(label + ' — الطقم ' + fmt(total) + ' ج.م');
  $('#fit').scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
}
root.querySelectorAll('[data-mood]').forEach(b => b.onclick = () => {
  const m = MOODS[b.dataset.mood]; if (m) wearPieces(m.pieces, 'طقم «' + m.name + '» على الموديل');
});

let budget = 0; const budgetTurn = {};
function budgetCandidates(cap) {
  const by = t => Object.keys(TRYON).map(Number).filter(i => TRYON[i].type === t);
  const out = [];
  const add = pieces => {
    const idx = Object.values(pieces).filter(i => i != null);
    const total = idx.reduce((s, i) => s + PRODUCTS[i].price, 0);
    if (total <= cap) out.push({ pieces, total, n: idx.length });
  };
  by('bottom').forEach(b => by('top').forEach(t => {
    add({ bottom: b, top: t, jacket: null, shoes: null, suit: null });
    by('shoes').forEach(s => add({ bottom: b, top: t, jacket: null, shoes: s, suit: null }));
    by('jacket').forEach(j => {
      add({ bottom: b, top: t, jacket: j, shoes: null, suit: null });
      by('shoes').forEach(s => add({ bottom: b, top: t, jacket: j, shoes: s, suit: null }));
    });
  }));
  by('suit').forEach(su => { add({ bottom: null, top: null, jacket: null, shoes: null, suit: su });
    by('shoes').forEach(s => add({ bottom: null, top: null, jacket: null, shoes: s, suit: su })); });
  /* أكتر قطع الأول، وبعدين الأقرب للميزانية */
  return out.sort((a, b) => b.n - a.n || b.total - a.total).slice(0, 14);
}
function updateBudgetMeter() {
  const box = $('#budgetMeter'); if (!box) return;
  if (!budget) { box.hidden = true; return; }
  const total = wornIdx().reduce((s, i) => s + PRODUCTS[i].price, 0);
  box.hidden = false;
  $('#bmFill').style.width = Math.min(100, Math.round(total / budget * 100)) + '%';
  box.classList.toggle('over', total > budget);
  $('#bmText').textContent = total <= budget
    ? 'جوّه ميزانية ' + fmt(budget) + ' · فاضل ' + fmt(budget - total) + ' ج.م'
    : 'عدّيت ميزانية ' + fmt(budget) + ' بـ' + fmt(total - budget) + ' ج.م';
}
const baseRenderTryon = renderTryon;
renderTryon = function () { baseRenderTryon(); updateBudgetMeter(); };
root.querySelectorAll('#budgetChips [data-budget]').forEach(b => b.onclick = () => {
  budget = +b.dataset.budget;
  root.querySelectorAll('#budgetChips [data-budget]').forEach(x => {
    const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on);
  });
  const cands = budgetCandidates(budget);
  if (!cands.length) { toast('الميزانية دي ما تركّبش طقم كامل'); return; }
  const turn = (budgetTurn[budget] = ((budgetTurn[budget] || 0) + 1) % cands.length);
  wearPieces(cands[turn].pieces, 'طقم جوّه ' + fmt(budget) + ' · فاضل ' + fmt(budget - cands[turn].total) + ' ج.م');
});
updateBudgetMeter();

root.querySelectorAll('#priceLens [data-price]').forEach(b => b.onclick = () => {
  priceMode = b.dataset.price; renderPriceLens(); applyList();
  if (list.length) toast(list.length + (list.length === 1 ? ' قطعة' : ' قطع') + ' في الشريحة دي');
});
renderPriceLens();
const favBtn = $('#dFav');
if (favBtn) favBtn.onclick = () => {
  const p = list[sel]; if (!p) return;
  if (favs.has(p.i)) { favs.delete(p.i); toast('شيلنا «' + p.name + '» من المعلّمة'); }
  else { favs.add(p.i); toast('علّمنا «' + p.name + '» ♥ تلاقيها في فلتر المعلّمة'); }
  saveFavs(); paint();
  if (filter === 'fav') applyList(); else renderFilters();
};

// in-page anchors inside shadow DOM
root.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href^="#"]');if(!a)return;const t=root.querySelector(a.getAttribute('href'));if(t){e.preventDefault();t.scrollIntoView({behavior:'smooth',block:'start'});}});

})(window.__am8Root);
