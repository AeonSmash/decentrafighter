"""Pack cast attack transitions into spare loaded atlas cells; preserve contact pixels/ticks."""
import copy,hashlib,json,shutil,statistics
from pathlib import Path
import numpy as np
from scipy import ndimage
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/cast-attack-inbetweens-v1';D=R/'review/cast-attack-inbetweens-v1';D.mkdir(exist_ok=True);(A/'packed').mkdir(exist_ok=True)
def read(p):return json.loads(p.read_text(encoding='utf-8'))
def save(p,d):p.write_text(json.dumps(d,indent=2)+'\n',encoding='utf-8')
def sha(b):return hashlib.sha256(b).hexdigest()
def bounds(im):return im.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
def face(im):
    a=np.asarray(im).astype(int);b=bounds(im)
    mask=(a[:,:,3]>=128)&(a[:,:,0]>170)&(a[:,:,1]>145)&(a[:,:,2]>110)&((a[:,:,0]-a[:,:,2])<100)
    mask[b[1]+round((b[3]-b[1])*.59):]=False
    labels,n=ndimage.label(mask);sizes=np.bincount(labels.ravel());sizes[0]=0
    ys,xs=np.where(labels==sizes.argmax());assert len(xs)>8
    return float(xs.mean()),float(ys.mean()),int(ys.max()-ys.min()+1)
def sole(im):
    b=bounds(im);mask=np.asarray(im)[:,:,3]>=128;xs=np.where(mask[b[3]-4:b[3]].any(axis=0))[0]
    groups=np.split(xs,np.where(np.diff(xs)>3)[0]+1)
    return float(np.mean(groups[0])),b[3]
paths={'base':'src/art/marionette-sprites.json','counterweight':'src/art/counterweight-fight.json','marionette':'src/art/marionette-fight.json'}
base={k:read(A/f'baseline-{k}.json') for k in paths};output=copy.deepcopy(base);plan=read(A/'plan.json')
def clips(data,key,char):return data[key]['characters'][char]['animations'] if key=='base' else data[key]['animations']
def cell(f):
    return Image.open(R/'public/art/marionette-sprites'/f['sheet']).convert('RGBA').crop((f['x'],f['y'],f['x']+192,f['y']+192))
targets={'curtain-rigger':'curtain-rigger-v2-2.png','counterweight-rigger':'counterweight-rigger-v2-1.png','midnight-marionette':'marionette-support-v1.png'}
occupied={tuple(x) for x in read(A/'baseline-occupied.json')};report={'characters':{},'oldPixelsPreserved':True,'newAtlasCount':0};unique_tiles={}
for char,entries in plan.items():
    name=targets[char];atlas=Image.open(A/'baseline-atlases'/name).convert('RGBA');original=atlas.copy()
    slots=[(x,y) for y in range(0,atlas.height-191,192) for x in range(0,atlas.width-191,192) if (name,x,y) not in occupied]
    generated=char!='midnight-marionette';crops=[];boxes=[]
    if generated:
        source_name=char+('-aligned' if char=='counterweight-rigger' else '')+'.png'
        source=Image.open(A/'source'/source_name).convert('RGBA');labels,n=ndimage.label(np.asarray(source)[:,:,3]>=128);sizes=np.bincount(labels.ravel());sizes[0]=0
        for label in np.argsort(sizes)[-len(entries):]:
            ys,xs=np.where(labels==label);boxes.append((max(0,int(xs.min())-2),max(0,int(ys.min())-2),min(source.width,int(xs.max())+3),min(source.height,int(ys.max())+3)))
        boxes.sort(key=lambda b:b[1]);boxes=[b for i in range(0,len(boxes),2) for b in sorted(boxes[i:i+2],key=lambda b:b[0])];crops=[source.crop(b) for b in boxes]
        reference_heights=[face(cell(clips(base,e['manifest'],char)[e['clip']]['frames'][i]))[2] for e in entries for i in e['between']]
        scale=statistics.median(reference_heights)/statistics.median(face(im)[2] for im in crops)
        if char=='curtain-rigger':
            reference_bounds=[bounds(cell(clips(base,e['manifest'],char)[e['clip']]['frames'][i])) for e in entries[:2] for i in e['between']]
            scale=statistics.median(b[3]-b[1] for b in reference_bounds)/statistics.median(bounds(im)[3]-bounds(im)[1] for im in crops[:2])
    else:scale=1
    audit=[];lookup={};changes=[]
    for i,e in enumerate(entries):
        old=clips(base,e['manifest'],char)[e['clip']];refs=[cell(old['frames'][j]) for j in e['between']]
        reuse_key=e.get('existingPose',i)
        if not generated and reuse_key in lookup:
            frame=copy.deepcopy(lookup[reuse_key]);tile=unique_tiles[(char,reuse_key)]
        else:
            if generated:
                im=crops[i];im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.NEAREST)
                ax,ay=sole(im);anchor=[statistics.mean(sole(r)[0] for r in refs),168]
            else:
                inherited=next(f for c in base['base']['characters'][char]['animations'].values() for f in c['frames'] if f['pose']==e['existingPose'])
                im=cell(inherited);ax,ay=face(im)[:2];anchor=[statistics.mean(face(r)[0] for r in refs),statistics.mean(face(r)[1] for r in refs)]
            ox,oy=round(anchor[0]-ax),round(anchor[1]-ay);b=bounds(im)
            assert 0<=b[0]+ox<b[2]+ox<=192 and 0<=b[1]+oy<b[3]+oy<=192,(char,i,b,ox,oy)
            tile=Image.new('RGBA',(192,192));tile.paste(im,(ox,oy));slot=len(lookup);x,y=slots[slot];atlas.paste(tile,(x,y))
            frame={'sheet':name,'x':x,'y':y,'w':192,'h':192,'pose':300+slot,'ticks':1};lookup[reuse_key]=frame;unique_tiles[(char,reuse_key)]=tile
            actual=sole(tile) if generated else face(tile)[:2]
            audit.append({'clip':e['clip'],'phase':e['phase'],'source':source_name if generated else inherited,'sourceCrop':boxes[i] if generated else None,'uniformScale':scale,'translation':[ox,oy],'anchorRole':'rear-sole' if generated else 'mask','targetAnchor':anchor,'actualAnchor':actual,'anchorError':[actual[j]-anchor[j] for j in range(2)],'bounds':bounds(tile),'mask':face(tile),'sha256':sha(tile.tobytes()),'atlas':frame})
        # Keep total duration and the entire active interval fixed. Borrow exposure only
        # from the neighboring non-contact frame, never from the impact hold.
        frame=copy.deepcopy(frame)
        donor=e['between'][0] if e['phase']=='startup' else e['between'][1]
        ticks=old['frames'][donor]['ticks'];new_ticks=max(1,min(6,ticks//2));assert ticks>new_ticks
        frame['ticks']=new_ticks
        changes.append((e['manifest'],e['clip'],donor,e['phase'],frame))
    for key,clip in dict.fromkeys((c[0],c[1]) for c in changes):
        before=clips(base,key,char)[clip];after=clips(output,key,char)[clip];frames=[]
        for i,f in enumerate(before['frames']):
            mods=[c for c in changes if c[0]==key and c[1]==clip and c[2]==i];old=copy.deepcopy(f)
            for _,_,_,phase,new in mods:
                old['ticks']-=new['ticks']
                if phase=='recovery':frames.append(new)
            assert old['ticks']>0;frames.append(old)
            for _,_,_,phase,new in mods:
                if phase=='startup':frames.append(new)
        after['frames']=frames;assert sum(f['ticks'] for f in frames)==before['duration']
    if char=='curtain-rigger':output['base']['characters'][char]['poses']+=len(lookup)
    for n,x,y in occupied:
        if n==name:assert atlas.crop((x,y,x+192,y+192)).tobytes()==original.crop((x,y,x+192,y+192)).tobytes(),(name,x,y)
    atlas.save(A/'packed'/name,optimize=True)
    for folder in ['public/art/marionette-sprites','scene/assets/art/marionette-sprites']:shutil.copyfile(A/'packed'/name,R/folder/name)
    report['characters'][char]={'uniformScale':scale,'newUniquePoses':len(lookup),'audit':audit,'atlas':name,'dimensions':atlas.size,'beforeBytes':(A/'baseline-atlases'/name).stat().st_size,'afterBytes':(A/'packed'/name).stat().st_size,'sha256':sha((A/'packed'/name).read_bytes()),'intervals':[]}
    strip=Image.new('RGB',(1152,216*(len(entries)//2)),'#262130');draw=ImageDraw.Draw(strip)
    for i,e in enumerate(entries):
        old=clips(base,e['manifest'],char)[e['clip']];tile=unique_tiles[(char,e.get('existingPose',i))]
        for j,t in enumerate([cell(old['frames'][e['between'][0]]),tile,cell(old['frames'][e['between'][1]])]):
            x=(i%2*3+j)*192;y=i//2*216;strip.paste(t,(x,y),t);draw.line((x,y+168,x+192,y+168),fill='#665066');draw.text((x+3,y+194),f"{e['clip']} {e['phase']} {'NEW' if j==1 else 'original'}",fill='white')
    strip.save(D/f'{char}-comparison.png')
for key,path in paths.items():
    save(A/f'installed-{key}.json',output[key]);save(R/path,output[key])
# Explicit original active intervals; projectile emission is included even when it
# is a single release tick rather than a limb collision.
intervals={'curtain-rigger':[('base','Jab',4,7),('base','Sweep',12,17),('base','Lunge',11,19)],'counterweight-rigger':[('counterweight','Drop',18,23),('counterweight','Floorbreaker',20,21)],'midnight-marionette':[('marionette','Cut',14,19),('marionette','Slam',18,24),('marionette','Scythe',12,13)]}
def sample(c,t):
    for f in c['frames']:
        if t<f['ticks']:return f
        t-=f['ticks']
    return c['frames'][-1]
for char,rows in intervals.items():
    for key,name,start,end in rows:
        for t in range(start,end):assert sample(clips(base,key,char)[name],t)==sample(clips(output,key,char)[name],t),(char,name,t)
        report['characters'][char]['intervals'].append({'clip':name,'start':start,'endExclusive':end,'unchanged':True})
save(A/'packing.json',report)
print('Installed 16 transition insertions / 15 unique poses in 8 cast attacks; original contact intervals and occupied pixels unchanged.')
