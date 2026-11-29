"""Original code-authored flame/smoke atlas, supersampled and deterministic.
Presentation prototype, not photographed fire. No borrowed art or paid service.
"""
from PIL import Image,ImageDraw,ImageFilter
from pathlib import Path
import math,shutil
R=Path(__file__).resolve().parents[1];S=3;atlas=Image.new('RGBA',(1024,1024))
for i in range(16):
 im=Image.new('RGBA',(256*S,256*S));d=ImageDraw.Draw(im)
 if i<8:
  phase=i*math.pi/4
  for j,(width,height,color) in enumerate([(76,205,(250,90,12,150)),(53,165,(255,158,25,220)),(27,110,(255,237,151,245))]):
   pts=[]
   for n in range(81):
    t=n/80;cy=226-height*t;cx=128+math.sin(t*6+phase)*24*t;w=width*(1-t)**.65*(.76+.24*math.sin(t*14+phase))
    pts.append(((cx-w)*S,cy*S))
   for n in range(80,-1,-1):
    t=n/80;cy=226-height*t;cx=128+math.sin(t*6+phase)*24*t;w=width*(1-t)**.65*(.76+.24*math.sin(t*14+phase))
    pts.append(((cx+w)*S,cy*S))
   d.polygon(pts,fill=color)
  im=im.filter(ImageFilter.GaussianBlur(1.8*S))
 else:
  age=(i-8)/7
  for j in range(6):
   x=128+math.sin(j*2.4+i*.5)*(22+age*17);y=180-j*21-age*15;r=22+j*3+age*12
   d.ellipse(((x-r)*S,(y-r)*S,(x+r)*S,(y+r)*S),fill=(145+j*9,139+j*9,151+j*9,round((160-j*8)*(1-age*.65))))
  im=im.filter(ImageFilter.GaussianBlur(9*S))
 atlas.paste(im.resize((256,256),Image.Resampling.LANCZOS),((i%4)*256,(i//4)*256))
for p in [R/'public/art/effects/fire-smoke.png',R/'scene/assets/art/effects/fire-smoke.png']:
 p.parent.mkdir(parents=True,exist_ok=True);atlas.save(p,optimize=True)
print('Installed original 1024px fire/smoke atlas.')
