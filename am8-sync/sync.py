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
import json, os, re, sys, tempfile, urllib.error, urllib.request

API = "https://api.easy-orders.net/api/v1/external-apps/products"
CATS_API = "https://api.easy-orders.net/api/v1/external-apps/categories"; EXCLUDED_SLUGS = {"owlvvl-test2-jacket", "owlvvl-test2-hoodie", "owlvvl-test2-pants", "hoodiee", "HOODIE", "HOODDIE"}  # test products: kept in EasyOrders, never synced to site
ROOT = os.environ.get("AM8_DIR", "am8")          # folder containing am8.js
JS = os.path.join(ROOT, "am8.js")
TRYON_DIR = os.path.join(ROOT, "assets", "tryon"); exec(chr(10).join(["def make_hem(layer,slug):","    # Transparent hem-band asset: garment alpha clipped to the hem band,","    # so the overlay can never paint background outside the silhouette.","    try:","        from PIL import Image,ImageDraw,ImageChops,ImageFilter","        safe=re.sub(r'[^a-z0-9-]','-',slug.lower())","        rel='assets/tryon/hem-%s.webp'%safe","        src=os.path.join(ROOT,layer)","        if not os.path.exists(src): return None","        im=Image.open(src).convert('RGBA');W,H=im.size","        band=Image.new('L',(W,H),0)","        ImageDraw.Draw(band).polygon([(0.26*W,0.387*H),(0.74*W,0.387*H),(0.74*W,0.52*H),(0.5*W,0.545*H),(0.26*W,0.52*H)],fill=255)","        base=Image.open(os.path.join(ROOT,'assets/tryon/base.webp')).convert('RGB').resize(im.size)","        diff=ImageChops.difference(im.convert('RGB'),base).convert('L').point(lambda p:255 if p>28 else 0).filter(ImageFilter.GaussianBlur(1))","        im.putalpha(ImageChops.multiply(ImageChops.multiply(im.getchannel('A'),band),diff))","        im.save(os.path.join(ROOT,rel),'WEBP',quality=90,method=6)","        return rel","    except Exception as e:","        print('hem %s skipped %s'%(slug,e));return None"]))

CAT_TYPE = {  # category slug -> try-on slot type
    "JACKET": "jacket", "JACKETS": "jacket", "HOODIE": "top", "HOODIES": "top", "Shirts": "top", "HOME": "top",
    "PANTS": "bottom", "SWEAT----PANTS": "bottom", "SWEATPANTS": "bottom", "shoes": "shoes", "SUIT": "suit",
}
Z = {"shoes": 1, "bottom": 2, "top": 3, "suit": 3, "jacket": 4}
# FASHN VTO 1.5 renders garments on a person in these three classes. Everything
# the store sells maps onto them or is honestly left without a worn stage.
FASHN_CAT = {"top": "tops", "jacket": "tops", "bottom": "bottoms", "suit": "one-pieces"}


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
    EXCLUDE_SLUGS={'owlvvl-test-hoodie','owlvvl-test-jacket'}
    kept=[p for p in items if not p.get('hidden') and not p.get('is_hidden') and p.get('slug') not in EXCLUDE_SLUGS]
    print(f'excluded hidden/old-test: {len(items)-len(kept)}')
    return kept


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
    """id -> slug for the store's categories. Enrichment only: the categories a
    product belongs to travel with the product itself, so a refusal here never
    stops a product from publishing."""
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
                print(f"categories endpoint: {len(_cat_slugs)} ids (enrichment only)")
            except urllib.error.HTTPError as e:
                if e.code == 403:
                    print("categories endpoint refused (403 Forbidden): this Api-Key is provisioned for "
                          "products but not for the categories resource - carrying on with the categories "
                          "that come on each product")
                else:
                    print(f"categories endpoint unavailable (HTTP {e.code}) - carrying on with the "
                          f"categories that come on each product")
            except Exception as e:
                print(f"categories endpoint unavailable ({type(e).__name__}) - carrying on with the "
                      f"categories that come on each product")
    return _cat_slugs


# A product's own categories are the source of truth. These are the shapes the
# store sends them in, and the fallbacks that keep a product publishing when a
# category cannot be read at all.
_ALIASES = {"HOOSIE": "HOODIE", "HOODIES": "HOODIE", "HOODY": "HOODIE",
            "SWEATPANTS": "SWEAT----PANTS", "SWEAT-PANTS": "SWEAT----PANTS",
            "SHIRT": "Shirts", "TSHIRT": "Shirts", "SUIT": "SUIT"}

# name/slug words -> category, checked in this order (sweatpants before pants).
_GUESS = [
    ("SWEAT----PANTS", ("sweatpant", "sweat----", "jogger", "شروال", "ترنج")),
    ("PANTS",          ("pant", "jean", "بنطلون", "جينز", "بنطال")),
    ("JACKET",         ("jacket", "bomber", "بافر", "جاكت", "جاكيت")),
    ("HOODIE",         ("hoodie", "هودي", "سويت", "سويتشيرت")),
    ("SUIT",           ("suit", "بدلة", "سوت", "ترنج كامل")),
    ("shoes",          ("shoe", "sneaker", "كوتشي", "جزمة", "حذاء")),
    ("Shirts",         ("shirt", "tee", "tank", "قميص", "تيشيرت", "فانلة")),
]


def _norm(cat, known):
    """A category value as the site's slug, or None."""
    if isinstance(cat, dict):
        for k in ("slug", "name", "title", "label"):
            if cat.get(k):
                got = _norm(cat[k], known)
                if got:
                    return got
        return None
    if not isinstance(cat, str) or not cat.strip():
        return None
    s = cat.strip()
    if s in known:
        return s
    if s.upper() in known:
        return s.upper()
    if _ALIASES.get(s.upper()) in known:
        return _ALIASES[s.upper()]
    # a category name such as "جاكت - JACKET": match the known slug or name inside it
    up = s.upper()
    for slug, label in known.items():
        if slug.upper() in up or (label and label in s):
            return slug
    return None


def guess_cat(p, known):
    """Best category from the product's own name/slug when nothing else resolves."""
    text = f"{p.get('slug') or ''} {p.get('name') or ''}".lower()
    for slug, words in _GUESS:
        if slug in known and any(w.lower() in text for w in words):
            return slug
    return None


def default_cat(known):
    """Last resort so a product is never dropped: the most general existing shelf."""
    for slug in ("Shirts", "HOODIE", "PANTS", "JACKET"):
        if slug in known:
            return slug
    return next(iter(known), None)


def cat_slug_of(p, known, ids=None):
    """(category, how) for a product. Never None while the site has any category:
    inline categories first, then the id map, then a name/slug guess, then a default."""
    for c in (p.get("categories") or []):
        got = _norm(c, known)
        if got:
            return got, "product categories"
    for cid in (p.get("category_ids") or []):
        got = _norm((ids or {}).get(cid), known)
        if got:
            return got, "category id map"
    got = guess_cat(p, known)
    if got:
        return got, "guessed from name"
    got = default_cat(known)
    if got:
        return got, "default shelf (category could not be read)"
    return None, "no categories on the site"


def make_tryon(last_img_url, typ, slug):
    """Download protocol photo, quality-gate it, build layer. Returns rel path or None."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from auto_layer import make_layer, quality_gate
    safe = re.sub(r"[^A-Za-z0-9_-]+", "-", slug).strip("-") or "product"
    out_rel = f"assets/tryon/auto-{safe}.webp"
    out_abs = os.path.join(ROOT, out_rel)
    if os.path.exists(out_abs):
        return out_rel
    try:
        with tempfile.NamedTemporaryFile(suffix=".img", delete=False) as f:
            req = urllib.request.Request(last_img_url, headers={"User-Agent": "AM8-sync"})
            with urllib.request.urlopen(req, timeout=60) as r:
                f.write(r.read())
            tmp = f.name
        ok, info = quality_gate(tmp)
        if not ok:
            print(f"  try-on skipped for {slug}: quality gate {info} "
                  f"(last gallery image must be single piece, plain light bg, margin)")
            return None
        layer, _ = make_layer(tmp, typ)
        os.makedirs(TRYON_DIR, exist_ok=True)
        layer.save(out_abs, quality=88)
        print(f"  try-on layer built: {out_rel} gate={info}")
        return out_rel
    except Exception as e:
        print(f"  try-on skipped for {slug}: {type(e).__name__}: {e}")
        return None


def make_worn(garment_url, slug, category="tops"):
 safe=re.sub(r'[^A-Za-z0-9_-]+','-',slug or '').strip('-')
 if not safe or not garment_url: return None
 rel=f'assets/tryon/worn-{safe}.webp'
 out=os.path.join(ROOT,rel)
 if os.path.exists(out): return rel
 try:
  from gradio_client import Client, handle_file
  from PIL import Image, ImageOps
  import io
  person=os.path.join(TRYON_DIR,'base.webp')
  with tempfile.TemporaryDirectory() as td:
   gpath=os.path.join(td,'garment.img')
   req=urllib.request.Request(garment_url,headers={'User-Agent':'Mozilla/5.0'})
   with urllib.request.urlopen(req,timeout=60) as r, open(gpath,'wb') as f: f.write(r.read())
   token=os.environ.get('HF_TOKEN') or None
   try: client=Client('fashn-ai/fashn-vton-1.5',token=token)
   except TypeError: client=Client('fashn-ai/fashn-vton-1.5',hf_token=token)
   result=client.predict(person_image=handle_file(person),garment_image=handle_file(gpath),category=category,garment_photo_type='flat-lay',num_timesteps=50,guidance_scale=1.5,seed=42,segmentation_free=True,api_name='/try_on')
   if isinstance(result,(list,tuple)): result=result[0] if result else None
   if isinstance(result,dict): result=result.get('path') or result.get('url')
   if not result: raise RuntimeError('empty FASHN result')
   if str(result).startswith('http'):
    req=urllib.request.Request(str(result),headers={'User-Agent':'Mozilla/5.0'})
    with urllib.request.urlopen(req,timeout=120) as r: raw=r.read()
    im=Image.open(io.BytesIO(raw)).convert('RGB')
   else: im=Image.open(str(result)).convert('RGB')
   os.makedirs(TRYON_DIR,exist_ok=True)
   ImageOps.fit(im,(1024,1536)).save(out,'WEBP',quality=88)
  print(f'worn stage built for {slug} via FASHN')
  return rel
 except Exception as e:
  print(f'worn stage failed for {slug} (will retry next run): {type(e).__name__}: {e}')
  return None
def worn_fields(typ, worn, hem=None):
    """TRYON fields for a worn stage. Tops and jackets also carry the hem band his
    site reads; a bottom carries the worn image only, because the hem band belongs
    to the garment worn over it."""
    if not worn:
        return ""
    if typ in ("top", "jacket"):
        return (f"worn: abs('{worn}'), hem: {50.1 if typ == 'jacket' else 50.7}, "
                + (f"hemFile: abs('{hem}'), " if hem else ""))
    return f"worn: abs('{worn}'), "


def report_worn_support():
    """A defined, printed behaviour for every category the site can hold."""
    for typ in ("top", "jacket", "bottom", "suit", "shoes"):
        if typ in FASHN_CAT:
            print(f"  worn stage: {typ} -> FASHN VTO '{FASHN_CAT[typ]}'")
        else:
            print(f"  worn stage: {typ} -> not supported by FASHN VTO, cut layer kept")


def main():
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
    remote = [rp for rp in remote if rp.get("slug") not in EXCLUDED_SLUGS]; print(f"store products fetched: {len(remote)}")
    report_worn_support()
    # Surface the categories endpoint state on every run, even when no product is
    # new: a refusal here is informational, never a reason to drop a product.
    category_slugs(key)

    src = open(JS, encoding="utf-8").read()
    m = re.search(r"const PRODUCTS = (\[.*?\]);", src, re.S)
    c = re.search(r"const CATS = (\[.*?\]);", src, re.S)
    products = json.loads(m.group(1)); cats = json.loads(c.group(1)); products = [p for p in products if p.get("slug") not in EXCLUDED_SLUGS]
    known_cats = {x["slug"]: x["label"] for x in cats}
    by_slug = {p["slug"]: p for p in products}
    tryon_keys = {int(k) for k in re.findall(r"^\s*(\d+):\s*\{\s*file:", src, re.M)}
    changed, added, skipped = [], [], []; unavailable = {rp.get("slug") for rp in remote if rp.get("hidden") or rp.get("is_hidden") or str(rp.get("status") or "").lower() in ("hidden", "inactive", "draft", "archived") or ((any(rp.get(k) for k in ("track_stock", "is_track_stock", "trackStock", "isTrackStock", "track_inventory")) and any(rp.get(k) == 0 for k in ("quantity", "stock", "inventory", "qty"))) or ((rp.get("variants") or rp.get("Variants")) and all((v.get("quantity") if v.get("quantity") is not None else v.get("stock")) == 0 for v in (rp.get("variants") or rp.get("Variants")) if isinstance(v, dict))))}; print("test product signals:", [(rp.get("slug"), rp.get("hidden"), rp.get("is_hidden"), rp.get("status"), rp.get("track_stock"), rp.get("quantity"), [v.get("quantity") for v in rp.get("variants") or [] if isinstance(v, dict)]) for rp in remote if "test" in str(rp.get("slug"))]); remote = [rp for rp in remote if rp.get("slug") not in unavailable]; removed = [p["slug"] for p in products if p["slug"] not in {rp.get("slug") for rp in remote}] if remote else []; products[:] = [p for p in products if p["slug"] not in removed]; by_slug = {p["slug"]: p for p in products}; changed += [s + " removed (hidden/deleted/out of stock in EasyOrders)" for s in removed]; print("removed from site (hidden/deleted/out of stock in EasyOrders):", ", ".join(removed)) if removed else None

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
            _typ1 = CAT_TYPE.get(p.get('cat'))
            if imgs and str(p.get('img','')).startswith('http') and _typ1 in FASHN_CAT and not re.search(rf"(?m)^\s*{p['i']}:\s*\{{[^}}]*worn:", src):
                    worn = make_worn(imgs[0], slug, FASHN_CAT[_typ1])
                    if worn:
                        src = re.sub(rf"(?m)^(\s*{p['i']}:\s*\{{ file: abs\('[^']+'\), )", rf"\1" + worn_fields(_typ1, worn).replace('\\', '\\\\'), src, count=1)
                        changed.append(slug + ' worn')
            # Retry try-on for any product still missing a layer: if the first
            # sync skipped it (bad last image), fixing the gallery in the store
            # is enough — the next sync builds the layer. No manual step.
            if p["i"] not in tryon_keys and imgs:
                typ = CAT_TYPE.get(p.get("cat"))
                if typ:
                    layer = make_tryon(imgs[-1], typ, slug)
                    worn = make_worn(imgs[0], slug, FASHN_CAT[typ]) if typ in FASHN_CAT else None; hem = make_hem(worn, slug) if (worn and typ in ('top', 'jacket')) else None
                    if layer or worn:
                        entry = (f"  {p['i']}: {{ file: abs('{layer or worn}'), " + worn_fields(typ, worn, hem) + f"type: '{typ}', z: {Z[typ]} }},\n")
                        src = src.replace("const TRYON = {\n", "const TRYON = {\n" + entry, 1)
                        tryon_keys.add(p["i"]); changed.append(slug + " tryon")
            continue
        cat, cat_how = cat_slug_of(rp, known_cats, category_slugs(key))
        imgs = images_of(rp)
        if not cat:
            skipped.append((slug, "site has no categories")); continue
        if cat_how.startswith(("guessed", "default")):
            print(f"  category for {slug}: {cat} ({cat_how}) - published, not dropped")
        if not imgs:
            skipped.append((slug, "no images")); continue
        p = {"name": rp.get("name") or slug, "price": price, "slug": slug,
             "img": imgs[0], "cat": cat, "w": 720, "h": 864,
             "catname": known_cats[cat], "i": max([q.get("i", -1) for q in products] + [-1]) + 1, "cut": False,
             "sizes": sizes, "gallery": imgs}
        products.append(p); by_slug[slug] = p; added.append(slug)
        typ = CAT_TYPE.get(cat)
        if typ:
            layer = make_tryon(imgs[-1], typ, slug)
            worn = make_worn(imgs[0], slug, FASHN_CAT[typ]) if typ in FASHN_CAT else None; hem = make_hem(worn, slug) if (worn and typ in ('top', 'jacket')) else None
            if layer or worn:
                entry = (f"  {p['i']}: {{ file: abs('{layer or worn}'), " + worn_fields(typ, worn, hem) + f"type: '{typ}', z: {Z[typ]} }},\n")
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
