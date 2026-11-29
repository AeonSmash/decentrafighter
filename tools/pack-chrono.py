"""Technical packing of original ten-pose sources. No pose warping or per-frame scaling."""
from pathlib import Path
import json, hashlib, math, shutil
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/chrono-t-v1';O=R/'review/chrono-unified-v3/registration';D=O
# Legacy coordinates remain the source calibration, never an installable fallback.
for p in [O,D]:p.mkdir(parents=True,exist_ok=True)
save=lambda p,v:p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
names=[j['name'] for j in json.loads((A/'generation-plan.json').read_text())['clips']]
names=[n for n in names if (A/'source'/f'{n}.png').exists()]
config=json.loads((A/'calibration.json').read_text()) if (A/'calibration.json').exists() else {}
unified=json.loads((A/'unified-calibration.json').read_text())['clips']
slots=len(names)*10;atlases=[Image.new('RGBA',(1024,min(1024,math.ceil(min(25,slots-i*25)/5)*192//256*256+256))) for i in range(math.ceil(slots/25))]
m={'cell':192,'root':[96,168],'clips':{},'sheets':{}};audit={};tiles={}
for ci,name in enumerate(names):
 source=unified.get(name,{}).get('source',f'source/{name}.png')
 im=Image.open(A/source).convert('RGBA');arr=np.array(im);labs,_=ndimage.label(arr[:,:,3]>=200);sizes=np.bincount(labs.ravel());sizes[0]=0
 ids=np.where(sizes>2000)[0];assert len(ids)==10,(name,len(ids))
 cs=[]
 for ident in ids:
  yy,xx=np.where(labs==ident);cs.append((int(ident),[int(xx.min()),int(yy.min()),int(xx.max())+1,int(yy.max())+1]))
 cs.sort(key=lambda c:(c[1][1]+c[1][3])/2);cs=sorted(cs[:5],key=lambda c:c[1][0])+sorted(cs[5:],key=lambda c:c[1][0])
 ref=9 if name in ['get-up','chain-finish'] else 0;b0=cs[ref][1]
 target=99 if name.startswith('crouch-') or name=='sweep' else 108 if name=='block-low' else 134
 scale=config.get(name,{}).get('scale',target/(b0[3]-b0[1]));frames=[];records=[]
 if name=='chain-air':scale=134/max(b[3]-b[1] for _,b in cs)
 row=Image.new('RGB',(1920,218),'#292235');draw=ImageDraw.Draw(row)
 for i,(ident,bounds) in enumerate(cs):
  core=labs==ident;sy=bounds[3]
  cols=np.where(core[max(0,sy-20):sy].any(axis=0))[0];groups=np.split(cols,np.where(np.diff(cols)>1)[0]+1);groups=[g for g in groups if len(g)>7]
  anchor=(int(cols.min())+int(cols.max())+1)/2
  if name in ['jab','cross','crouch-jab','crouch-cross'] and groups:anchor=(int(groups[-1][0])+int(groups[-1][-1])+1)/2-24/scale
  if name in ['front-kick','roundhouse','crouch-kick','sweep'] and 2<=i<=7 and groups:anchor=(int(groups[0][0])+int(groups[0][-1])+1)/2+15/scale
  if name in ['air-punch','air-kick','chain-air'] or name=='jump' and 3<=i<=6:sy=bounds[1]+(b0[3]-b0[1]);anchor=(bounds[0]+bounds[2])/2
  if name in ['knockdown','get-up','chain-finish']:anchor=(bounds[0]+bounds[2])/2
  if name=='chain-air':sy=(bounds[1]+bounds[3])/2+67/scale
  custom=config.get(name,{}).get('anchors',{}).get(str(i))
  if custom:anchor,sy=custom
  keep=ndimage.binary_dilation(core,iterations=2);clean=arr.copy();clean[:,:,3]=np.where(keep,arr[:,:,3],0);clean=Image.fromarray(clean);b=clean.getbbox();cut=clean.crop(b)
  small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
  dx=round(96+(b[0]-anchor)*scale);dy=round(168+(b[1]-sy)*scale)
  assert dx>=0 and dy>=0 and dx+small.width<=192 and dy+small.height<=192,(name,i,dx,dy,small.size)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy))
  # One shared final guard seam for attacks/reactions; never stretch a drawing.
  guard=tiles.get(('crouch',9) if name.startswith('crouch-') or name=='sweep' else ('idle',0))
  shared=i==9 and name not in ['idle','advance','retreat','crouch','knockdown','block-low','chain-ground','chain-air','victory'] and guard is not None
  if shared:tile=guard.copy()
  tiles[(name,i)]=tile
  slot=ci*10+i;sn=slot//25;j=slot%25;x=j%5*192;y=j//5*192;atlases[sn].paste(tile,(x,y))
  frames.append({'sheet':f'chrono-{sn}.png','x':x,'y':y,'w':192,'h':192,'pose':i})
  records.append({'source':source,'component':ident,'sourceBounds':bounds,'sourceAnchor':[anchor,sy],'scale':scale,'translation':[dx,dy],'bounds':tile.getbbox(),'sharedGuard':shared,'sha256':hashlib.sha256(tile.tobytes()).hexdigest()})
  row.paste(tile,(192*i,0),tile);draw.line((192*i,168,192*(i+1),168),fill='#948477');draw.text((192*i+4,195),f'{name} {i+1}',fill='white')
 m['clips'][name]=frames;audit[name]=records;row.save(D/f'{name}-aligned.png')
for i,im in enumerate(atlases):
 name=f'chrono-{i}.png';im.save(O/name,optimize=True);m['sheets']['chrono-t-v1/'+name]={'width':im.width,'height':im.height}
m['pngBytes']=sum((O/f'chrono-{i}.png').stat().st_size for i in range(len(atlases)));m['decodedBytesBeforeMips']=sum(im.width*im.height*4 for im in atlases)
save(O/'manifest.json',m);save(A/'packing.json',audit)
print(json.dumps({'clips':len(names),'frames':slots,'pngBytes':m['pngBytes'],'decodedBytes':m['decodedBytesBeforeMips']}))
