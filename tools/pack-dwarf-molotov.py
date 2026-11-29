"""Append the ten-pose throw and seven VFX tiles to spare dwarf atlas cells.
Run after pack-ember-dwarf.py. Never resize individual character poses.
"""
from pathlib import Path
import json,hashlib,copy
from PIL import Image,ImageDraw
import numpy as np
from scipy import ndimage
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/ember-dwarf-molotov-v1';D=R/'review/ember-dwarf-molotov-v1';O=R/'public/art/ember-dwarf-v1'
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
save=lambda p,j:p.write_text(json.dumps(j,indent=2)+'\n',encoding='utf-8')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
base=read(A/'baseline/manifest.json');manifest=copy.deepcopy(base)
atlas=Image.open(A/'baseline/ember-dwarf-3.png').convert('RGBA');before=np.asarray(atlas).copy();tiles=[];audit=[]
def boxes(im):
 a=np.asarray(im);lab,n=ndimage.label(a[:,:,3]>=128);s=np.bincount(lab.ravel());s[0]=0;out=[]
 for k in range(1,n+1):
  if s[k]<max(500,s.max()*.1):continue
  y,x=np.where(lab==k);out.append((int(x.min()),int(y.min()),int(x.max()+1),int(y.max()+1)))
 assert len(out)==10,len(out)
 out.sort(key=lambda b:b[1]);return [b for row in [out[:5],out[5:]] for b in sorted(row,key=lambda b:b[0])]
im=Image.open(A/'source/molotov.png').convert('RGBA');fixed=Image.open(A/'source/molotov-lighting-fix.png').convert('RGBA');bs=boxes(im);fixbs=boxes(fixed)
scale=96/((bs[0][3]-bs[0][1]+bs[9][3]-bs[9][1])/2)
def cell(tile):
 i=81+len(tiles);slot=i%25;tiles.append(tile);atlas.paste(tile,(slot%5*192,slot//5*192))
 return {'sheet':'ember-dwarf-3.png','x':slot%5*192,'y':slot//5*192,'w':192,'h':192}
frames=[];release={};strip=Image.new('RGB',(1920,216),'#272132');draw=ImageDraw.Draw(strip)
for i,b in enumerate(bs):
 src=fixed if i==2 else im
 if i==2:b=fixbs[i]
 b=(max(0,b[0]-4),max(0,b[1]-4),min(src.width,b[2]+4),min(src.height,b[3]+4))
 crop=src.crop(b);small=crop.resize((round(crop.width*scale),round(crop.height*scale)),Image.Resampling.LANCZOS);a=np.asarray(small)
 yy,xx=np.where(a[:,:,3]>=128);bottom=int(yy.max());cols=np.where((a[bottom-2:bottom+1,:,3]>=128).any(axis=0))[0]
 groups=np.split(cols,np.where(np.diff(cols)>3)[0]+1);g=groups[-1];anchor=float(g.min()+g.max())/2
 x=round(125-anchor);y=168-bottom;assert x>=0 and x+small.width<=192 and y>=0,(i,x,y,small.size)
 tile=Image.new('RGBA',(192,192));tile.paste(small,(x,y));frame={**cell(tile),'pose':i};frames.append(frame)
 if i==6:release={'x':round(x+(754-b[0])*scale-96,2),'height':round(168-y-(448-b[1])*scale,2)}
 audit.append({'source':'source/molotov-lighting-fix.png' if i==2 else 'source/molotov.png','sourceBounds':b,'uniformScale':scale,'translation':[x,y],'supportX':round(x+anchor-96,2),'soleY':168,'pixelSha256':hashlib.sha256(tile.tobytes()).hexdigest()})
 strip.paste(tile,(i*192,0),tile);draw.line((i*192,168,(i+1)*192,168),fill='#a58b59');draw.text((i*192+5,194),f'Molotov {i+1}/10',fill='white')
strip.save(D/'molotov-frames.png');assert len({a['pixelSha256'] for a in audit})==10
manifest['animations']['molotov']={'frames':frames,'loop':False,'contactFrame':None,'igniteFrame':2,'releaseFrame':6,'release':release,'contact':release}
# Bottle dimensions match the held prop; actual body center is the flight origin.
bottle=Image.open(A/'source/bottle.png').convert('RGBA');b=bottle.getbbox();crop=bottle.crop(b);s=30/crop.height
small=crop.resize((round(crop.width*s),30),Image.Resampling.LANCZOS);tile=Image.new('RGBA',(192,192));tile.paste(small,(96-small.width//2,76))
manifest['molotovBottle']={**cell(tile),'origin':{'x':96,'y':96},'height':30}
# Keep all source alpha; runtime normal alpha composition has no opaque backdrop.
burst=Image.open(A/'source/burst-initial.png').convert('RGBA');assert burst.size==(1536,1024)
fx=[];vfxstrip=Image.new('RGB',(1152,210),'#272132');vd=ImageDraw.Draw(vfxstrip)
for i in range(6):
 crop=burst.crop((i%3*512,i//3*512,i%3*512+512,i//3*512+512));small=crop.resize((128,128),Image.Resampling.LANCZOS)
 tile=Image.new('RGBA',(192,192));tile.paste(small,(32,24));fx.append({**cell(tile),'origin':{'x':96,'y':119}})
 vfxstrip.paste(tile,(i*192,0),tile);vd.text((i*192+5,194),f'Impact {i+1}/6',fill='white')
vfxstrip.save(D/'impact-frames.png');manifest['molotovBurst']=fx
after=np.asarray(atlas);allowed=np.zeros(after.shape[:2],bool)
for n in range(6,23):allowed[n//5*192:(n//5+1)*192,n%5*192:(n%5+1)*192]=True
assert not np.any(np.any(before!=after,axis=2)&~allowed),'Existing pixels changed'
atlas.save(O/'ember-dwarf-3.png',optimize=True)
manifest['counts']={**base['counts'],'characterFrames':90,'clips':9,'runtimeBytes':sum((O/f'ember-dwarf-{i}.png').stat().st_size for i in range(4))}
save(O/'manifest.json',manifest);save(R/'src/art/ember-dwarf.json',manifest)
save(A/'packing.json',{'frames':audit,'scale':scale,'release':release,'sourceHashes':{p.name:sha(p) for p in (A/'source').glob('*.png')},'slotRange':[81,97],'unchangedOldCells':81,'atlasSha256':sha(O/'ember-dwarf-3.png')})
save(D/'build.json',{'counts':manifest['counts'],'changedOutsideSpareCells':0,'newTiles':17,'release':release,'ownerMotionApproval':'pending','nativeIntegration':False})
print(json.dumps({'scale':scale,'release':release,'counts':manifest['counts']}))
