"""Draw a stylised Earth texture (equirectangular) from the Natural Earth land outlines in data/land.geojson.
No satellite image is used: land and ocean colours, desert/forest/ice belts and the coastal shelf are drawn here,
so the texture is original and the only third-party input is Natural Earth (public domain).
Outputs web/earth_day.jpg (2048x1024) and web/earth_mask.png (1024x512, white = land)."""
import json, numpy as np, cv2
from PIL import Image, ImageDraw

W, H = 2048, 1024
rng = np.random.default_rng(7)
geo = json.load(open("data/land.geojson"))
S = 2                                           # draw at 2x, shrink for clean edges
mask = Image.new("L", (W * S, H * S), 0); d = ImageDraw.Draw(mask)
px = lambda lon, lat: ((lon + 180) / 360 * W * S, (90 - lat) / 180 * H * S)
for f in geo["features"]:
    for ring_i, ring in enumerate(f["geometry"]["coordinates"]):
        d.polygon([px(*p[:2]) for p in ring], fill=255 if ring_i == 0 else 0)
land = np.asarray(mask.resize((W, H), Image.LANCZOS), dtype=np.float32) / 255

def field(scale, seed):
    r = np.random.default_rng(seed).random((H // scale + 2, W // scale + 2)).astype(np.float32)
    return cv2.resize(r, (W, H), interpolation=cv2.INTER_CUBIC)

lat = 90 - (np.arange(H) + 0.5) / H * 180; LAT = np.repeat(lat[:, None], W, 1); aL = np.abs(LAT)
n1, n2, n3 = field(64, 1), field(16, 2), field(4, 3)
relief = 0.55 * n1 + 0.3 * n2 + 0.15 * n3                              # 0..1, pseudo terrain
# climate belts: deserts near 15-35 deg, rainforest at the equator, boreal/tundra poleward
desert = np.exp(-((aL - 25) / 9) ** 2) * (0.35 + 0.65 * n1)
forest = np.exp(-(aL / 14) ** 2) * (0.5 + 0.5 * n2) + 0.5 * np.exp(-((aL - 52) / 10) ** 2)
ice = np.clip((aL - 62) / 10, 0, 1) * (0.55 + 0.45 * n2)
ice = np.maximum(ice, (LAT < -66).astype(np.float32))
green = np.array([52, 98, 56]) / 255; dark = np.array([30, 70, 44]) / 255; sand = np.array([176, 150, 96]) / 255
rock = np.array([120, 108, 92]) / 255; white = np.array([240, 245, 250]) / 255
col_land = green[None, None] * (1 - desert[..., None]) + sand[None, None] * desert[..., None]
col_land = col_land * (1 - 0.55 * forest[..., None]) + dark[None, None] * 0.55 * forest[..., None] * 1.0 + col_land * 0.0
col_land = col_land * (1 - 0.35 * np.clip(relief - 0.62, 0, 1)[..., None] * 2.6) + rock[None, None] * 0.35 * np.clip(relief - 0.62, 0, 1)[..., None] * 2.6
col_land = col_land * (0.82 + 0.36 * relief[..., None])
col_land = col_land * (1 - ice[..., None]) + white[None, None] * ice[..., None]
# ocean: deeper blue offshore, turquoise shelf near the coast
near = cv2.GaussianBlur(land, (0, 0), 7)
shelf = np.clip(near * 1.5, 0, 1) ** 1.4
deep = np.array([8, 34, 78]) / 255; mid = np.array([14, 72, 128]) / 255; coast = np.array([30, 105, 150]) / 255
ocean = deep[None, None] * (1 - 0.6 * (1 - aL[..., None] / 90) ** 1.5) + mid[None, None] * 0.6 * (1 - aL[..., None] / 90) ** 1.5
ocean = ocean * (1 - shelf[..., None]) + coast[None, None] * shelf[..., None]
ocean = ocean * (0.94 + 0.12 * n2[..., None])
t_ = np.clip((aL - 70) / 18, 0, 1); sea_ice = t_ * t_ * (3 - 2 * t_) * (1 - land)
ocean = ocean * (1 - 0.7 * sea_ice[..., None]) + white[None, None] * 0.7 * sea_ice[..., None] * (0.85 + 0.15 * n2[..., None])
img = col_land * land[..., None] + ocean * (1 - land[..., None])
# soft coastline highlight
edge = np.clip(cv2.GaussianBlur(land, (0, 0), 1.2) - cv2.GaussianBlur(land, (0, 0), 3.5), 0, 1)
img = np.clip(img + edge[..., None] * 0.10, 0, 1)
cv2.imwrite("web/earth_day.jpg", cv2.cvtColor((img * 255).astype(np.uint8), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 86])
cv2.imwrite("web/earth_mask.png", cv2.resize((land * 255).astype(np.uint8), (1024, 512), interpolation=cv2.INTER_AREA))
print("ok", img.shape)
