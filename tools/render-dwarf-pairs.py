"""Review-only composite of unmodified runtime cells and measured placements."""
from pathlib import Path
from PIL import Image,ImageDraw
import json
root=Path(__file__).resolve().parents[1]
frames=json.loads((root/'review/dwarf-throne-v1/paired-frames.json').read_text())
canvas=Image.new('RGBA',(7*400,3*330),(31,25,40,255));draw=ImageDraw.Draw(canvas)
for row in range(3):
 for col,f in enumerate(x for x in frames if x['encounter']==row+1):
  ox=col*400;oy=row*330;layers=[]
  for role in ['hero','enemy']:
   a=f[role];cell=a['frame'];pos=a['placement']
   src=Image.open(root/('public/art/ember-dwarf-v1' if role=='hero' else 'public/art/marionette-sprites')/cell['sheet']).convert('RGBA')
   for part in a.get('parts',[{'x':0,'y':0,'w':192,'h':192,'depth':0}]):
    x,y,w,h=[int(round(part[n])) for n in ['x','y','w','h']]
    if w<=0 or h<=0:continue
    sprite=src.crop((cell['x']+x,cell['y']+y,cell['x']+x+w,cell['y']+y+h))
    if pos['facing']<0:sprite=sprite.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    left=pos['x']+((x-96) if pos['facing']>0 else 96-x-w)
    top=pos['y']+168-y
    layers.append((pos['depth']+part['depth'],sprite.resize((w*2,h*2),Image.Resampling.NEAREST),(round(ox+200+(left-170)*2),round(oy+290-top*2))))
  draw.line((ox,oy+290,ox+400,oy+290),fill='#c1a77a')
  for _,sprite,xy in sorted(layers,key=lambda a:-a[0]):canvas.alpha_composite(sprite,xy)
  draw.text((ox+8,oy+8),f"{f['encounter']}: {f['mark']} / {f['hero']['pose']['clip']} {f['hero']['pose']['frame']}",fill='white')
canvas.convert('RGB').save(root/'review/dwarf-throne-v1/paired-contact-review.jpg')
