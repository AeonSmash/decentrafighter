"""Overlay original uppercut poses after adult-v1 and kicks. No limb warping."""
from pathlib import Path
import json, hashlib, shutil, sys, copy
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw
ROOT=Path(__file__).resolve().parents[1]
A=ROOT/'assets/animations/tendai-uppercut-v2'
def read(p):return json.loads(p.read_text())
def save(p,d):p.write_text(json.dumps(d,indent=2))
def bb(im):return im.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
source=A/'source/uppercut.png';sheet=Image.open(source).convert('RGBA')
labels,n=ndimage.label(np.array(sheet)[:,:,3]>=128);sizes=np.bincount(labels.ravel())
boxes=[]
for i,sl in enumerate(ndimage.find_objects(labels),1):
 if sizes[i]>1500:
  ys,xs=sl;boxes.append((xs.start,ys.start,xs.stop,ys.stop))
assert len(boxes)==12
boxes.sort(key=lambda b:(b[1]+b[3])/2)
boxes=[b for start in range(0,12,4) for b in sorted(boxes[start:start+4],key=lambda b:b[0])]
# One source-wide scale, anatomical pelvis registration; ground poses align soles.
scale=112/380
hips=[150,452,740,1024,166,447,739,1021,157,450,741,1028]
hip_y=[195,225,211,240,637,628,593,576,1090,1110,1112,1105]
fists={3:[1096,215,1142,248],4:[220,495,253,534],5:[503,462,536,507],6:[797,412,830,453]}
manifest=read(ROOT/'public/art/scene/tendai.json');idle=manifest['animations']['idle']['frames'][0]
guard=Image.open(ROOT/'public/art/scene'/idle['sheet']).convert('RGBA').crop((idle['x'],idle['y'],idle['x']+192,idle['y']+192))
tiles=[];audit=[];contacts=[]
for i,b in enumerate(boxes):
 crop=[max(0,b[0]-2),max(0,b[1]-2),min(sheet.width,b[2]+2),min(sheet.height,b[3]+2)]
 im=sheet.crop(crop);im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.NEAREST)
 ox=round(96-(hips[i]-crop[0])*scale)
 oy=round(105-(hip_y[i]-crop[1])*scale) if i in [5,6,7,8] else 168-bb(im)[3]
 tile=Image.new('RGBA',(192,192));tile.paste(im,(ox,oy))
 if i in [0,11]:tile=guard.copy()
 bounds=bb(tile);assert bounds and min(bounds)>=0 and bounds[2]<=192 and bounds[3]<=192
 tiles.append(tile)
 audit.append(dict(frame=i,crop=crop,uniformScale=scale,translation=[ox,oy],alphaBounds=bounds,reuseIdle=i in [0,11],registration='pelvis' if i in [5,6,7,8] else 'sole'))
 if i in fists:
  x1,y1,x2,y2=fists[i];box=[round((x1-crop[0])*scale+ox),round((y1-crop[1])*scale+oy),round((x2-crop[0])*scale+ox),round((y2-crop[1])*scale+oy)]
  near,far=box[0]-99,box[2]-93;bottom,top=165-box[3],171-box[1]
  contacts.append(dict(frame=i,pixelBounds=box,near=near,far=far,bottom=bottom,top=top,x=(near+far)/2,y=(bottom+top)/2))
content_hash=hashlib.sha256(b''.join(im.tobytes() for im in tiles)).hexdigest()
save(A/'packing.json',dict(sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),frames=audit))
save(A/'contacts.json',contacts)
strip=Image.new('RGBA',(192*12,192))
qa=Image.new('RGB',(192*6,212*2),'#211d29');draw=ImageDraw.Draw(qa)
for i,im in enumerate(tiles):
 strip.paste(im,(i*192,0));x=i%6*192;y=i//6*212;qa.paste(im,(x,y),im)
 draw.text((x+4,y+192),f'{i}: '+['guard','coil','drive','body','chin','takeoff','finish','apex','descent','land','settle','guard'][i],fill='white')
 if i in fists:
  c=next(c for c in contacts if c['frame']==i);b=c['pixelBounds'];draw.rectangle([x+b[0],y+b[1],x+b[2],y+b[3]],outline='#50e0c0')
strip.save(A/'packed/uppercut.png',optimize=True);qa.save(ROOT/'review/tendai-uppercut-v2/poses.png')
if '--install' not in sys.argv:sys.exit()
specials=read(ROOT/'vendor/ruwa/data/tendai-adult-specials-v1.json');all_contacts=read(ROOT/'vendor/ruwa/data/tendai-adult-contacts-v1.json')
for name in ['uppercut-lp','uppercut-hp']:
 profile=specials[name];profile['contentHash']=content_hash
 ticks=[1,2,3,3,3,3,2,2,3,5,6,7] if name.endswith('lp') else [1,3,5,3,3,3,6,3,4,7,9,9]
 for i,f in enumerate(profile['frames']):
  f.update(ticks=ticks[i],offsetX=0,offsetY=0)
  if i in fists:
   c=next(c for c in contacts if c['frame']==i);f.update(x=c['x'],y=-c['y'])
 all_contacts[name]={'contentHash':content_hash,'frames':copy.deepcopy(contacts)}
save(ROOT/'vendor/ruwa/data/tendai-adult-specials-v1.json',specials)
save(ROOT/'vendor/ruwa/data/tendai-adult-contacts-v1.json',all_contacts)
for variant,cell in [('scene',192),('portable',64)]:
 out=ROOT/'public/art'/variant;m=read(out/'tendai.json');sheets={}
 for name in ['uppercut-lp','uppercut-hp']:
  clip=m['animations'][name];clip['contentHash']=content_hash
  m['sources'][name]={'folder':'tendai-uppercut-v2','origin':{'x':96,'y':168}}
  m['review']['clips'][name].update(contentHash=content_hash,ownerVisualApproval='pending',notes=['Original bent-arm uppercut: body, chin, takeoff, air finish. Whole-pose registration only. Stage contacts reviewed in tendai-uppercut-v2.'])
  for i,f in enumerate(clip['frames']):
   key=f['sheet'];sheets.setdefault(key,Image.open(out/key).convert('RGBA'))
   im=tiles[i] if cell==192 else tiles[i].resize((cell,cell),Image.Resampling.NEAREST)
   sheets[key].paste(im,(f['x'],f['y']));f['durationMs']=specials[name]['frames'][i]['ticks']*1000/60
 for key,im in sheets.items():
  im.save(out/key,optimize=True)
  if variant=='scene':shutil.copyfile(out/key,ROOT/'scene/assets/art'/key)
 (out/'tendai.json').write_text(json.dumps(m,separators=(',',':')))
 if variant=='scene':shutil.copyfile(out/'tendai.json',ROOT/'src/art/tendai.json')
 report=read(ROOT/f'review/alignment-{variant}.json')
 report['bytes']=sum(p.stat().st_size for p in out.iterdir() if p.is_file())
 for e in report['framesAudit']:
  if e['clip'] not in ['uppercut-lp','uppercut-hp']:continue
  im=tiles[e['frame']];packed=im if cell==192 else im.resize((cell,cell),Image.Resampling.NEAREST)
  e.update(source='tendai-uppercut-v2',alphaBounds=bb(im),groundPixel=bb(im)[3]-168,sourcePixelsSha256=hashlib.sha256(im.tobytes()).hexdigest(),packedPixelsSha256=hashlib.sha256(packed.tobytes()).hexdigest())
 save(ROOT/f'review/alignment-{variant}.json',report)
provenance=read(ROOT/'provenance.json')
provenance['profiles']=[{k:v for k,v in read(ROOT/f'review/alignment-{p}.json').items() if k!='framesAudit'} for p in ['scene','portable']]
provenance['activeArt'].setdefault('overrides',{}).update({'uppercut-lp':'assets/animations/tendai-uppercut-v2','uppercut-hp':'assets/animations/tendai-uppercut-v2'})
provenance['activeArt']['packing']='npm run art:adult (adult-v1, head-kicks-v2, uppercut-v2 overlays)'
note='Adult Tendai uppercuts use original kneeling-rise poses, measured fist contacts and 2/3 independently gated strikes, preserving 13/20 total damage with delayed takeoff and mandatory landing recovery. One-press specials opt in via the adult Tendai profile; original Ruwa sources are preserved. Keyboard/gamepad input adapter adds optional direct special actions.'
if note not in provenance['forkChanges']:provenance['forkChanges'].append(note)
save(ROOT/'provenance.json',provenance)
print(json.dumps({'contentHash':content_hash,'contacts':contacts}))
