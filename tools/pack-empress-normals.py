"""Technical registration only: original poses, one fixed anatomy scale, no limb edits."""
from pathlib import Path
import hashlib, json
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

R=Path(__file__).resolve().parents[1]
A=R/'assets/animations/empress-normals-v1'
O=R/'public/art/empress-normals-v1'
D=R/'review/empress-normals-v1'
O.mkdir(parents=True,exist_ok=True); D.mkdir(parents=True,exist_ok=True)
SCALE=113/430
NAMES=['jab','cross','front-kick','roundhouse','crouch-jab','crouch-cross','crouch-kick','crouch-heel']
# Reference root is midway between the two boots. During kicks register ONLY
# the planted boot; an extended boot must never drag the body registration.
SUPPORT={'jab':('both',0),'cross':('right',15),'front-kick':('left',-17),
 'roundhouse':('right',15),'crouch-jab':('both',0),'crouch-cross':('right',15),
 'crouch-kick':('left',-17),'crouch-heel':('left',-17)}
# Knuckle/boot landmarks in the ORIGINAL fifth cell, measured before packing.
POINTS={'jab':[286,170],'cross':[289,170],'front-kick':[274,261],
 'roundhouse':[280,197],'crouch-jab':[286,239],'crouch-cross':[286,271],
 'crouch-kick':[290,405],'crouch-heel':[266,361]}
atlas=[Image.new('RGBA',(1024,768)) for _ in range(4)]
manifest={'cell':192,'root':[96,168],'bodyHeight':113,'clips':{},'sheets':[],
 'decodedBytesBeforeMips':4*1024*768*4,'status':'browser-rehearsal'}
records={};contacts={};alpha_audit=[]
overview=Image.new('RGB',(1920,8*216),'#292235')
for row,name in enumerate(NAMES):
 source=Image.open(A/'source'/f'{name}.png').convert('RGBA')
 # Use whole connected drawings, not nominal grid crops: capes can cross a
 # grid line while remaining separate. Never truncate an arm or dress to a cell.
 rgba=np.array(source);labels,_=ndimage.label(rgba[:,:,3]>=128)
 sizes=np.bincount(labels.ravel());sizes[0]=0;objects=ndimage.find_objects(labels)
 components=[(k,objects[k-1]) for k in np.where(sizes>3000)[0]]
 assert len(components)==10,(name,len(components),'overlapping or missing source poses')
 components.sort(key=lambda c:(int(c[1][0].start>=source.height/2),c[1][1].start))
 scale=SCALE/(.77 if name=='crouch-heel' else 1)
 frames=[];records[name]=[]
 for i in range(10):
  grid=(round(i%5*source.width/5),round(i//5*source.height/2))
  component,(ys,xs)=components[i]
  if name=='front-kick':
   # The owner-reported opaque crown disk covered these two open-ring holes.
   _,apex_x=np.where(labels[ys.start:ys.start+6,:]==component)
   apex=int(np.median(apex_x));points=[(apex-22,ys.start+37),(apex+22,ys.start+37)]
   values=[int(rgba[y,x,3]) for x,y in points]
   assert max(values)<16,('front kick crown background',i,values)
   alpha_audit.append({'pose':i,'sourceHolePixels':points,'sourceAlpha':values})
  box=(max(0,xs.start-2),max(0,ys.start-2),min(source.width,xs.stop+2),min(source.height,ys.stop+2))
  crop=source.crop(box);pixels=np.array(crop)
  pixels[:,:,3]=np.where(pixels[:,:,3]>=16,pixels[:,:,3],0)
  keep=ndimage.binary_dilation(labels[box[1]:box[3],box[0]:box[2]]==component,iterations=2)
  pixels[:,:,3]=np.where(keep,pixels[:,:,3],0);crop=Image.fromarray(pixels);bounds=crop.getbbox()
  assert bounds
  sole=bounds[3]
  # Boot-only floor strip; split its contiguous x intervals for support selection.
  xs=np.where((pixels[max(0,sole-10):sole,:,3]>=128).any(axis=0))[0]
  groups=np.split(xs,np.where(np.diff(xs)>2)[0]+1);groups=[g for g in groups if len(g)>6]
  mode,offset=SUPPORT[name]
  group=xs if mode=='both' else groups[0] if mode=='left' else groups[-1]
  support=(float(group.min())+float(group.max())+1)/2
  anchor=[support-offset/scale,sole]
  cut=crop.crop(bounds);small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
  dx=round(96-(anchor[0]-bounds[0])*scale);dy=round(168-(anchor[1]-bounds[1])*scale)
  assert dx>1 and dy>1 and dx+small.width<191 and dy+small.height<191,(name,i,dx,dy,small.size)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy))
  if name=='front-kick':
   packed_points=[(round(dx+(x-box[0]-bounds[0])*scale),round(dy+(y-box[1]-bounds[1])*scale)) for x,y in alpha_audit[-1]['sourceHolePixels']]
   packed_alpha=[tile.getpixel(p)[3] for p in packed_points]
   assert max(packed_alpha)<16,('packed crown hole',i,packed_alpha)
   alpha_audit[-1].update({'packedHolePixels':packed_points,'packedAlphaSamples':packed_alpha,'packedAlpha':max(packed_alpha)})
  sheet=f'normals-{row//2}.png';slot=(row%2)*10+i;x=slot%5*192;y=slot//5*192
  atlas[row//2].paste(tile,(x,y));frames.append({'sheet':sheet,'x':x,'y':y,'w':192,'h':192,'pose':i})
  record={'pose':i,'sourceCell':box,'sourceAnchor':anchor,'supportX':support,'supportOffset':offset,'scale':scale,'root':[96,168],'bounds':tile.getbbox(),'sourceComponentArea':int(sizes[component]),'sha256':hashlib.sha256(tile.tobytes()).hexdigest()}
  records[name].append(record)
  overview.paste(tile,(i*192,row*216),tile)
  draw=ImageDraw.Draw(overview);draw.line((i*192,row*216+168,(i+1)*192,row*216+168),fill='#796d85');draw.text((i*192+5,row*216+197),f'{name} {i+1}',fill='white')
  if i==4:
   p=[POINTS[name][0]+grid[0]-box[0],POINTS[name][1]+grid[1]-box[1]]
   contact=[round(dx+(p[0]-bounds[0])*scale-96,2),round(168-dy-(p[1]-bounds[1])*scale,2)]
   contacts[name]={'source':p,'point':contact,'radius':7 if 'kick' not in name and name not in ['roundhouse','crouch-heel'] else 8}
   cx=i*192+96+contact[0];cy=row*216+168-contact[1];draw.ellipse((cx-3,cy-3,cx+3,cy+3),outline='#72ff9b',width=2)
 manifest['clips'][name]=frames
 assert len(set(r['sha256'] for r in records[name]))==10
for i,im in enumerate(atlas):
 filename=f'normals-{i}.png';im.save(O/filename,optimize=True);manifest['sheets'].append(filename)
manifest['pngBytes']=sum((O/p).stat().st_size for p in manifest['sheets'])
overview.save(D/'all-aligned.png')
for row,name in enumerate(NAMES):overview.crop((0,row*216,1920,(row+1)*216)).save(D/f'{name}-aligned.png')
for path,value in [(R/'src/art/empress-normals.json',manifest),(O/'manifest.json',manifest),(A/'packing.json',records),(A/'contacts.json',contacts),(R/'vendor/ruwa/data/empress-normal-contacts.json',contacts),(A/'source-hashes.json',{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (A/'source').glob('*.png')})]:path.write_text(json.dumps(value,indent=2)+'\n',encoding='utf-8')
(D/'crown-alpha.json').write_text(json.dumps(alpha_audit,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'frames':80,'pngBytes':manifest['pngBytes'],'decodedMiB':12,'nativeAddedBytes':0,'contacts':contacts}))
