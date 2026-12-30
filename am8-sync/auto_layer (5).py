"""Auto try-on layer from a protocol photo: single garment, front, plain light background.
Usage: auto_layer.py photo.jpg type out.webp  (type: top|jacket|bottom|shoes|suit)
No ML: corner-color flood removal + trim + fit into category anchor box measured
from the 26 hand-made layers (1024x1536 canvas)."""
import sys
from PIL import Image, ImageFilter
import numpy as np
from collections import deque

ANCHORS = {  # x0,y0,x1,y1 on 1024x1536, fitted on the model composite
 'top':    (228,228,796,848),
 'jacket': (228,228,796,848),
 'bottom': (320,680,700,1430),
 'shoes':  (305,1345,705,1515),
 'suit':   (265,234,763,1435),
}

def remove_plain_bg(im, tol=42):
    a = np.asarray(im.convert('RGB')).astype(int)
    h,w,_ = a.shape
    corners = np.array([a[2,2],a[2,w-3],a[h-3,2],a[h-3,w-3]])
    bg = np.median(corners,axis=0)
    dist = np.abs(a-bg).max(axis=2)
    cand = dist < tol
    # flood fill from borders through candidate pixels only (keeps white garment parts inside)
    seen = np.zeros((h,w),bool); dq=deque()
    for x in range(w):
        for y in (0,h-1):
            if cand[y,x] and not seen[y,x]: seen[y,x]=True; dq.append((y,x))
    for y in range(h):
        for x in (0,w-1):
            if cand[y,x] and not seen[y,x]: seen[y,x]=True; dq.append((y,x))
    while dq:
        y,x=dq.popleft()
        for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
            ny,nx=y+dy,x+dx
            if 0<=ny<h and 0<=nx<w and cand[ny,nx] and not seen[ny,nx]:
                seen[ny,nx]=True; dq.append((ny,nx))
    alpha = np.where(seen,0,255).astype('uint8')
    out = im.convert('RGBA'); out.putalpha(Image.fromarray(alpha))
    return out, float(seen.mean())

def _shoulder_warp(cut):
    """Shape a flat garment onto the model: wider sloped shoulders, tapered hem."""
    a = np.asarray(cut).astype(np.float32)
    h, w, _ = a.shape
    cx = (w - 1) / 2
    ys, xs = np.mgrid[0:h, 0:w]
    t = ys / h
    factor = 1 + 0.14 * np.clip(1 - t / 0.35, 0, 1) - 0.05 * np.clip((t - 0.6) / 0.4, 0, 1)
    src_x = cx + (xs - cx) / factor
    outer = np.clip((np.abs(xs - cx) / (w / 2) - 0.55) / 0.45, 0, 1)
    src_y = ys - 26 * outer * np.clip(1 - t / 0.3, 0, 1)
    x0 = np.floor(src_x).astype(int); y0 = np.floor(src_y).astype(int)
    x1 = x0 + 1; y1 = y0 + 1
    fx = (src_x - x0)[..., None]; fy = (src_y - y0)[..., None]
    valid = (x0 >= 0) & (x1 < w) & (y0 >= 0) & (y1 < h)
    x0c, x1c = np.clip(x0, 0, w - 1), np.clip(x1, 0, w - 1)
    y0c, y1c = np.clip(y0, 0, h - 1), np.clip(y1, 0, h - 1)
    out = (a[y0c, x0c] * (1 - fx) * (1 - fy) + a[y0c, x1c] * fx * (1 - fy)
           + a[y1c, x0c] * (1 - fx) * fy + a[y1c, x1c] * fx * fy)
    out[~valid] = 0
    return Image.fromarray(np.clip(out, 0, 255).astype('uint8'), 'RGBA')

_cloth_session = None
def cloth_cut(im, typ):
    """Extract worn garment via cloth segmentation. Returns RGBA cut or None."""
    global _cloth_session
    try:
        from rembg import remove, new_session
        if _cloth_session is None:
            _cloth_session = new_session('u2net_cloth_seg')
        out = remove(im.convert('RGB'), session=_cloth_session)
    except Exception:
        return None
    # u2net_cloth_seg stacks upper / lower / full-body masks vertically
    h = out.height // 3
    parts = [out.crop((0, i * h, out.width, (i + 1) * h)) for i in range(3)]
    if typ in ('top', 'jacket'):
        cut = parts[0]
    elif typ == 'bottom':
        cut = parts[1]
    elif typ == 'suit':
        cut = parts[0].copy(); cut.alpha_composite(parts[1])
    else:
        return None
    bbox = cut.split()[3].getbbox()
    if not bbox:
        return None
    # a worn garment occupies a sane share of the frame; tiny/huge = not worn
    frac = (bbox[2] - bbox[0]) * (bbox[3] - bbox[1]) / (out.width * h)
    if not (0.08 < frac < 0.75):
        return None
    return cut.crop(bbox)


def make_layer(photo, typ):
    im = Image.open(photo)
    worn = cloth_cut(im, typ) if typ != 'shoes' else None
    if worn is not None:
        cut, frac = worn, None
        x0,y0,x1,y1 = ANCHORS[typ]; bw,bh = x1-x0, y1-y0
        if typ in ('top', 'jacket'):
            bw, bh, x0, y0 = 560, 650, 232, 210
        cut = cut.resize((bw, bh), Image.LANCZOS)
        # drop bright neutral background remnants from the segmentation
        a = np.asarray(cut).astype(int)
        neutral = (a[:,:,0] > 145) & (np.abs(a[:,:,0]-a[:,:,1]) < 16) & (np.abs(a[:,:,1]-a[:,:,2]) < 16)
        alpha = np.where(neutral, 0, a[:,:,3])
        cut.putalpha(Image.fromarray(alpha.astype('uint8')))
        # close white-tee strips beside the neck (below chin) in the full canvas later
    elif im.mode=='RGBA' and im.split()[3].getextrema()[0]<250:
        cut, frac = im, None
        bbox = cut.split()[3].getbbox()
        if not bbox: raise SystemExit('no garment found')
        cut = cut.crop(bbox)
        x0,y0,x1,y1 = ANCHORS[typ]; bw,bh = x1-x0, y1-y0
        s = min(bw/cut.width, bh/cut.height)
        cut = cut.resize((round(cut.width*s), round(cut.height*s)), Image.LANCZOS)
    else:
        cut, frac = remove_plain_bg(im, tol=60)
        cut.putalpha(cut.split()[3].filter(ImageFilter.MinFilter(9)))
        bbox = cut.split()[3].getbbox()
        if not bbox: raise SystemExit('no garment found')
        cut = cut.crop(bbox)
        x0,y0,x1,y1 = ANCHORS[typ]; bw,bh = x1-x0, y1-y0
        if typ in ('top', 'jacket'):
            cut = cut.resize((bw, bh), Image.LANCZOS)
            cut = _shoulder_warp(cut)
        else:
            s = min(bw/cut.width, bh/cut.height)
            cut = cut.resize((round(cut.width*s), round(cut.height*s)), Image.LANCZOS)
    if False:
        s = min(bw/cut.width, bh/cut.height)
        cut = cut.resize((round(cut.width*s), round(cut.height*s)), Image.LANCZOS)
    # soften edge 1px
    a = cut.split()[3].filter(ImageFilter.GaussianBlur(0.7)); cut.putalpha(a)
    canvas = Image.new('RGBA',(1024,1536),(0,0,0,0))
    canvas.alpha_composite(cut,(x0+(bw-cut.width)//2, y0+(bh-cut.height)//2))
    if typ in ('top', 'jacket'):
        a = np.asarray(canvas).copy()
        for y in range(262, 352):
            row = a[y]; opaque = np.where(row[:,3] > 200)[0]
            if len(opaque) < 80: continue
            for x in list(range(420,472)) + list(range(552,604)):
                if row[x,3] < 200:
                    nearest = opaque[np.argmin(np.abs(opaque - x))]
                    if abs(int(nearest) - x) < 55:
                        c = row[nearest].astype(float); c[:3] *= 0.82; c[3] = 255; a[y,x] = c
        canvas = Image.fromarray(a)
    return canvas, frac

if __name__=='__main__':
    layer, frac = make_layer(sys.argv[1], sys.argv[2])
    layer.save(sys.argv[3], quality=88)
    print('bg removed frac:', frac, '->', sys.argv[3])

def quality_gate(photo):
    """Reject protocol violations before publishing a layer."""
    im = Image.open(photo)
    if cloth_cut(im, 'top') is not None or cloth_cut(im, 'bottom') is not None:
        return True, {'worn': True}
    if im.mode=='RGBA' and im.split()[3].getextrema()[0]<250:
        a = np.asarray(im.split()[3])>10
    else:
        cut,_ = remove_plain_bg(im); a = np.asarray(cut.split()[3])>10
    h,w = a.shape
    edge = max(a[0].mean(), a[-1].mean(), a[:,0].mean(), a[:,-1].mean())
    cover = a.mean()
    ok = edge < 0.02 and 0.08 < cover < 0.92
    return ok, {'edge_touch': round(float(edge),3), 'coverage': round(float(cover),3)}
