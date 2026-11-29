"""Replace the overextended low heavy punch; use spare atlas cells, not new textures."""
import copy,hashlib,json,shutil,statistics
from pathlib import Path
import numpy as np
from scipy import ndimage
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/tendai-crouch-punch-v2';D=R/'review/tendai-crouch-punch-v2';D.mkdir(exist_ok=True)
def read(p):return json.loads(p.read_text())
def save(p,d):p.write_text(json.dumps(d,indent=2)+'\n')
def sha(b):return hashlib.sha256(b).hexdigest()
def bounds(im):return im.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
base=read(R/'public/art/scene/tendai.json')
if not (A/'baseline.json').exists():save(A/'baseline.json',base)
original=read(A/'baseline.json');old=original['animations']['low-hp'];src=Image.open(A/'source/poses.png').convert('RGBA');poses=[]
for i in range(10):
 col,row=i%5,i//5;cell=(round(col*src.width/5),round(row*src.height/2),round((col+1)*src.width/5),round((row+1)*src.height/2))
 im=src.crop(cell);mask=np.array(im)[:,:,3]>=128;labels,n=ndimage.label(mask);sizes=np.bincount(labels.ravel());sizes[0]=0;ys,xs=np.where(labels==sizes.argmax())
 box=(max(0,int(xs.min())-2),max(0,int(ys.min())-2),min(im.width,int(xs.max())+3),min(im.height,int(ys.max())+3));poses.append(im.crop(box))
f=original['animations']['crouch']['frames'][3];guard=Image.open(R/'public/art/scene'/f['sheet']).convert('RGBA').crop((f['x'],f['y'],f['x']+192,f['y']+192));gb=bounds(guard)
scale=statistics.median((gb[3]-gb[1])/(bounds(poses[i])[3]-bounds(poses[i])[1]) for i in [0,1,7,8,9])
tiles=[];audit=[]
for i,im in enumerate(poses):
 im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.NEAREST);b=bounds(im)
 # Keep the lead shoe planted through rear heel pivot. One shared source scale.
 alpha=np.array(im)[:,:,3]>=128;xs=np.where(alpha[max(0,b[3]-5):b[3]].any(axis=0))[0];runs=np.split(xs,np.where(np.diff(xs)>2)[0]+1);foot=runs[-1]
 ox=round(116-(float(foot.min())+float(foot.max()))/2);oy=168-b[3]
 assert ox+b[0]>=0 and ox+b[2]<=192 and oy+b[1]>=0
 tile=Image.new('RGBA',(192,192));tile.paste(im,(ox,oy))
 if i in [0,9]:tile=guard.copy()
 tiles.append(tile);audit.append({'frame':i,'uniformScale':scale,'translation':[ox,oy],'alphaBounds':bounds(tile),'reuse':'crouch:3' if i in [0,9] else None})
digest=sha(b''.join(t.tobytes() for t in tiles));phases={'startup':[0,1,2,3],'active':[4,5],'recovery':[6,7,8,9]};ticks=[2,2,2,2,2,3,4,6,6,7]
slots=[(f['sheet'],f['x']//192,f['y']//192) for f in old['frames']]+[('tendai-9.png',i,4) for i in range(4)]
for edition,size in [('scene',192),('portable',64)]:
 folder=R/'public/art'/edition;manifest=read(folder/'tendai.json');sheets={};frames=[]
 if edition=='portable':
  if not (A/'baseline-portable.json').exists():save(A/'baseline-portable.json',manifest)
  pb=read(A/'baseline-portable.json');pf=pb['animations']['low-hp']['frames'];edition_slots=[(f['sheet'],f['x']//size,f['y']//size) for f in pf]
  used={(f['sheet'],f['x'],f['y']) for c in pb['animations'].values() for f in c['frames']}
  for name in sorted({f['sheet'] for f in pf}):
   im=Image.open(folder/name)
   for y in range(0,im.height-size+1,size):
    for x in range(0,im.width-size+1,size):
     if len(edition_slots)<10 and (name,x,y) not in used:edition_slots.append((name,x//size,y//size))
  assert len(edition_slots)==10
 else:edition_slots=slots
 for i,(name,col,row) in enumerate(edition_slots):
  # Assert spare cells are not another clip's content.
  for key,c in manifest['animations'].items():
   if key!='low-hp':assert not any(f['sheet']==name and f['x']==col*size and f['y']==row*size for f in c['frames']),(key,name,col,row)
  sheets.setdefault(name,Image.open(folder/name).convert('RGBA'));tile=tiles[i] if size==192 else tiles[i].resize((size,size),Image.Resampling.NEAREST)
  sheets[name].paste(tile,(col*size,row*size));frames.append({'sheet':name,'x':col*size,'y':row*size,'w':size,'h':size,'durationMs':ticks[i]*1000/60,'sourceIndex':i})
 c=manifest['animations']['low-hp'];c.update(frames=frames,phaseFrames=phases,contactFrames=[4,5],contentHash=digest,fps=60,loop=False)
 manifest['sources']['low-hp']={'folder':'tendai-crouch-punch-v2','origin':{'x':96,'y':168}}
 manifest['review']['clips']['low-hp'].update(contentHash=digest,phaseFrames=phases,frameOffsets=[{'x':0,'y':0} for _ in tiles],ownerVisualApproval='pending',notes=['Short bent-elbow grounded uppercut; 10 exposures inside unchanged 8/5/23 action ticks. Single source scale; lead-foot registration; existing atlas spare cells.'])
 for name,im in sheets.items():
  im.save(folder/name,optimize=True)
  if edition=='scene':shutil.copyfile(folder/name,R/'scene/assets/art'/name)
 (folder/'tendai.json').write_text(json.dumps(manifest,separators=(',',':')))
 if edition=='scene':shutil.copyfile(folder/'tendai.json',R/'src/art/tendai.json')
 # Update the installed pixel audit, preserving all other moves.
 p=R/f'review/alignment-{edition}.json';report=read(p);template=next(x for x in report['framesAudit'] if x['clip']=='low-hp');report['framesAudit']=[x for x in report['framesAudit'] if x['clip']!='low-hp']
 for i,tile in enumerate(tiles):
  packed=tile if size==192 else tile.resize((size,size),Image.Resampling.NEAREST);entry=copy.deepcopy(template);entry.update(clip='low-hp',frame=i,source='tendai-crouch-punch-v2',alphaBounds=bounds(tile),groundPixel=bounds(tile)[3]-168,sourcePixelsSha256=sha(tile.tobytes()),packedPixelsSha256=sha(packed.tobytes()));report['framesAudit'].append(entry)
 report['bytes']=sum(p.stat().st_size for p in folder.iterdir() if p.is_file());save(p,report)
sheet=Image.new('RGB',(5*192,2*212),'#262130');draw=ImageDraw.Draw(sheet)
for i,tile in enumerate(tiles):
 x=i%5*192;y=i//5*212;sheet.paste(tile,(x,y),tile);draw.text((x+4,y+192),f'low-hp {i}',fill='white')
sheet.save(D/'after.png')
contacts=[]
for i in [4,5]:
 # Distal wrapped knuckles, inspected on after.png; exclude face and forearm.
 roi=(114,80,132,101);b=bounds(tiles[i].crop(roi));assert b
 box=[b[0]+roi[0],b[1]+roi[1],b[2]+roi[0],b[3]+roi[1]]
 near,far=box[0]-96-2,box[2]-96+2;bottom,top=168-box[3]-2,168-box[1]+2
 contacts.append({'frame':i,'pixelBounds':box,'near':near,'far':far,'bottom':bottom,'top':top,'x':(near+far)/2,'y':(bottom+top)/2})
p=R/'vendor/ruwa/data/tendai-adult-contacts-v1.json';data=read(p);data['low-hp']={'contentHash':digest,'frames':contacts};save(p,data)
save(A/'packing.json',{'sourceSha256':sha((A/'source/poses.png').read_bytes()),'contentHash':digest,'frames':audit,'phaseTicks':[8,5,23],'atlasCountChange':0,'resolutionChange':0,'slots':slots,'contacts':contacts})
print('Installed 10 crouching heavy punch exposures in existing atlas cells; measured knuckle contacts updated.')
