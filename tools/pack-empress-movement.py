"""Technical packing of original Empress art. No drawn pixels or limb deformations."""
from pathlib import Path
import json, hashlib
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

R=Path(__file__).resolve().parents[1]
A=R/'assets/animations/empress-movement-v1'; O=R/'public/art/empress-movement-v1'; D=R/'review/empress-movement-v1'
O.mkdir(parents=True,exist_ok=True);D.mkdir(parents=True,exist_ok=True)
NAMES=['walk','jump','guard','crouch-guard','hurt-head','hurt-body','knockdown','getup','air-jab','air-cross','air-kick','air-heel']
# Whole-source anatomy calibration, measured on upright body or matching head/torso.
HEIGHT={'walk':400,'jump':430,'guard':430,'crouch-guard':480,'hurt-head':414,'hurt-body':425,'knockdown':354,'getup':344,'air-jab':430,'air-cross':430,'air-kick':344,'air-heel':430}
# Pelvis anchors are nominal cell coordinates, kept at the same world height.
HIPS={'jump':[(160,260),(160,305),(160,255),(165,245),(167,245),(160,260),(160,290),(160,305),(160,280),(160,270)],
 'air-jab':[(160,250)]*10,'air-cross':[(160,250)]*10,'air-kick':[(245,200),(225,200),(205,200),(175,208),(145,215),(240,203),(219,203),(200,203),(180,203),(160,203)],'air-heel':[(150,250),(145,250),(143,250),(130,260),(105,273),(145,260),(150,255),(150,250),(150,250),(150,250)]}
# Source fifth-cell knuckle/boot contact measurements, not inferred box reach.
POINTS={'air-jab':(278,224),'air-cross':(253,306),'air-kick':(302,305),'air-heel':(266,468)}
manifest={'cell':192,'root':[96,168],'bodyHeight':113,'clips':{},'sheets':[],'status':'browser-rehearsal'}
atlases=[Image.new('RGBA',(1024,768)) for _ in range(6)];records={};contacts={}
overview=Image.new('RGB',(1920,216*len(NAMES)),'#292235')
for row,name in enumerate(NAMES):
 source=A/'source'/('walk-corrected.png' if name=='walk' else 'jump-clean.png' if name=='jump' else 'getup-consistent.png' if name=='getup' else 'crouch-guard-depth.png' if name=='crouch-guard' else name+'.png')
 im=Image.open(source).convert('RGBA');rgba=np.array(im);labels,_=ndimage.label(rgba[:,:,3]>=128)
 sizes=np.bincount(labels.ravel());sizes[0]=0;obj=ndimage.find_objects(labels)
 parts=[(int(k),obj[k-1]) for k in np.where(sizes>3000)[0]]
 assert len(parts)==10,(name,len(parts),'source drawings overlap or are missing')
 parts.sort(key=lambda v:(int((v[1][0].start+v[1][0].stop)/2>=im.height/2),v[1][1].start))
 scale=113/HEIGHT[name];frames=[];records[name]=[]
 for i,(component,(ys,xs)) in enumerate(parts):
  box=(max(0,xs.start-2),max(0,ys.start-2),min(im.width,xs.stop+2),min(im.height,ys.stop+2))
  p=rgba[box[1]:box[3],box[0]:box[2]].copy();keep=ndimage.binary_dilation(labels[box[1]:box[3],box[0]:box[2]]==component,iterations=2)
  p[:,:,3]=np.where(keep&(p[:,:,3]>=16),p[:,:,3],0)
  crop=Image.fromarray(p);bounds=crop.getbbox();assert bounds
  sole=bounds[3];grid=(round(i%5*im.width/5),round(i//5*im.height/2))
  # Ground contact strip: boots for upright actors, side/hip for fallen poses.
  floor_x=np.where((p[max(0,sole-8):sole,:,3]>=128).any(axis=0))[0]
  anchor=[float((floor_x.min()+floor_x.max()+1)/2),sole]
  anchor_kind='ground-contact'
  if name.startswith('air-') or name=='jump' and 2<=i<=6:
   hip=HIPS[name][i];anchor=[grid[0]+hip[0]-box[0],grid[1]+hip[1]-box[1]+65/scale];anchor_kind='pelvis-65'
  elif name=='walk':
   # Trunk registration lets alternating feet articulate without root wobble.
   anchor[0]=grid[0]+160-box[0];anchor_kind='trunk-and-floor'
  cut=crop.crop(bounds);small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
  dx=round(96-(anchor[0]-bounds[0])*scale);dy=round(168-(anchor[1]-bounds[1])*scale)
  assert dx>0 and dy>0 and dx+small.width<192 and dy+small.height<192,(name,i,dx,dy,small.size)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy))
  sheet=f'movement-{row//2}.png';slot=row%2*10+i;x=slot%5*192;y=slot//5*192
  atlases[row//2].paste(tile,(x,y));frames.append({'sheet':sheet,'x':x,'y':y,'w':192,'h':192,'pose':i})
  records[name].append({'pose':i,'source':source.name,'crop':box,'sourceAnchor':anchor,'anchorKind':anchor_kind,'scale':scale,'bounds':tile.getbbox(),'sha256':hashlib.sha256(tile.tobytes()).hexdigest()})
  overview.paste(tile,(i*192,row*216),tile);draw=ImageDraw.Draw(overview);draw.line((i*192,row*216+168,(i+1)*192,row*216+168),fill='#796d85');draw.text((i*192+4,row*216+198),f'{name} {i+1}',fill='white')
  if i==4 and name in POINTS:
   px,py=POINTS[name];point=[round(dx+(grid[0]+px-box[0]-bounds[0])*scale-96,2),round(168-dy-(grid[1]+py-box[1]-bounds[1])*scale,2)]
   contacts[name]={'sourcePoint':[grid[0]+px,grid[1]+py],'point':point,'radius':8}
   cx=i*192+96+point[0];cy=row*216+168-point[1];draw.ellipse((cx-3,cy-3,cx+3,cy+3),outline='#72ff9b',width=2)
 manifest['clips'][name]=frames
for i,im in enumerate(atlases):
 filename=f'movement-{i}.png';im.save(O/filename,optimize=True);manifest['sheets'].append(filename)
manifest['pngBytes']=sum((O/p).stat().st_size for p in manifest['sheets']);manifest['decodedBytesBeforeMips']=6*1024*768*4
overview.save(D/'all-aligned.png')
for row,name in enumerate(NAMES):overview.crop((0,row*216,1920,(row+1)*216)).save(D/f'{name}-aligned.png')
for path,value in [(R/'src/art/empress-movement.json',manifest),(O/'manifest.json',manifest),(A/'packing.json',records),(A/'contacts.json',contacts),(R/'vendor/ruwa/data/empress-air-contacts.json',contacts),(A/'source-hashes.json',{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (A/'source').glob('*.png')})]:path.write_text(json.dumps(value,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'frames':120,'pngBytes':manifest['pngBytes'],'contacts':contacts}))
