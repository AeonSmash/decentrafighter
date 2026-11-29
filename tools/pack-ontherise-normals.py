"""Extract whole original drawings; uniform clip scale, planted roots, measured contacts."""
from pathlib import Path
import json,hashlib
import numpy as np
from scipy import ndimage
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/ontherise-normals-v1';O=R/'public/art/ontherise-normals-v1';D=R/'review/ontherise-normals-v1'
for p in (O,D):p.mkdir(parents=True,exist_ok=True)
save=lambda p,v:p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
names=['jab','cross','low-kick','roundhouse','crouch-jab','crouch-cross','crouch-kick','sweep']
calibration=json.loads((A/'calibration.json').read_text(encoding='utf-8'))['clips']
motion=json.loads((R/'src/art/ontherise-motion.json').read_text(encoding='utf-8'))
def master(clip,idx):
 f=motion['clips'][clip][idx];im=Image.open(R/'public/art/ontherise-motion-v1'/f['sheet']);return im.crop((f['x'],f['y'],f['x']+192,f['y']+192)),f['back']
guard,guard_back=master('idle',0);crouch,crouch_back=master('crouch',9)
atlases=[Image.new('RGBA',(1024,1024 if i<3 else 256)) for i in range(4)]
m={'cell':192,'root':[96,168],'clips':{},'contacts':{}};audit={}
for ci,name in enumerate(names):
 im=Image.open(A/'source'/f'{name}.png').convert('RGBA');a=np.array(im);labs,n=ndimage.label(a[:,:,3]>=200);sizes=np.bincount(labs.ravel());sizes[0]=0
 ids=np.where(sizes>5000)[0];assert len(ids)==10,(name,len(ids))
 components=[]
 for ident in ids:
  yy,xx=np.where(labs==ident);components.append({'id':int(ident),'bounds':[int(xx.min()),int(yy.min()),int(xx.max())+1,int(yy.max())+1]})
 components.sort(key=lambda c:(c['bounds'][1]+c['bounds'][3])/2)
 components=sorted(components[:5],key=lambda c:c['bounds'][0])+sorted(components[5:],key=lambda c:c['bounds'][0])
 low=ci>=4;target=crouch if low else guard;target_back=crouch_back if low else guard_back
 b0=components[0]['bounds'];scale=(99 if low else 134)/(b0[3]-b0[1]);frames=[];records=[];row=Image.new('RGB',(1920,218),'#292235');dr=ImageDraw.Draw(row)
 for i,c in enumerate(components):
  core=labs==c['id'];yy,xx=np.where(core);sy=int(yy.max())+1
  # Keep the support foot fixed relative to its initial guard footprint. Punches
  # register the lead boot; kicks register the remaining ground support boot.
  cols=np.where(core[max(0,sy-22):sy].any(axis=0))[0]
  groups=np.split(cols,np.where(np.diff(cols)>1)[0]+1);groups=[g for g in groups if len(g)>8]
  if name in ['jab','cross','crouch-jab','crouch-cross']:
   g=groups[-1];anchor_x=(int(g[0])+int(g[-1])+1)/2-24/scale
  elif i in range(2,8):
   g=groups[0];anchor_x=(int(g[0])+int(g[-1])+1)/2+15/scale
  else:anchor_x=(int(cols.min())+int(cols.max())+1)/2
  keep=ndimage.binary_dilation(core,iterations=2);arr=a.copy();arr[:,:,3]=np.where(keep,a[:,:,3],0);clean=Image.fromarray(arr);b=clean.getbbox();cut=clean.crop(b);small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
  dx=round(96+(b[0]-anchor_x)*scale);dy=round(168+(b[1]-sy)*scale)
  assert dx>=0 and dy>=0 and dx+small.width<=192 and dy+small.height<=192,(name,i,dx,dy,small.size)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy))
  back=calibration[name]['back'][i]
  if i==9:tile=target.copy();back=target_back
  slot=ci*10+i;sn=slot//25;j=slot%25;x=j%5*192;y=j//5*192;atlases[sn].paste(tile,(x,y))
  f={'sheet':f'normals-{sn}.png','x':x,'y':y,'w':192,'h':192,'pose':i,'back':back,'rotation':0,'backToAudience':i in calibration[name].get('backToAudience',[])};frames.append(f)
  records.append({'sourceComponent':c['id'],'sourceBounds':c['bounds'],'sourceAnchor':[anchor_x,sy],'scale':scale,'translation':[dx,dy],'bounds':tile.getbbox(),'shared':('crouch:9' if low else 'idle:0') if i==9 else None,'sha256':hashlib.sha256(tile.tobytes()).hexdigest()})
  row.paste(tile,(192*i,0),tile);dr.line((192*i,168,192*(i+1),168),fill='#938765');dr.text((192*i+4,195),f'{name} {i+1}',fill='white')
 assert len({v['sha256'] for v in records})==10,name
 m['clips'][name]=frames;m['contacts'][name]={'pose':4,'pixel':calibration[name]['contact'],'local':[calibration[name]['contact'][0]-96,168-calibration[name]['contact'][1]]};audit[name]=records;row.save(D/f'{name}-aligned.png')
for i,im in enumerate(atlases):im.save(O/f'normals-{i}.png',optimize=True)
m['pngBytes']=sum(p.stat().st_size for p in O.glob('normals-*.png'));m['decodedBytesBeforeMips']=sum(im.width*im.height*4 for im in atlases)
save(O/'manifest.json',m);save(R/'src/art/ontherise-normals.json',m);save(A/'packing.json',audit)
save(A/'source-hashes.json',{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (A/'source').glob('*.png')})
print(json.dumps({'frames':80,'pngBytes':m['pngBytes'],'decodedBytes':m['decodedBytesBeforeMips']}))
