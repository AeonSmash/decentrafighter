"""Whole source drawings, fixed anatomy scale per sheet and measured support/contact."""
from pathlib import Path
import json,hashlib,shutil
import numpy as np
from scipy import ndimage
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/empress-chain-v1';O=R/'public/art/empress-chain-v1';D=R/'review/empress-chain-v1'
O.mkdir(exist_ok=True,parents=True);D.mkdir(exist_ok=True,parents=True)
names=['knee','hook','uppercut','ground-punch','dumpster-finish']
# Hair-top-to-sole reference anatomy; knee flexion changes silhouette, never scale.
heights=[409,412,426,366,415]
points=[(1480,239),(1492,201),(1466,89),(1686,363),(1447,250)]
atlases=[Image.new('RGBA',(1024,768)) for _ in range(3)]
manifest={'cell':192,'root':[96,168],'bodyHeight':113,'clips':{},'sheets':[f'chain-{i}.png' for i in range(3)]};records={};contacts={}
for row,name in enumerate(names):
 im=Image.open(A/'source'/(name+'.png')).convert('RGBA');a=np.array(im);labels,_=ndimage.label(a[:,:,3]>=128);sizes=np.bincount(labels.ravel());sizes[0]=0;objects=ndimage.find_objects(labels)
 parts=[(int(k),objects[k-1]) for k in np.where(sizes>3000)[0]];assert len(parts)==10,(name,len(parts))
 parts.sort(key=lambda p:(int((p[1][0].start+p[1][0].stop)/2>=im.height/2),p[1][1].start))
 scale=113/heights[row];frames=[];records[name]=[];review=Image.new('RGB',(1920,216),'#292235')
 for i,(component,(ys,xs)) in enumerate(parts):
  box=(max(0,xs.start-2),max(0,ys.start-2),min(im.width,xs.stop+2),min(im.height,ys.stop+2));p=a[box[1]:box[3],box[0]:box[2]].copy()
  keep=ndimage.binary_dilation(labels[box[1]:box[3],box[0]:box[2]]==component,iterations=2);p[:,:,3]=np.where(keep&(p[:,:,3]>=16),p[:,:,3],0)
  crop=Image.fromarray(p);bb=crop.getbbox();sole=bb[3];xs=np.where((p[max(0,sole-9):sole,:,3]>=128).any(axis=0))[0]
  groups=[g for g in np.split(xs,np.where(np.diff(xs)>2)[0]+1) if len(g)>6];g=groups[-1];support=float(g.min()+g.max()+1)/2
  anchor=[box[0]+support-15/scale,box[1]+sole]
  cut=crop.crop(bb);small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
  dx=round(96-(anchor[0]-box[0]-bb[0])*scale);dy=round(168-(anchor[1]-box[1]-bb[1])*scale)
  assert dx>0 and dy>0 and dx+small.width<192 and dy+small.height<192,(name,i,dx,dy,small.size)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy));slot=row%2*10+i;x=slot%5*192;y=slot//5*192
  atlases[row//2].paste(tile,(x,y));frames.append({'sheet':f'chain-{row//2}.png','x':x,'y':y,'w':192,'h':192,'pose':i})
  records[name].append({'pose':i,'crop':box,'sourceAnchor':anchor,'scale':scale,'bounds':tile.getbbox(),'sha256':hashlib.sha256(tile.tobytes()).hexdigest()})
  review.paste(tile,(i*192,0),tile);dr=ImageDraw.Draw(review);dr.line((i*192,168,(i+1)*192,168),fill='#796d85');dr.text((i*192+4,197),f'{name} {i+1}',fill='white')
  if i==4:
   contact=[round((points[row][0]-anchor[0])*scale,2),round((anchor[1]-points[row][1])*scale,2)];contacts[name]={'source':points[row],'point':contact,'radius':8}
   cx=i*192+96+contact[0];cy=168-contact[1];dr.ellipse((cx-3,cy-3,cx+3,cy+3),outline='#72ff9b',width=2)
 assert len(set(r['sha256'] for r in records[name]))==10
 manifest['clips'][name]=frames;review.save(D/(name+'-aligned.png'))
for i,im in enumerate(atlases):im.save(O/manifest['sheets'][i],optimize=True)
manifest.update(pngBytes=sum((O/p).stat().st_size for p in manifest['sheets']),decodedBytesBeforeMips=3*1024*768*4)
for p,v in [(R/'src/art/empress-chain.json',manifest),(O/'manifest.json',manifest),(A/'packing.json',records),(A/'contacts.json',contacts),(R/'vendor/ruwa/data/empress-chain-contacts.json',contacts),(A/'source-hashes.json',{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (A/'source').glob('*.png')})]:p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'frames':50,'pngBytes':manifest['pngBytes'],'contacts':contacts}))
