#!/usr/bin/env python3
"""AM8 auto sync: EasyOrders Public API -> am8/am8.js (+ auto try-on layers).

Runs in GitHub Actions (hourly). The API key comes ONLY from the
EASYORDERS_API_KEY environment variable (GitHub Secret). It is never
printed, logged, or written to any file.

Rules:
- Existing curated products (matched by slug): price/name/sizes updated,
  curated images/gallery/try-on untouched.
- New product: appended to the rail + its category with store images.
  Try-on layer generated from the LAST gallery image (protocol photo:
  single piece, front, plain light background, margin around it, or
  transparent PNG). Quality gate rejects collages / edge-touching /
  bad coverage -> product still shows, just without try-on until fixed.
- Products removed from the store are NOT auto-deleted (safety); they are
  listed in the run log for a human decision.
- Unknown category slug: product is skipped and logged (never breaks site).
"""
import json, os, re, sys, tempfile, time, urllib.error, urllib.request

API = "https://api.easy-orders.net/api/v1/external-apps/products"
CATS_API = "https://api.easy-orders.net/api/v1/external-apps/categories"
ROOT = os.environ.get("AM8_DIR", "am8")          # folder containing am8.js
JS = os.path.join(ROOT, "am8.js")
TRYON_DIR = os.path.join(ROOT, "assets", "tryon")

CAT_TYPE = {  # category slug -> try-on slot type
    "JACKET": "jacket", "HOODIE": "top", "Shirts": "top", "HOME": "top",
    "PANTS": "bottom", "SWEAT----PANTS": "bottom", "shoes": "shoes", "SUIT": "suit",
}
Z = {"shoes": 1, "bottom": 2, "top": 3, "suit": 3, "jacket": 4}


def api_get(url, key):
    req = urllib.request.Request(url, headers={"Api-Key": key, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def fetch_products(key):
    items, page = [], 1
    join = "Variations.Props,Variants.VariationProps,Categories"
    while page <= 20:
        url = f"{API}?join={join}&page={page}&limit=100"
        try:
            data = api_get(url, key)
        except urllib.error.HTTPError as e:
            if e.code != 400 or "Categories" not in join:
                raise
            # this key/tier refuses the Categories relation: fall back to ids only
            print("categories relation refused by the API, retrying without it")
            join = "Variations.Props,Variants.VariationProps"
            continue
        batch = data if isinstance(data, list) else (data.get("data") or data.get("products") or [])
        if isinstance(batch, dict):
            batch = batch.get("data") or []
        if not batch:
            break
        items += batch
        if len(batch) < 100:
            break
        page += 1
    return items


def sizes_of(p):
    out = []
    for v in (p.get("variants") or p.get("Variants") or []):
        for prop in (v.get("variation_props") or v.get("VariationProps") or v.get("props") or []):
            val = prop.get("value") or prop.get("name")
            if val and str(val) not in out:
                out.append(str(val))
    for var in (p.get("variations") or p.get("Variations") or []):
        for prop in (var.get("props") or var.get("Props") or []):
            val = prop.get("value") or prop.get("name")
            if val and str(val) not in out and len(str(val)) <= 6:
                out.append(str(val))
    return out or None


def images_of(p):
    imgs = []
    for im in (p.get("images") or []):
        u = im if isinstance(im, str) else (im.get("url") or im.get("src") or im.get("path"))
        if u:
            imgs.append(u)
    thumb = p.get("thumb") or p.get("thumbnail") or p.get("image")
    if thumb and thumb not in imgs:
        imgs.insert(0, thumb)
    return [u if u.startswith("http") else "https://" + u.lstrip("/") for u in imgs]


_cat_slugs = None
def category_slugs(key):
    """id -> slug for the store's categories, fetched once per run."""
    global _cat_slugs
    if _cat_slugs is None:
        _cat_slugs = {}
        if key:
            try:
                data = api_get(CATS_API, key)
                batch = data if isinstance(data, list) else (data.get("data") or data.get("categories") or [])
                for c in batch:
                    if isinstance(c, dict) and c.get("id") and c.get("slug"):
                        _cat_slugs[c["id"]] = c["slug"]
            except Exception as e:
                print(f"categories lookup failed: {type(e).__name__}: {e}")
    return _cat_slugs


def cat_slug_of(p, known, ids=None):
    for c in (p.get("categories") or []):
        s = c if isinstance(c, str) else (c.get("slug") or c.get("name"))
        s = "HOODIE" if s in ("HOOSIE", "HOODIES") else s
        if s in known:
            return s
    for cid in (p.get("category_ids") or []):
        s = (ids or {}).get(cid)
        s = "HOODIE" if s in ("HOOSIE", "HOODIES") else s
        if s in known:
            return s
    return None


MANIFEST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tryon-manifest.json")


def _load_manifest():
    try:
        return json.load(open(MANIFEST, encoding="utf-8"))
    except Exception:
        return {}


def _save_manifest(m):
    try:
        json.dump(m, open(MANIFEST, "w", encoding="utf-8"), indent=1, sort_keys=True)
    except Exception as e:
        print(f"  manifest write failed: {type(e).__name__}: {e}")


def _companion(layer, out_abs, typ):
    """Every top gets its under-p24 version, derived from the jacket's own outline.
    The site swaps to it whenever the black p24 jacket is worn over a top, so a top
    without one disappears under that jacket."""
    if typ != "top":
        return None
    from auto_layer import companion_under
    jacket = os.path.join(TRYON_DIR, "p24.webp")
    if not os.path.exists(jacket):
        print("  no p24.webp - under-p24 companion not written")
        return None
    c = companion_under(layer, jacket)
    if c is None:
        print("  under-p24 companion not written (p24 layer is empty)")
        return None
    path = out_abs[:-5] + "-under-p24.webp"
    c.save(path, quality=88)
    return path


def make_tryon(last_img_url, typ, slug, base=None):
    """Build the try-on layer for one product from its LAST gallery image.

    Rebuilds when the source image changes or the pipeline version moves, so replacing the
    image in the store is the only step needed. Never writes a layer the pipeline judged
    implausible: it keeps the previous layer and retries on the next run.
    """
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import hashlib
    from auto_layer import make_layer, quality_gate, companion_under, PIPE_VERSION
    safe = re.sub(r"[^A-Za-z0-9_-]+", "-", slug).strip("-") or "product"
    out_rel = f"assets/tryon/auto-{safe}.webp"
    out_abs = os.path.join(ROOT, out_rel)
    man = _load_manifest()
    ent = man.get(out_rel) or {}
    try:
        req = urllib.request.Request(last_img_url, headers={"User-Agent": "AM8-sync"})
        with urllib.request.urlopen(req, timeout=60) as r:
            data = r.read()
    except Exception as e:
        print(f"  try-on skipped for {slug}: image download failed ({type(e).__name__})")
        return out_rel if os.path.exists(out_abs) else None
    src = hashlib.sha256(data).hexdigest()[:16]
    if os.path.exists(out_abs) and ent.get("src") == src and ent.get("pipe") == PIPE_VERSION:
        print(f"  try-on up to date: {out_rel} src={src}")
        return out_rel
    if os.path.exists(out_abs) and not ent:
        man[out_rel] = {"src": src, "pipe": PIPE_VERSION, "adopted": True}
        comp = out_abs[:-5] + "-under-p24.webp"
        if typ == "top" and not os.path.exists(comp):
            from PIL import Image as _Im
            made = _companion(_Im.open(out_abs).convert("RGBA"), out_abs, typ)
            if made:
                man[out_rel]["under_p24"] = os.path.basename(made)
        _save_manifest(man)
        print(f"  try-on adopted the existing layer: {out_rel} src={src} "
              f"(replace the last gallery image to rebuild it)")
        return out_rel
    with tempfile.NamedTemporaryFile(suffix=".img", delete=False) as f:
        f.write(data)
        tmp = f.name
    try:
        ok, ginfo = quality_gate(tmp)
        if not ok:
            print(f"  try-on skipped for {slug}: quality gate {ginfo} "
                  f"(last gallery image must be a single piece on a plain backdrop, "
                  f"or the model wearing it)")
            return out_rel if os.path.exists(out_abs) else None
        layer, info = make_layer(tmp, typ, base)
        if layer is None:
            kept = "kept the previous layer" if os.path.exists(out_abs) else "no layer written"
            print(f"  try-on SKIPPED for {slug}: {info.get('skipped')} - {kept}")
            return out_rel if os.path.exists(out_abs) else None
        os.makedirs(TRYON_DIR, exist_ok=True)
        layer.save(out_abs, quality=88)
        comp = _companion(layer, out_abs, typ)
        man[out_rel] = {"src": src, "pipe": PIPE_VERSION,
                        "built": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                        **({"under_p24": os.path.basename(comp)} if comp else {}),
                        **{k: v for k, v in info.items() if k not in ("source",)}}
        _save_manifest(man)
        print(f"  try-on layer built: {out_rel} path={info.get('path')} "
              f"S={info.get('S')} garment={info.get('garment_area')} gate={ginfo}")
        return out_rel
    except Exception as e:
        print(f"  try-on skipped for {slug}: {type(e).__name__}: {e}")
        return out_rel if os.path.exists(out_abs) else None
    finally:
        try:
            os.unlink(tmp)
        except OSError:
            pass


def _base_model():
    p = os.path.join(ROOT, "assets", "tryon", "base.webp")
    if os.path.exists(p):
        from PIL import Image
        return Image.open(p).convert("RGBA")
    return None


def main():
    base = _base_model()
    fixture = os.environ.get("AM8_FIXTURE")
    key = os.environ.get("EASYORDERS_API_KEY", "").strip()
    if fixture:
        remote = json.load(open(fixture))
        if isinstance(remote, dict):
            remote = remote.get("data") or []
    else:
        if not key:
            print("EASYORDERS_API_KEY secret is missing - nothing synced."); return 0
        remote = fetch_products(key)
    print(f"store products fetched: {len(remote)}")

    src = open(JS, encoding="utf-8").read()
    m = re.search(r"const PRODUCTS = (\[.*?\]);", src, re.S)
    c = re.search(r"const CATS = (\[.*?\]);", src, re.S)
    products = json.loads(m.group(1)); cats = json.loads(c.group(1))
    known_cats = {x["slug"]: x["label"] for x in cats}
    by_slug = {p["slug"]: p for p in products}
    tryon_keys = {int(k) for k in re.findall(r"^\s*(\d+):\s*\{\s*file:", src, re.M)}
    changed, added, skipped = [], [], []

    for rp in remote:
        slug = rp.get("slug")
        if not slug:
            continue
        price = rp.get("sale_price") or rp.get("price")
        try:
            price = int(round(float(price)))
        except (TypeError, ValueError):
            skipped.append((slug, "no price")); continue
        sizes = sizes_of(rp)
        if slug in by_slug:
            p = by_slug[slug]
            if p["price"] != price:
                p["price"] = price; changed.append(slug)
            if sizes and p.get("sizes") != sizes:
                p["sizes"] = sizes; changed.append(slug + " sizes")
            imgs = images_of(rp)
            # Sync-added products (remote store images) follow the store gallery,
            # so fixing/adding gallery photos in EasyOrders reaches the site.
            # Curated products (local assets) keep their curated gallery.
            if imgs and str(p.get("img", "")).startswith("http"):
                if p.get("gallery") != imgs:
                    p["gallery"] = imgs; p["img"] = imgs[0]
                    changed.append(slug + " gallery")
            # Retry try-on for any product still missing a layer: if the first
            # sync skipped it (bad last image), fixing the gallery in the store
            # is enough — the next sync builds the layer. No manual step.
            # Every product is checked every run: make_tryon rebuilds only when the last
            # gallery image changed or the pipeline version moved, so replacing the image in
            # the store is the whole job. A layer that was never published gets added here.
            typ = CAT_TYPE.get(p.get("cat"))
            if typ and imgs:
                layer = make_tryon(imgs[-1], typ, slug, base)
                if layer and p["i"] not in tryon_keys:
                    entry = (f"  {p['i']}: {{ file: abs('{layer}'), type: '{typ}', z: {Z[typ]} }},\n")
                    src = src.replace("const TRYON = {\n", "const TRYON = {\n" + entry, 1)
                    tryon_keys.add(p["i"]); changed.append(slug + " tryon")
            continue
        cat = cat_slug_of(rp, known_cats, category_slugs(key))
        imgs = images_of(rp)
        if not cat:
            skipped.append((slug, "unknown category")); continue
        if not imgs:
            skipped.append((slug, "no images")); continue
        p = {"name": rp.get("name") or slug, "price": price, "slug": slug,
             "img": imgs[0], "cat": cat, "w": 720, "h": 864,
             "catname": known_cats[cat], "i": len(products), "cut": False,
             "sizes": sizes, "gallery": imgs}
        products.append(p); by_slug[slug] = p; added.append(slug)
        typ = CAT_TYPE.get(cat)
        if typ:
            layer = make_tryon(imgs[-1], typ, slug, base)
            if layer:
                entry = (f"  {p['i']}: {{ file: abs('{layer}'), type: '{typ}', z: {Z[typ]} }},\n")
                src = src.replace("const TRYON = {\n", "const TRYON = {\n" + entry, 1)

    store_slugs = {rp.get("slug") for rp in remote}
    missing = [p["slug"] for p in products if p["slug"] not in store_slugs]
    if missing:
        print("in site but not in store (kept, human decision):", ", ".join(missing))
    for s, why in skipped:
        print(f"skipped {s}: {why}")
    print(f"added: {added or '-'} | updated: {changed or '-'}")
    if not added and not changed:
        print("no changes - am8.js untouched"); return 0
    src = src[:m.start(1)] + json.dumps(products, ensure_ascii=False) + src[m.end(1):]
    open(JS, "w", encoding="utf-8").write(src)
    print(f"am8.js updated: {len(products)} products")
    return 0


if __name__ == "__main__":
    sys.exit(main())
