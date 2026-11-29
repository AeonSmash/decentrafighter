"""Pack complete source drawings, one anatomy scale per sheet; no pose deformation."""
from pathlib import Path
import json, hashlib
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw
R=Path(__file__).resolve().parents[1]
A=R/'assets/animations/empress-disposal-v1'; O=R/'public/art/empress-disposal-v1'; D=R/'review/empress-disposal-v1'
O.mkdir(parents=True,exist_ok=True);D.mkdir(parents=True,exist_ok=True)
atlas=Image.new('RGBA',(1024,768));records={}
manifest={'sheet':'disposal.png','cell':192,'root':[96,168],'bodyHeight':113,'clips':{},'status':'browser-rehearsal'}
# Absolute source support and wrist/waist-hand anchors, measured from the drawings.
support=[(162,488),(465,488),(782,488),(1080,488),(1360,488),(148,1010),(460,1010),(774,1010),(1080,1010),(1385,1010)]
hands=[(210,205),(596,180),(840,257),(1158,190),(1450,218),(34,686),(323,759),(672,780),(992,714),(1317,720)]
for name,scale in [('empress',113/420),('dumpster',.30)]:
 im=Image.open(A/'source'/(name+'.png')).convert('RGBA');rgba=np.array(im)
 labels,_=ndimage.label(rgba[:,:,3]>=128);sizes=np.bincount(labels.ravel());sizes[0]=0
 parts=[(int(k),ndimage.find_objects(labels)[k-1]) for k in np.where(sizes>3000)[0]] if name=='empress' else []
 if parts:
  assert len(parts)==10,(name,len(parts))
  parts.sort(key=lambda v:(int((v[1][0].start+v[1][0].stop)/2>=im.height/2),v[1][1].start))
 records[name]=[];frames=[];review=Image.new('RGB',(1920,216),'#292235')
 for i in range(10):
  if name=='empress':
   component,(ys,xs)=parts[i];box=(max(0,xs.start-2),max(0,ys.start-2),min(im.width,xs.stop+2),min(im.height,ys.stop+2))
   p=rgba[box[1]:box[3],box[0]:box[2]].copy();keep=ndimage.binary_dilation(labels[box[1]:box[3],box[0]:box[2]]==component,iterations=2)
   p[:,:,3]=np.where(keep&(p[:,:,3]>=16),p[:,:,3],0);anchor=support[i]
  else:
   box=tuple(round(v) for v in (i%5*im.width/5,i//5*im.height/2,(i%5+1)*im.width/5,(i//5+1)*im.height/2))
   p=rgba[box[1]:box[3],box[0]:box[2]].copy();p[:,:,3]=np.where(p[:,:,3]>=16,p[:,:,3],0)
   anchor=(box[0]+198,box[1]+355)
  crop=Image.fromarray(p);bounds=crop.getbbox();assert bounds
  cut=crop.crop(bounds);small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
  dx=round(96-(anchor[0]-box[0]-bounds[0])*scale);dy=round(168-(anchor[1]-box[1]-bounds[1])*scale)
  assert dx>0 and dy>0 and dx+small.width<192 and dy+small.height<192,(name,i,dx,dy,small.size)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy));slot=i+(10 if name=='dumpster' else 0);x=slot%5*192;y=slot//5*192
  atlas.paste(tile,(x,y));frame={'x':x,'y':y,'w':192,'h':192,'pose':i}
  if name=='empress':frame['grip']={'x':round((hands[i][0]-anchor[0])*scale,2),'y':round((anchor[1]-hands[i][1])*scale,2)}
  frames.append(frame);records[name].append({'pose':i,'crop':box,'sourceAnchor':anchor,'scale':scale,'bounds':tile.getbbox(),'sha256':hashlib.sha256(tile.tobytes()).hexdigest(),**({'sourceGrip':hands[i]} if name=='empress' else {})})
  review.paste(tile,(i*192,0),tile);draw=ImageDraw.Draw(review);draw.line((i*192,168,(i+1)*192,168),fill='#796d85');draw.text((i*192+6,198),f'{name} {i+1}',fill='white')
 assert len(set(f['sha256'] for f in records[name]))==10
 manifest['clips'][name]=frames;review.save(D/(name+'-aligned.png'))
atlas.save(O/'disposal.png',optimize=True)
manifest.update(pngBytes=(O/'disposal.png').stat().st_size,decodedBytesBeforeMips=1024*768*4)
for path,value in [(R/'src/art/empress-disposal.json',manifest),(O/'manifest.json',manifest),(A/'packing.json',records),(A/'source-hashes.json',{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (A/'source').glob('*.png')})]:path.write_text(json.dumps(value,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'frames':20,'pngBytes':manifest['pngBytes'],'decodedMiB':3,'nativeAddedBytes':0}))
