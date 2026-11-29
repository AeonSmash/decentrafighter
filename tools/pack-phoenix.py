"""Append powered-only art; never replace approved base poses or source sheets."""
import copy, hashlib, json, shutil
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage
R=Path(__file__).resolve().parents[1]
A=R/'assets/animations/tendai-phoenix-v1'
def read(p): return json.loads(p.read_text(encoding='utf-8'))
def save(p,x): p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,indent=2)+'\n',encoding='utf-8')
source=A/'source/followup.png';im=Image.open(source).convert('RGBA')
labels,_=ndimage.label(np.array(im)[:,:,3]>=128);sizes=np.bincount(labels.ravel())
boxes=[(s[1].start,s[0].start,s[1].stop,s[0].stop) for i,s in enumerate(ndimage.find_objects(labels),1) if sizes[i]>1000]
assert len(boxes)==6
boxes.sort(key=lambda b:(b[1]+b[3])/2)
boxes=sum([sorted(boxes[i:i+3]) for i in (0,3)],[])
hips=[(271,249),(756,252),(1245,243),(278,753),(758,749),(1247,751)]
scale=112/440;tiles=[];audit=[]
for i,b in enumerate(boxes):
 crop=(b[0]-2,b[1]-2,b[2]+2,b[3]+2);cut=im.crop(crop)
 cut=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.NEAREST)
 ox=round(96-(hips[i][0]-crop[0])*scale);oy=round(105-(hips[i][1]-crop[1])*scale)
 tile=Image.new('RGBA',(192,192));tile.paste(cut,(ox,oy));tiles.append(tile)
 audit.append(dict(sourceIndex=i,crop=crop,scale=scale,translation=[ox,oy],pelvis=hips[i],alphaBounds=tile.getbbox()))
content=hashlib.sha256(b''.join(t.tobytes() for t in tiles)).hexdigest()
base=read(R/'vendor/ruwa/data/tendai-adult-specials-v1.json')['uppercut-hp']
p=copy.deepcopy(base);p['contentHash']=content;p['artClip']='phoenix-rise'
order=[2,0,1,3,4,5]
added=[dict(ticks=t,x=14,y=-75,offsetX=0,offsetY=0) for t in [2,2,2,3,2,2]]
# Source contact rectangle is the newly drawn upward fist, with 3px contact margin.
c=audit[3];x1,y1,x2,y2=[354,541,397,584];ox,oy=c['translation'];cx,cy,_,_=c['crop']
box=[round((x1-cx)*scale+ox),round((y1-cy)*scale+oy),round((x2-cx)*scale+ox),round((y2-cy)*scale+oy)]
near,far,bottom,top=box[0]-99,box[2]-93,165-box[3],171-box[1]
added[3].update(x=(near+far)/2,y=-(bottom+top)/2,strike=3)
p['frames']=p['frames'][:17]+added+p['frames'][17:]
p['phaseFrames']={'startup':list(range(7)),'active':list(range(7,23)),'recovery':list(range(26,30))}
p['flight']={'apex':23,'settle':24,'fall':25,'landing':list(range(26,30))}
contacts=copy.deepcopy(read(R/'vendor/ruwa/data/tendai-adult-contacts-v1.json')['uppercut-hp'])
contacts['contentHash']=content;contacts['frames'].append(dict(frame=20,pixelBounds=box,near=near,far=far,bottom=bottom,top=top,x=(near+far)/2,y=(bottom+top)/2))
save(R/'vendor/ruwa/data/tendai-phoenix-v1.json',dict(motion=p,contacts=contacts))
for variant,cell in [('scene',192),('portable',64)]:
 out=R/'public/art'/variant;m=read(out/'tendai.json');baseart=m['animations']['uppercut-hp']
 atlas=Image.new('RGBA',(1024 if cell==192 else 256,1024 if cell==192 else 256));new=[]
 for i in range(6):
  x=i%3*cell;y=i//3*cell;tile=tiles[i] if cell==192 else tiles[i].resize((cell,cell),Image.Resampling.NEAREST)
  atlas.paste(tile,(x,y));new.append(dict(sheet='tendai-phoenix-v1.png',x=x,y=y,w=cell,h=cell,sourceIndex=i))
 atlas.save(out/'tendai-phoenix-v1.png',optimize=True)
 frames=copy.deepcopy(baseart['frames'][:17])+[new[i] for i in order]+copy.deepcopy(baseart['frames'][17:])
 for i,f in enumerate(frames): f['durationMs']=p['frames'][i]['ticks']*1000/60
 clip=dict(fps=10,loop=False,contentHash=content,phaseFrames=p['phaseFrames'],frames=frames)
 review=dict(contentHash=content,verdict='pilot-candidate',ownerVisualApproval='pending',frameOffsets=[dict(x=0,y=0) for _ in frames],notes=['Powered heavy only; six original alternating-hand follow-up poses; base uppercut preserved.'])
 m['animations']['phoenix-rise']=clip;m['review']['clips']['phoenix-rise']=review;m['sources']['phoenix-rise']=dict(folder='tendai-phoenix-v1',origin=dict(x=96,y=168))
 (out/'tendai.json').write_text(json.dumps(m,separators=(',',':')),encoding='utf-8')
 if variant=='scene':
  shutil.copyfile(out/'tendai.json',R/'src/art/tendai.json');shutil.copyfile(out/'tendai-phoenix-v1.png',R/'scene/assets/art/tendai-phoenix-v1.png')
save(A/'packing.json',dict(sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),contentHash=content,frames=audit,order=order,contact=contacts['frames'][-1]))
qa=Image.new('RGB',(576,424),'#211d29');draw=ImageDraw.Draw(qa)
for i,t in enumerate(tiles):
 x=i%3*192;y=i//3*212;qa.paste(t,(x,y),t);draw.line((x,y+105,x+192,y+105),fill='#625777');draw.text((x+4,y+192),str(i)+(' CONTACT' if i==3 else ''),fill='white')
qa.save(R/'review/tendai-hype-v2/phoenix-poses.png')
print(json.dumps(dict(contact=contacts['frames'][-1],hash=content)))
