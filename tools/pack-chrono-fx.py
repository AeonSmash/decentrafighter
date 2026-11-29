"""Crop/register original VFX; no creative pixel synthesis."""
from pathlib import Path
import json,shutil
from PIL import Image
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/chrono-t-v1/source';O=R/'public/art/chrono-t-v1'
out=Image.new('RGBA',(1024,1024));m={'sheet':'fx.png','clips':{}}
for n,name in enumerate(['meteor-fx','meteor-burst','mural-friends']):
 im=Image.open(A/f'{name}.png').convert('RGBA');cells=[]
 for i in range(10):
  l=round(i%5*im.width/5);t=round(i//5*im.height/2);r=round((i%5+1)*im.width/5);b=round((i//5+1)*im.height/2)
  cut=im.crop((l,t,r,b));cut.thumbnail((124,124),Image.Resampling.LANCZOS);slot=n*10+i;x=slot%8*128;y=slot//8*128
  out.paste(cut,(x+(128-cut.width)//2,y+(128-cut.height)//2));cells.append({'sheet':'fx.png','x':x,'y':y,'w':128,'h':128})
 m['clips'][name]=cells
out.save(O/'fx.png',optimize=True);shutil.copy2(O/'fx.png',R/'scene/assets/art/chrono-t-v1/fx.png')
(R/'src/art/chrono-fx.json').write_text(json.dumps(m,indent=2)+'\n')
# Portrait from the approved original model, preserving eyes and clothing.
im=Image.open(R/'assets/concepts/chrono-t-v1/character-study.png').convert('RGBA')
print('Study dimensions',im.size)
print('FX bytes', (O/'fx.png').stat().st_size)
