"""Image -> 14 numbers that describe 'does this look like night?'. Must match web/js/features.js exactly."""
import numpy as np
from PIL import Image

TW, TH = 80, 60          # tile size
R0, R1 = 7, 53           # rows kept (drops the info banners at top and bottom)
NAMES = ["sat", "mean", "p10", "p50", "p90", "top_mean", "mid_mean", "bot_mean", "top_p50",
         "dark_frac", "bright_frac", "std", "top_minus_bot", "colour_frac"]

def tile_from_file(path_or_file):
    im = Image.open(path_or_file)
    im.draft("RGB", (320, 240))
    return np.asarray(im.convert("RGB").resize((TW, TH), Image.BOX), dtype=np.uint8)

def features(tile):
    """tile: (60,80,3) uint8 -> feature vector."""
    a = tile[R0:R1].astype(np.float32)
    g = a.mean(2)
    sat = a.max(2) - a.min(2)
    h = g.shape[0]
    top, mid, bot = g[: h // 3], g[h // 3: 2 * h // 3], g[2 * h // 3:]
    q = np.percentile(g, [10, 50, 90])
    return np.array([
        min(sat.mean(), 40), g.mean(), q[0], q[1], q[2],
        top.mean(), mid.mean(), bot.mean(), np.median(top),
        (g < 25).mean(), (g > 200).mean(), g.std(), top.mean() - bot.mean(), (sat > 12).mean(),
    ], dtype=np.float32)
