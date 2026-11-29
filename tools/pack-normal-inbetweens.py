"""Append 22 authored transit poses in existing free cells; retain every old contact."""
import copy, hashlib, json, shutil, statistics
from pathlib import Path
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

R=Path(__file__).resolve().parents[1]
A=R/'assets/animations/tendai-normal-inbetweens-v1'
D=R/'review/tendai-normal-inbetweens-v1'; D.mkdir(parents=True,exist_ok=True)
def read(p): return json.loads(p.read_text(encoding='utf-8'))
def save(p,d): p.write_text(json.dumps(d,indent=2)+'\n',encoding='utf-8')
def sha(b): return hashlib.sha256(b).hexdigest()
def bounds(im): return im.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
def head_x(im):
    b=bounds(im); y,x=np.where(np.array(im)[:,:,3][b[1]:b[1]+10]>=128)
    return float(np.median(x))
baseline=read(A/'baseline-scene.json'); plan=read(A/'plan.json')
def original_frame(clip,i):
    f=baseline['animations'][clip]['frames'][i]
    return Image.open(R/'public/art/scene'/f['sheet']).convert('RGBA').crop((f['x'],f['y'],f['x']+192,f['y']+192))
tiles={}; audit=[]; scales={}
for group,entries in plan.items():
    source=Image.open(A/f'source/{group}-refined.png').convert('RGBA')
    labels,n=ndimage.label(np.array(source)[:,:,3]>=128)
    sizes=np.bincount(labels.ravel()); sizes[0]=0
    boxes=[]
    for label in np.argsort(sizes)[-len(entries):]:
        ys,xs=np.where(labels==label)
        boxes.append((int(xs.min())-2,int(ys.min())-2,int(xs.max())+3,int(ys.max())+3))
    # Generated layouts have uneven row spacing. Sort connected figures, not equal grid cuts.
    boxes.sort(key=lambda b:b[1]); ordered=[]
    for i in range(0,len(boxes),2): ordered.extend(sorted(boxes[i:i+2],key=lambda b:b[0]))
    crops=[source.crop(b) for b in ordered]
    # One common scale for each source sheet, calibrated from its standing rows.
    ratios=[]
    for entry,im in zip(entries[:4],crops[:4]):
        refs=[bounds(original_frame(entry['clip'],j)) for j in entry['between']]
        ratios.append(statistics.mean(b[3]-b[1] for b in refs)/(bounds(im)[3]-bounds(im)[1]))
    scale=statistics.median(ratios); scales[group]=scale
    for entry,im,source_box in zip(entries,crops,ordered):
        refs=[original_frame(entry['clip'],j) for j in entry['between']]
        im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.NEAREST)
        b=bounds(im); target_x=statistics.mean(head_x(ref) for ref in refs)
        ox=round(target_x-head_x(im))
        # Grounded soles stay registered. Airborne figures retain the reference head trajectory.
        oy=round(statistics.mean(bounds(ref)[1 if entry['clip'].startswith('air-') else 3] for ref in refs)-b[1 if entry['clip'].startswith('air-') else 3])
        assert ox+b[0]>=0 and ox+b[2]<=192 and oy+b[1]>=0 and oy+b[3]<=192,(entry,b,ox,oy)
        tile=Image.new('RGBA',(192,192)); tile.paste(im,(ox,oy))
        tiles[(entry['clip'],entry['phase'])]=tile
        audit.append({**entry,'sourceGroup':group,'sourceCrop':source_box,'uniformScale':scale,'translation':[ox,oy],'alphaBounds':bounds(tile),'sha256':sha(tile.tobytes())})

clips=list(dict.fromkeys(e['clip'] for entries in plan.values() for e in entries))
digests={name:sha(b''.join(original_frame(name,i).tobytes() for i in range(len(baseline['animations'][name]['frames'])))+tiles[(name,'startup')].tobytes()+tiles[(name,'recovery')].tobytes()) for name in clips}
report={'sourceHashes':{g:sha((A/f'source/{g}-refined.png').read_bytes()) for g in plan},'scales':scales,'frames':audit,'editions':{},'preservedContactPixels':True}
for edition,size in [('scene',192),('portable',64)]:
    folder=R/f'public/art/{edition}'; base=read(A/f'baseline-{edition}.json'); manifest=read(folder/'tendai.json')
    used={(f['sheet'],f['x'],f['y']) for c in base['animations'].values() for f in c['frames']}
    names=sorted({f[0] for f in used}); before_bytes=read(A/'first-packing.json')['editions'][edition]['atlasBytesBefore']
    images={n:Image.open(folder/n).convert('RGBA') for n in names}
    # Capture all original used cells, including unrelated clips, before touching free cells.
    old_pixels={(n,x,y):sha(images[n].crop((x,y,x+size,y+size)).tobytes()) for n,x,y in used}
    preferred=['tendai-11.png','tendai-9.png','tendai-10.png','tendai-retreat.png'] if edition=='scene' else ['tendai-1.png']
    slots=[(n,x,y) for n in preferred for y in range(0,images[n].height-size+1,size) for x in range(0,images[n].width-size+1,size) if (n,x,y) not in used][:22]
    assert len(slots)==22
    touched=set(); allocation=[]
    for ci,name in enumerate(clips):
        c=copy.deepcopy(base['animations'][name]); checked=copy.deepcopy(base['review']['clips'][name])
        count=len(c['frames']); phases=copy.deepcopy(c['phaseFrames'])
        for pi,phase in enumerate(['startup','recovery']):
            sheet,x,y=slots[ci*2+pi]; tile=tiles[(name,phase)]
            packed=tile if size==192 else tile.resize((size,size),Image.Resampling.NEAREST)
            images[sheet].paste(packed,(x,y)); touched.add(sheet)
            duration=statistics.mean(c['frames'][i]['durationMs'] for i in c['phaseFrames'][phase])
            c['frames'].append({'sheet':sheet,'x':x,'y':y,'w':size,'h':size,'durationMs':duration,'sourceIndex':pi})
            if phase=='startup': phases[phase].append(count+pi)
            else:
                entry=next(e for entries in plan.values() for e in entries if e['clip']==name and e['phase']==phase)
                predecessor=entry['between'][0]
                phases[phase].insert(phases[phase].index(predecessor)+1 if predecessor in phases[phase] else 0,count+pi)
            allocation.append({'clip':name,'phase':phase,'sheet':sheet,'x':x,'y':y})
        c.update(contentHash=digests[name],phaseFrames=phases)
        checked.update(contentHash=digests[name],phaseFrames=copy.deepcopy(phases),frameOffsets=[{'x':0,'y':0} for _ in c['frames']],ownerVisualApproval='pending')
        checked['notes'].append('Two authored non-contact in-betweens appended; old contact pixels/indices and combat phase windows preserved. Spare atlas cells only.')
        manifest['animations'][name]=c; manifest['review']['clips'][name]=checked
        manifest['sources'][name]={'folder':'tendai-normal-inbetweens-v1','origin':{'x':96,'y':168},'baseSource':base['sources'][name]['folder']}
    for (n,x,y),digest in old_pixels.items(): assert sha(images[n].crop((x,y,x+size,y+size)).tobytes())==digest,(edition,n,x,y)
    for n in touched:
        images[n].save(folder/n,optimize=True)
        if edition=='scene': shutil.copyfile(folder/n,R/'scene/assets/art'/n)
    (folder/'tendai.json').write_text(json.dumps(manifest,separators=(',',':')),encoding='utf-8')
    if edition=='scene': shutil.copyfile(folder/'tendai.json',R/'src/art/tendai.json')
    p=R/f'review/alignment-{edition}.json'; alignment=read(p)
    alignment['framesAudit']=[a for a in alignment['framesAudit'] if a['clip'] not in clips or a['frame']<len(base['animations'][a['clip']]['frames'])]
    for name in clips:
        template=next(a for a in alignment['framesAudit'] if a['clip']==name)
        for pi,phase in enumerate(['startup','recovery']):
            tile=tiles[(name,phase)]; packed=tile if size==192 else tile.resize((size,size),Image.Resampling.NEAREST)
            entry=copy.deepcopy(template); entry.update(frame=len(base['animations'][name]['frames'])+pi,source='tendai-normal-inbetweens-v1',alphaBounds=bounds(tile),groundPixel=bounds(tile)[3]-168,sourcePixelsSha256=sha(tile.tobytes()),packedPixelsSha256=sha(packed.tobytes()))
            alignment['framesAudit'].append(entry)
    alignment['bytes']=sum(p.stat().st_size for p in folder.iterdir() if p.is_file()); save(p,alignment)
    report['editions'][edition]={'slots':allocation,'atlasCount':len(names),'atlasDimensions':{n:images[n].size for n in names},'atlasBytesBefore':before_bytes,'atlasBytesAfter':sum((folder/n).stat().st_size for n in names),'decodedRGBABytes':sum(im.width*im.height*4 for im in images.values()),'unchangedOriginalCells':len(old_pixels)}

p=R/'vendor/ruwa/data/tendai-adult-contacts-v1.json'; contacts=read(p)
for name in clips:
    assert contacts[name]['frames']==read(A/'baseline-contacts.json')[name]['frames']
    contacts[name]['contentHash']=digests[name]
save(p,contacts); save(A/'packing.json',report)
# Side-by-side phase evidence; existing endpoints and original contact artwork remain visible.
for group,entries in plan.items():
    sheet=Image.new('RGB',(192*6,212*(len(entries)//2)),'#262130'); draw=ImageDraw.Draw(sheet)
    for row in range(len(entries)//2):
        for col,entry in enumerate(entries[row*2:row*2+2]):
            seq=[original_frame(entry['clip'],entry['between'][0]),tiles[(entry['clip'],entry['phase'])],original_frame(entry['clip'],entry['between'][1])]
            for j,tile in enumerate(seq):
                x=(col*3+j)*192;y=row*212;sheet.paste(tile,(x,y),tile)
                draw.text((x+3,y+193),f"{entry['clip']} {entry['phase']} {'NEW' if j==1 else 'original'}",fill='white')
    sheet.save(D/f'{group}-comparison.png')
print('Installed 22 in-betweens in 11 clips; all original occupied cells and contacts unchanged; no new atlases.')
