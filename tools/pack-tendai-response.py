"""Install the reviewed crouching corrections in their EXISTING atlas cells.
Only crop, uniformly downsample each complete source sequence, and register its
grounded rear shoe. No limb warping, per-frame scale, or new atlas allocation.
"""
from pathlib import Path
import json, hashlib, shutil
import numpy as np
from scipy import ndimage
from PIL import Image
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/tendai-response-v1';D=R/'review/tendai-response-v1'
D.mkdir(parents=True,exist_ok=True)
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
save=lambda p,j:p.write_text(json.dumps(j,indent=2)+'\n',encoding='utf-8')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
m=read(R/'src/art/tendai-unified.json');sheets={};before={};records={}
sources={'crouch':A/'crouch.png','low-guard':A/'crouch.png','crouch-transition':A/'crouch-transition.png','block-low':A/'block-low.png','low-lk':A/'low-lk.png','low-hk':A/'low-hk.png',
         'low-lp':R/'assets/animations/tendai-unified-v1/source/low-hp.png','low-hp':R/'assets/animations/tendai-unified-v1/source/low-hp.png','downed':A/'downed.png'}
# Existing low-punch drawings are retained, uniformly calibrated to the same
# crouching head scale rather than enlarging on each punch.
for name,p in sources.items():
    im=Image.open(p).convert('RGBA');a=np.asarray(im);labels,n=ndimage.label(a[:,:,3]>=128);sizes=np.bincount(labels.ravel())
    ids=[i for i in range(1,n+1) if sizes[i]>5000];assert len(ids)==10,(name,len(ids))
    boxes=[]
    for i in ids:
        yy,xx=np.where(labels==i);boxes.append((int(xx.min()),int(yy.min()),int(xx.max()+1),int(yy.max()+1)))
    boxes.sort(key=lambda b:b[1]);boxes=[b for row in [boxes[:5],boxes[5:]] for b in sorted(row,key=lambda b:b[0])]
    scale=114/370 if name=='downed' else .27;frames=[]
    for i,(box,slot) in enumerate(zip(boxes,m['animations'][name]['frames'])):
        frame_source=p
        # The generated descent reaches the approved guard on pose7. Its last
        # three poses crouch too deeply; finish on three distinct low-guard
        # source drawings instead, at the SAME .27 scale, without an overshoot.
        if name=='crouch-transition' and i>=7:
            frame_source=A/'crouch.png';box=records['crouch']['frames'][i-7]['sourceBounds']
            crop=Image.open(frame_source).convert('RGBA').crop(box)
        else:crop=im.crop(box)
        small=crop.resize((round(crop.width*scale),round(crop.height*scale)),Image.Resampling.NEAREST)
        pixels=np.asarray(small);yy,xx=np.where(pixels[:,:,3]>=128);bottom=int(yy.max());ys,xs=np.where(pixels[max(0,bottom-2):bottom+1,:,3]>=128)
        xs=np.unique(xs);groups=np.split(xs,np.where(np.diff(xs)>3)[0]+1);rear=groups[0]
        x=round(71-(rear.min()+rear.max())/2);y=167-bottom
        if name=='downed':x=40
        assert x>=0 and x+small.width<=192 and y>=0,(name,i,x,y,small.size)
        tile=Image.new('RGBA',(192,192));tile.paste(small,(x,y))
        sheet=slot['sheet']
        if sheet not in sheets:
            sheets[sheet]=Image.open(R/'public/art/scene'/sheet).convert('RGBA');before[sheet]=sheets[sheet].copy()
        sheets[sheet].paste(tile,(slot['x'],slot['y']))
        frames.append({'source':str(frame_source.relative_to(R)),'sourceSha256':sha(frame_source),'sourceBounds':box,'scale':scale,'translation':[x,y],'alphaBounds':tile.getbbox(),
                       'registration':'lying silhouette left=40' if name=='downed' else 'rear sole x=71'})
    digest=hashlib.sha256((sha(p)+json.dumps(frames)).encode()).hexdigest()
    m['animations'][name].update(source='response-'+p.stem,contentHash=digest)
    m['review']['clips'][name]['contentHash']=digest
    note='Bent-knee floor hold matching impact and get-up; common source scale and stable silhouette registration.' if name=='downed' else 'Standing-to-low-guard descent without overshoot; seven descent drawings then three low-guard drawings.' if name=='crouch-transition' else 'Crouching throughout; common source scale and planted rear-foot registration.'
    m['review']['clips'][name]['notes']=[note+' Ten distinct poses. See tendai-response-v1/packing.json.']
    records[name]={'source':str(p.relative_to(R)),'sourceSha256':sha(p),'frames':frames}
for sheet,im in sheets.items():
    allowed=np.zeros((1024,1024),bool)
    for name in sources:
        for f in m['animations'][name]['frames']:
            if f['sheet']==sheet:allowed[f['y']:f['y']+192,f['x']:f['x']+192]=True
    changed=np.any(np.asarray(before[sheet])!=np.asarray(im),axis=2)
    assert not np.any(changed&~allowed),(sheet,'unrelated cells changed')
    for folder in ['public/art/scene','public/art/tendai-unified-v1','scene/assets/art']:im.save(R/folder/sheet,optimize=True)
tiles=set()
for clip in m['animations'].values():
    for f in clip['frames']:
        page=sheets.get(f['sheet'])
        if page is None:page=Image.open(R/'public/art/scene'/f['sheet']).convert('RGBA')
        tiles.add(hashlib.sha256(page.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h'])).tobytes()).hexdigest())
m['counts']['uniqueDrawings']=len(tiles)
for p in [R/'src/art/tendai-unified.json',R/'public/art/tendai-unified-v1/manifest.json']:save(p,m)
save(A/'packing.json',records)
save(D/'art-install.json',{'clips':list(sources),'atlases':19,'changedOutsideOwnedCells':0,'sheets':{s:sha(R/'public/art/scene'/s) for s in sheets}})
print('Installed nine corrected clips in existing cells; 19 atlases unchanged.')
