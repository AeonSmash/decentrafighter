"""Pack approved dwarf design into 192px cells. Crop/register/downsample only.

One common scale for every character drawing. No per-frame fitting or warping.
The isolated rehearsal is deliberately separate from the incomplete live roster.
"""
from pathlib import Path
import hashlib,json,math
import numpy as np
from scipy import ndimage
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parents[1]
A=R/'assets/animations/ember-dwarf-v1';O=R/'public/art/ember-dwarf-v1';D=R/'review/ember-dwarf-v1'
O.mkdir(exist_ok=True,parents=True);D.mkdir(exist_ok=True,parents=True)
save=lambda p,v:p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
SCALE=96/356; ROOT=(96,168)
clips=['idle','walk','walk-back','jab','hook','light-kick','heavy-kick','smoke']
source_names={'walk':'walk-guided'}
# Observed distal contact / mouth locations on source frame five (zero-based four).
points={'jab':(1947,138),'hook':(1883,210),'light-kick':(1951,290),'heavy-kick':(1912,210),'smoke':(1859,103)}
tiles=[];audit={};manifest={'character':'ember-dwarf','status':'animation-rehearsal','origin':{'x':96,'y':168},'animations':{}}
for name in clips:
 p=A/'source'/f'{source_names.get(name,name)}.png';im=Image.open(p).convert('RGBA');arr=np.asarray(im)
 assert im.size in [(1983,793),(1984,793)],(name,'Review common scale before changing source size')
 labels,n=ndimage.label(arr[:,:,3]>=128);sizes=np.bincount(labels.ravel());sizes[0]=0
 boxes=[]
 for k in range(1,n+1):
  if sizes[k]<max(500,sizes.max()*.1):continue
  yy,xx=np.where(labels==k);boxes.append((int(xx.min()),int(yy.min()),int(xx.max()+1),int(yy.max()+1)))
 assert len(boxes)==10,(name,len(boxes))
 boxes.sort(key=lambda b:b[1]);boxes=[b for row in [boxes[:5],boxes[5:]] for b in sorted(row,key=lambda b:b[0])]
 frames=[];records=[];hashes=[];strip=Image.new('RGB',(1920,216),'#272132');dr=ImageDraw.Draw(strip)
 for i,b in enumerate(boxes):
  # Keep a small source margin so hair alpha is not cut at the component threshold.
  b=(max(0,b[0]-4),max(0,b[1]-4),min(im.width,b[2]+4),min(im.height,b[3]+4))
  crop=im.crop(b);small=crop.resize((round(crop.width*SCALE),round(crop.height*SCALE)),Image.Resampling.LANCZOS)
  ar=np.asarray(small);yy,xx=np.where(ar[:,:,3]>=128);bottom=int(yy.max());y=168-bottom
  foot_cols=np.where((ar[max(0,bottom-2):bottom+1,:,3]>=128).any(axis=0))[0]
  groups=np.split(foot_cols,np.where(np.diff(foot_cols)>3)[0]+1);groups=[g for g in groups if len(g)>2]
  assert groups,(name,i,'no supporting foot')
  if name in ['idle','smoke']:
   anchor=(float(foot_cols.min())+float(foot_cols.max()))/2;desired=96
  elif name=='light-kick':anchor=float(groups[0].min()+groups[0].max())/2;desired=65
  elif name in ['jab','hook','heavy-kick']:anchor=float(groups[-1].min()+groups[-1].max())/2;desired=125
  else:
   # Register body through the gait without independently resizing legs or head.
   hy,hx=np.where(ar[:16,:,3]>=128);anchor=float(hx.min()+hx.max())/2;desired=96
  x=round(desired-anchor);assert x>=0 and x+small.width<=192 and y>=0,(name,i,x,y,small.size)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(x,y));tilehash=hashlib.sha256(tile.tobytes()).hexdigest();hashes.append(tilehash)
  index=len(tiles);tiles.append(tile);slot=index%25
  frames.append({'sheet':f'ember-dwarf-{index//25}.png','x':slot%5*192,'y':slot//5*192,'w':192,'h':192,'pose':i})
  contact=None
  if name in points and i==4:
   px,py=points[name];contact={'x':round(x+(px-b[0])*SCALE-96,2),'height':round(168-y-(py-b[1])*SCALE,2)}
  records.append({'sourceBounds':list(b),'uniformScale':SCALE,'translation':[x,y],'alphaBounds':tile.getbbox(),'supportX':round(x+anchor-96,2),'soleY':168,'contact':contact,'pixelSha256':tilehash})
  strip.paste(tile,(i*192,0),tile);dr.line((i*192,168,(i+1)*192,168),fill='#a58b59');dr.text((i*192+5,194),f'{name} {i+1}/10',fill='#f9dfb4')
 assert len(set(hashes))==10,(name,'Duplicate poses')
 clip={'frames':frames,'loop':name in ['idle','walk','walk-back'],'contactFrame':4 if name in points else None}
 if name in points:clip['contact']=records[4]['contact']
 manifest['animations'][name]=clip
 audit[name]={'source':str(p.relative_to(R)),'sha256':sha(p),'frames':records,'uniqueDrawings':10,'ownerMotionApproval':'pending'}
 strip.save(D/f'{name}.png')
# Use only the fully isolated first puff. Remaining clouds in both candidates touch
# cell boundaries and are rejected. Runtime particles reuse this one source puff.
p=A/'source/smoke-cloud.png';im=Image.open(p).convert('RGBA');crop=im.crop((35,175,190,280))
small=crop.resize((78,53),Image.Resampling.LANCZOS);tile=Image.new('RGBA',(192,192));tile.paste(small,(57,70))
idx=len(tiles);tiles.append(tile);manifest['smokeParticle']={'sheet':f'ember-dwarf-{idx//25}.png','x':(idx%25)%5*192,'y':(idx%25)//5*192,'w':192,'h':192}
atlas_audit={}
for start in range(0,len(tiles),25):
 atlas=Image.new('RGBA',(1024,1024))
 for i,tile in enumerate(tiles[start:start+25]):atlas.paste(tile,(i%5*192,i//5*192))
 path=O/f'ember-dwarf-{start//25}.png';atlas.save(path,optimize=True);atlas_audit[path.name]={'bytes':path.stat().st_size,'sha256':sha(path)}
manifest['counts']={'characterFrames':80,'clips':8,'atlases':4,'runtimeBytes':sum(v['bytes'] for v in atlas_audit.values()),'rgbaBytesNoMips':4*1024*1024*4,'cellSize':192,'loadedInBossRun':False}
save(O/'manifest.json',manifest);save(R/'src/art/ember-dwarf.json',manifest);save(A/'packing.json',audit)
save(D/'build.json',{'counts':manifest['counts'],'atlasFiles':atlas_audit,'sourceScale':SCALE,'smokeParticle':{'source':'source/smoke-cloud.png','crop':[35,175,190,280],'sha256':sha(p),'remainingCells':'rejected-touching-boundaries'},'nativeReview':'not integrated','ownerMotionApproval':'pending'})
print(json.dumps({'counts':manifest['counts'],'contacts':{k:v.get('contact') for k,v in manifest['animations'].items()}}))
