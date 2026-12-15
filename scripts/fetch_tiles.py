"""Download the sampled LILA images once and keep an 80x60 RGB tile of each (used to train/evaluate the night detector)."""
import csv,io,sys,urllib.request,numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
src,dst=sys.argv[1],sys.argv[2]
rows=list(csv.DictReader(open(src)))
def get(r):
    for _ in range(3):
        try:
            im=Image.open(io.BytesIO(urllib.request.urlopen(r['url'],timeout=40).read())); im.draft('RGB',(320,240))
            return np.asarray(im.convert('RGB').resize((80,60),Image.BOX),dtype=np.uint8)
        except Exception: pass
    return np.zeros((60,80,3),np.uint8)
with ThreadPoolExecutor(32) as ex: T=list(ex.map(get,rows))
np.savez_compressed(dst,tiles=np.stack(T),ok=np.array([t.any() for t in T]))
print(dst,len(T))
