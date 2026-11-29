"""Pack original menu artwork and draw editable geometric UI plates. No combat art changes."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import json,hashlib,shutil,math
R=Path(__file__).resolve().parents[1];S=R/'assets/ui/fighter-select-v1';O=R/'public/art/fighter-select-v1'
O.mkdir(parents=True,exist_ok=True)
for src,name,size in [('portraits-source.png','portraits.png',(1024,512)),('theatre-source.png','theatre.png',(1024,576))]:
 Image.open(S/src).convert('RGB').resize(size,Image.Resampling.LANCZOS).save(O/name,optimize=True)
def font(n):return ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',n)
def plate(name,w,h,fill,edge,cut=16):
 im=Image.new('RGBA',(w,h));d=ImageDraw.Draw(im)
 points=[(cut,2),(w-3,2),(w-3,h-cut),(w-cut,h-3),(2,h-3),(2,cut)]
 d.polygon(points,fill=fill);d.line(points+[points[0]],fill=edge,width=3)
 d.line([(cut+6,8),(w-12,8)],fill=edge,width=1)
 d.line([(10,h-10),(w-cut-8,h-10)],fill=edge,width=1)
 im.save(O/name,optimize=True);return im
plate('panel.png',512,256,'#11111ded','#665073')
plate('button.png',512,96,'#30243f','#977893')
plate('button-active.png',512,96,'#ebbb55','#fff0a8')
plate('button-muted.png',512,96,'#1b1c2c','#4a4e68')
for active in [False,True,'white']:
 im=Image.new('RGBA',(256,256));d=ImageDraw.Draw(im);c='#ffffff' if active=='white' else '#ffe38a' if active else '#78647c'
 d.rectangle((3,3,252,252),outline=c,width=4);d.rectangle((10,10,245,245),outline=c,width=1)
 for x,y,sx,sy in [(0,0,1,1),(255,0,-1,1),(0,255,1,-1),(255,255,-1,-1)]:
  d.line([(x,y+sy*40),(x,y),(x+sx*40,y)],fill=c,width=10)
 im.save(O/('frame-white.png' if active=='white' else 'frame-active.png' if active else 'frame.png'),optimize=True)
 if active=='white':im.filter(ImageFilter.GaussianBlur(4)).save(O/'frame-glow.png',optimize=True)

# Original brass proscenium frame. Supersampled linework, open alpha interior,
# chamfered corners, acanthus-like curls and small violet enamel settings.
W,H=1024,768;AA=2
im=Image.new('RGBA',(W*AA,H*AA));d=ImageDraw.Draw(im)
def line(points,color,width=1):d.line([(round(x*AA),round(y*AA)) for x,y in points],fill=color,width=round(width*AA),joint='curve')
def poly(points,fill):d.polygon([(round(x*AA),round(y*AA)) for x,y in points],fill=fill)
def ring(inset,cut,color,width):
 x,y=inset,inset;r,b=W-inset,H-inset
 pts=[(x+cut,y),(r-cut,y),(r,y+cut),(r,b-cut),(r-cut,b),(x+cut,b),(x,b-cut),(x,y+cut),(x+cut,y)]
 line(pts,color,width)
ring(18,22,'#0a0712',26);ring(18,22,'#5c3421',19)
ring(18,22,'#d29b46',12);ring(15,22,'#ffe8a0',2)
ring(24,18,'#6f4728',3);ring(29,13,'#f4c972',2)
ring(6,28,'#bf8c43',2)
for ox,oy,sx,sy in [(0,0,1,1),(W,0,-1,1),(0,H,1,-1),(W,H,-1,-1)]:
 def trans(points):return [(ox+sx*x,oy+sy*y) for x,y in points]
 for swap in [False,True]:
  for shift in [0,22,44]:
   # Hand-drawn curl profile mirrored around each chamfer.
   pts=[(35+shift,18),(46+shift,7),(61+shift,6),(72+shift,14),(66+shift,25),(57+shift,26),(53+shift,20),(59+shift,17)]
   if swap:pts=[(y,x) for x,y in pts]
   line(trans(pts),'#40251d',6);line(trans(pts),'#eac06c',3)
  leaf=[(69,17),(83,4),(99,8),(88,17),(69,17)]
  if swap:leaf=[(y,x) for x,y in leaf]
  poly(trans(leaf),'#ac7339');line(trans(leaf),'#ffdf87',1)
 jewel=[(25,11),(40,25),(25,40),(11,25),(25,11)]
 poly(trans(jewel),'#e6b456');line(trans(jewel),'#fff0b5',2)
 poly(trans([(25,17),(33,25),(25,33),(17,25)]),'#583450')
 line(trans([(21,23),(25,19),(29,23)]),'#cf83a3',1)
for x,y in [(W/2,18),(W/2,H-18),(18,H/2),(W-18,H/2)]:
 poly([(x-13,y),(x,y-10),(x+13,y),(x,y+10)],'#3e241b')
 poly([(x-10,y),(x,y-7),(x+10,y),(x,y+7)],'#ffd77f')
 poly([(x-4,y),(x,y-4),(x+4,y),(x,y+4)],'#7d4767')
im.resize((W,H),Image.Resampling.LANCZOS).save(O/'ornate-border.png',optimize=True)
im=Image.new('RGBA',(1024,128));d=ImageDraw.Draw(im)
d.text((512,63),'CHOOSE YOUR FIGHTER',font=font(70),anchor='mm',fill='#000000',stroke_width=6,stroke_fill='#000000')
d.text((512,58),'CHOOSE YOUR FIGHTER',font=font(70),anchor='mm',fill='#ffdf87',stroke_width=1,stroke_fill='#fff3c6')
d.line([(65,112),(960,112)],fill='#c6834c',width=3);im.save(O/'title.png',optimize=True)
for name in ['sound','silent','arrow','check']:
 im=Image.new('RGBA',(64,64));d=ImageDraw.Draw(im);c='#ffe6a7'
 if name in ['sound','silent']:
  d.polygon([(10,25),(21,25),(34,14),(34,50),(21,39),(10,39)],fill=c)
  if name=='sound':
   d.arc((28,15,55,49),-65,65,fill=c,width=4);d.arc((30,23,43,41),-65,65,fill=c,width=3)
  else:d.line((42,22,56,42),fill=c,width=4);d.line((42,42,56,22),fill=c,width=4)
 elif name=='arrow':d.polygon([(17,10),(48,32),(17,54)],fill=c)
 else:d.line([(12,33),(26,47),(53,17)],fill=c,width=7)
 im.save(O/(name+'.png'),optimize=True)
plate('key.png',96,80,'#181626','#d1b985',8)
dest=R/'scene/assets/art/fighter-select-v1';dest.mkdir(parents=True,exist_ok=True)
records=[]
for p in sorted(O.glob('*.png')):
 shutil.copy2(p,dest/p.name);im=Image.open(p)
 records.append({'file':p.name,'size':im.size,'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
(S/'manifest.json').write_text(json.dumps({'version':1,'generation':'Two built-in image_gen originals; runtime downsampling only. Geometric UI plates authored by this script, no combat sprite edits.','files':records,'decodedRGBABytes':sum(w*h*4 for w,h in [x['size'] for x in records])},indent=2)+'\n')
print(json.dumps({'files':len(records),'bytes':sum(x['bytes'] for x in records),'decodedRGBABytes':sum(x['size'][0]*x['size'][1]*4 for x in records)}))
