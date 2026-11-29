"""Build the unified ten-frame Tendai library; --install promotes it locally.

Only crop, register and uniformly downsample original generated artwork.
The complete library and measured contact/grip review are required for promotion.
"""
from pathlib import Path
import hashlib, json, math, copy, shutil, sys
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

R=Path(__file__).resolve().parents[1]
A=R/'assets/animations/tendai-unified-v1'
O=R/'public/art/tendai-unified-v1'
D=R/'review/tendai-unified-v1'
O.mkdir(parents=True,exist_ok=True);D.mkdir(parents=True,exist_ok=True)
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
def save(p,j):p.write_text(json.dumps(j,indent=2)+'\n',encoding='utf-8')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
baseline=read(A/'baseline/tendai.json')
aliases={'idle':'idle-candidate-01','uppercut-lp':'uppercut','uppercut-hp':'uppercut','fireball-lp':'fireball','fireball-hp':'fireball','palm-lp':'palm','palm-hp':'palm','low-lp':'low-hp'}
sourceNames={k:aliases.get(k,k) for k in baseline['animations']}
extra=read(A/'paired-actions.json') if (A/'paired-actions.json').exists() else {}
sourceNames.update({k:k for k in extra})
selections=read(A/'selections.json') if (A/'selections.json').exists() else {}
sourceNames.update(selections.get('sources',{}))
install='--install' in sys.argv
manifest={'character':'tendai','status':'integrated-owner-review-pending' if install else 'review-build','origin':{'x':96,'y':168},'animations':{},'pending':[]}
manifest['sources']={};manifest['review']={'clips':{}}
registration=read(A/'registration.json') if (A/'registration.json').exists() else {}
audit={};tiles=[];unique={};errors=[]
for name,sourceName in sourceNames.items():
 p=A/'source'/f'{sourceName}.png'
 if not p.exists():manifest['pending'].append(name);continue
 try:
  if sourceName not in unique:
   im=Image.open(p).convert('RGBA');arr=np.asarray(im);labels,count=ndimage.label(arr[:,:,3]>=128)
   sizes=np.bincount(labels.ravel());sizes[0]=0
   components=[i for i in range(1,len(sizes)) if sizes[i]>max(500,sizes.max()*.1)]
   if len(components)!=10:raise ValueError(f'Expected ten separate figures, found {len(components)}')
   boxes=[]
   for i in components:
    yy,xx=np.where(labels==i);boxes.append((int(xx.min()),int(yy.min()),int(xx.max()+1),int(yy.max()+1)))
   boxes.sort(key=lambda b:b[1]);boxes=[b for row in [boxes[:5],boxes[5:]] for b in sorted(row,key=lambda b:b[0])]
   # Global body scale is calibrated from the new neutral master, not fitted per pose.
   scale=114/370*1983/im.width
   records=[];frames=[]
   for i,b in enumerate(boxes):
    crop=im.crop(b);small=crop.resize((round(crop.width*scale),round(crop.height*scale)),Image.Resampling.NEAREST)
    col=i%5;cellCentre=(col+.5)*im.width/5
    x=round(96+(b[0]-cellCentre)*scale);y=168-small.height
    shift=registration.get(sourceName,{}).get('translations',[[0,0]]*10)[i]
    x+=shift[0];y+=shift[1]
    if x<0 or x+small.width>192 or y<0:raise ValueError(f'Frame {i+1} outside 192px cell: {(x,y,small.size)}')
    tile=Image.new('RGBA',(192,192));tile.paste(small,(x,y))
    index=len(tiles);tiles.append(tile);sheet=f'tendai-unified-{index//25}.png';slot=index%25
    grip=registration.get(sourceName,{}).get('grips',[[0,60]]*10)[i]
    frames.append({'sheet':sheet,'x':slot%5*192,'y':slot//5*192,'w':192,'h':192,'durationMs':100,'ticks':6,'pose':i,'grip':{'x':grip[0],'y':grip[1]}})
    records.append({'sourceBounds':b,'uniformScale':scale,'translation':[x,y],'alphaBounds':[x,y,x+small.width,y+small.height],'registration':registration.get(sourceName,{}).get('note','sole/support baseline at168; airborne root review pending')})
   unique[sourceName]=frames;audit[sourceName]={'source':str(p.relative_to(R)),'sourceSha256':sha(p),'frames':records,'scale':scale,'approval':'pending'}
  order=list(reversed(range(10))) if name in ['turn','walk-back'] else list(range(10))
  frames=[dict(unique[sourceName][i]) for i in order];old=baseline['animations'].get(name,{'loop':False,'frames':[{'durationMs':1000}]})
  total=1200 if name in ['idle','guard','crouch','low-guard','downed'] else sum(f['durationMs'] for f in old['frames'])
  for f in frames:f['durationMs']=total/10;f['ticks']=max(1,round(total/10*60/1000))
  contentHash=hashlib.sha256((sha(p)+json.dumps(frames)).encode()).hexdigest()
  phases={'startup':[0,1,2,3],'active':[4],'recovery':[5,6,7,8,9]}
  if name in ['uppercut-lp','uppercut-hp','phoenix-rise']:phases={'startup':[0,1],'active':[2,3,4,5,6],'recovery':[7,8,9]}
  elif name.startswith('fireball'):phases={'startup':[0,1,2,3,4],'active':[5],'recovery':[6,7,8,9]}
  elif name in extra:phases={}
  elif name not in ['jab','cross','weak-kick','strong-kick'] and not name.startswith(('low-l','low-h','air-','palm-')):phases={}
  manifest['animations'][name]={'frames':frames,'loop':old['loop'],'durationMs':total,'fps':10000/total,'source':sourceName,'contentHash':contentHash,'phaseFrames':phases,'status':'owner-review-pending'}
  manifest['sources'][name]={'folder':'tendai-unified-v1','origin':{'x':96,'y':168}}
  review={'contentHash':contentHash,'verdict':'pilot-candidate','ownerVisualApproval':'pending','frameOffsets':[{'x':0,'y':0} for _ in frames],'notes':['New ten-frame adult Tendai artwork; source hashes and registration in assets/animations/tendai-unified-v1.'],'phaseFrames':phases}
  if name in ['turn','crouch-transition']:review['transitionTicks']=10
  if name in ['walk','walk-back']:
   contacts=[]
   for i,f in enumerate(frames):
    tile=np.asarray(tiles[int(f['sheet'].split('-')[-1].split('.')[0])*25+f['y']//192*5+f['x']//192])
    foot=('rear' if i<5 else 'lead') if name=='walk' else ('lead' if i<5 else 'rear')
    yy,xx=np.indices((192,192));sole=(tile[:,:,3]>128)&(yy>=161)&((xx<96) if foot=='rear' else (xx>=96))
    ys,xs=np.where(sole);contacts.append({'foot':foot,'x':(int(xs.min())+int(xs.max()))/2-96,'y':168-int(ys.max())})
   review['locomotion']={'strideDistance':50 if name=='walk' else 45,'direction':1 if name=='walk' else -1,'contacts':contacts}
  manifest['review']['clips'][name]=review
 except ValueError as e:errors.append({'clip':name,'error':str(e)});manifest['pending'].append(name)
for start in range(0,len(tiles),25):
 atlas=Image.new('RGBA',(1024,1024))
 for i,tile in enumerate(tiles[start:start+25]):atlas.paste(tile,(i%5*192,i//5*192))
 atlas.save(O/f'tendai-unified-{start//25}.png',optimize=True)
for source,frames in unique.items():
 strip=Image.new('RGB',(1920,216),'#282035');draw=ImageDraw.Draw(strip)
 for i,f in enumerate(frames):
  sheet=Image.open(O/f['sheet']);tile=sheet.crop((f['x'],f['y'],f['x']+192,f['y']+192));strip.paste(tile,(i*192,0),tile)
  draw.line((i*192,168,(i+1)*192,168),fill='#8b7b55');draw.text((i*192+4,194),f'{source} {i+1}/10',fill='white')
 strip.save(D/f'{source}.png')
manifest['counts']={'requiredClips':len(sourceNames),'builtClips':len(manifest['animations']),'uniqueDrawings':len(tiles),'atlases':math.ceil(len(tiles)/25),'runtimeInstalled':install and not errors and not manifest['pending']}
save(O/'manifest.json',manifest);save(A/'packing.json',audit);save(D/'build.json',{'counts':manifest['counts'],'pending':manifest['pending'],'errors':errors})
if install:
 if errors or manifest['pending']:raise SystemExit('Cannot install incomplete library')
 save(R/'src/art/tendai-unified.json',manifest)
 for sheet in sorted({f['sheet'] for c in manifest['animations'].values() for f in c['frames']}):
  p=O/sheet
  for dest in [R/'public/art/scene',R/'scene/assets/art']:shutil.copy2(p,dest/p.name)
print(json.dumps({'counts':manifest['counts'],'invalid':errors,'pending':len(manifest['pending'])}))
