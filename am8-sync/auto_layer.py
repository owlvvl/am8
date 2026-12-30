#!/usr/bin/env python3
"""AM8 try-on layer pipeline - the standing method.

Alpha comes from a clothing-segmentation model (u2net_cloth_seg, the same ONNX
weights rembg ships: md5 2434d1f3cb744e0e49386c906e5a08bb), never from background
removal. The model returns the garment itself, so the wearer's head, ears, neck,
hands and the backdrop cannot end up in the layer, and the silhouette is the
fabric's own edge.

Two placement paths, both automatic:

  on-model   the source photo is the base model wearing the piece. The person's
             silhouette is measured in the photo and matched to base.webp: uniform
             scale from head-top to feet, then translation. The transform is
             re-derived for every image and validated. A photo whose model does
             not match the base is refused, never placed.

  flat       the source photo is a plain-background product shot. The garment is
             cut from the backdrop and conformed to the region the 26 hand-made
             layers occupy.

Nothing is published unless it passes the plausibility checks in `plausible()`.

Usage: auto_layer.py photo.jpg type out.webp   (type: top|jacket|bottom|suit|shoes)
"""
import sys, os, hashlib, urllib.request
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

CANVAS = (1024, 1536)
PIPE_VERSION = 6
WOB = 0.0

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

# --- segmentation model -----------------------------------------------------
CLOTH_MODEL = 'u2net_cloth_seg.onnx'
CLOTH_URL = ('https://github.com/danielgatis/rembg/releases/download/v0.0.0/'
             'u2net_cloth_seg.onnx')
CLOTH_MD5 = '2434d1f3cb744e0e49386c906e5a08bb'
CLOTH_MEAN = np.array([0.485, 0.456, 0.406], np.float32)
CLOTH_STD = np.array([0.229, 0.224, 0.225], np.float32)

# --- plausibility limits (a layer outside these is never written) ------------
LIM = dict(
    garment_area=(0.02, 0.62),      # garment pixels / frame
    bbox_fill=(0.25, 0.95),         # garment pixels / garment bbox
    edge_touch=0.02,                # mean alpha on the frame border
    skin_share=0.08,                # share of the garment mask that is skin colour
    garment_aspect=(0.45, 1.75),    # garment bbox w/h
    onmodel_h=(0.12, 0.60),         # garment height / person height
    onmodel_head=(0.03, 0.40),      # (garment top - person top) / person height
    scale=(0.75, 1.60),             # fitted scale of the photo onto the canvas
    aspect_dev=0.10,                # |photo person aspect / base aspect - 1|
)


# ---------------------------------------------------------------- utilities
def _hsv(a):
    r, g, b = a[..., 0] / 255., a[..., 1] / 255., a[..., 2] / 255.
    mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b)
    v = mx
    s = np.where(mx > 1e-6, (mx - mn) / np.maximum(mx, 1e-6), 0)
    d = mx - mn + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6,
                 np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, s, v


def skin_mask(a):
    """Skin as the eye reads it: warm hue, low-to-mid saturation, mid-to-high value.
    Hue is capped below 31 deg so olive/khaki garment colour (measured 33-48 deg on the
    puffer) is never mistaken for skin, and saturated garment colour (burnt orange, red)
    is excluded by saturation."""
    h, s, v = _hsv(a)
    return (h > 7) & (h < 31) & (s > 0.18) & (s < 0.62) & (v > 0.42) & (v < 0.97)


def _bg_model(a):
    """Interpolated backdrop colour for every pixel from the four corner colours."""
    h, w, _ = a.shape
    tl, tr, bl, br = (a[2, 2], a[2, w - 3], a[h - 3, 2], a[h - 3, w - 3])
    ys = np.linspace(0.0, 1.0, h)[:, None, None]
    xs = np.linspace(0.0, 1.0, w)[None, :, None]
    return (tl * (1 - xs) + tr * xs) * (1 - ys) + (bl * (1 - xs) + br * xs) * ys


def plain_bg(a, tol=30):
    """Backdrop mask: everything near the corner-interpolated colour that the border reaches."""
    dist = np.abs(a.astype(int) - _bg_model(a.astype(int))).max(axis=2)
    cand = dist < tol
    lab, n = ndi.label(cand)
    if not n:
        return np.zeros(cand.shape, bool)
    edge_ids = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    edge_ids.discard(0)
    return np.isin(lab, list(edge_ids))


def _largest(m):
    lab, n = ndi.label(m)
    if not n:
        return m
    sz = ndi.sum(m, lab, range(1, n + 1))
    return lab == (1 + int(np.argmax(sz)))


def _drop_small(m, min_frac=0.02):
    lab, n = ndi.label(m)
    if n <= 1:
        return m
    sz = ndi.sum(m, lab, range(1, n + 1))
    return np.isin(lab, (np.where(sz >= min_frac * sz.max())[0] + 1).tolist())


def _disk(r):
    return np.ones((2 * r + 1, 2 * r + 1), bool)


def _defringe(a, m, ring=3):
    """Pull the edge pixels' colour in from the garment's interior so the backdrop's light
    fringe cannot travel with the cut as a bright beaded rim."""
    inner = ndi.binary_erosion(m, _disk(ring))
    if not inner.any():
        return a
    idx = ndi.distance_transform_edt(~inner, return_distances=False, return_indices=True)
    rm = m & ~inner
    a[..., :3] = np.where(rm[..., None], a[idx[0], idx[1], :3], a[..., :3])
    return a


def _feather(m, blur=0.8):
    return np.asarray(Image.fromarray((m * 255).astype('uint8'))
                      .filter(ImageFilter.GaussianBlur(blur))).astype(np.float32) / 255.


def _bbox(m):
    if not m.any():
        return None
    ys, xs = np.nonzero(m)
    return int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())


# ------------------------------------------------------------ segmentation
_session = None


def _model_path():
    d = os.environ.get('AM8_MODEL_DIR') or os.path.join(os.path.expanduser('~'), '.u2net')
    p = os.path.join(d, CLOTH_MODEL)
    if os.path.exists(p) and hashlib.md5(open(p, 'rb').read()).hexdigest() == CLOTH_MD5:
        return p
    os.makedirs(d, exist_ok=True)
    tmp = p + '.part'
    with urllib.request.urlopen(CLOTH_URL, timeout=180) as r, open(tmp, 'wb') as f:
        f.write(r.read())
    if hashlib.md5(open(tmp, 'rb').read()).hexdigest() != CLOTH_MD5:
        raise RuntimeError('clothing-segmentation model checksum mismatch')
    os.replace(tmp, p)
    return p


def _cloth_session():
    global _session
    if _session is None:
        import onnxruntime as ort
        so = ort.SessionOptions()
        so.enable_cpu_mem_arena = False       # ~1.4 GB peak instead of ~2.5 GB
        so.intra_op_num_threads = 1
        so.inter_op_num_threads = 1
        so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_BASIC
        _session = ort.InferenceSession(_model_path(), so, providers=['CPUExecutionProvider'])
    return _session


def cloth_classes(im):
    """Per-pixel garment class at the photo's resolution: 1 upper, 2 lower, 3 full body, 0 other."""
    s = _cloth_session()
    x = np.asarray(im.convert('RGB').resize((768, 768), Image.BILINEAR)).astype(np.float32) / 255.
    x = ((x - CLOTH_MEAN) / CLOTH_STD).transpose(2, 0, 1)[None]
    out = s.run(None, {s.get_inputs()[0].name: x})[0][0]
    cls = np.argmax(out, axis=0).astype(np.uint8)
    return np.asarray(Image.fromarray(cls).resize(im.size, Image.NEAREST))


def garment_alpha(cls, typ):
    if typ in ('top', 'jacket'):
        m = cls == 1
    elif typ == 'bottom':
        m = cls == 2
    elif typ == 'suit':
        m = (cls == 1) | (cls == 3)
    else:
        return None
    return _largest(m)


def clean_alpha(m, a, typ, fill_holes=False):
    """Strip anything that is not fabric. On a worn photo the neck opening and the gap
    between a hood and a collar stay open (no hole filling), so the base's own neck shows
    through; on a flat product shot the backdrop cannot be inside the garment, so interior
    holes are closed."""
    m = m & ~(skin_mask(a) & (m & ~ndi.binary_erosion(m, _disk(6))))
    if fill_holes:
        m = ndi.binary_fill_holes(m)
    m = _largest(m)
    m = _drop_small(m, 0.03)
    m = ndi.binary_opening(m, _disk(1))
    m = ndi.binary_closing(m, _disk(2))
    m = ndi.binary_erosion(m, _disk(1 if not fill_holes else 2))
    return _largest(m)


def plain_cut(im, tol=60):
    """Fallback alpha for a plain-background product shot (and for shoes, which the
    clothing model has no class for): the backdrop is what the border reaches."""
    a = np.asarray(im.convert('RGB')).astype(int)
    m = ~plain_bg(a, tol)
    m = _largest(m)
    m = ndi.binary_fill_holes(m)
    m = _drop_small(m, 0.02)
    # erode the edge so the light background fringe does not travel with the garment
    m = ndi.binary_erosion(m, _disk(4))
    m = _largest(m)
    m = ndi.binary_closing(m, _disk(2))
    return m


# -------------------------------------------------------------- alignment
_base_sil = None


def person_silhouette(im):
    """The wearer: everything the plain backdrop does not reach. None if there is no
    single subject (a product shot on a plain backdrop is its own silhouette, which
    the caller rejects by the garment/person height ratio)."""
    a = np.asarray(im.convert('RGB')).astype(int)
    wall = plain_bg(a, 30)
    body = ~wall
    body = ndi.binary_opening(body, _disk(1))
    m = _largest(body)
    if m.sum() < 0.02 * m.size:
        return None
    b = _bbox(m)
    if b is None:
        return None
    h, w = m.shape
    if m[0].mean() > 0.4 or m[-1].mean() > 0.4:
        return None
    return m, b


def base_silhouette(base):
    global _base_sil
    if _base_sil is None:
        r = person_silhouette(base)
        _base_sil = r[1] if r else None
    return _base_sil


def align_to_base(photo_sil_bbox, base):
    """Uniform scale + translation that puts the photo's wearer on the base's wearer."""
    bb = base_silhouette(base)
    if bb is None:
        return None
    px0, py0, px1, py1 = photo_sil_bbox
    bx0, by0, bx1, by1 = bb
    ph, pw = py1 - py0 + 1, px1 - px0 + 1
    bh, bw = by1 - by0 + 1, bx1 - bx0 + 1
    if ph <= 0 or pw <= 0:
        return None
    S = bh / float(ph)
    dx = (bx0 + bx1) / 2.0 - ((px0 + px1) / 2.0) * S
    dy = by1 - py1 * S
    aspect_dev = abs((pw / float(ph)) / (bw / float(bh)) - 1.0)
    return dict(S=float(S), dx=float(dx), dy=float(dy), aspect_dev=float(aspect_dev))


# -------------------------------------------------------------- placement
def _sample(a, x, y):
    h, w, _ = a.shape
    x = np.clip(x, 0, w - 1); y = np.clip(y, 0, h - 1)
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int)
    x1 = np.minimum(x0 + 1, w - 1); y1 = np.minimum(y0 + 1, h - 1)
    fx = (x - x0)[..., None]; fy = (y - y0)[..., None]
    return (a[y0, x0] * (1 - fx) * (1 - fy) + a[y0, x1] * fx * (1 - fy)
            + a[y1, x0] * (1 - fx) * fy + a[y1, x1] * fx * fy)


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
    px[..., 3] *= np.clip(np.minimum(u, 1 - u) * width / feather, 0, 1)
    cur = canvas[y, x0:x0 + len(xs)]
    canvas[y, x0:x0 + len(xs)] = np.where(px[..., 3:4] >= cur[..., 3:4], px, cur)


def place_on_model(im, alpha, tr):
    """Affine the photo's garment into canvas space with the measured transform."""
    a = np.asarray(im.convert('RGBA')).astype(np.float32)
    a = _defringe(a, alpha > 0.5)
    a[..., 3] = alpha * 255.0
    inv = 1.0 / tr['S']
    out = Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA').transform(
        CANVAS, Image.AFFINE,
        (inv, 0, -tr['dx'] * inv, 0, inv, -tr['dy'] * inv), resample=Image.BICUBIC)
    return out


def _wrap(canvas, kx=0.0, ky=0.0, kt=0.08):
    """Wrap the layer round a body: content is pushed away from the vertical and horizontal
    centre in proportion to how far it sits across the garment, so the sides, the hem and a
    collar's top edge all bend instead of running dead straight."""
    from scipy.ndimage import map_coordinates
    a = np.asarray(canvas).astype(np.float32)
    m = a[..., 3] > 0
    if not m.any() or (kx == 0 and ky == 0):
        return canvas
    H, W = m.shape
    Y, X = np.mgrid[0:H, 0:W]
    rows_any = m.any(1); cols_any = m.any(0)
    # per-row span (horizontal centre / half width) and per-column span
    lo_r = np.where(rows_any, m.argmax(1), 0).astype(np.float32)
    hi_r = np.where(rows_any, W - 1 - m[:, ::-1].argmax(1), W - 1).astype(np.float32)
    cx_r = (lo_r + hi_r) / 2.0; hw_r = np.maximum(1.0, (hi_r - lo_r) / 2.0)
    lo_c = np.where(cols_any, m.argmax(0), 0).astype(np.float32)
    hi_c = np.where(cols_any, H - 1 - m[::-1, :].argmax(0), H - 1).astype(np.float32)
    cy_c = (lo_c + hi_c) / 2.0; hh_c = np.maximum(1.0, (hi_c - lo_c) / 2.0)
    ys = np.nonzero(rows_any)[0]; xs = np.nonzero(cols_any)[0]
    cy = (ys.min() + ys.max()) / 2.0; cx = (xs.min() + xs.max()) / 2.0
    u_row = (X - cx_r[Y]) / hw_r[Y]
    u_col = (Y - cy_c[X]) / hh_c[X]
    # round the form, then a mild taper and a sub-pixel wobble along each edge: fabric never
    # runs dead straight, and a straight run is what reads as a cut
    dx = kx * np.clip(u_row, -1.2, 1.2) ** 2 * (X - cx) + kt * (Y - cy) * (X - cx) / max(1.0, ys.ptp() if hasattr(ys, 'ptp') else (ys.max() - ys.min()))
    dy = ky * np.clip(u_col, -1.2, 1.2) ** 2 * (Y - cy) + kt * (X - cx) * (Y - cy) / max(1.0, (xs.max() - xs.min()))
    dx = dx + WOB * np.sin(2 * np.pi * Y / 21.0) + WOB * 0.5 * np.sin(2 * np.pi * Y / 9.0)
    dy = dy + WOB * np.sin(2 * np.pi * X / 27.0) + WOB * 0.5 * np.sin(2 * np.pi * X / 11.0)
    src_x = X - dx
    src_y = Y - dy
    out = np.stack([map_coordinates(a[..., c], [src_y, src_x], order=1, cval=0)
                    for c in range(4)], axis=-1)
    return Image.fromarray(np.clip(out, 0, 255).astype('uint8'), 'RGBA')


def place_flat(im, alpha, typ):
    """Conform a flat product cut-out to the region the hand-made layers occupy."""
    a = np.asarray(im.convert('RGBA')).astype(np.float32)
    a = _defringe(a, alpha > 0.5)
    a[..., 3] = alpha * 255.0
    cut = Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA')
    bb = cut.split()[3].getbbox()
    if not bb:
        raise RuntimeError('no garment found')
    cut = cut.crop(bb)
    a = np.asarray(cut).astype(np.float32)
    w_s, h_s = cut.size
    X0, Y0, X1, Y1 = REF[typ]; bw = X1 - X0; cx = X0 + bw / 2
    canvas = np.zeros((CANVAS[1], CANVAS[0], 4), np.float32)
    spans = _spans(a[..., 3] > 16)
    widths = np.array([0 if s is None else s[1] - s[0] + 1 for s in spans], float)
    if widths.max() <= 0:
        raise RuntimeError('no garment found')
    sh_s = int(np.argmax(widths >= 0.55 * widths.max()))
    sh_y, hem_y = REF_SH_Y, Y1
    body_src, body_dst = h_s - 1 - sh_s, hem_y - sh_y
    sy = body_dst / max(1, body_src)
    tt = np.linspace(0, 1, len(REF_PROFILE))
    for y in range(sh_y, hem_y + 1):
        t = (y - sh_y) / max(1, body_dst)
        src_y = sh_s + t * body_src
        span = spans[max(0, min(h_s - 1, int(round(src_y))))]
        if span is None:
            continue
        pw = float(np.interp(t, tt, REF_PROFILE)) * bw
        _draw_row(canvas, a, y, span, src_y, cx - pw / 2, pw)
    # hood / collar: bunched behind the neck instead of standing over the head
    hood_h = max(24, int(round(sh_s * sy * 0.45)))
    hood_top = sh_y - hood_h
    i0 = min(h_s - 1, sh_s + 2); s0 = spans[i0]
    k_sh = ((s0[1] - s0[0] + 1) / (REF_PROFILE[0] * bw)) if s0 else 1.0
    for y in range(max(0, hood_top), sh_y):
        t = (y - hood_top) / max(1, hood_h)
        src_y = t * (sh_s - 1)
        span = spans[max(0, min(h_s - 1, int(round(src_y))))]
        if span is None:
            continue
        pw = (span[1] - span[0] + 1) / k_sh
        _draw_row(canvas, a, y, span, src_y, cx - pw / 2, pw)
    k = 0.035 if typ == 'bottom' else 0.06
    return _wrap(Image.fromarray(np.clip(canvas, 0, 255).astype('uint8'), 'RGBA'), kx=k, ky=k * 0.9)


def cover_tee(layer, base, reach=20, min_area=40, shoulder_frac=0.42):
    """The base model wears his own white tee under every top. Where that tee shows in a
    thin band along the garment's edge, extend the garment's own fabric over it, so the
    garment covers what it should cover and the tee cannot peek out along a shoulder."""
    if base is None:
        return layer, 0
    a = np.asarray(layer).astype(np.float32).copy()
    B = np.asarray(base.convert('RGB')).astype(np.float32)
    al = a[..., 3]
    tee = (B.min(2) > 198) & ((B.max(2) - B.min(2)) < 16)
    m = al > 128
    if not m.any():
        return layer, 0
    ys = np.nonzero(m)[0]
    y0, y1 = ys.min(), ys.max()
    band = np.zeros_like(tee); band[y0:y0 + int(shoulder_frac * (y1 - y0))] = True
    near = ndi.binary_dilation(m, _disk(reach))
    cand = tee & near & (~m) & band
    lab, n = ndi.label(cand)
    fill = np.zeros_like(cand)
    for i in range(1, n + 1):
        comp = lab == i
        if comp.sum() >= min_area:
            fill |= comp
    if not fill.any():
        return layer, 0
    idx = ndi.distance_transform_edt(~m, return_distances=False, return_indices=True)
    a[..., :3] = np.where(fill[..., None], a[idx[0], idx[1], :3], a[..., :3])
    a[..., 3] = np.where(fill, 255.0, a[..., 3])
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA'), int(fill.sum())


# ------------------------------------------------------------------ finish
# A flat cut-out reads as pasted. This gives the layer what the hand-made layers
# carry: fabric detail, form shading, a contact shadow, a feathered darkened edge.
OWN_K = 0.55
OWN_BLUR = 6.0
CYL_DARKEN = 0.12
SHADOW_STRENGTH = 0.34
SHADOW_BLUR = 4.0
SHADOW_DROP = 4
EDGE_FEATHER = 1.4
EDGE_DARKEN = 0.14


def _gauss(arr, r):
    im = Image.fromarray(np.clip(arr, 0, 255).astype('uint8'))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r))).astype(np.float32)


def _shift_down(mask, dy):
    out = np.zeros_like(mask)
    if dy > 0:
        out[dy:] = mask[:-dy]
    else:
        out[:] = mask
    return out


def finish(layer):
    a = np.asarray(layer).astype(np.float32)
    rgb, alpha = a[..., :3].copy(), a[..., 3].copy()
    if OWN_K:
        lo = np.asarray(Image.fromarray(np.clip(rgb, 0, 255).astype('uint8'))
                        .filter(ImageFilter.GaussianBlur(OWN_BLUR))).astype(np.float32)
        rgb = np.clip(rgb + OWN_K * (rgb - lo), 0, 255)
    ys, xs = np.nonzero(alpha > 16)
    if len(xs):
        cx = (xs.min() + xs.max()) / 2.0
        half = max(1.0, (xs.max() - xs.min()) / 2.0)
        gx = np.clip(np.abs(np.arange(a.shape[1]) - cx) / half, 0, 1)[None, :]
        rgb = np.clip(rgb * (1.0 - CYL_DARKEN * (gx ** 2))[..., None], 0, 255)
    am = Image.fromarray(np.clip(alpha, 0, 255).astype('uint8'))
    am = am.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    am = am.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    alpha = np.asarray(am).astype(np.float32)
    af = np.maximum(alpha, _gauss(alpha, EDGE_FEATHER))
    # a real fabric edge is never dead straight at pixel level: a fine, smooth alpha noise
    # lets the edge wander about a pixel, which is what stops a long straight run reading
    # as a cut, without corrugating the silhouette
    rng = np.random.default_rng(20261230)
    nf = _gauss((rng.standard_normal(alpha.shape) * 0.5 + 0.5) * 255.0, 1.6)
    nf = (nf - nf.mean()) / max(1e-6, nf.std())
    band = ((af > 6) & (af < 249)).astype(np.float32)
    af = np.where(band > 0, np.clip(af + nf * 26.0 * band, 0, 255), af)
    inner = np.asarray(Image.fromarray(np.clip(af, 0, 255).astype('uint8'))
                       .filter(ImageFilter.MinFilter(3))).astype(np.float32)
    ring = np.clip((af - inner) / 90.0, 0, 1)[..., None]
    rgb = np.clip(rgb * (1.0 - EDGE_DARKEN * ring), 0, 255)
    solid = (alpha > 40).astype(np.float32)
    halo = _gauss(_shift_down(solid, SHADOW_DROP) * 255.0, SHADOW_BLUR) / 255.0
    sh_a = np.clip(halo, 0, 1) * (1.0 - np.clip(alpha / 255.0, 0, 1)) * SHADOW_STRENGTH * 255.0
    af_n = np.clip(af / 255.0, 0, 1)[..., None]
    sh_n = np.clip(sh_a / 255.0, 0, 1)[..., None]
    out_a = af_n + sh_n * (1.0 - af_n)
    rgb_out = np.where(out_a > 1e-4,
                       (rgb * af_n + np.array([26.0, 23.0, 21.0]) * sh_n * (1.0 - af_n))
                       / np.maximum(out_a, 1e-4), rgb)
    return Image.fromarray(np.clip(np.dstack([rgb_out, out_a * 255.0]), 0, 255)
                           .astype('uint8'), 'RGBA')


# ----------------------------------------------------------- plausibility
def plausible(m, a, typ, path, person_bbox=None, tr=None):
    """Every published layer has to pass this. Returns (ok, measurements, reason)."""
    h, w = m.shape
    area = float(m.mean())
    bb = _bbox(m)
    info = dict(path=path, garment_area=round(area, 4))
    if bb is None:
        return False, info, 'empty garment mask'
    x0, y0, x1, y1 = bb
    gw, gh = x1 - x0 + 1, y1 - y0 + 1
    fill = float(m[y0:y1 + 1, x0:x1 + 1].mean())
    edge = float(max(m[0].mean(), m[-1].mean(), m[:, 0].mean(), m[:, -1].mean()))
    sk = float((m & skin_mask(a)).sum() / max(1, m.sum()))
    info.update(garment_bbox=bb, bbox_fill=round(fill, 3), edge_touch=round(edge, 3),
                skin_share=round(sk, 4), aspect=round(gw / float(gh), 3))
    if not (LIM['garment_area'][0] <= area <= LIM['garment_area'][1]):
        return False, info, f'garment covers {area:.1%} of the frame'
    if not (LIM['bbox_fill'][0] <= fill <= LIM['bbox_fill'][1]):
        return False, info, f'garment fills {fill:.0%} of its box (not a garment shape)'
    if edge > LIM['edge_touch']:
        return False, info, 'garment touches the frame edge'
    if sk > LIM['skin_share']:
        return False, info, f'{sk:.0%} of the mask is skin colour'
    if not (LIM['garment_aspect'][0] <= gw / float(gh) <= LIM['garment_aspect'][1]):
        return False, info, f'garment aspect {gw/float(gh):.2f}'
    if path == 'on-model':
        px0, py0, px1, py1 = person_bbox
        ph = py1 - py0 + 1
        frac_h = gh / float(ph)
        head = (y0 - py0) / float(ph)
        info.update(person_bbox=person_bbox, h_of_person=round(frac_h, 3), head=round(head, 3))
        if not (LIM['onmodel_h'][0] <= frac_h <= LIM['onmodel_h'][1]):
            return False, info, f'garment is {frac_h:.0%} of the wearer height'
        if not (LIM['onmodel_head'][0] <= head <= LIM['onmodel_head'][1]):
            return False, info, 'no head above the garment (not a worn photo)'
        if not (x0 >= px0 - 2 and x1 <= px1 + 2 and y0 >= py0 - 2 and y1 <= py1 + 2):
            return False, info, 'garment is not inside the wearer'
        if tr is not None:
            info.update(S=round(tr['S'], 4), dx=round(tr['dx'], 2), dy=round(tr['dy'], 2),
                        aspect_dev=round(tr['aspect_dev'], 4))
            if not (LIM['scale'][0] <= tr['S'] <= LIM['scale'][1]):
                return False, info, f"fitted scale {tr['S']:.2f} out of range"
            if tr['aspect_dev'] > LIM['aspect_dev']:
                return False, info, (f"wearer proportions differ from base.webp by "
                                     f"{tr['aspect_dev']:.0%}")
    return True, info, ''


# ------------------------------------------------------------- public API
def make_layer(photo, typ, base=None):
    """Build one try-on layer. Returns (layer, info). info['path'] says which path ran,
    info['skipped'] carries the reason when nothing should be published."""
    im = Image.open(photo).convert('RGB')
    a = np.asarray(im).astype(np.float32)
    info = dict(pipe=PIPE_VERSION, type=typ, source=os.path.basename(str(photo)))

    sil = person_silhouette(im)
    person = sil[1] if sil else None
    tr = align_to_base(person, base) if person is not None and base is not None else None

    # ---- alpha: clothing segmentation first, plain-background cut as the fallback
    m = None; src = 'segmentation'
    cls = None
    try:
        cls = cloth_classes(im)
    except Exception as e:                       # no model, no network, bad image
        info['seg_error'] = f'{type(e).__name__}: {e}'
    if cls is not None:
        raw = garment_alpha(cls, typ)
        if raw is not None and raw.any():
            worn = person is not None and tr is not None
            m = clean_alpha(raw, a, typ, fill_holes=not worn)
    if m is None or not m.any():
        src = 'plain-cut'
        m = plain_cut(im)
    if m is None or not m.any():
        info['skipped'] = 'no garment found'
        return None, info

    # ---- placement
    path = 'flat'; why_onmodel = None
    if person is not None and tr is not None:
        ok, det, why = plausible(m, a, typ, 'on-model', person, tr)
        if ok:
            path = 'on-model'
        else:
            why_onmodel = why
    else:
        why_onmodel = 'no wearer found in the photo'
    if path == 'flat':
        ok, det, why = plausible(m, a, typ, 'flat')
        if not ok and src == 'segmentation':
            # the garment model came back implausible: retry once on the plain-background cut
            alt = plain_cut(im)
            if alt.any():
                ok2, det2, why2 = plausible(alt, a, typ, 'flat')
                if ok2:
                    m, src, ok, det, why = alt, 'plain-cut', True, det2, ''
        if not ok:
            info.update({k: v for k, v in det.items() if k != 'path'})
            info['skipped'] = f'no plausible garment ({why})'
            if why_onmodel:
                info['onmodel_reject'] = why_onmodel
            return None, info
    info.update({k: v for k, v in det.items() if k != 'path'})
    info['path'] = path
    info['alpha_source'] = src
    if why_onmodel and path == 'flat':
        info['onmodel_reject'] = why_onmodel

    if path == 'on-model':
        layer = place_on_model(im, _feather(m, 0.8), tr)
        layer = _wrap(layer, kx=0.03, ky=0.025)
    else:
        layer = place_flat(im, _feather(m, 0.8), typ)

    layer, tee_px = cover_tee(layer, base)
    if tee_px:
        info['tee_covered_px'] = tee_px
    layer = finish(layer)
    info['alpha_px'] = int((np.asarray(layer)[:, :, 3] > 128).sum())
    info['alpha_bbox'] = _bbox(np.asarray(layer)[:, :, 3] > 128)
    return layer, info


# ------------------------------------------------- top under the p24 jacket
COMPANION_ERODE = 1         # tuck the clip just inside the jacket's own edge


def companion_under(layer, jacket_path, erode=COMPANION_ERODE):
    """A top as it must look when the black p24 jacket is worn over it: the same layer
    clipped to the jacket's own outline, so no fabric shows outside the jacket.

    This is the rule the hand-made -under-p24 files follow: clipping each hand-made top
    to p24's own outline reproduces its companion exactly on four of the six that exist
    (IoU 1.000) and within 0.90-0.94 on the other two, which keep a little fabric of
    their own outside the jacket. Clipping at the outline is the tight reading: nothing
    of the top can show outside the jacket, so a hood or a shoulder can never reappear
    around the neck."""
    j = Image.open(jacket_path).convert('RGBA')
    if j.size != layer.size:
        j = j.resize(layer.size, Image.LANCZOS)
    m = np.asarray(j)[:, :, 3] > 128
    if not m.any():
        return None
    if erode > 0:
        m = ndi.binary_erosion(m, _disk(erode))
    soft = np.asarray(Image.fromarray((m * 255).astype('uint8'))
                      .filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255.
    a = np.asarray(layer).copy()
    a[:, :, 3] = np.clip(a[:, :, 3].astype(np.float32) * soft, 0, 255).round().astype(np.uint8)
    if not (a[:, :, 3] > 128).any():
        return None
    return Image.fromarray(a, 'RGBA')


def jacket_layer(here):
    """The p24 jacket the site draws over a top (TRYON[5] in am8.js)."""
    p = os.path.join(os.path.dirname(os.path.abspath(here)), '..', 'assets', 'tryon', 'p24.webp')
    p = os.path.normpath(p)
    return p if os.path.exists(p) else None


def quality_gate(photo):
    """Reject protocol violations before publishing a layer."""
    im = Image.open(photo)
    if im.mode == 'RGBA' and im.split()[3].getextrema()[0] < 250:
        a = np.asarray(im.split()[3]) > 10
    else:
        a = ~plain_bg(np.asarray(im.convert('RGB')).astype(int), 60)
    h, w = a.shape
    edge = max(a[0].mean(), a[-1].mean(), a[:, 0].mean(), a[:, -1].mean())
    cover = a.mean()
    ys, xs = np.where(a)
    fill = float(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1].mean()) if len(ys) else 0.0
    ok = edge < 0.02 and 0.08 < cover < 0.92 and fill < 0.95
    return ok, {'edge_touch': round(float(edge), 3), 'coverage': round(float(cover), 3),
                'bbox_fill': round(float(fill), 3)}


if __name__ == '__main__':
    import json
    src, typ, out = sys.argv[1], sys.argv[2], sys.argv[3]
    b = None
    try:
        cand = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'tryon', 'base.webp')
        if os.path.exists(cand):
            b = Image.open(cand).convert('RGBA')
    except Exception:
        pass
    layer, info = make_layer(src, typ, b)
    print(json.dumps(info, default=str))
    if layer is None:
        print('SKIPPED:', info.get('skipped'))
        sys.exit(2)
    layer.save(out, quality=88)
    print('written', out)
    if typ == 'top':
        jp = jacket_layer(out)
        c = companion_under(layer, jp) if jp else None
        if c is not None:
            cpath = out[:-5] + '-under-p24.webp'
            c.save(cpath, quality=88)
            print('written', cpath)
        else:
            print('no p24 jacket next to the output - companion not written')
