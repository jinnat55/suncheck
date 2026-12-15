"""Evidence cards for the AM/PM bug: photo + the camera's own printed banner next to the dataset's timestamp."""
import io, json, re, random, urllib.request
from PIL import Image, ImageOps, ImageDraw
import pytesseract
random.seed(8)
B = "https://storage.googleapis.com/public-datasets-lila/caltech-unzipped/cct_images/"
am = [x for x in json.load(open("data/ampm_ocr.json")) if x[2] == "AM"]
random.shuffle(am); cards = []
for fn, meta, _ in am:
    if len(cards) == 8: break
    im = Image.open(io.BytesIO(urllib.request.urlopen(B + fn, timeout=40).read())).convert("RGB"); W, H = im.size
    for box in ((0, 0, W // 2, int(H * .04)), (0, int(H * .95), W // 2, H)):
        strip = im.crop(box); g = strip.convert("L").resize((strip.width * 3, strip.height * 3)); text = None
        for inv in (False, True):
            t = pytesseract.image_to_string(ImageOps.invert(g) if inv else g, config="--psm 7").upper().replace("0M", "AM")
            m = re.search(r"(\d{1,2}:\d\d(?::\d\d)?)\s*AM", t)
            if m and meta[11:].startswith(m.group(1)[:5]) and m.group(1).startswith("12:"): text = m.group(1); break
        if text: break
    if not text: continue
    ph = im.resize((360, int(360 * H / W)), Image.LANCZOS); st = strip.resize((360, max(24, int(strip.height * 360 / strip.width * 2))), Image.LANCZOS)
    card = Image.new("RGB", (360, ph.height + st.height + 4), "black"); card.paste(ph, (0, 0)); card.paste(st, (0, ph.height + 4))
    out = f"finding_{len(cards)}.jpg"; card.save("web/demo/" + out, quality=78)
    cards.append(dict(img=out, meta=meta[11:16] + " (noon hour)", banner=text[:5] + " AM"))
    print(fn, meta, text)
json.dump(cards, open("web/demo/finding.json", "w"))
