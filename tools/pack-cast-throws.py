"""Fixed-scale enemy throws and Tendai receiving poses. No limb deformation."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from collections import deque
import numpy as np
import json, hashlib, shutil
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'assets/animations/cast-throws-v2'
POINTS={
 'curtain-rigger':[(.80,.26),(.87,.25),(.77,.40),(.75,.25),(.60,.25),(.86,.25),(.88,.62),(.90,.72)],
 'counterweight-rigger':[(.82,.33),(.86,.38),(.82,.40),(.85,.32),(.82,.25),(.78,.12),(.83,.22),(.82,.64)],
 'midnight-marionette':[(.87,.32),(.85,.42),(.79,.45),(.86,.34),(.78,.32),(.75,.07),(.85,.62),(.89,.65)],
 'tendai':[(.13,.26),(.19,.21),(.30,.22),(.39,.24),(.50,.60),(.46,.60),(.47,.65),(.48,.67),(.17,.20),(.42,.06),(.18,.14),(.45,.66),(.5,.68),(.5,.65),(.5,.55),(.5,.45)]}

def isolate(tile,principal_only=False):
 a=np.array(tile); mask=a[:,:,3]>=64;seen=np.zeros(mask.shape,bool);parts=[]
 for y,x in zip(*np.where(mask)):
  if seen[y,x]:continue
  q=deque([(y,x)]);seen[y,x]=True;part=[]
  while q:
   yy,xx=q.popleft();part.append((yy,xx))
   for dy,dx in [(0,1),(0,-1),(1,0),(-1,0)]:
    ny,nx=yy+dy,xx+dx
    if 0<=ny<mask.shape[0] and 0<=nx<mask.shape[1] and mask[ny,nx] and not seen[ny,nx]:seen[ny,nx]=True;q.append((ny,nx))
  parts.append(part)
 largest=max(map(len,parts));keep=np.zeros(mask.shape,np.uint8)
 for part in parts:
  if len(part)>=(largest if principal_only else largest*.04):
   for y,x in part:keep[y,x]=255
 support=np.array(Image.fromarray(keep).filter(ImageFilter.MaxFilter(5)))>0
 a[(~support)|(a[:,:,3]<32),3]=0
 return Image.fromarray(a)

hash=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
data={'characters':{}}
for name,points in POINTS.items():
 source=BASE/'source'/f'{name}.png';im=Image.open(source).convert('RGBA');tiles=[];crops=[]
 for i in range(16):
  x0=i%4*im.width//4;y0=i//4*im.height//4
  tile=isolate(im.crop((x0,y0,(i%4+1)*im.width//4,(i//4+1)*im.height//4)),name=='tendai')
  yy,xx=np.where(np.asarray(tile)[:,:,3]>=128)
  b=(max(0,int(xx.min())-1),max(0,int(yy.min())-1),min(tile.width,int(xx.max())+2),min(tile.height,int(yy.max())+2))
  tiles.append(tile.crop(b));crops.append([x0+b[0],y0+b[1],x0+b[2],y0+b[3]])
 scale=(128 if name=='midnight-marionette' else 112)/tiles[0].height
 atlas=Image.new('RGBA',(1024,1024));contact=Image.new('RGB',(768,848),'#201c2b');draw=ImageDraw.Draw(contact);frames=[];records=[]
 for i,tile in enumerate(tiles):
  tile=tile.resize((round(tile.width*scale),round(tile.height*scale)),Image.Resampling.NEAREST)
  mirrored=name=='tendai'
  if mirrored:tile=ImageOps.mirror(tile)
  x=96-tile.width//2;y=168-tile.height
  assert x>=0 and y>=0 and x+tile.width<=192 and y+tile.height<=192
  cell=Image.new('RGBA',(192,192));cell.paste(tile,(x,y));fx=i%5*192;fy=i//5*192;atlas.paste(cell,(fx,fy))
  px,py=points[i] if i<len(points) else (.5,.5)
  if mirrored:px=1-px
  grip={'x':round(x+px*tile.width-96,2),'y':round(168-y-py*tile.height,2)}
  frames.append({'sheet':f'{name}-cast-throws-v2.png','x':fx,'y':fy,'w':192,'h':192,'pose':400+i,'ticks':1,'durationMs':100,'grip':grip})
  records.append({'sourceCell':i,'crop':crops[i],'uniformScale':scale,'translation':[x,y],'mirrored':mirrored,'grip':grip})
  cx=i%4*192;cy=i//4*212;contact.paste(cell,(cx,cy),cell);draw.text((cx+5,cy+192),str((32 if name=='tendai' else 16)+i),fill='white');draw.line((cx,cy+168,cx+192,cy+168),fill='#655669')
  gx=cx+96+grip['x'];gy=cy+168-grip['y'];draw.ellipse((gx-2,gy-2,gx+2,gy+2),fill='#56f9c5')
 path=BASE/'packed'/frames[0]['sheet'];atlas.save(path);contact.save(ROOT/f'review/cast-throws-v2/{name}-poses.png')
 data['characters'][name]={'frames':frames,'sourceSha256':hash(source),'atlasSha256':hash(path),'packing':records}
 for dest in (['public/art/scene','scene/assets/art'] if name=='tendai' else ['public/art/marionette-sprites','scene/assets/art/marionette-sprites']):shutil.copy2(path,ROOT/dest/path.name)
data['contentHash']=hashlib.sha256(''.join(c['atlasSha256'] for c in data['characters'].values()).encode()).hexdigest()
(BASE/'manifest.json').write_text(json.dumps(data,indent=2)+'\n',encoding='utf-8')
(ROOT/'src/art/cast-throws.json').write_text(json.dumps(data,separators=(',',':'))+'\n',encoding='utf-8')
print('Packed 48 enemy poses and 16 Tendai receiving poses in four fixed-scale atlases.')
