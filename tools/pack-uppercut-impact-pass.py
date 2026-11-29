"""24 original Tendai poses + 15 rigger reactions; uniform scaling, no warps."""
from pathlib import Path
import json,hashlib,copy,shutil
from PIL import Image,ImageDraw
from scipy import ndimage
import numpy as np
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/tendai-uppercut-v3';B=R/'assets/animations/curtain-impacts-v1';D=R/'review/tendai-uppercut-v3'
def read(p):return json.loads(p.read_text(encoding='utf-8'))
def save(p,d):p.write_text(json.dumps(d,indent=2),encoding='utf-8')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def bb(im):return im.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
def objects(p,count,columns):
 im=Image.open(p).convert('RGBA');labels,n=ndimage.label(np.array(im)[:,:,3]>=128);sizes=np.bincount(labels.ravel())
 boxes=[(s[1].start,s[0].start,s[1].stop,s[0].stop) for i,s in enumerate(ndimage.find_objects(labels),1) if sizes[i]>1000]
 assert len(boxes)==count,(p,len(boxes));boxes.sort(key=lambda b:(b[1]+b[3])/2)
 return im,[b for r in range(0,count,columns) for b in sorted(boxes[r:r+columns],key=lambda b:b[0])]
source=A/'source/uppercut.png';sheet,boxes=objects(source,24,6);scale=112/244
hips=[152,398,643,883,1124,1374,143,390,637,884,1137,1384,148,391,640,888,1137,1380,144,391,640,888,1136,1386]
hip_y=[127,156,174,200,211,201,449,443,434,414,399,386,650,647,639,636,627,618,888,897,917,933,922,905]
fists={7:[438,374,462,402],8:[688,353,711,381],11:[1415,288,1443,315],12:[180,563,202,589],15:[917,513,940,542],16:[1162,523,1186,549]}
tiles=[];audit=[];contacts=[];m=read(R/'public/art/scene/tendai.json');f=m['animations']['idle']['frames'][0]
guard=Image.open(R/'public/art/scene'/f['sheet']).convert('RGBA').crop((f['x'],f['y'],f['x']+192,f['y']+192))
for i,b in enumerate(boxes):
 crop=[max(0,b[0]-2),max(0,b[1]-2),min(sheet.width,b[2]+2),min(sheet.height,b[3]+2)]
 im=sheet.crop(crop);im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.NEAREST)
 ox=round(96-(hips[i]-crop[0])*scale);oy=round(105-(hip_y[i]-crop[1])*scale) if 13<=i<=19 else 168-bb(im)[3]
 b2=bb(im);assert 0<=b2[0]+ox<b2[2]+ox<=192 and 0<=b2[1]+oy<b2[3]+oy<=192
 tile=Image.new('RGBA',(192,192));tile.paste(im,(ox,oy))
 if i in [0,23]:tile=guard.copy()
 tiles.append(tile);audit.append(dict(frame=i,crop=crop,uniformScale=scale,translation=[ox,oy],alphaBounds=bb(tile),reuseIdle=i in [0,23],registration='pelvis' if 13<=i<=19 else 'sole'))
 if i in fists:
  x1,y1,x2,y2=fists[i];box=[round((x1-crop[0])*scale+ox),round((y1-crop[1])*scale+oy),round((x2-crop[0])*scale+ox),round((y2-crop[1])*scale+oy)]
  near,far=box[0]-99,box[2]-93;bottom,top=165-box[3],171-box[1]
  contacts.append(dict(frame=i,pixelBounds=box,near=near,far=far,bottom=bottom,top=top,x=(near+far)/2,y=(bottom+top)/2))
save(A/'packing.json',dict(sourceSha256=sha(source),frames=audit));save(A/'contacts.json',contacts)
hash_value=hashlib.sha256(b''.join(im.tobytes() for im in tiles)).hexdigest()
phases={'startup':list(range(7)),'active':list(range(7,17)),'recovery':list(range(20,24))}
specials=read(R/'vendor/ruwa/data/tendai-adult-specials-v1.json');all_contacts=read(R/'vendor/ruwa/data/tendai-adult-contacts-v1.json')
for name in ['uppercut-lp','uppercut-hp']:
 strong=name.endswith('hp');times=([1,2,2,3,4,2,2]+[2]*10+[3,3,4,6,7,6,6]) if strong else ([1,1,1,2,3,1,1]+[2,1,1,1,2,1,1,1,1,1]+[2,2,3,4,5,5,4])
 frames=[]
 for i in range(24):
  c=next((c for c in contacts if c['frame']==i),None);f={'ticks':times[i],'x':c['x'] if c else 14,'y':-c['y'] if c else -75,'offsetX':0,'offsetY':0}
  if c:f['strike']=0 if i in [7,8] else 1 if i in [11,12] or not strong else 2
  frames.append(f)
 specials[name]={'contentHash':hash_value,'phaseFrames':phases,'frames':frames,'takeoffFrame':sum(times[:13]),'flight':{'apex':17,'settle':18,'fall':19,'landing':list(range(20,24))}}
 all_contacts[name]={'contentHash':hash_value,'frames':contacts}
save(R/'vendor/ruwa/data/tendai-adult-specials-v1.json',specials);save(R/'vendor/ruwa/data/tendai-adult-contacts-v1.json',all_contacts)
slots=read(A/'slots.json')
for variant,cell in [('scene',192),('portable',64)]:
 out=R/'public/art'/variant;m=read(out/'tendai.json');sheets={};report=read(R/f'review/alignment-{variant}.json')
 report['framesAudit']=[a for a in report['framesAudit'] if a['clip'] not in ['uppercut-lp','uppercut-hp']]
 for name in ['uppercut-lp','uppercut-hp']:
  clip=m['animations'][name];clip.update(contentHash=hash_value,phaseFrames=phases,contactFrames=list(fists),frames=[])
  m['sources'][name]={'folder':'tendai-uppercut-v3','origin':{'x':96,'y':168}}
  m['review']['clips'][name].update(contentHash=hash_value,phaseFrames=phases,ownerVisualApproval='pending',frameOffsets=[{'x':0,'y':0} for _ in tiles],effectAnchors=[{'x':f['x'],'y':f['y']} for f in specials[name]['frames']],notes=['24 poses; deep compressed crouch; separated body/head/air contacts; v3 timing intentionally expanded.'])
  for i,im in enumerate(tiles):
   f=copy.deepcopy(slots[variant][i]);f.update(sourceIndex=i,durationMs=specials[name]['frames'][i]['ticks']*1000/60);clip['frames'].append(f)
   key=f['sheet'];sheets.setdefault(key,Image.open(out/key).convert('RGBA'));tile=im if cell==192 else im.resize((cell,cell),Image.Resampling.NEAREST);sheets[key].paste(tile,(f['x'],f['y']))
   report['framesAudit'].append(dict(clip=name,frame=i,source='tendai-uppercut-v3',alphaBounds=bb(im),offset={'x':0,'y':0},groundPixel=bb(im)[3]-168,sourcePixelsSha256=hashlib.sha256(im.tobytes()).hexdigest(),packedPixelsSha256=hashlib.sha256(tile.tobytes()).hexdigest()))
 for key,im in sheets.items():
  im.save(out/key,optimize=True)
  if variant=='scene':shutil.copyfile(out/key,R/'scene/assets/art'/key)
 (out/'tendai.json').write_text(json.dumps(m,separators=(',',':')),encoding='utf-8')
 if variant=='scene':shutil.copyfile(out/'tendai.json',R/'src/art/tendai.json')
 report.update(frames=len(report['framesAudit']),bytes=sum(p.stat().st_size for p in out.iterdir() if p.is_file()));save(R/f'review/alignment-{variant}.json',report)
strip=Image.new('RGBA',(192*24,192));qa=Image.new('RGB',(192*6,212*4),'#211d29');draw=ImageDraw.Draw(qa)
for i,im in enumerate(tiles):
 strip.paste(im,(i*192,0));x=i%6*192;y=i//6*212;qa.paste(im,(x,y),im);draw.text((x+4,y+192),str(i)+(' CONTACT' if i in fists else ''),fill='white')
strip.save(A/'packed/uppercut.png',optimize=True);qa.save(D/'tendai-poses.png')

# Original rigger reactions add one atlas; preserve every old clip and sheet.
source=B/'source/reactions.png';sheet,boxes=objects(source,15,5);scale=112/(boxes[4][3]-boxes[4][1]);rigger=[];audit=[]
for i,b in enumerate(boxes):
 crop=[max(0,b[0]-2),max(0,b[1]-2),min(sheet.width,b[2]+2),min(sheet.height,b[3]+2)];im=sheet.crop(crop);im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.NEAREST)
 bounds=bb(im);ox=round(96-(bounds[0]+bounds[2])/2);oy=168-bounds[3]
 tile=Image.new('RGBA',(192,192));tile.paste(im,(ox,oy));rigger.append(tile);audit.append(dict(frame=i,crop=crop,uniformScale=scale,translation=[ox,oy],alphaBounds=bb(tile)))
atlas=Image.new('RGBA',(1024,1024));qa=Image.new('RGB',(192*5,212*3),'#211d29');draw=ImageDraw.Draw(qa)
for i,im in enumerate(rigger):
 x=i%5*192;y=i//5*192;atlas.paste(im,(x,y));qy=i//5*212;qa.paste(im,(x,qy),im);draw.text((x+4,qy+192),str(i),fill='white')
filename='curtain-impacts-v1.png';atlas.save(B/'packed'/filename,optimize=True);qa.save(D/'rigger-poses.png')
manifest=read(R/'assets/animations/marionette-sprites-v2/manifest.json');character=manifest['characters']['curtain-rigger'];original_count=character['poses']
for name,order in [('Hit_Body',[1,2,0,3,4]),('Hit_Head',[6,5,7,8,9]),('Hit_Launch',[11,10,12,13,14])]:
 frames=[dict(sheet=filename,x=i%5*192,y=i//5*192,w=192,h=192,pose=original_count+i,ticks=4) for i in order]
 character['animations'][name]={'loop':False,'duration':20,'frames':frames}
character['poses']+=15
save(B/'manifest.json',manifest);save(R/'src/art/marionette-sprites.json',manifest);save(B/'packing.json',dict(sourceSha256=sha(source),frames=audit,atlasSha256=sha(B/'packed'/filename)))
for target in [R/'public/art/marionette-sprites',R/'scene/assets/art/marionette-sprites']:shutil.copyfile(B/'packed'/filename,target/filename)
p=read(R/'provenance.json');p['profiles']=[{k:v for k,v in read(R/f'review/alignment-{v}.json').items() if k!='framesAudit'} for v in ['scene','portable']]
p['activeArt']['overrides'].update({'uppercut-lp':'assets/animations/tendai-uppercut-v3','uppercut-hp':'assets/animations/tendai-uppercut-v3'})
p['activeArt']['packing']='npm run art:adult (adult-v1, kicks-v2, uppercut-v2 slot baseline, uppercut-v3 + curtain impacts)'
note='Uppercut v3 expands adult-only startup/active exposures to 24 poses, real separated contacts and 7-12 tick hit pauses. Presentation-only impact receipts restart every victim recoil, including the training-profile rigger. Original combat sources/legacy budgets remain preserved.'
if note not in p['forkChanges']:p['forkChanges'].append(note)
save(R/'provenance.json',p)
print(json.dumps({'contacts':contacts,'profiles':{k:{'startup':sum(v['frames'][i]['ticks'] for i in v['phaseFrames']['startup']),'active':sum(v['frames'][i]['ticks'] for i in v['phaseFrames']['active']),'takeoff':v['takeoffFrame']} for k,v in specials.items() if k.startswith('uppercut')}}))
