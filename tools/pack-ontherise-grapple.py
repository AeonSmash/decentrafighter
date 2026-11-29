"""Pack whole original grapple drawings with uniform clip scales and measured roots."""
from pathlib import Path
import json,hashlib
import numpy as np
from scipy import ndimage
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/ontherise-grapple-v1';O=R/'public/art/ontherise-grapple-v1';D=R/'review/ontherise-grapple-v1'
for p in (O,D):p.mkdir(parents=True,exist_ok=True)
save=lambda p,v:p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
cal=json.loads((A/'calibration.json').read_text(encoding='utf-8'))
atlases=[Image.new('RGBA',(1024,1024)),Image.new('RGBA',(1024,768))]
manifest={'cell':192,'root':[96,168],'clips':{}};audit={}
motion=json.loads((R/'src/art/ontherise-motion.json').read_text(encoding='utf-8'));idle=motion['clips']['idle'][0]
guard=Image.open(R/'public/art/ontherise-motion-v1'/idle['sheet']).crop((idle['x'],idle['y'],idle['x']+192,idle['y']+192)).convert('RGBA')
for ci,name in enumerate(['clinch','throw','assist','throw-assist']):
 source=Image.open(A/'source'/f'{name}.png').convert('RGBA');a=np.array(source);lab,_=ndimage.label(a[:,:,3]>=200);sizes=np.bincount(lab.ravel());sizes[0]=0
 ids=np.where(sizes>sizes.max()*.12)[0];assert len(ids)==10,(name,len(ids))
 boxes=[]
 for k in ids:
  yy,xx=np.where(lab==k);boxes.append((int(xx.min()),int(yy.min()),int(xx.max()+1),int(yy.max()+1),int(k)))
 boxes.sort(key=lambda b:(b[1]+b[3])/2);boxes=sorted(boxes[:5])+sorted(boxes[5:])
 scale=(134 if ci<2 else 50)/(boxes[0][3]-boxes[0][1]);frames=[];records=[];strip=Image.new('RGB',(1920,218),'#292235')
 for i,b in enumerate(boxes):
  core=lab==b[4];keep=ndimage.binary_dilation(core,iterations=2);clean=a.copy();clean[:,:,3]=np.where(keep,a[:,:,3],0);im=Image.fromarray(clean);crop=im.getbbox();cut=im.crop(crop)
  if ci<2:
   sy=b[3];cols=np.where(core[sy-24:sy].any(axis=0))[0];sx=(int(cols.min())+int(cols.max())+1)/2
   anchor=[sx,sy];root=[96,168]
  else:
   eyes=(a[:,:,0]<95)&(a[:,:,1]>100)&(a[:,:,2]>130)&core
   eyes[:int(b[1]+(b[3]-b[1])*.32)]=False;eyes[int(b[1]+(b[3]-b[1])*.72):]=False
   yy,xx=np.where(eyes);assert len(xx)>10,(name,i,'eye anchor')
   anchor=[(float(xx.min())+float(xx.max()))/2,float(np.median(yy))];root=[96,96]
  small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
  dx=round(root[0]-(anchor[0]-crop[0])*scale);dy=round(root[1]-(anchor[1]-crop[1])*scale)
  assert dx>=1 and dy>=1 and dx+small.width<191 and dy+small.height<191,(name,i,dx,dy,small.size)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy));shared=None
  if ci<2 and i==9:tile=guard.copy() if name=='clinch' else guard.transpose(Image.Transpose.FLIP_LEFT_RIGHT);shared='idle:0'+(' mirrored' if name=='throw' else '')
  mirrored=(name=='assist' and i>=7) or (name=='throw-assist' and i in [0,1,3,4,5,6])
  if mirrored:tile=tile.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
  slot=ci*10+i;sn=slot//25;j=slot%25;x=j%5*192;y=j//5*192;atlases[sn].paste(tile,(x,y))
  f={'sheet':f'grapple-{sn}.png','x':x,'y':y,'w':192,'h':192,'pose':i,**cal[name][i]};frames.append(f)
  records.append({'sourceBounds':crop,'sourceAnchor':anchor,'scale':scale,'translation':[dx,dy],'root':root,'bounds':tile.getbbox(),'shared':shared,'sourceMirrored':mirrored,'sha256':hashlib.sha256(tile.tobytes()).hexdigest()})
  strip.paste(tile,(192*i,0),tile);dr=ImageDraw.Draw(strip);dr.line((192*i,root[1],192*(i+1),root[1]),fill='#887355');dr.text((192*i+4,195),f'{name} {i+1}',fill='white')
 assert len({r['sha256'] for r in records})==10,name
 manifest['clips'][name]=frames;audit[name]=records;strip.save(D/f'{name}-aligned.png')
for i,im in enumerate(atlases):im.save(O/f'grapple-{i}.png',optimize=True)
manifest['decodedBytesBeforeMips']=sum(im.width*im.height*4 for im in atlases);manifest['pngBytes']=sum((O/f'grapple-{i}.png').stat().st_size for i in range(2))
save(R/'src/art/ontherise-grapple.json',manifest);save(O/'manifest.json',manifest);save(A/'packing.json',audit)
save(A/'source-hashes.json',{str(p.relative_to(A)):hashlib.sha256(p.read_bytes()).hexdigest() for folder in ['source','prompts'] for p in (A/folder).glob('*')})
print(json.dumps({'frames':40,'decodedBytes':manifest['decodedBytesBeforeMips'],'pngBytes':manifest['pngBytes']}))
