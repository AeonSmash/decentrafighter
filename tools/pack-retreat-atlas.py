"""Copy existing retreat cells to one atlas; no pose edits or timing changes."""
from pathlib import Path
from PIL import Image
import json,shutil
R=Path(__file__).resolve().parents[1]
for edition,size in [('scene',192),('portable',64)]:
 root=R/'public/art'/edition;p=root/'tendai.json';m=json.loads(p.read_text());clip=m['animations']['walk-back'];out=Image.new('RGBA',(1024,1024));tiles=[]
 for f in clip['frames']:
  tiles.append(Image.open(root/f['sheet']).convert('RGBA').crop((f['x'],f['y'],f['x']+size,f['y']+size)))
 for i,(f,im) in enumerate(zip(clip['frames'],tiles)):
  x=i%3*size;y=i//3*size;out.paste(im,(x,y));f.update(x=x,y=y,sheet='tendai-retreat.png')
 out.save(root/'tendai-retreat.png',optimize=True);p.write_text(json.dumps(m,separators=(',',':')),encoding='utf-8')
 if edition=='scene':
  shutil.copyfile(p,R/'src/art/tendai.json');shutil.copyfile(root/'tendai-retreat.png',R/'scene/assets/art/tendai-retreat.png')
print('Six unchanged retreat poses now share a single atlas in both editions.')
