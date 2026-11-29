"""Pack whole authored poses with fixed scale and support/contact registration."""
from pathlib import Path
import json,hashlib
import numpy as np
from scipy import ndimage
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/empress-specials-v1';O=R/'public/art/empress-specials-v1';D=R/'review/empress-specials-v1'
O.mkdir(exist_ok=True,parents=True);D.mkdir(exist_ok=True,parents=True)
names=['rainbow-riot','glitch-queen'];points=[(1497,167),(1508,156)]
atlas=Image.new('RGBA',(1024,768));manifest={'cell':192,'root':[96,168],'bodyHeight':113,'clips':{},'sheets':['specials.png']};records={};contacts={}
for row,name in enumerate(names):
 im=Image.open(A/'source'/(name+'.png')).convert('RGBA');a=np.array(im);assert np.count_nonzero(a[:,:,3]==0)>im.width*im.height*.2,'Missing source transparency'
 labels,_=ndimage.label(a[:,:,3]>=128);sizes=np.bincount(labels.ravel());sizes[0]=0;objects=ndimage.find_objects(labels)
 parts=[(int(k),objects[k-1]) for k in np.where(sizes>3000)[0]];assert len(parts)==10,(name,len(parts))
 parts.sort(key=lambda p:(int((p[1][0].start+p[1][0].stop)/2>=im.height/2),p[1][1].start))
 scale=113/409;frames=[];records[name]=[];review=Image.new('RGB',(1920,216),'#292235')
 for i,(component,(ys,xs)) in enumerate(parts):
  box=(max(0,xs.start-2),max(0,ys.start-2),min(im.width,xs.stop+2),min(im.height,ys.stop+2));p=a[box[1]:box[3],box[0]:box[2]].copy()
  keep=ndimage.binary_dilation(labels[box[1]:box[3],box[0]:box[2]]==component,iterations=2);p[:,:,3]=np.where(keep&(p[:,:,3]>=16),p[:,:,3],0)
  crop=Image.fromarray(p);bb=crop.getbbox();sole=bb[3];xs=np.where((p[max(0,sole-9):sole,:,3]>=128).any(axis=0))[0]
  groups=[g for g in np.split(xs,np.where(np.diff(xs)>2)[0]+1) if len(g)>6];g=groups[-1];support=float(g.min()+g.max()+1)/2
  anchor=[box[0]+support-15/scale,box[1]+sole]
  cut=crop.crop(bb);small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
  dx=round(96-(anchor[0]-box[0]-bb[0])*scale);dy=round(168-(anchor[1]-box[1]-bb[1])*scale)
  assert dx>0 and dy>0 and dx+small.width<192 and dy+small.height<192,(name,i,dx,dy,small.size)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy));slot=row*10+i;x=slot%5*192;y=slot//5*192
  atlas.paste(tile,(x,y));frames.append({'sheet':'specials.png','x':x,'y':y,'w':192,'h':192,'pose':i})
  records[name].append({'pose':i,'crop':box,'sourceAnchor':anchor,'scale':scale,'bounds':tile.getbbox(),'sha256':hashlib.sha256(tile.tobytes()).hexdigest()})
  review.paste(tile,(i*192,0),tile);dr=ImageDraw.Draw(review);dr.line((i*192,168,(i+1)*192,168),fill='#796d85');dr.text((i*192+4,197),f'{name} {i+1}',fill='white')
  if i==4:contacts[name]={'source':points[row],'point':[round((points[row][0]-anchor[0])*scale,2),round((anchor[1]-points[row][1])*scale,2)],'radius':8}
 assert len(set(r['sha256'] for r in records[name]))==10
 manifest['clips'][name]=frames;review.save(D/(name+'-aligned.png'))
fx=Image.open(A/'source/impact.png').convert('RGBA');manifest['impact']=[]
for i in range(8):
 x=i%4*fx.width//4;y=i//4*fx.height//2;w=fx.width//4;h=fx.height//2
 tile=fx.crop((x,y,x+w,y+h)).resize((64,64),Image.Resampling.LANCZOS)
 atlas.paste(tile,(960,i*64));manifest['impact'].append({'sheet':'specials.png','x':960,'y':i*64,'w':64,'h':64,'pose':i})
atlas.save(O/'specials.png',optimize=True);manifest.update(pngBytes=(O/'specials.png').stat().st_size,decodedBytesBeforeMips=1024*768*4)
for p,v in [(R/'src/art/empress-specials.json',manifest),(O/'manifest.json',manifest),(A/'packing.json',records),(A/'contacts.json',contacts),(R/'vendor/ruwa/data/empress-special-contacts.json',contacts),(A/'source-hashes.json',{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (A/'source').glob('*.png')})]:p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'frames':20,'pngBytes':manifest['pngBytes'],'contacts':contacts}))
