#!/usr/bin/env python3
"""One matte per product, written to assets/cut/<thumb>.webp.

The styling board on the page loads these. The page never cuts a photo itself, so a product
added through the shop's own sync gets its matte on the next run with no code change.

Source choice per product: the shop's own thumbnail first; if that matte carries skin near the
top (a worn shot, or a model's hands at the waist) the next gallery image is tried and the
cleaner matte wins. Nothing here is hand-tuned per product.
"""
import io
import json
import os
import sys
import urllib.request

import numpy as np
from PIL import Image
from rembg import new_session, remove

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
OUT = os.path.join('assets', 'cut')

ASPECT = {'jacket': (0.45, 1.20), 'top': (0.50, 1.30), 'bottom': (0.28, 0.95),
          'shoes': (1.15, 3.10), 'suit': (0.40, 1.30)}
ZONE = {'JACKET': 'jacket', 'HOODIE': 'top', 'Shirts': 'top', 'HOME': 'top',
        'SWEAT----PANTS': 'bottom', 'PANTS': 'bottom', 'shoes': 'shoes', 'SUIT': 'suit'}


def products():
    src = open('am8.js', encoding='utf-8').read()
    line = [l for l in src.split('\n') if l.startswith('const PRODUCTS')][0]
    return json.loads(line[line.index('['):line.rindex(']') + 1])


def load(ref):
    if ref.startswith('http'):
        with urllib.request.urlopen(ref, timeout=60) as r:
            return Image.open(io.BytesIO(r.read())).convert('RGBA')
    if not os.path.exists(ref):
        return None
    return Image.open(ref).convert('RGBA')


def band_skin(img, frac=0.35):
    a = np.array(img)
    al = a[..., 3]
    bb = img.getbbox()
    if not bb:
        return 1.0
    x0, y0, x1, y1 = bb
    m = np.zeros(al.shape, bool)
    m[y0:y0 + int(frac * (y1 - y0)), x0:x1] = True
    m &= al > 128
    px = a[..., :3][m].astype(np.int16)
    if not len(px):
        return 0.0
    r, g, b = px[:, 0], px[:, 1], px[:, 2]
    return float(((r > 105) & (r - b > 22) & (r - g > 8) & (r > g)).mean())


def gates(img, zone):
    a = np.array(img)
    al = a[..., 3]
    m = al > 128
    if m.sum() < 0.004 * m.size:
        return None
    ys, xs = np.where(m)
    bw, bh = int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)
    sub = m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    edge = np.concatenate([sub[0], sub[-1], sub[:, 0], sub[:, -1]])
    ar, fill, bord = bw / bh, float(sub.mean()), float(edge.mean())
    lo, hi = ASPECT.get(zone, (0.25, 3.5))
    ok = bord < 0.55 and 0.28 <= fill <= 0.94 and lo <= ar <= hi
    return {'ok': ok, 'ar': round(ar, 2), 'fill': round(fill, 2), 'skin': round(band_skin(img), 3)}


def matte(im, sess):
    out = remove(im, session=sess, post_process_mask=True)
    bb = out.getbbox()
    if not bb:
        return None
    out = out.crop(bb)
    if out.height > 420:
        out = out.resize((max(1, int(out.width * 420 / out.height)), 420))
    return out


def _skinish(a):
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    return (r > 95) & (r - b > 25) & (r - g > 12) & (r > g)


def shoe_clean(img):
    """A shoe photo is a shoe worn by a model: cut the leg off. Keep the shoe, drop anything
    skin-coloured in the upper half, and start below the ankle."""
    a = np.array(img).copy()
    m = a[..., 3] > 128
    if not m.any():
        return img
    ys, xs = np.where(m)
    y0, y1 = ys.min(), ys.max() + 1
    sub = m[y0:y1, xs.min():xs.max() + 1]
    widths = sub.sum(1)
    mx = widths.max()
    idx = np.where(widths >= 0.62 * mx)[0]
    if len(idx) and y0 + int(idx[0]) > y0:
        a[y0:y0 + int(idx[0]), :, 3] = 0
    m = a[..., 3] > 128
    ys, _ = np.where(m)
    y0, y1 = ys.min(), ys.max() + 1
    upper = np.zeros_like(m)
    upper[y0:y0 + int(0.55 * (y1 - y0)), :] = True
    a[..., 3] = np.where(upper & m & _skinish(a), 0, a[..., 3])
    im = Image.fromarray(a)
    bb = im.getbbox()
    return im.crop(bb) if bb else im


def main():
    os.makedirs(OUT, exist_ok=True)
    sess = new_session('u2net')
    todo = products()
    made = skipped = failed = 0
    for p in todo:
        name = os.path.splitext(os.path.basename(p['img']))[0] + '.webp'
        dest = os.path.join(OUT, name)
        if os.path.exists(dest) and not os.environ.get('AM8_CUT_FORCE'):
            skipped += 1
            continue
        zone = ZONE.get(p.get('cat'), 'top')
        cands = [p['img']] + [g for g in (p.get('gallery') or [])[1:3] if g != p['img']]
        best = None
        for ref in cands:
            try:
                im = load(ref)
            except Exception as exc:
                print('  load failed', ref, exc)
                continue
            if im is None:
                continue
            try:
                m = matte(im, sess)
            except Exception as exc:
                print('  matte failed', ref, exc)
                continue
            if not m:
                continue
            g = gates(m, zone)
            if not g:
                continue
            score = (0 if g['skin'] < 0.30 else 1, g['skin'], abs(g['fill'] - 0.7))
            if best is None or score < best[0]:
                best = (score, m, ref, g)
            if g['ok'] and g['skin'] < 0.10:
                break
        if not best:
            print('  NO CUT', p['i'], p['name'], '- keeping whatever is there')
            failed += 1
            continue
        out = shoe_clean(best[1]) if zone == 'shoes' else best[1]
        if out.height > 420:
            out = out.resize((max(1, int(out.width * 420 / out.height)), 420))
        out.save(dest, 'WEBP', quality=82, method=6)
        print('  cut', p['i'], name, 'from', os.path.basename(best[2]), best[3])
        made += 1
    print(f'cut: {made} written, {skipped} already present, {failed} with no usable source')
    return 0


if __name__ == '__main__':
    sys.exit(main())
