"""JS vs Python parity: (1) identical tiles -> identical features and forest output; (2) thumbs through the browser's canvas resize vs PIL."""
import asyncio, json, numpy as np, joblib, glob
from PIL import Image
from playwright.async_api import async_playwright
from suncheck.features import features, tile_from_file
rf = joblib.load("data/forest_final.joblib")
z = np.load("data/tiles_cct.npz"); key = [k for k in z.files if z[k].ndim == 4][0]
T = z[key][np.random.default_rng(0).choice(len(z[key]), 200, replace=False)]
demo = json.load(open("web/demo/demo.json"))
files = [f"web/demo/{p['f']}" for c in demo for p in c["photos"][:25]]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = await b.new_page()
        await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(500)
        out = await pg.evaluate("""async (tiles) => {
          const {features} = await import('/js/features.js'); const {Forest} = await import('/js/model.js');
          const f = new Forest(await (await fetch('/model.json')).json());
          const res = tiles.map(t => { const rgba = new Uint8ClampedArray(80*60*4); for (let i=0;i<4800;i++){rgba[i*4]=t[i*3];rgba[i*4+1]=t[i*3+1];rgba[i*4+2]=t[i*3+2];rgba[i*4+3]=255;} const x=features(rgba); return [x, f.predict(x)]; });
          return res; }""", [t.reshape(-1).tolist() for t in T])
        fx = np.array([o[0] for o in out]); q = np.array([o[1] for o in out])
        py = np.array([features(t) for t in T]); pq = rf.predict_proba(py)[:, 1]
        print("max feature diff", float(np.abs(fx - py).max()), "max forest diff", float(np.abs(q - pq).max()))
        res = await pg.evaluate("""async (urls) => {
          const {features} = await import('/js/features.js'); const {Forest} = await import('/js/model.js');
          const f = new Forest(await (await fetch('/model.json')).json()); const c = new OffscreenCanvas(80,60), x = c.getContext('2d', {willReadFrequently:true}); const o=[];
          for (const u of urls) { const bmp = await createImageBitmap(await (await fetch(u)).blob()); x.clearRect(0,0,80,60); x.drawImage(bmp,0,0,80,60); o.push(f.predict(features(x.getImageData(0,0,80,60).data))); }
          return o; }""", [f.replace("web", "") for f in files])
        jq = np.array(res); pq2 = rf.predict_proba(np.array([features(tile_from_file(f)) for f in files]))[:, 1]
        print("thumbs: n", len(files), "class agreement", float(((jq > .5) == (pq2 > .5)).mean()), "mean |dq|", float(np.abs(jq - pq2).mean()))
        await b.close()
asyncio.run(main())
