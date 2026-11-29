"""Append original defensive drawings. Crop, common-scale downsample, whole-pose registration only."""
from pathlib import Path
import json,hashlib
from PIL import Image,ImageDraw
import numpy as np
from scipy import ndimage
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/ember-dwarf-defense-v1';D=R/'review/ember-dwarf-defense-v1';O=R/'public/art/ember-dwarf-v1'
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
save=lambda p,v:p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
m=read(A/'baseline/manifest.json');old_hashes={f'ember-dwarf-{i}.png':sha(O/f'ember-dwarf-{i}.png') for i in range(4)}
assert old_hashes==read(A/'baseline/atlas-hashes.json'),'Existing dwarf atlas changed: review baseline deliberately before appending'
clips=['crouch','block-high','block-low','jump','hit-body','hit-head','knockdown','get-up']
tiles=[];audit={};SCALE=96/356
idle=m['animations']['idle']['frames'][0]
master=Image.open(O/idle['sheet']).convert('RGBA').crop((idle['x'],idle['y'],idle['x']+192,idle['y']+192))
for name in clips:
 p=A/'source'/f'{name}.png';im=Image.open(p).convert('RGBA');arr=np.asarray(im)
 assert arr[:,:,3].min()==0,(name,'Opaque background')
 lab,n=ndimage.label(arr[:,:,3]>=128);sizes=np.bincount(lab.ravel());sizes[0]=0
 boxes=[]
 for k in range(1,n+1):
  if sizes[k]<max(500,sizes.max()*.1):continue
  yy,xx=np.where(lab==k);boxes.append((int(xx.min()),int(yy.min()),int(xx.max()+1),int(yy.max()+1)))
 assert len(boxes)==10,(name,len(boxes))
 # Rows may contain very different heights: group by vertical cell, then x.
 boxes.sort(key=lambda b:((b[1]+b[3])//2//(im.height//2),b[0]))
 scale=.23 if name=='block-low' else SCALE
 records=[];frames=[];cliptiles=[]
 for i,b in enumerate(boxes):
  use_im=im;use_scale=scale;source_frame=i;source_path=p
  if name=='get-up' and i==6:b=boxes[7];source_frame=7
  if name=='get-up' and i in [5,7]:
   source_path=A/'source/get-up-rise-pair.png';use_im=Image.open(source_path).convert('RGBA');use_scale=.125;source_frame=0 if i==5 else 1
   aa=np.asarray(use_im);ll,nn=ndimage.label(aa[:,:,3]>=128);ss=np.bincount(ll.ravel());ss[0]=0;bb=[]
   for kk in range(1,nn+1):
    if ss[kk]<ss.max()*.1:continue
    ys,xs=np.where(ll==kk);bb.append((int(xs.min()),int(ys.min()),int(xs.max()+1),int(ys.max()+1)))
   bb.sort();assert len(bb)==2;b=bb[source_frame]
  b=(max(0,b[0]-4),max(0,b[1]-4),min(use_im.width,b[2]+4),min(use_im.height,b[3]+4))
  crop=use_im.crop(b);small=crop.resize((round(crop.width*use_scale),round(crop.height*use_scale)),Image.Resampling.LANCZOS)
  ar=np.asarray(small);yy,xx=np.where(ar[:,:,3]>=128);bottom=int(yy.max());y=168-bottom
  foot=np.where((ar[max(0,bottom-2):bottom+1,:,3]>=128).any(axis=0))[0]
  anchor=float(foot.min()+foot.max())/2
  if name in ['knockdown','get-up'] and not (name=='get-up' and i in [5,7]):
   # Anatomical pelvis registration during the roll; source-local coordinates,
   # not tight-box centering that would move the whole body as the legs extend.
   anchors={'knockdown':[200,205,218,224,224,210,212,216,220,222],
            'get-up':[222,225,230,222,212,208,202,200,200,200]}
   anchor=(source_frame%5*im.width/5+anchors[name][source_frame]-b[0])*scale
  x=round(96-anchor)
  assert x>=0 and x+small.width<=192 and y>=0,(name,i,small.size,x,y)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(x,y));shared=None
  # Exact endpoints remove generated near-duplicate identity flicker at seams.
  if (name=='crouch' and i==0) or (name in ['block-high','jump','hit-body','hit-head','get-up'] and i==9):
   tile=master.copy();shared='idle:0'
  if name=='block-low' and i==9:tile=tiles[9].copy();shared='crouch:9'
  if name=='get-up' and i==0:tile=tiles[69].copy();shared='knockdown:9'
  index=100+len(tiles);slot=index%25;tiles.append(tile);cliptiles.append(tile)
  frames.append({'sheet':f'ember-dwarf-{index//25}.png','x':slot%5*192,'y':slot//5*192,'w':192,'h':192,'pose':i})
  records.append({'source':str(source_path.relative_to(R)),'sourceFrame':source_frame,'sourceBounds':list(b),'uniformScale':use_scale,'translation':[x,y],'alphaBounds':tile.getbbox(),'groundY':168,'sharedEndpoint':shared,'pixelSha256':hashlib.sha256(tile.tobytes()).hexdigest()})
 assert len({r['pixelSha256'] for r in records})==10,(name,'Duplicate drawing within clip')
 m['animations'][name]={'frames':frames,'loop':False,'contactFrame':3 if name.startswith('block-') else 0 if name.startswith('hit-') or name=='knockdown' else None}
 audit[name]={'source':str(p.relative_to(R)),'sha256':sha(p),'frames':records,'uniformScale':scale,'uniqueDrawings':len({r['pixelSha256'] for r in records})}
 strip=Image.new('RGB',(1920,216),'#272132');dr=ImageDraw.Draw(strip)
 for i,tile in enumerate(cliptiles):
  strip.paste(tile,(i*192,0),tile);dr.line((i*192,168,(i+1)*192,168),fill='#a58b59');dr.text((i*192+5,194),f'{name} {i+1}/10',fill='#f9dfb4')
 strip.save(D/f'{name}.png')
for start in range(0,len(tiles),25):
 atlas=Image.new('RGBA',(1024,1024))
 for i,tile in enumerate(tiles[start:start+25]):atlas.paste(tile,(i%5*192,i//5*192))
 atlas.save(O/f'ember-dwarf-{4+start//25}.png',optimize=True)
assert all(sha(O/n)==h for n,h in old_hashes.items())
m['counts'].update(characterFrames=170,clips=17,atlases=8,runtimeBytes=sum((O/f'ember-dwarf-{i}.png').stat().st_size for i in range(8)),rgbaBytesNoMips=8*1024*1024*4)
m['defenseRevision']='defense-v1'
save(O/'manifest.json',m);save(R/'src/art/ember-dwarf.json',m);save(A/'packing.json',audit)
save(A/'source-hashes.json',{str(p.relative_to(A)):sha(p) for folder in ['source','prompts'] for p in sorted((A/folder).glob('*')) if p.is_file()})
save(D/'build.json',{'counts':m['counts'],'preservedAtlasHashes':old_hashes,'allAtlasHashes':{f'ember-dwarf-{i}.png':sha(O/f'ember-dwarf-{i}.png') for i in range(8)},'sharedEndpoints':'Guard and fall/get-up seams intentionally share cells; every clip has ten frames.','nativeIntegration':False})
print(json.dumps(m['counts']))
