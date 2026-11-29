"""Pack drawn in-betweens. Only whole-pose scale/translation; no pixel morphing.

V1 contact artwork is copied exactly. The deterministic combat owns all timing.
"""
from pathlib import Path
import hashlib, json, statistics, shutil
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
OLD = ROOT/'assets/animations/marionette-sprites-v1'
BASE = ROOT/'assets/animations/marionette-sprites-v2'
OUT = BASE/'packed'; OUT.mkdir(exist_ok=True)
REVIEW = ROOT/'review/marionette-sprites-v2'; REVIEW.mkdir(exist_ok=True)
old_manifest = json.loads((OLD/'manifest.json').read_text())
images, records = {}, {}
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def bounds(im): return im.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
def face(im):
    a=np.asarray(im).astype(int); b=bounds(im)
    mask=(a[:,:,3]>=128)&(a[:,:,0]>170)&(a[:,:,1]>145)&(a[:,:,2]>110)&((a[:,:,0]-a[:,:,2])<100)
    mask[b[1]+round((b[3]-b[1])*.59):]=False
    labels,n=ndimage.label(mask); sizes=np.bincount(labels.ravel()); sizes[0]=0
    ys,xs=np.where(labels==int(sizes.argmax()))
    assert len(xs)>8
    return float(np.mean(xs)),float(np.mean(ys)),int(ys.max()-ys.min()+1)
def sole(im,which='rear'):
    b=bounds(im); a=np.asarray(im)[:,:,3]>=128
    xs=np.where(a[b[3]-4:b[3]].any(axis=0))[0]
    groups=np.split(xs,np.where(np.diff(xs)>3)[0]+1)
    return float(np.mean(groups[0 if which=='rear' else -1])), b[3]
def translate(im,dx,dy):
    b=bounds(im)
    assert 0<=b[0]+dx<b[2]+dx<=192 and 0<=b[1]+dy<b[3]+dy<=192,(b,dx,dy)
    out=Image.new('RGBA',(192,192));out.paste(im,(dx,dy));return out

# Read preserved packed key poses, not a second resampling of source pixels.
for character in old_manifest['characters']:
    for r in json.loads((OLD/f'{character}-packing.json').read_text()):
        key=(Path(r['source']).stem,r['pose']); f=r['atlas']
        im=Image.open(OLD/'packed'/f['sheet']).convert('RGBA').crop((f['x'],f['y'],f['x']+192,f['y']+192))
        images[key]=im;records[key]={**r,'inheritedKey':True,'registrationDelta':[0,0]}
walk_x=face(images['curtain-a',4])[0]
heavy_x=statistics.median(sole(images['counterweight-a',i])[0] for i in range(4))
mask_height=statistics.median(face(images['curtain-a',i])[2] for i in range(4))
boss_y={i:face(images['marionette-a',i])[1] for i in range(16)}

def register(key,role,target_x,target_y=168):
    im=images[key]; ax,ay=(face(im)[:2] if role=='mask' else sole(im,'front' if role=='front-sole' else 'rear'))
    dx,dy=round(target_x-ax),round(target_y-ay)
    images[key]=translate(im,dx,dy)
    records[key].update(registrationDelta=[dx,dy],anchor={'role':role,'before':[ax,ay],'target':[target_x,target_y],'after':[ax+dx,ay+dy]},alphaBounds=bounds(images[key]))

for key in list(images):
    k,i=key
    if k=='marionette-a': register(key,'mask',96,boss_y[i])
    elif k=='counterweight-a': register(key,'rear-sole',heavy_x)
    elif k=='curtain-a' and 4<=i<=7:
        # Head/trunk registration allows alternating support without jumping to the other shoe.
        register(key,'mask',walk_x,face(images[key])[1])
    elif k=='curtain-b' and i>=8:
        register(key,'front-sole' if i in [10,11,13] else 'rear-sole',128 if i in [10,11,13] else 76)
    else:
        ax,ay=sole(images[key]);records[key]['anchor']={'role':'preserved-sole','before':[ax,ay],'target':[ax,ay],'after':[ax,ay]}

def extract(k):
    p=BASE/'source'/f'{k}.png';im=Image.open(p).convert('RGBA')
    labels,n=ndimage.label(np.asarray(im)[:,:,3]>=128); sizes=np.bincount(labels.ravel())
    boxes=[(s[1].start,s[0].start,s[1].stop,s[0].stop) for i,s in enumerate(ndimage.find_objects(labels),1) if sizes[i]>1500]
    rows=2 if k=='curtain-support' else 4
    assert len(boxes)==rows*4,(k,len(boxes))
    boxes.sort(key=lambda b:(b[1]+b[3])/2)
    boxes=[b for r in range(rows) for b in sorted(boxes[r*4:r*4+4],key=lambda b:b[0])]
    tiles=[im.crop((max(0,b[0]-2),max(0,b[1]-2),min(im.width,b[2]+2),min(im.height,b[3]+2))) for b in boxes]
    if k=='curtain-support': scale=mask_height/statistics.median(face(t)[2] for t in tiles)
    else: scale=(128 if k=='marionette-motion' else 112)/statistics.median(b[3]-b[1] for b in boxes[:4])
    for i,(b,tile) in enumerate(zip(boxes,tiles)):
        tile=tile.resize((round(tile.width*scale),round(tile.height*scale)),Image.Resampling.NEAREST)
        bb=bounds(tile);role='rear-sole';tx=heavy_x if k=='counterweight-motion' else 76;ty=168
        if k=='marionette-motion':
            role='mask';tx=96;ty=(boss_y[i]+boss_y[(i//4)*4+(i+1)%4])/2
        elif k=='curtain-motion' and 4<=i<=7:
            role='mask';tx=walk_x;ty=168-bb[3]+face(tile)[1]
        elif k=='curtain-support' and i>=6: role='front-sole';tx=128
        elif k=='curtain-recovery' and i>=8:
            role='front-sole' if i in [10,11,12,13] else 'rear-sole';tx=128 if role=='front-sole' else 76
        ax,ay=face(tile)[:2] if role=='mask' else sole(tile,'front' if role=='front-sole' else 'rear')
        ox,oy=round(tx-ax),round(ty-ay)
        assert 0<=bb[0]+ox<bb[2]+ox<=192 and 0<=bb[1]+oy<bb[3]+oy<=192,(k,i,bb,ox,oy)
        frame=Image.new('RGBA',(192,192));frame.paste(tile,(ox,oy));key=(k,i);images[key]=frame
        records[key]={'source':p.relative_to(ROOT).as_posix(),'sha256':sha(p),'pose':i,'crop':[max(0,b[0]-2),max(0,b[1]-2),min(im.width,b[2]+2),min(im.height,b[3]+2)],'uniformSheetScale':scale,'translation':[ox,oy],'alphaBounds':bounds(frame),'inheritedKey':False,'anchor':{'role':role,'before':[ax,ay],'target':[tx,ty],'after':[ax+ox,ay+oy]}}
for k in ['curtain-motion','curtain-recovery','curtain-support','counterweight-motion','marionette-motion']:extract(k)

def s(k,ids,t):return [(k,i,n) for i,n in zip(ids,t if isinstance(t,list) else [t]*len(ids))]
def a(ids,t):return s('curtain-a',ids,t)
def b(ids,t):return s('curtain-b',ids,t)
def c(ids,t):return s('curtain-motion',ids,t)
def d(ids,t):return s('curtain-recovery',ids,t)
def e(ids,t):return s('curtain-support',ids,t)
def k(ids,t):return s('curtain-low-kick',ids,t)
def h(ids,t):return s('counterweight-a',ids,t)
def j(ids,t):return s('counterweight-motion',ids,t)
def m(ids,t):return s('marionette-a',ids,t)
def n(ids,t):return s('marionette-motion',ids,t)
def weave(old,new,ids,ticks):
    out=[]
    for i,t in zip(ids,ticks if isinstance(ticks,list) else [ticks]*len(ids)):
        out+=s(old,[i],(t+1)//2)+s(new,[i],t//2)
    return out
idle=a([0],6)+c([0],6)+a([1],6)+c([1],6)+a([2],6)+c([2],6)+a([3],6)+c([3],6)+a([2],6)+c([1],6)+a([1],6)+c([0],6)
walk=a([4],5)+c([4],4)+a([5],5)+c([5],4)+a([6],5)+c([6],4)+a([7],5)+c([7],4)
plans={
 'curtain-rigger':{
 'Idle':idle,'Guard':b([4],30)+d([4],30),'Guard_Low':b([5],60),
 'Walk':walk,'Walk_Back':list(reversed(walk)),
 'Tell_Jab':a([8],6)+c([11],5)+a([9],6)+c([8],5),
 'Tell_Sweep':a([8],10)+e([3],8)+e([0],8)+k([0],10),
 'Tell_Lunge':b([0],12)+d([0],12)+d([1],12)+b([1],12),
 'Jab':a([9],1)+c([8,9],[1,2])+a([10],3)+c([10],2)+a([11],2)+c([11],3)+a([8],4),
 'Sweep':k([0],6)+e([1],6)+k([1],5)+e([2],7)+k([2],7)+e([0,3],[4,5])+a([8],6),
 'Lunge':b([1],5)+d([2],6)+b([2],8)+d([2],6)+b([3],6)+d([3],6)+a([8],11),
 'Hit':b([6],4)+d([6],4)+b([7],4)+d([7],4)+d([3],4)+a([8],4),
 'Block':d([4],4)+b([4],10)+d([4],4),
 'Defeat':b([8],6)+e([4],6)+e([5],7)+b([9],8)+b([10],9)+e([6],9)+b([11],27),
 'Get_Up':b([11],8)+e([7],7)+b([13],8)+e([6],7)+b([14],8)+e([3],7)+d([3],7)+a([8],8),
 'Taunt':[(key,i,t*5//3) for key,i,t in idle]},
 'counterweight-rigger':{
 'Idle':weave('counterweight-a','counterweight-motion',[0,1,2,3,2,1],16),
 'Hammerfist':h([4],12)+j([4],8)+h([5],8)+j([5],8)+h([6],10)+j([6,7],[13,13]),
 'Weight_Slam':h([8],9)+j([8],9)+h([9],18)+j([9],6)+h([10],6)+j([10],12)+h([11],12)+j([11],9)+h([0],9),
 'Stomp':h([12],9)+j([12],9)+h([13],14)+j([13],8)+h([14],10)+j([14,15],[11,11])},
 'midnight-marionette':{
 'Idle_Hover':weave('marionette-a','marionette-motion',[0,1,2,3,2,1],20),
 'Conduct_Sweep':weave('marionette-a','marionette-motion',[4,5,6,7],[24,18,18,30]),
 'String_Pull':weave('marionette-a','marionette-motion',[8,9,10,11],[24,18,18,30]),
 'Control_Break':m([12],6)+n([12],6)+m([13],6)+n([13],6)+m([14],12)+n([14],12)+n([15],12)+m([15],12)}}

manifest={'cell':192,'atlasSize':1024,'origin':[96,168],'fps':60,'characters':{}}
for character,clips in plans.items():
    keys=list(dict.fromkeys((key,i) for frames in clips.values() for key,i,t in frames))
    atlases=[Image.new('RGBA',(1024,1024)) for _ in range((len(keys)+24)//25)];lookup={};audit=[]
    for index,key in enumerate(keys):
        page=index//25;x=index%5*192;y=(index%25)//5*192
        atlases[page].paste(images[key],(x,y));lookup[key]={'sheet':f'{character}-v2-{page}.png','x':x,'y':y,'w':192,'h':192,'pose':index}
        audit.append({**records[key],'atlas':lookup[key]})
    for i,atlas in enumerate(atlases):atlas.save(OUT/f'{character}-v2-{i}.png')
    data={'poses':len(keys),'animations':{name:{'loop':old_manifest['characters'][character]['animations'][name]['loop'],'duration':sum(t for _,_,t in frames),'frames':[{**lookup[(key,i)],'ticks':t} for key,i,t in frames]} for name,frames in clips.items()}}
    for name,clip in data['animations'].items():assert clip['duration']==old_manifest['characters'][character]['animations'][name]['duration'],(character,name,clip['duration'])
    manifest['characters'][character]=data
    (BASE/f'{character}-packing.json').write_text(json.dumps(audit,indent=2)+'\n')
    showcase=['Idle','Walk','Jab','Sweep','Lunge','Defeat','Get_Up'] if character=='curtain-rigger' else list(clips)
    frames=[];times=[]
    for name in showcase:
        for key,i,t in clips[name]:
            canvas=Image.new('RGBA',(480,480),(29,24,37,255));canvas.alpha_composite(images[key,i].resize((480,480),Image.Resampling.NEAREST));draw=ImageDraw.Draw(canvas);draw.line((0,420,480,420),fill='#705d66');draw.text((14,16),character.replace('-',' ')+' / '+name,fill='#efd5a7');frames.append(canvas.convert('RGB'));times.append(round(t/60*1000))
    frames[0].save(REVIEW/f'{character}-sprites.gif',save_all=True,append_images=frames[1:],duration=times,loop=0,optimize=True)
    # Pose contact sheet makes body registration inspectable independently of playback.
    contact=Image.new('RGB',(192*8,216*((len(keys)+7)//8)),(29,24,37));draw=ImageDraw.Draw(contact)
    for index,key in enumerate(keys):
        x=index%8*192;y=index//8*216;contact.paste(images[key],(x,y),images[key]);draw.line((x,y+168,x+192,y+168),fill='#705d66');draw.text((x+4,y+193),f'{index}: {key[0].replace("curtain-", "c-").replace("counterweight-", "h-").replace("marionette-", "m-")} {key[1]}',fill='#efd5a7')
    contact.save(REVIEW/f'{character}-poses.png')
for target in [ROOT/'public/art/marionette-sprites',ROOT/'scene/assets/art/marionette-sprites']:
    for p in OUT.glob('*.png'):shutil.copy2(p,target/p.name)
(BASE/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
shutil.copy2(BASE/'manifest.json',ROOT/'src/art/marionette-sprites.json')
provenance={'generator':'built-in image_gen','pixelOperations':'whole-pose crop, one nearest-neighbor scale per source sheet, translation, atlas/GIF packing; no morphing, limb warping or per-frame resizing','inheritedPack':'marionette-sprites-v1','sources':{p.name:sha(p) for p in (BASE/'source').glob('*.png')},'prompts':{p.name:sha(p) for p in (BASE/'prompts').glob('*.txt')},'atlases':{p.name:{'sha256':sha(p),'bytes':p.stat().st_size} for p in OUT.glob('*.png')},'status':'in-between refinement; owner motion acceptance pending'}
(BASE/'provenance.json').write_text(json.dumps(provenance,indent=2)+'\n')
print(json.dumps({k:{'poses':v['poses'],'clips':len(v['animations'])} for k,v in manifest['characters'].items()},indent=2))
