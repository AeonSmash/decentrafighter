"""Pack original ten-pose partner combo clips at the existing 192px density."""
from pathlib import Path
import json,hashlib
import numpy as np
from scipy import ndimage
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/ontherise-twin-tempest-v1';O=R/'public/art/ontherise-chain-v1';D=R/'review/ontherise-twin-tempest-v1'
for p in [O,D]:p.mkdir(parents=True,exist_ok=True)
atlases=[Image.new('RGBA',(1024,1024)) for _ in range(2)];m={'cell':192,'root':[96,168],'clips':{}};records=[]
# Source pelvis anchors for airborne poses. All woman clips share ONE scale.
hips={'air':[(175,282),(182,226),(186,225),(185,218),(184,223),(175,212),(183,214),(183,228),(179,252),(176,294)],'finish':{5:(190,236),6:(176,191),7:(205,141)}}
for ci,name in enumerate(['ground','air','finish','ganana']):
 im=Image.open(A/'source'/f'{name}.png').convert('RGBA');row=Image.new('RGB',(1920,218),'#292235');frames=[]
 for i in range(10):
  box=tuple(round(v) for v in [i%5*im.width/5,i//5*im.height/2,(i%5+1)*im.width/5,(i//5+1)*im.height/2]);crop=im.crop(box);a=np.array(crop)
  labs,_=ndimage.label(a[:,:,3]>=200);sizes=np.bincount(labs.ravel());sizes[0]=0;core=labs==sizes.argmax();keep=ndimage.binary_dilation(core,iterations=2);a[:,:,3]=np.where(keep,a[:,:,3],0);clean=Image.fromarray(a);yy,xx=np.where(core)
  root=[96,168];scale=132/410
  if name=='ganana':
   scale=50/350;root=[96,96];eye=(a[:,:,0]<95)&(a[:,:,1]>100)&(a[:,:,2]>130)&core;eye[:140]=False;eye[280:]=False;ey,ex=np.where(eye);assert len(ex)>20;anchor=[(float(ex.min())+float(ex.max()))/2,float(np.median(ey))]
  elif name=='air' and i not in (0,9) or name=='finish' and i in hips['finish']:
   anchor=list(hips[name][i]);root=[96,104]
  else:
   sy=int(yy.max())+1;sx=np.where(core[max(0,sy-30):sy].any(axis=0))[0];anchor=[(int(sx.min())+int(sx.max())+1)/2,sy]
  b=clean.getbbox();cut=clean.crop(b);small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS);dx=round(root[0]-(anchor[0]-b[0])*scale);dy=round(root[1]-(anchor[1]-b[1])*scale)
  assert dx>0 and dy>0 and dx+small.width<192 and dy+small.height<192,(name,i,dx,dy,small.size)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy));slot=ci*10+i;sheet=slot//25;cell=slot%25;x=cell%5*192;y=cell//5*192;atlases[sheet].paste(tile,(x,y));frames.append({'sheet':f'chain-{sheet}.png','x':x,'y':y,'w':192,'h':192})
  records.append({'clip':name,'pose':i,'sourceCell':box,'sourceAnchor':anchor,'destinationAnchor':root,'scale':scale,'bounds':tile.getbbox(),'sha256':hashlib.sha256(tile.tobytes()).hexdigest()});row.paste(tile,(i*192,0),tile);dr=ImageDraw.Draw(row);dr.line((i*192,168,(i+1)*192,168),fill='#887355');dr.text((i*192+5,199),str(i+1),fill='white')
 m['clips'][name]=frames;row.save(D/f'{name}-aligned.png')
# Owner correction: side-facing upper-back perch with forward-reaching feet.
# Replace pose3 only; preserve the original ten-pose source sheet unchanged.
perch=Image.open(A/'source/perch-v3.png').convert('RGBA');a=np.array(perch);labs,_=ndimage.label(a[:,:,3]>=200);sizes=np.bincount(labs.ravel());sizes[0]=0;core=labs==sizes.argmax();a[:,:,3]=np.where(ndimage.binary_dilation(core,iterations=2),a[:,:,3],0);perch=Image.fromarray(a)
scale=.067;anchor=[720,420];b=perch.getbbox();cut=perch.crop(b);small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS);dx=round(96-(anchor[0]-b[0])*scale);dy=round(96-(anchor[1]-b[1])*scale);tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy));f=m['clips']['ganana'][3];atlases[1].paste(tile,(f['x'],f['y']))
records[33]={'clip':'ganana','pose':3,'source':'perch-v3.png','sourceAnchor':anchor,'destinationAnchor':[96,96],'scale':scale,'bounds':tile.getbbox(),'sha256':hashlib.sha256(tile.tobytes()).hexdigest(),'feet':[25,-10]}
tile.save(D/'back-perch-aligned.png')
row=Image.new('RGB',(1920,218),'#292235')
for i,f in enumerate(m['clips']['ganana']):
 sheet=int(f['sheet'][6]);tile=atlases[sheet].crop((f['x'],f['y'],f['x']+192,f['y']+192));row.paste(tile,(192*i,0),tile);ImageDraw.Draw(row).text((i*192+5,199),str(i+1),fill='white')
row.save(D/'ganana-aligned.png')
for i,im in enumerate(atlases):im.save(O/f'chain-{i}.png',optimize=True)
m['decodedBytesBeforeMips']=2*1024*1024*4;m['pngBytes']=sum(p.stat().st_size for p in O.glob('chain-*.png'))
for p,val in [(R/'src/art/ontherise-chain.json',m),(O/'manifest.json',m),(A/'packing.json',records)]:p.write_text(json.dumps(val,indent=2)+'\n')
print(m['pngBytes'], 'bytes; 40 poses / two1024 atlases / 8MiB decoded')
