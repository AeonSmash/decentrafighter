"""Technical atlas packing only: original drawings, one scale, explicit anchors."""
from pathlib import Path
import json, hashlib
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw
R=Path(__file__).resolve().parents[1]; A=R/'assets/animations/ontherise-motion-v1'; O=R/'public/art/ontherise-motion-v1'; D=R/'review/ontherise-motion-v1'
for p in (O,D):p.mkdir(parents=True,exist_ok=True)
save=lambda p,v:p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
clips=['idle','advance','retreat','crouch','block-high','block-low','jump','hit-body','hit-head','knockdown','get-up']
SCALE=132/410
# Source-local upper-back sockets, measured on the 350x448 source cells.
backs={
 'idle':[(155,111)]*10,
 'advance':[(155,y) for y in [111,112,112,109,111,111,112,110,109,111]],
 'retreat':[(150,y) for y in [111,112,112,109,111,111,112,110,109,111]],
 'crouch':[(150,y) for y in [111,151,176,188,210,223,231,240,243,243]],
 'block-high':[(150,y) for y in [111,121,132,151,176,175,157,138,120,111]],
 'block-low':[(166,y) for y in [139,144,145,151,154,156,151,146,141,139]],
 'jump':[(147,y) for y in [111,170,207,159,128,148,161,172,197,111]],
 'hit-body':[(150,y) for y in [130,173,203,190,170,166,160,154,128,111]],
 'hit-head':[(151,y) for y in [111,127,148,140,146,150,135,126,113,111]],
 'knockdown':[(146,145),(145,188),(142,237),(120,292),(95,350),(85,314),(80,330),(80,340),(80,344),(80,347)],
 'get-up':[(80,347),(95,327),(140,305),(145,255),(150,226),(150,213),(150,192),(150,169),(150,143),(150,111)]
}
angles={'knockdown':[0,-10,-25,-45,-75,-80,-85,-88,-90,-90],'get-up':[-90,-75,-40,-25,-15,-10,-5,0,0,0]}
# Register trunk during walking instead of re-centering on whichever boot is lowest.
# Pelvis registration also prevents horizontal pops as the body turns onto its side.
root_x={'advance':[182]*10,'retreat':[182]*10,'knockdown':[182,182,187,195,201,201,201,201,201,201],'get-up':[201,201,201,194,184,182,182,182,182,182]}
atlas=[Image.new('RGBA',(1024,1024 if i<4 else 512)) for i in range(5)]
manifest={'cell':192,'root':[96,168],'clips':{},'scale':SCALE};audit={};all_tiles={}
old=json.loads((R/'src/art/ontherise-chain.json').read_text(encoding='utf-8'));f=old['clips']['ground'][0];im=Image.open(R/'public/art/ontherise-chain-v1'/f['sheet']);master=im.crop((f['x'],f['y'],f['x']+192,f['y']+192))
for ci,name in enumerate(clips):
 im=Image.open(A/'source'/f'{name}.png').convert('RGBA');assert np.array(im)[:,:,3].min()==0,(name,'No transparency')
 scale=.3 if name=='knockdown' else .286 if name=='block-low' else SCALE
 frames=[];records=[];tiles=[]
 for i in range(10):
  source_i=[0,1,2,3,5,6,4,7,8,9][i] if name=='crouch' else i
  box=tuple(round(v) for v in (source_i%5*im.width/5,source_i//5*im.height/2,(source_i%5+1)*im.width/5,(source_i//5+1)*im.height/2))
  # This source has a taller first row. Preserve complete legs rather than clipping at half-height.
  if name=='knockdown':box=(box[0],0 if i<5 else 580,box[2],520 if i<5 else im.height)
  if name=='crouch':box=(box[0],0 if source_i<5 else 480,box[2],480 if source_i<5 else im.height)
  crop=im.crop(box);arr=np.array(crop)
  labs,_=ndimage.label(arr[:,:,3]>=200);sizes=np.bincount(labs.ravel());sizes[0]=0;core=labs==sizes.argmax();assert core.sum()>5000,(name,i)
  arr[:,:,3]=np.where(ndimage.binary_dilation(core,iterations=2),arr[:,:,3],0);clean=Image.fromarray(arr);yy,xx=np.where(core);sy=int(yy.max())+1
  sx=np.where(core[max(0,sy-30):sy].any(axis=0))[0];anchor=[root_x.get(name,[(int(sx.min())+int(sx.max())+1)/2]*10)[i],sy]
  if name=='jump' and i in range(4,7):anchor=[182,431] # simulation owns rise; retain tucked feet above the foot root
  b=clean.getbbox();cut=clean.crop(b);small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS);dx=round(96-(anchor[0]-b[0])*scale);dy=round(168-(anchor[1]-b[1])*scale)
  assert min(dx,dy)>=0 and dx+small.width<=192 and dy+small.height<=192,(name,i,dx,dy,small.size)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy));shared=None
  if name=='idle' and i==0 or name=='crouch' and i==0 or name in ['block-high','jump','hit-body','hit-head','get-up'] and i==9:tile=master.copy();shared='chain/ground:0'
  if name=='get-up' and i==0:tile=all_tiles['knockdown'][9].copy();shared='knockdown:9'
  if name=='block-low' and i==9:tile=all_tiles['crouch'][9].copy();shared='crouch:9'
  bx,by=backs[name][source_i]
  by-=box[1]-round(source_i//5*im.height/2)
  socket=[round((bx-anchor[0])*scale,2),round((anchor[1]-by)*scale,2)]
  if shared=='chain/ground:0':socket=[-9,103]
  if shared=='knockdown:9':socket=manifest['clips']['knockdown'][9]['back']
  if shared=='crouch:9':socket=manifest['clips']['crouch'][9]['back']
  slot=ci*10+i;s=slot//25;c=slot%25;x=c%5*192;y=c//5*192;atlas[s].paste(tile,(x,y))
  frame={'sheet':f'motion-{s}.png','x':x,'y':y,'w':192,'h':192,'pose':i,'back':socket,'rotation':angles.get(name,[0]*10)[i]}
  frames.append(frame);tiles.append(tile);records.append({'sourceFrame':source_i,'sourceCell':box,'sourceAnchor':anchor,'backSource':[bx,by],'scale':scale,'bounds':tile.getbbox(),'shared':shared,'sha256':hashlib.sha256(tile.tobytes()).hexdigest()})
 assert len({r['sha256'] for r in records})==10,(name,'Duplicate frames')
 manifest['clips'][name]=frames;audit[name]=records;all_tiles[name]=tiles
 row=Image.new('RGB',(1920,216),'#292235');dr=ImageDraw.Draw(row)
 for i,tile in enumerate(tiles):
  row.paste(tile,(192*i,0),tile);dr.line((192*i,168,192*(i+1),168),fill='#978866');dr.text((192*i+4,195),f'{name} {i+1}',fill='white');x,y=frames[i]['back'];dr.ellipse((192*i+94+x,166-y,192*i+98+x,170-y),fill='#87ffab')
 row.save(D/f'{name}-aligned.png')
for i,im in enumerate(atlas):im.save(O/f'motion-{i}.png',optimize=True)
manifest['pngBytes']=sum(p.stat().st_size for p in O.glob('motion-*.png'));manifest['decodedBytesBeforeMips']=sum(im.width*im.height*4 for im in atlas)
save(O/'manifest.json',manifest);save(R/'src/art/ontherise-motion.json',manifest);save(A/'packing.json',audit)
save(A/'source-hashes.json',{str(p.relative_to(A)):hashlib.sha256(p.read_bytes()).hexdigest() for folder in ['source','prompts'] for p in (A/folder).glob('*')})
print(json.dumps({'poses':110,'clips':11,'pngBytes':manifest['pngBytes'],'decodedBytes':manifest['decodedBytesBeforeMips']}))
