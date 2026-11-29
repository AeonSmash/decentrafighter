"""Pack original generated poses with one uniform scale per sheet; preserve adult-v1."""
from pathlib import Path
import json, hashlib, copy, shutil, sys
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parents[1]
A=ROOT/'assets/animations/tendai-head-kicks-v2'
base=json.loads((A/'baseline.json').read_text())
contacts=json.loads((A/'baseline-contacts.json').read_text())
audit=[]; tiles={}
def bb(im):return im.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
idle=base['animations']['idle']['frames'][0]
guard=Image.open(ROOT/'public/art/scene'/idle['sheet']).convert('RGBA').crop((idle['x'],idle['y'],idle['x']+192,idle['y']+192))
for name,file,count,support in [('weak-kick','light-kick.png',8,77),('strong-kick','heavy-kick.png',12,106)]:
 source=A/'source'/file;sheet=Image.open(source).convert('RGBA');arr=np.array(sheet)
 labels,n=ndimage.label(arr[:,:,3]>=128);sizes=np.bincount(labels.ravel());objects=ndimage.find_objects(labels)
 boxes=[]
 for i,sl in enumerate(objects,1):
  if sizes[i]>1500:
   ys,xs=sl;boxes.append((xs.start,ys.start,xs.stop,ys.stop))
 assert len(boxes)==count,(name,len(boxes))
 boxes.sort(key=lambda b:(b[1]+b[3])/2)
 boxes=[b for start in range(0,len(boxes),4) for b in sorted(boxes[start:start+4],key=lambda b:b[0])]
 scale=112/((boxes[0][3]-boxes[0][1]+boxes[-1][3]-boxes[-1][1])/2)
 ims=[]
 for i,b in enumerate(boxes):
  crop=(max(0,b[0]-2),max(0,b[1]-2),min(sheet.width,b[2]+2),min(sheet.height,b[3]+2))
  im=sheet.crop(crop);im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.NEAREST)
  bounds=bb(im);alpha=np.array(im)[:,:,3]>=128
  xs=np.where(alpha[max(bounds[1],bounds[3]-4):bounds[3]].any(axis=0))[0]
  groups=np.split(xs,np.where(np.diff(xs)>3)[0]+1)
  group=groups[-1] if name=='strong-kick' and i in [0,1,10,11] else groups[0]
  ox=round(support-float(np.mean(group)));oy=168-bounds[3]
  assert bounds[0]+ox>=0 and bounds[2]+ox<=192,(name,i,bounds,ox)
  tile=Image.new('RGBA',(192,192));tile.paste(im,(ox,oy))
  if i in [0,count-1]:tile=guard.copy()
  ims.append(tile)
  audit.append(dict(clip=name,frame=i,source=file,sourceSha256=digest(source),crop=crop,uniformScale=scale,translation=[ox,oy],supportX=support,alphaBounds=bb(tile),reuseIdle=i in [0,count-1]))
 if name=='weak-kick':
  ims[3]=ims[4].copy()
  next(a for a in audit if a['clip']==name and a['frame']==3)['reuseSourcePose']=4
 tiles[name]=ims
 clip=base['animations'][name];clip['contentHash']=hashlib.sha256(b''.join(im.tobytes() for im in ims)).hexdigest()
 review=base['review']['clips'][name];review.update(contentHash=clip['contentHash'],phaseTiming='reviewed-durations-v1',ownerVisualApproval='pending')
 review['notes']=['Original head-height kick poses: pivot, chamber, snap, rechamber, guard. Source and calibration in tendai-head-kicks-v2.', 'Uniform sheet scale and whole-pose translation only. Combat phase lengths retained; shoe contact recalibrated.']
 base['sources'][name]={'folder':'tendai-head-kicks-v2','origin':{'x':96,'y':168}}
 # Load/chamber readable; extension stays short. Durations are fitted within
 # the existing simulation phases by reviewed-durations-v1.
 times=[20,40,40,33,33,50,100,80] if name=='weak-kick' else [25,45,65,65,20,50,33,45,55,75,90,80]
 for f,d in zip(clip['frames'],times):f['durationMs']=d
 # The far-right high band contains only the striking shoe, not support leg.
 c=[]
 for i in review['phaseFrames']['active']:
  im=ims[i];bounds=bb(im);right=bounds[2]
  roi=(right-17,30,right,100);shoe=bb(im.crop(roi));assert shoe,(name,i)
  box=[shoe[0]+roi[0],shoe[1]+roi[1],shoe[2]+roi[0],shoe[3]+roi[1]]
  near,far=box[0]-98,box[2]-94;bottom,top=166-box[3],170-box[1]
  c.append(dict(frame=i,pixelBounds=box,near=near,far=far,bottom=bottom,top=top,x=(near+far)/2,y=(bottom+top)/2))
 contacts[name]={'contentHash':clip['contentHash'],'frames':c}
 (A/'packed').mkdir(exist_ok=True)
 strip=Image.new('RGBA',(192*count,192))
 for i,im in enumerate(ims):strip.paste(im,(192*i,0))
 strip.save(A/'packed'/f'{name}.png',optimize=True)

(A/'packing.json').write_text(json.dumps(audit,indent=2))
(A/'contacts.json').write_text(json.dumps({n:contacts[n] for n in tiles},indent=2))
(A/'candidate.json').write_text(json.dumps(base,separators=(',',':')))
review=ROOT/'review/tendai-head-kicks-v2';review.mkdir(exist_ok=True)
qa=Image.new('RGB',(6*192,4*212),'#211d29');d=ImageDraw.Draw(qa)
for row,(name,ims) in enumerate(tiles.items()):
 for i,im in enumerate(ims):
  x=i%6*192;y=(row*2+i//6)*212;qa.paste(im,(x,y),im);d.text((x+4,y+192),f'{name} {i}',fill='white')
qa.save(review/'poses.png')
print(json.dumps({'contacts':{n:contacts[n] for n in tiles},'poses':len(audit)}))
if '--install' in sys.argv:
 for profile,cell in [('scene',192),('portable',64)]:
  out=ROOT/'public/art'/profile;manifest=json.loads((out/'tendai.json').read_text());sheets={}
  for name,ims in tiles.items():
   current=manifest['animations'][name]
   current['contentHash']=base['animations'][name]['contentHash'];manifest['review']['clips'][name]=copy.deepcopy(base['review']['clips'][name]);manifest['sources'][name]=copy.deepcopy(base['sources'][name])
   for i,(im,f) in enumerate(zip(ims,current['frames'])):
    key=f['sheet'];sheets.setdefault(key,Image.open(out/key).convert('RGBA'))
    tile=im if cell==192 else im.resize((cell,cell),Image.Resampling.NEAREST)
    sheets[key].paste(tile,(f['x'],f['y']));f['durationMs']=base['animations'][name]['frames'][i]['durationMs']
  for key,im in sheets.items():
   im.save(out/key,optimize=True)
   if profile=='scene':shutil.copyfile(out/key,ROOT/'scene/assets/art'/key)
  (out/'tendai.json').write_text(json.dumps(manifest,separators=(',',':')))
  if profile=='scene':shutil.copyfile(out/'tendai.json',ROOT/'src/art/tendai.json')
  report_path=ROOT/f'review/alignment-{profile}.json'
  report=json.loads(report_path.read_text())
  report['bytes']=sum(p.stat().st_size for p in out.iterdir() if p.is_file())
  for entry in report['framesAudit']:
   if entry['clip'] not in tiles:continue
   im=tiles[entry['clip']][entry['frame']];packed=im if cell==192 else im.resize((cell,cell),Image.Resampling.NEAREST)
   entry.update(source='tendai-head-kicks-v2',alphaBounds=bb(im),groundPixel=bb(im)[3]-168,sourcePixelsSha256=hashlib.sha256(im.tobytes()).hexdigest(),packedPixelsSha256=hashlib.sha256(packed.tobytes()).hexdigest())
  report_path.write_text(json.dumps(report,indent=2))
 (ROOT/'vendor/ruwa/data/tendai-adult-contacts-v1.json').write_text(json.dumps(contacts,indent=2))
 provenance=json.loads((ROOT/'provenance.json').read_text())
 provenance['profiles']=[{k:v for k,v in json.loads((ROOT/f'review/alignment-{p}.json').read_text()).items() if k!='framesAudit'} for p in ['scene','portable']]
 provenance['activeArt']['overrides']={'weak-kick':'assets/animations/tendai-head-kicks-v2','strong-kick':'assets/animations/tendai-head-kicks-v2'}
 provenance['activeArt']['packing']='npm run art:adult (adult-v1 then head-kicks-v2 overlay)'
 note='Adult Tendai standing kicks use head-height shoe contacts from tendai-head-kicks-v2; startup/active/recovery, damage and hitstop budgets retained. Low/air attacks and other characters remain unchanged.'
 if note not in provenance['forkChanges']:provenance['forkChanges'].append(note)
 (ROOT/'provenance.json').write_text(json.dumps(provenance,indent=2))
