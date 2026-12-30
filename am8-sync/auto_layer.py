"""Auto try-on layer from a protocol photo: single garment, front, plain light background.
Usage: auto_layer.py photo.jpg type out.webp  (type: top|jacket|bottom|shoes|suit)
No ML: corner-colour flood removal, speck + enclosed-background cleanup, then the
garment is conformed to the body region the hand-made layers occupy.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from collections import deque

CANVAS = (1024, 1536)

# Measured from the hand-made layers on the 1024x1536 canvas: median alpha bbox per type.
REF = {
    'top':    (268, 236, 758, 819),
    'jacket': (272, 234, 756, 814),
    'bottom': (323, 700, 690, 1421),
    'suit':   (265, 235, 762, 1436),
    'shoes':  (304, 1350, 703, 1513),
}
# Row width / bbox width, from the shoulder line down to the hem, median of the hand-made tops.
REF_PROFILE = np.array([0.60, 0.72, 0.79, 0.83, 0.86, 0.88, 0.90, 0.91, 0.92, 0.93, 0.94,
                        0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.94, 0.93, 0.91,
                        0.88, 0.80])
REF_SH_Y = 300          # median shoulder row of the hand-made tops


def _bg_model(a):
    """Interpolated backdrop colour for every pixel from the four corner colours."""
    h, w, _ = a.shape
    tl, tr, bl, br = (a[2, 2], a[2, w-3], a[h-3, 2], a[h-3, w-3])
    ys = np.linspace(0.0, 1.0, h)[:, None, None]
    xs = np.linspace(0.0, 1.0, w)[None, :, None]
    return (tl*(1-xs)+tr*xs)*(1-ys) + (bl*(1-xs)+br*xs)*ys


def remove_plain_bg(im, tol=42, shadows=False):
    a = np.asarray(im.convert('RGB')).astype(int)
    h, w, _ = a.shape
    # Background model: interpolate the four corner colours across the frame, so a
    # softly graded backdrop (cream at the top, grey at the bottom) still counts as
    # background instead of being cut off at one median colour.
    bg = _bg_model(a)
    dist = np.abs(a - bg).max(axis=2)
    # Tolerance follows the local variation along the border: a noisy or graded
    # backdrop needs a little more room than a flat one.
    border = np.concatenate([dist[0, :], dist[-1, :], dist[:, 0], dist[:, -1]])
    tol_eff = tol + min(24.0, 2.0 * float(np.median(border)))
    cand = dist < tol_eff
    # Cast shadow: a darkened copy of the backdrop (same hue, 55-95% of its brightness).
    # Without this the soft shadow under a hem travels with the garment.
    if shadows:
        ratio = np.where(bg > 8, a / np.maximum(bg, 1), 1.0)
        cand = cand | (((ratio < 0.97) & (ratio > 0.55)).all(axis=2)
                       & (ratio.max(axis=2) - ratio.min(axis=2) < 0.18))
    seen = np.zeros((h, w), bool); dq = deque()
    for x in range(w):
        for y in (0, h-1):
            if cand[y, x] and not seen[y, x]:
                seen[y, x] = True; dq.append((y, x))
    for y in range(h):
        for x in (0, w-1):
            if cand[y, x] and not seen[y, x]:
                seen[y, x] = True; dq.append((y, x))
    while dq:
        y, x = dq.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y+dy, x+dx
            if 0 <= ny < h and 0 <= nx < w and cand[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; dq.append((ny, nx))
    alpha = np.where(seen, 0, 255).astype('uint8')
    out = im.convert('RGBA'); out.putalpha(Image.fromarray(alpha))
    return out, float(seen.mean())


def drop_enclosed_bg(cut, photo, tol_near=25, max_frac=0.01):
    """Background pockets the border flood cannot reach (inside a sleeve loop, under a hem)."""
    a = np.asarray(cut).copy()
    src = np.asarray(Image.open(photo).convert('RGB')).astype(int)
    h, w, _ = src.shape
    cand = np.abs(src - _bg_model(src)).max(axis=2) < tol_near
    seen = np.zeros((h, w), bool)
    garment = int((a[..., 3] > 16).sum()) or 1
    removed = 0
    for y in range(h):
        for x in range(w):
            if cand[y, x] and not seen[y, x]:
                q = deque([(y, x)]); seen[y, x] = True; px = []; touch = False
                while q:
                    cy, cx = q.popleft(); px.append((cy, cx))
                    if cy in (0, h-1) or cx in (0, w-1):
                        touch = True
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy+dy, cx+dx
                        if 0 <= ny < h and 0 <= nx < w and cand[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True; q.append((ny, nx))
                if not touch and len(px) <= max_frac * garment:
                    for cy, cx in px:
                        a[cy, cx, 3] = 0
                    removed += len(px)
    return Image.fromarray(a, 'RGBA'), removed


def drop_specks(cut, min_frac=0.03):
    """Detached islands smaller than a few percent of the main garment."""
    a = np.asarray(cut).copy()
    m = a[..., 3] > 16
    h, w = m.shape
    lab = np.zeros((h, w), np.int32); n = 0
    for y in range(h):
        for x in np.where(m[y])[0]:
            if lab[y, x]:
                continue
            n += 1; st = [(y, x)]; lab[y, x] = n
            while st:
                cy, cx = st.pop()
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy+dy, cx+dx
                    if 0 <= ny < h and 0 <= nx < w and m[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = n; st.append((ny, nx))
    if n <= 1:
        return cut, 0
    sizes = np.bincount(lab.ravel())[1:]
    keep = np.where(sizes >= min_frac * sizes.max())[0] + 1
    removed = int(n - len(keep))
    if removed:
        a[..., 3] = np.where(np.isin(lab, keep), a[..., 3], 0)
    return Image.fromarray(a, 'RGBA'), removed


def _sample(a, x, y):
    h, w, _ = a.shape
    x = np.clip(x, 0, w-1); y = np.clip(y, 0, h-1)
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int)
    x1 = np.minimum(x0+1, w-1); y1 = np.minimum(y0+1, h-1)
    fx = (x-x0)[..., None]; fy = (y-y0)[..., None]
    return (a[y0, x0]*(1-fx)*(1-fy) + a[y0, x1]*fx*(1-fy)
            + a[y1, x0]*(1-fx)*fy + a[y1, x1]*fx*fy)


def _spans(alpha):
    out = []
    for y in range(alpha.shape[0]):
        xs = np.where(alpha[y])[0]
        out.append((float(xs.min()), float(xs.max())) if len(xs) else None)
    return out


def _draw_row(canvas, a, y, span, src_y, left, width, feather=1.2):
    if span is None or width <= 1:
        return
    x0 = int(np.floor(left)); x1 = int(np.ceil(left + width))
    xs = np.arange(x0, x1) + 0.5
    u = (xs - left) / width
    m = (u >= 0) & (u <= 1)
    if not m.any():
        return
    xs = xs[m]; u = u[m]
    px = _sample(a, span[0] + u * (span[1] - span[0]), src_y)
    px[..., 3] *= np.clip(np.minimum(u, 1-u) * width / feather, 0, 1)
    cur = canvas[y, x0:x0+len(xs)]
    canvas[y, x0:x0+len(xs)] = np.where(px[..., 3:4] >= cur[..., 3:4], px, cur)


def make_layer(photo, typ):
    im = Image.open(photo)
    if im.mode == 'RGBA' and im.split()[3].getextrema()[0] < 250:
        cut, frac = im, None                      # already transparent PNG
    else:
        cut, frac = remove_plain_bg(im, tol=60, shadows=True)
        cut, _ = drop_enclosed_bg(cut, photo)
        # erode the edge so the light background fringe does not travel with the garment
        cut.putalpha(cut.split()[3].filter(ImageFilter.MinFilter(9)))
    bbox = cut.split()[3].getbbox()
    if not bbox:
        raise SystemExit('no garment found')
    cut = cut.crop(bbox)
    cut, _ = drop_specks(cut)
    a = np.asarray(cut).astype(np.float32)
    w_s, h_s = cut.size
    X0, Y0, X1, Y1 = REF[typ]; bw, bh = X1 - X0, Y1 - Y0; cx = X0 + bw / 2
    canvas = np.zeros((CANVAS[1], CANVAS[0], 4), np.float32)
    if typ in ('top', 'jacket', 'suit'):
        spans = _spans(a[..., 3] > 16)
        widths = np.array([0 if s is None else s[1]-s[0]+1 for s in spans], float)
        if widths.max() <= 0:
            raise SystemExit('no garment found')
        sh_s = int(np.argmax(widths >= 0.55 * widths.max()))
        sh_y, hem_y = REF_SH_Y, Y1
        body_src, body_dst = h_s - 1 - sh_s, hem_y - sh_y
        sy = body_dst / body_src
        tt = np.linspace(0, 1, len(REF_PROFILE))
        for y in range(sh_y, hem_y + 1):
            t = (y - sh_y) / max(1, body_dst)
            src_y = sh_s + t * body_src
            span = spans[max(0, min(h_s-1, int(round(src_y))))]
            if span is None:
                continue
            pw = float(np.interp(t, tt, REF_PROFILE)) * bw
            _draw_row(canvas, a, y, span, src_y, cx - pw/2, pw)
        # hood / collar: bunched behind the neck instead of standing over the head
        hood_h = max(24, int(round(sh_s * sy * 0.45)))
        hood_top = sh_y - hood_h
        i0 = min(h_s-1, sh_s+2); s0 = spans[i0]
        k_sh = ((s0[1]-s0[0]+1) / (REF_PROFILE[0] * bw)) if s0 else 1.0
        for y in range(hood_top, sh_y):
            t = (y - hood_top) / max(1, hood_h)
            src_y = t * (sh_s - 1)
            span = spans[max(0, min(h_s-1, int(round(src_y))))]
            if span is None:
                continue
            pw = (span[1] - span[0] + 1) / k_sh
            _draw_row(canvas, a, y, span, src_y, cx - pw/2, pw)
    else:
        fit = cut.resize((bw, bh), Image.LANCZOS)
        canvas[Y0:Y0+bh, X0:X0+bw] = np.asarray(fit).astype(np.float32)
    return Image.fromarray(np.clip(canvas, 0, 255).astype('uint8'), 'RGBA'), frac


def quality_gate(photo):
    """Reject protocol violations before publishing a layer."""
    im = Image.open(photo)
    if im.mode == 'RGBA' and im.split()[3].getextrema()[0] < 250:
        a = np.asarray(im.split()[3]) > 10
    else:
        cut, _ = remove_plain_bg(im); a = np.asarray(cut.split()[3]) > 10
    h, w = a.shape
    edge = max(a[0].mean(), a[-1].mean(), a[:, 0].mean(), a[:, -1].mean())
    cover = a.mean()
    ys, xs = np.where(a)
    fill = float(a[ys.min():ys.max()+1, xs.min():xs.max()+1].mean()) if len(ys) else 0.0
    ok = edge < 0.02 and 0.08 < cover < 0.92 and fill < 0.95
    return ok, {'edge_touch': round(float(edge), 3), 'coverage': round(float(cover), 3),
                'bbox_fill': round(float(fill), 3)}


if __name__ == '__main__':
    layer, frac = make_layer(sys.argv[1], sys.argv[2])
    layer.save(sys.argv[3], quality=88)
    print('bg removed frac:', frac, '->', sys.argv[3])
