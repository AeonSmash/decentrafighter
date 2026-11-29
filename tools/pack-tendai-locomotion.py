"""Pack original walking artwork into the same twenty atlas cells. No warping."""
from pathlib import Path
import json,hashlib,sys,shutil
import numpy as np
from scipy import ndimage
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/tendai-locomotion-v2';D=R/'review/tendai-locomotion-v2';D.mkdir(exist_ok=True)
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
save=lambda p,j:p.write_text(json.dumps(j,indent=2)+'\n',encoding='utf-8')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
base=read(A/'baseline/manifest.json');manifest=read(R/'src/art/tendai-unified.json');sheets={};records={}
def boxes_for(im):
 a=np.asarray(im);labels,n=ndimage.label(a[:,:,3]>=128);sizes=np.bincount(labels.ravel());sizes[0]=0;boxes=[]
 for k in range(1,n+1):
  if sizes[k]<max(500,sizes.max()*.1):continue
  yy,xx=np.where(labels==k);boxes.append((int(xx.min()),int(yy.min()),int(xx.max()+1),int(yy.max()+1)))
 assert len(boxes)==10,('Expected ten figures',len(boxes))
 boxes.sort(key=lambda b:b[1]);return [b for row in [boxes[:5],boxes[5:]] for b in sorted(row,key=lambda b:b[0])]
def head_width(im,b):
 a=np.asarray(im);yy,xx=np.where(a[b[1]:b[1]+55,b[0]:b[2],3]>=128);return int(xx.max()-xx.min()+1)
ref=Image.open(R/'assets/animations/tendai-unified-v1/source/walk-v4.png').convert('RGBA')
reference_head=float(np.mean([head_width(ref,b) for b in boxes_for(ref)]))*114/370
guard=base['animations']['guard']['frames'][4];guardim=Image.open(A/'baseline'/guard['sheet']).crop((guard['x'],guard['y'],guard['x']+192,guard['y']+192));ga=np.asarray(guardim);ys,xs=np.where(ga[:,:,3]>=128);yy,xx=np.where(ga[ys.min():ys.min()+16,:,3]>=128);root_head_x=float(xx.min()+xx.max())/2
for clip,source,direction,stride in [('walk','advance-guided',1,86),('walk-back','retreat-guided',-1,110)]:
 path=A/'source'/f'{source}.png';im=Image.open(path).convert('RGBA');boxes=boxes_for(im)
 scale=reference_head/float(np.mean([head_width(im,b) for b in boxes]));frames=[];contacts=[];audit=[];strip=Image.new('RGB',(1920,220),'#282035');draw=ImageDraw.Draw(strip)
 for i,(b,slot) in enumerate(zip(boxes,base['animations'][clip]['frames'])):
  crop=im.crop(b);small=crop.resize((round(crop.width*scale),round(crop.height*scale)),Image.Resampling.NEAREST)
  a=np.asarray(small);yy,xx=np.where(a[:max(1,round(55*scale)),:,3]>=128)
  x=round(root_head_x-(float(xx.min()+xx.max())/2));y=168-small.height
  assert x>=0 and x+small.width<=192 and y>=0,(clip,i,x,y)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(x,y));a=np.asarray(tile)
  floor=a[164:169,:,3]>=128;cols=np.where(floor.any(axis=0))[0];groups=np.split(cols,np.where(np.diff(cols)>3)[0]+1)
  groups=[g for g in groups if len(g)>=3];assert groups,(clip,i,'no supporting sole')
  expected=direction*(25-(i%5)*10)
  g=min(groups,key=lambda g:abs((float(g.min()+g.max())/2-96)-expected))
  lo,hi=int(g.min()),int(g.max())+1;fy,fx=np.where(a[160:169,lo:hi,3]>=128);bottom=int(fy.max()+160)
  sy,sx=np.where(a[max(160,bottom-2):bottom+1,lo:hi,3]>=128)
  foot=('rear' if i<5 else 'lead') if direction==1 else ('lead' if i<5 else 'rear')
  contact={'foot':foot,'x':float(sx.min()+sx.max())/2+lo-96,'y':168-bottom};contacts.append(contact)
  if slot['sheet'] not in sheets:sheets[slot['sheet']]=Image.open(R/'public/art/tendai-unified-v1'/slot['sheet']).convert('RGBA')
  sheets[slot['sheet']].paste(tile,(slot['x'],slot['y']))
  frame={**slot,'durationMs':100,'ticks':6,'pose':i};frames.append(frame)
  audit.append({'sourceBounds':b,'uniformScale':scale,'translation':[x,y],'alphaBounds':tile.getbbox(),'support':contact,'pixelSha256':hashlib.sha256(tile.tobytes()).hexdigest()})
  strip.paste(tile,(i*192,0),tile);draw.line((i*192,168,(i+1)*192,168),fill='#aa9665');draw.text((i*192+6,192),f'{clip} {i+1} {foot}',fill='white')
 h=hashlib.sha256((sha(path)+json.dumps(frames)+json.dumps(contacts)).encode()).hexdigest()
 manifest['animations'][clip]={**manifest['animations'][clip],'frames':frames,'durationMs':1000,'fps':10,'source':source,'contentHash':h}
 manifest['review']['clips'][clip]={**manifest['review']['clips'][clip],'contentHash':h,'ownerVisualApproval':'pending','locomotion':{'strideDistance':stride,'direction':direction,'contacts':contacts},'notes':['Original ten-pose full-stride gait; common head-size scale and body registration, no per-frame resizing. See assets/animations/tendai-locomotion-v2.']}
 corrections=[contacts[(i//5)*5]['x']-direction*(i%5)*stride/10-contacts[i]['x'] for i in range(10)]
 records[clip]={'source':str(path.relative_to(R)),'sourceSha256':sha(path),'scale':scale,'headWidthAtRuntime':reference_head,'stride':stride,'corrections':corrections,'frames':audit}
 strip.save(D/f'{clip}.png')
atlas_audit={}
for name,im in sheets.items():
 before=np.asarray(Image.open(A/'baseline'/name).convert('RGBA'));after=np.asarray(im)
 allowed=np.zeros(before.shape[:2],dtype=bool)
 for clip in ['walk','walk-back']:
  for f in base['animations'][clip]['frames']:
   if f['sheet']==name:allowed[f['y']:f['y']+192,f['x']:f['x']+192]=True
 changed=np.any(before!=after,axis=2)
 assert not np.any(changed&~allowed),(name,'Non-walking pixels changed')
 im.save(D/name,optimize=True)
 atlas_audit[name]={'changedPixels':int(changed.sum()),'changedOutsideWalkCells':0,'beforeBytes':(A/'baseline'/name).stat().st_size,'afterBytes':(D/name).stat().st_size,'sha256':sha(D/name)}
save(D/'atlas-audit.json',atlas_audit)
save(D/'manifest.json',manifest);save(A/'packing.json',records)
if '--install' in sys.argv:
 save(R/'src/art/tendai-unified.json',manifest);save(R/'public/art/tendai-unified-v1/manifest.json',manifest)
 for name in sheets:
  for folder in ['public/art/tendai-unified-v1','public/art/scene','scene/assets/art']:shutil.copy2(D/name,R/folder/name)
print(json.dumps({n:{'scale':r['scale'],'stride':r['stride'],'corrections':r['corrections'],'contacts':[f['support'] for f in r['frames']]} for n,r in records.items()},indent=2))
