"""Compile existing original lab paintings into shared padded PBR atlases.
No generated concept lighting is baked into these materials.
"""
from pathlib import Path
import json, hashlib
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT.parent/'decentraland-asset-lab/wearables/production/materials/midnight-marionette-v2'
OUT=ROOT/'assets/models/marionette-cast-v1/textures'
OUT.mkdir(parents=True,exist_ok=True)
regions={'wood':(0,0,512,1024),'porcelain':(512,0,1024,768),'dark':(512,768,768,1024),'amber':(768,768,1024,1024),'velvet':(0,0,768,1024),'gold':(768,0,1024,1024)}
receipt={'source':'Original Midnight Marionette lab paintings; copied and compiled, originals preserved','resolution':1024,'padding':8,'normal':'Gentle tangent-space surface relief derived from painting luminance; not a high-poly bake','occlusion':'Constant 1; no false claim of geometry AO bake','intentionalOverlap':'Reusable material strips and projected patches; every rigid component reuses its material region','sources':{},'regions':regions}
for atlas,tiles in [('body',['wood','porcelain','dark','amber']),('costume',['velvet','gold'])]:
    base=np.zeros((1024,1024,3),dtype=np.uint8)
    orm=np.full_like(base,255);normal=np.full_like(base,(128,128,255))
    for tile in tiles:
        x0,y0,x1,y1=regions[tile];w,h=x1-x0,y1-y0
        file=SOURCE/({'wood':'walnut'}.get(tile,tile)+'-source.png')
        if file.exists():
            im=Image.open(file).convert('RGB').resize((w-16,h-16),Image.Resampling.LANCZOS)
            patch=np.pad(np.asarray(im),((8,8),(8,8),(0,0)),mode='edge')
            receipt['sources'][str(file.relative_to(ROOT.parent))]=hashlib.sha256(file.read_bytes()).hexdigest()
        else: patch=np.full((h,w,3),(18,13,16) if tile=='dark' else (233,141,35),dtype=np.uint8)
        base[y0:y1,x0:x1]=patch
        rough,metal={'wood':(.66,0),'porcelain':(.32,0),'dark':(.8,0),'amber':(.3,.2),'velvet':(.92,0),'gold':(.35,.88)}[tile]
        orm[y0:y1,x0:x1]=(255,round(rough*255),round(metal*255))
        height=np.asarray(Image.fromarray(patch).convert('L'),dtype=float)/255
        gy,gx=np.gradient(height);strength={'wood':.55,'velvet':.2,'gold':.35}.get(tile,.1)
        n=np.stack((-gx*strength,-gy*strength,np.ones_like(gx)),axis=2);n/=np.linalg.norm(n,axis=2,keepdims=True)
        normal[y0:y1,x0:x1]=np.uint8(np.clip((n*.5+.5)*255,0,255))
    for suffix,pixels in [('base-color',base),('normal',normal),('orm',orm)]: Image.fromarray(pixels).save(OUT/f'{atlas}-{suffix}.png')
(OUT/'material-provenance.json').write_text(json.dumps(receipt,indent=2)+'\n')
print('Wrote six shared 1024px maps with padded regions.')
