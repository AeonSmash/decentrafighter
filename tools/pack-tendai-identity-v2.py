"""Install identity-consistent defensive poses; never change combat timings.

One uniform scale per generated sheet. Translations register whole poses; no
limb warps, per-frame scaling or painted alterations to generated source pixels.
"""
from pathlib import Path
import copy, hashlib, json, shutil, statistics
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

R=Path(__file__).resolve().parents[1]
A=R/'assets/animations/tendai-identity-v2'
D=R/'review/tendai-identity-v2'
D.mkdir(parents=True,exist_ok=True)
def read(p): return json.loads(p.read_text(encoding='utf-8'))
def save(p,d): p.write_text(json.dumps(d,indent=2)+'\n',encoding='utf-8')
def sha(b): return hashlib.sha256(b).hexdigest()
def bb(im): return im.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
plan=read(A/'plan.json'); baseline=read(A/'baseline-scene.json')
calibration={'defense':list(range(13)),'reactions':list(range(8))+[13,14,15,16],
             'recovery':[10,11],'landing':[7,8,13,14]}
tiles={}; audit=[]; groups={}
for group,spec in plan.items():
    source=Image.open(A/f'source/{group}.png').convert('RGBA'); boxes=[]
    for j,item in enumerate(spec['frames']):
        c,r=j%spec['columns'],j//spec['columns']
        cell=(round(c*source.width/spec['columns']),round(r*source.height/spec['rows']),
              round((c+1)*source.width/spec['columns']),round((r+1)*source.height/spec['rows']))
        image=source.crop(cell);mask=np.array(image)[:,:,3]>=128
        labels,n=ndimage.label(mask);sizes=np.bincount(labels.ravel());sizes[0]=0
        assert sizes.max()>500,(group,j,'missing body')
        ys,xs=np.where(labels==sizes.argmax())
        boxes.append((cell[0]+int(xs.min()),cell[1]+int(ys.min()),cell[0]+int(xs.max())+1,cell[1]+int(ys.max())+1))
    ratios=[(spec['frames'][i]['originalBounds'][3]-spec['frames'][i]['originalBounds'][1])/(boxes[i][3]-boxes[i][1]) for i in calibration[group]]
    scale=statistics.median(ratios)
    groups[group]={'sourceSha256':sha((A/f'source/{group}.png').read_bytes()),'uniformScale':scale,'calibrationFrames':calibration[group]}
    for j,(item,b) in enumerate(zip(spec['frames'],boxes)):
        name,i=item['clip'],item['frame']; old=item['originalBounds']
        crop=(max(0,b[0]-2),max(0,b[1]-2),min(source.width,b[2]+2),min(source.height,b[3]+2))
        image=source.crop(crop);image=image.resize((round(image.width*scale),round(image.height*scale)),Image.Resampling.NEAREST)
        bounds=bb(image); ox=round((old[0]+old[2])/2-(bounds[0]+bounds[2])/2);oy=old[3]-bounds[3]
        registration='original sole/floor and horizontal silhouette center'
        if name=='walk-back':
            contact=baseline['review']['clips'][name]['locomotion']['contacts'][i]
            a=np.array(image)[:,:,3]>=128
            xs=np.where(a[max(0,bounds[3]-5):bounds[3]].any(axis=0))[0]
            runs=np.split(xs,np.where(np.diff(xs)>2)[0]+1)
            foot=runs[-1] if contact['foot']=='lead' else runs[0]
            ox=round(96+contact['x']-(float(foot.min())+float(foot.max()))/2)
            oy=168-bounds[3];registration=f"{contact['foot']} support shoe"
        elif name=='hurt-air' or name=='grabbed-thrown' and i in [1,2,3,4]:
            oy=round((old[1]+old[3])/2-(bounds[1]+bounds[3])/2);registration='airborne silhouette center'
        tile=Image.new('RGBA',(192,192));tile.paste(image,(ox,oy))
        final=bb(tile)
        assert 0<=bounds[0]+ox<bounds[2]+ox<=192 and 0<=bounds[1]+oy<bounds[3]+oy<=192,(group,j,ox,oy,bounds)
        tiles[name,i]=tile
        audit.append(dict(clip=name,frame=i,group=group,sourcePose=j,crop=crop,uniformScale=scale,
                          translation=[ox,oy],registration=registration,alphaBounds=final))

# Reuse the exact approved neutral at truly neutral return exposures. Contact
# poses and the body/head recoil exposures are never bridged over or delayed.
f=baseline['animations']['idle']['frames'][0]
idle=Image.open(R/'public/art/scene'/f['sheet']).convert('RGBA').crop((f['x'],f['y'],f['x']+192,f['y']+192))
for key in [('turn',2),('hurt',7),('hurt',15),('hurt-heavy',2),('getup',11)]:
    tiles[key]=idle.copy()
    next(a for a in audit if (a['clip'],a['frame'])==key).update(reuse='idle:0',alphaBounds=bb(idle))

affected=sorted({name for name,_ in tiles})
for variant,size in [('scene',192),('portable',64)]:
    out=R/'public/art'/variant;manifest=read(out/'tendai.json');sheets={}
    for key,tile in tiles.items():
        name,i=key;f=manifest['animations'][name]['frames'][i]
        sheets.setdefault(f['sheet'],Image.open(out/f['sheet']).convert('RGBA'))
        packed=tile if size==192 else tile.resize((size,size),Image.Resampling.NEAREST)
        sheets[f['sheet']].paste(packed,(f['x'],f['y']))
    for name in affected:
        clip=manifest['animations'][name];all_tiles=[]
        for i,f in enumerate(clip['frames']):
            if (name,i) in tiles: tile=tiles[name,i]
            else:
                # Scene pixels own content identity even for the portable copy.
                sf=baseline['animations'][name]['frames'][i]
                si=Image.open(R/'public/art/scene'/sf['sheet']).convert('RGBA')
                tile=si.crop((sf['x'],sf['y'],sf['x']+192,sf['y']+192))
            all_tiles.append(tile)
        digest=sha(b''.join(t.tobytes() for t in all_tiles))
        clip['contentHash']=digest
        manifest['sources'][name]={'folder':'tendai-identity-v2','origin':{'x':96,'y':168}}
        checked=manifest['review']['clips'][name]
        checked.update(contentHash=digest,ownerVisualApproval='pending',notes=[
            'Identity v2: approved idle appearance; original motion guides; one scale per source sheet.',
            'Whole-pose registration and exact neutral returns. Combat clocks/contact windows unchanged.',
            'Visual and technical checks recorded in review/tendai-identity-v2; owner acceptance pending.'])
        assert len(clip['frames'])==len(baseline['animations'][name]['frames'])
        assert [f['durationMs'] for f in clip['frames']]==[f['durationMs'] for f in baseline['animations'][name]['frames']]
    for name,image in sheets.items():
        image.save(out/name,optimize=True)
        if variant=='scene':shutil.copyfile(out/name,R/'scene/assets/art'/name)
    (out/'tendai.json').write_text(json.dumps(manifest,separators=(',',':')),encoding='utf-8')
    if variant=='scene':shutil.copyfile(out/'tendai.json',R/'src/art/tendai.json')
    report=read(R/f'review/alignment-{variant}.json')
    for a in report['framesAudit']:
        key=(a['clip'],a['frame'])
        if key in tiles:
            tile=tiles[key];packed=tile if size==192 else tile.resize((size,size),Image.Resampling.NEAREST)
            a.update(source='tendai-identity-v2',alphaBounds=bb(tile),groundPixel=bb(tile)[3]-168,
                     sourcePixelsSha256=sha(tile.tobytes()),packedPixelsSha256=sha(packed.tobytes()))
    report['bytes']=sum(p.stat().st_size for p in out.iterdir() if p.is_file())
    save(R/f'review/alignment-{variant}.json',report)

for group,spec in plan.items():
    sheet=Image.new('RGB',(5*192,spec['rows']*212),'#262130');draw=ImageDraw.Draw(sheet)
    for j,item in enumerate(spec['frames']):
        key=(item['clip'],item['frame']);tile=tiles[key];x=j%5*192;y=j//5*212
        sheet.paste(tile,(x,y),tile);draw.text((x+4,y+192),f'{key[0]}:{key[1]}',fill='white')
    sheet.save(D/f'{group}.png')
for a in audit:a['pixelsSha256']=sha(tiles[a['clip'],a['frame']].tobytes())
save(A/'packing.json',{'groups':groups,'frames':audit})
save(D/'installation.json',{'changedFrames':len(tiles),'changedClips':affected,'timingsUnchanged':True,
                          'nativeAtlasesIdentical':all((R/'public/art/scene'/p.name).read_bytes()==p.read_bytes() for p in (R/'scene/assets/art').glob('tendai-*.png')),
                          'ownerAcceptance':'pending'})
print(f'Installed {len(tiles)} corrected frames in {len(affected)} clips; unchanged timing/contact windows.')
