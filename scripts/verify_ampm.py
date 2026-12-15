"""Verify the 12 AM -> 12 PM metadata bug in Caltech Camera Traps by OCR-reading the printed banner."""
import json,random,io,re,sys,urllib.request,collections
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageOps
import pytesseract
random.seed(21)
J=sys.argv[1]; N=int(sys.argv[2])
imgs=json.load(open(J))['images']
h12=[i for i in imgs if i.get('date_captured','')[11:13]=='12']
print("images with date_captured:",sum(1 for i in imgs if len(i.get('date_captured',''))>15),"hour 12:",len(h12),"hour 00:",sum(1 for i in imgs if i.get('date_captured','')[11:13]=='00'))
s=random.sample(h12,N)
def ocr(i):
    try:
        im=Image.open(io.BytesIO(urllib.request.urlopen("https://storage.googleapis.com/public-datasets-lila/caltech-unzipped/cct_images/"+i['file_name'],timeout=40).read())).convert('L')
        W,H=im.size; res=[]
        for box in ((0,0,W//2,int(H*.04)),(0,int(H*.95),W//2,H)):
            c=im.crop(box); c=c.resize((c.width*3,c.height*3)); 
            for inv in (False,True):
                t=pytesseract.image_to_string(ImageOps.invert(c) if inv else c,config='--psm 7')
                m=re.search(r'(\d{1,2}):(\d\d)(?::(\d\d))?\s*([AP])M',t.upper().replace('0M','AM'))
                if m: return i,m.group(4)+"M",m.group(1)
    except Exception as e: pass
    return i,None,None
with ThreadPoolExecutor(2) as ex: R=list(ex.map(ocr,s))
c=collections.Counter(r[1] for r in R); print(c)
ok=c['AM']+c['PM']
print(f"read banner on {ok}/{N}; AM share among readable = {c['AM']/max(ok,1):.3f}")
import math; p=c['AM']/max(ok,1); se=math.sqrt(p*(1-p)/max(ok,1)); print("95% CI",round(p-1.96*se,3),round(p+1.96*se,3))
json.dump([(r[0]['file_name'],r[0]['date_captured'],r[1]) for r in R],open('/home/claude/suncheck/data/ampm_ocr.json','w'))
