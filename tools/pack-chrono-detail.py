"""Rebuild the complete approved Chrono pack at one density and stature.

Run after pack-chrono.py. Crop transparent space, retaining each sole/pivot origin.
All source scales/anchors come from the approved v1 packing; one uniform stature
factor applies to all 310 drawings. Textures have two pixels per gameplay unit.
"""
from pathlib import Path
import hashlib, json, math, shutil
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

R=Path(__file__).resolve().parents[1]
A=R/'assets/animations/chrono-t-v1'
O=R/'public/art/chrono-t-v1'
D=R/'review/chrono-unified-v3'
D.mkdir(parents=True,exist_ok=True)
STATURE=113/134
DENSITY=2
PAD=4
SIZE=1024
audit=json.loads((A/'packing.json').read_text())
calibration=json.loads((A/'unified-calibration.json').read_text())
frames={}; unique={}; records={}
for name,poses in audit.items():
    source_path=A/poses[0].get('source',f'source/{name}.png')
    source=Image.open(source_path).convert('RGBA')
    arr=np.array(source); labels,_=ndimage.label(arr[:,:,3]>=200)
    frames[name]=[]; records[name]=[]
    settings=calibration['clips'].get(name,{})
    multiplier=settings.get('scaleMultiplier',1)
    for i in range(10):
        source_pose=settings.get('sourcePoses',list(range(10)))[i]
        rec=poses[source_pose]
        shared=None
        if i==0 and name in calibration['standingEntry']:shared=('idle',0)
        if i==9 and name in calibration['standingExit']:shared=('idle',0)
        if i==0 and name in calibration['crouchedEntry']:shared=('crouch',9)
        if i==9 and name in calibration['crouchedExit']:shared=('crouch',9)
        if i==0 and settings.get('entry'):shared=tuple(settings['entry'])
        if shared:
            item=frames[shared[0]][shared[1]].copy()
        else:
            keep=ndimage.binary_dilation(labels==rec['component'],iterations=2)
            rgba=arr.copy();rgba[:,:,3]=np.where(keep,arr[:,:,3],0)
            isolated=Image.fromarray(rgba);bounds=isolated.getbbox()
            cut=isolated.crop(bounds);scale=rec['scale']*multiplier*STATURE*DENSITY
            resized=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
            tile=Image.new('RGBA',(resized.width+PAD*2,resized.height+PAD*2));tile.paste(resized,(PAD,PAD))
            anchor=rec['sourceAnchor']
            item={'key':hashlib.sha256(tile.tobytes()).hexdigest(),
                  'rootX':round(PAD+(anchor[0]-bounds[0])*scale,6),
                  'rootY':round(PAD+(anchor[1]-bounds[1])*scale,6)}
            unique.setdefault(item['key'],tile)
        frames[name].append(item)
        records[name].append({'source':str(source_path.relative_to(A)).replace('\\','/'),'sourceSha256':hashlib.sha256(source_path.read_bytes()).hexdigest(),
                             'sourcePose':source_pose,'sharedSeam':shared,'worldScale':STATURE,
                             'sourceScale':rec['scale'],'scaleMultiplier':multiplier,'pixelDensity':DENSITY,**item})

# MaxRects, best short-side fit; no rotation of sprites or per-frame rescaling.
pages=[]; locations={}
for key,tile in sorted(unique.items(),key=lambda kv:max(kv[1].size)*10000+min(kv[1].size),reverse=True):
    w,h=tile.size; best=None
    for pi,page in enumerate(pages):
        for x,y,rw,rh in page['free']:
            if w<=rw and h<=rh:
                score=(min(rw-w,rh-h),max(rw-w,rh-h),pi,y,x)
                if best is None or score<best[0]:best=(score,pi,x,y)
    if best is None:
        pages.append({'image':Image.new('RGBA',(SIZE,SIZE)),'free':[(0,0,SIZE,SIZE)],'bottom':0})
        best=((0,),len(pages)-1,0,0)
    _,pi,x,y=best;page=pages[pi];free=[]
    for fx,fy,fw,fh in page['free']:
        if x>=fx+fw or x+w<=fx or y>=fy+fh or y+h<=fy:free.append((fx,fy,fw,fh));continue
        if x>fx:free.append((fx,fy,x-fx,fh))
        if x+w<fx+fw:free.append((x+w,fy,fx+fw-x-w,fh))
        if y>fy:free.append((fx,fy,fw,y-fy))
        if y+h<fy+fh:free.append((fx,y+h,fw,fy+fh-y-h))
    free=list(dict.fromkeys(free))
    page['free']=[r for i,r in enumerate(free) if not any(i!=j and r[0]>=s[0] and r[1]>=s[1] and r[0]+r[2]<=s[0]+s[2] and r[1]+r[3]<=s[1]+s[3] for j,s in enumerate(free))]
    page['image'].paste(tile,(x,y));page['bottom']=max(page['bottom'],y+h)
    locations[key]={'sheet':f'chrono-unified-{pi}.png','x':x,'y':y,'w':w,'h':h}

manifest={'revision':calibration['revision'],'cell':192,'root':[96,168],'pixelDensity':DENSITY,'worldScale':STATURE,
          'referenceHeight':113,'clips':{},'sheets':{}}
for name,items in frames.items():
    manifest['clips'][name]=[{**locations[item['key']],'pose':i,'rootX':item['rootX'],'rootY':item['rootY']} for i,item in enumerate(items)]
    row=Image.new('RGB',(3840,410),'#292235');draw=ImageDraw.Draw(row)
    for i,item in enumerate(items):
        tile=unique[item['key']];dx=round(192-item['rootX']);dy=round(336-item['rootY'])
        row.paste(tile,(i*384+dx,dy),tile);draw.line((i*384,336,(i+1)*384,336),fill='#948477');draw.text((i*384+8,384),f'{name} {i+1}',fill='white')
    row.save(D/f'{name}-aligned.png')
for pi,page in enumerate(pages):
    name=f'chrono-unified-{pi}.png';height=math.ceil(page['bottom']/64)*64
    im=page['image'].crop((0,0,SIZE,height));im.save(O/name,optimize=True)
    shutil.copy2(O/name,R/'scene/assets/art/chrono-t-v1'/name)
    manifest['sheets']['chrono-t-v1/'+name]={'width':SIZE,'height':height}
manifest['pngBytes']=sum((O/path.split('/')[-1]).stat().st_size for path in manifest['sheets'])
manifest['decodedBytesBeforeMips']=sum(s['width']*s['height']*4 for s in manifest['sheets'].values())
assert manifest['decodedBytesBeforeMips']<=50*1024*1024,manifest['decodedBytesBeforeMips']
for path in [O/'manifest.json',R/'src/art/chrono-t.json']:
    path.write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
(A/'unified-packing.json').write_text(json.dumps({'revision':calibration['revision'],'stature':STATURE,'pixelDensity':DENSITY,'records':records,'sheets':manifest['sheets']},indent=2)+'\n',encoding='utf-8')
print(json.dumps({'frames':sum(map(len,frames.values())),'uniqueTiles':len(unique),'pages':len(pages),'decodedMiB':manifest['decodedBytesBeforeMips']/1024**2,'pngBytes':manifest['pngBytes']}))
