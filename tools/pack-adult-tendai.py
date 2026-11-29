"""Reproducible whole-pose packing. Never paint, warp or resize individual limbs/frames."""
from pathlib import Path
import copy, hashlib, json, statistics, shutil, sys
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parents[1]
ASSET=ROOT/'assets/animations/tendai-adult-v1'
BASE=json.loads((ASSET/'baseline.json').read_text())
TARGET_HEIGHT=112
GUARDS={0:[0,1,2,3,4,5,6,7,24],1:[0,1,4,5,6,7,14,15],2:[1,2,9,10,21,22],3:[8,17],4:[0,1,2,8,9,10,18,19],5:[1,2,3,8,9],6:[9,16,17,18,19,23,24],7:[0,2,3,10,17,18],8:[14,15],9:[9,13],10:[0,1,3,4],11:[2,6],'side-kick':[0,1,10,11]}

def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def bounds(im):return im.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
def extract(key):
    path=ASSET/'source'/(f'atlas-{key}.png' if isinstance(key,int) else f'{key}.png')
    sheet=Image.open(path).convert('RGBA'); arr=np.asarray(sheet)
    labels,n=ndimage.label(arr[:,:,3]>=128)
    sizes=np.bincount(labels.ravel()); objects=ndimage.find_objects(labels)
    boxes=[]
    for i,sl in enumerate(objects,1):
        if sizes[i]>1000:
            ys,xs=sl;boxes.append((xs.start,ys.start,xs.stop,ys.stop))
    cols=4 if key=='side-kick' else 5
    count=12 if key=='side-kick' else 7 if key==11 else 25
    assert len(boxes)==count,(key,len(boxes))
    boxes.sort(key=lambda b:(b[1]+b[3])/2)
    boxes=[b for start in range(0,len(boxes),cols) for b in sorted(boxes[start:start+cols],key=lambda b:b[0])]
    height=statistics.median(boxes[i][3]-boxes[i][1] for i in GUARDS[key])
    scale=TARGET_HEIGHT/height
    result=[]
    for i,b in enumerate(boxes):
        crop=(max(0,b[0]-2),max(0,b[1]-2),min(sheet.width,b[2]+2),min(sheet.height,b[3]+2))
        tile=sheet.crop(crop)
        tile=tile.resize((round(tile.width*scale),round(tile.height*scale)),Image.Resampling.NEAREST)
        result.append((tile,{'source':str(path.relative_to(ROOT)).replace('\\','/'),'sourceSha256':sha(path),'pose':i,'crop':list(crop),'uniformScale':scale,'calibrationGuardHeight':height}))
    return result

def sole(im,side='left'):
    a=np.asarray(im)[:,:,3]>=128;b=bounds(im); bottom=b[3]
    xs=np.where(a[max(b[1],bottom-4):bottom].any(axis=0))[0]
    groups=np.split(xs,np.where(np.diff(xs)>3)[0]+1)
    group=groups[0] if side=='left' else groups[-1]
    return float(np.mean(group)),bottom

sources={i:extract(i) for i in range(12)};sources['side-kick']=extract('side-kick')
tiles={};audit=[]
for name,clip in BASE['animations'].items():
    tiles[name]=[]
    for i,f in enumerate(clip['frames']):
        si=int(f['sheet'].split('-')[1].split('.')[0]); pos=f['y']//192*5+f['x']//192
        key='side-kick' if name=='strong-kick' else si
        pose=i if name=='strong-kick' else pos
        im,record=sources[key][pose];record=copy.deepcopy(record)
        b=bounds(im)
        old=Image.open(ASSET/'guides'/f['sheet']).crop((f['x'],f['y'],f['x']+192,f['y']+192));ob=bounds(old)
        # Default registration preserves the old whole-pose center and airborne offset.
        ox=round((ob[0]+ob[2])/2-(b[0]+b[2])/2)
        oy=round(ob[3]-b[3])
        grounded=not name.startswith('air-') and name not in ['jump','grabbed-thrown','hurt-air']
        if name.startswith('uppercut-'):grounded=i in [0,1,2,9,10,11]
        if grounded:oy=168-b[3]
        # Register the supporting shoe, not the extent of an extended fist or foot.
        if name in ['jab','cross','weak-kick']:
            support,sy=sole(im);ox=round(77-support);oy=168-sy
        if name=='strong-kick':
            support,sy=sole(im,'right' if i in [0,1,10,11] else 'left')
            ox=round(116-support);oy=168-sy
        out=Image.new('RGBA',(192,192));out.paste(im,(ox,oy))
        assert ox+b[0]>=0 and ox+b[2]<=192 and oy+b[1]>=0 and oy+b[3]<=192,(name,i,b,ox,oy)
        record.update(clip=name,frame=i,translation=[ox,oy],alphaBounds=list(bounds(out)),supportRegistration=name in ['jab','cross','weak-kick','strong-kick'])
        tiles[name].append(out);audit.append(record)

# Exact shared whole-pose endpoints remove design/scale jumps between idle and actions.
endpoints={'jab':[0,7],'cross':[0,7],'weak-kick':[0,7],'strong-kick':[0,11],
 'fireball-lp':[0,7],'fireball-hp':[0,7],'palm-lp':[0,7],'palm-hp':[0,7],
 'uppercut-lp':[0,11],'uppercut-hp':[0,11],'guard':[0,2],
 'crouch':[0,8],'low-guard':[0,8],'getup':[12],'jump':[0,8],
 'landing':[2],'landing-committed':[3],'crouch-transition':[0],'turn':[3]}
for name,indices in endpoints.items():
    for i in indices:
        tiles[name][i]=tiles['idle'][0].copy()
        next(a for a in audit if a['clip']==name and a['frame']==i)['reuseWholePose']={'clip':'idle','frame':0}

for name in ['low-lp','low-hp','low-lk','low-hk']:
    for i in [0,len(tiles[name])-1]:
        tiles[name][i]=tiles['crouch'][3].copy()
        next(a for a in audit if a['clip']==name and a['frame']==i)['reuseWholePose']={'clip':'crouch','frame':3}
tiles['crouch-transition'][3]=tiles['crouch'][3].copy()
next(a for a in audit if a['clip']=='crouch-transition' and a['frame']==3)['reuseWholePose']={'clip':'crouch','frame':3}

# The generated first rising exposure retained a tucked guard; use its following
# rising-fist exposure at contact onset, without changing the action clock.
for name in ['uppercut-lp','uppercut-hp']:
    tiles[name][3]=tiles[name][4].copy()
    next(a for a in audit if a['clip']==name and a['frame']==3)['reuseWholePose']={'clip':name,'frame':4}

result=copy.deepcopy(BASE)
for name,clip in result['animations'].items():
    digest=hashlib.sha256(b''.join(im.tobytes() for im in tiles[name])).hexdigest()
    clip['contentHash']=digest
    result['sources'][name]={'folder':'tendai-adult-v1','origin':{'x':96,'y':168}}
    r=result['review']['clips'][name]
    for k in ['ownerApproval','ownerVisualApproval','notes','frameOffsets']:r.pop(k,None)
    r.update(contentHash=digest,verdict='pilot-candidate',ownerVisualApproval='pending',
      notes=['Approved adult design; new built-in image_gen poses. Whole-pose uniform source-sheet scaling; no limb warping.',
             'Combat phase windows retained. Technical, visual and owner acceptance recorded separately in production review.'])
    r['frameOffsets']=[{'x':0,'y':0} for _ in clip['frames']]

# Measured sole support in the new poses; distance still drives the gait clock.
result['review']['clips']['walk']['locomotion']={'strideDistance':62,'contacts':[
    {'foot':foot,'x':x,'y':0} for foot,x in zip(['lead','lead','rear','rear','rear','rear','rear','lead'],[21,13.5,-8,-15.5,-22,-31,-40.5,25])]}
result['review']['clips']['walk-back']['locomotion']={'strideDistance':45,'direction':-1,'contacts':[
    {'foot':foot,'x':x,'y':0} for foot,x in zip(['lead']*3+['rear']*3,[17.5,21,31,-31,-22.5,-16])]}

# Distal contact ROIs inspected on adult-active-contacts.png. Pixels determine
# tight hand/shoe bounds. Two-pixel padding is explicit, never limb stretching.
regions={'jab':(135,65,180,110),'cross':(135,65,180,110),'weak-kick':(128,85,180,145),
 'strong-kick':(145,60,190,125),'low-lk':(130,120,185,168),'low-lp':(140,85,185,140),
 'low-hp':(80,20,130,90),'low-hk':(140,140,185,168),'air-lp':(130,60,185,115),
 'air-hp':(130,60,185,115),'air-lk':(130,120,185,168),'air-hk':(132,85,185,140),
 'palm-lp':(125,60,180,120),'palm-hp':(125,60,180,120),
 'fireball-lp':(125,60,180,120),'fireball-hp':(125,60,180,120),
 'uppercut-lp':(70,0,140,90),'uppercut-hp':(70,0,140,90)}
contacts={}
for name,roi in regions.items():
    frames=[]
    for i in result['review']['clips'][name]['phaseFrames']['active']:
        im=tiles[name][i];bb=bounds(im.crop(roi));assert bb,(name,i)
        box=[bb[0]+roi[0],bb[1]+roi[1],bb[2]+roi[0],bb[3]+roi[1]]
        if name.startswith('uppercut') or name=='low-hp':
            # Above the head, only the rising fist can occupy this top band.
            top=box[1];bb=bounds(im.crop((roi[0],top,roi[2],top+12)))
            box=[bb[0]+roi[0],bb[1]+top,bb[2]+roi[0],bb[3]+top]
        near,far=box[0]-96-2,box[2]-96+2
        bottom,top=168-box[3]-2,168-box[1]+2
        frames.append({'frame':i,'pixelBounds':box,'near':near,'far':far,'bottom':bottom,'top':top,'x':(near+far)/2,'y':(bottom+top)/2})
    contacts[name]={'contentHash':result['animations'][name]['contentHash'],'frames':frames}
(ASSET/'contacts.json').write_text(json.dumps(contacts,indent=2))

specials=json.loads((ROOT/'vendor/ruwa/data/tendai-specials-runtime.json').read_text())
for name,profile in specials.items():
    profile['contentHash']=result['animations'][name]['contentHash']
    for i,f in enumerate(profile['frames']):
        f['offsetX']=f['offsetY']=0
        contact=next((c for c in contacts[name]['frames'] if c['frame']==i),None)
        if contact:f.update(x=contact['x'],y=-contact['y'])
    if 'release' in profile:
        c=contacts[name]['frames'][0];profile['release']={'x':c['x'],'y':-c['y']}
(ASSET/'specials.json').write_text(json.dumps(specials,indent=2))

draft=ASSET/'packed';draft.mkdir(exist_ok=True)
for name,ims in tiles.items():
    sheet=Image.new('RGBA',(192*len(ims),192))
    for i,im in enumerate(ims):sheet.paste(im,(i*192,0))
    sheet.save(draft/f'{name}.png',optimize=True)
qa=Image.new('RGB',(960,192*8),'#211d29');d=ImageDraw.Draw(qa)
for row,name in enumerate(['idle','jab','cross','weak-kick','strong-kick','walk','air-hk','landing']):
    n=len(tiles[name]);indices=[0,max(1,n//4),n//2,min(n-1,n*3//4),n-1]
    for col,i in enumerate(indices):qa.paste(tiles[name][i],(col*192,row*192),tiles[name][i]);d.text((col*192+4,row*192+4),f'{name} {i}',fill='white')
qa.save(ROOT/'review/adult-packed-poses.png')
for record in audit:
    final=tiles[record['clip']][record['frame']]
    record['finalAlphaBounds']=list(bounds(final))
    record['finalPixelsSha256']=hashlib.sha256(final.tobytes()).hexdigest()
(ASSET/'packing.json').write_text(json.dumps({'targetStandingHeight':TARGET_HEIGHT,'frames':audit},indent=2))
(ASSET/'candidate.json').write_text(json.dumps(result,separators=(',',':')))
print(json.dumps({'clips':len(tiles),'frames':len(audit),'status':'packed candidate; not installed'}))

if '--install' in sys.argv:
    reports=[]
    for profile,cell in [('scene',192),('portable',64)]:
        out=ROOT/'public/art'/profile;per=1024//cell;images=[];manifest=copy.deepcopy(result);index=0;fa=[]
        for name,clip in manifest['animations'].items():
            for i,f in enumerate(clip['frames']):
                atlas=index//(per*per);slot=index%(per*per);x=slot%per*cell;y=slot//per*cell
                if atlas==len(images):images.append(Image.new('RGBA',(1024,1024)))
                im=tiles[name][i];tile=im if cell==192 else im.resize((cell,cell),Image.Resampling.NEAREST)
                images[atlas].paste(tile,(x,y));f.update(x=x,y=y,w=cell,h=cell,sheet=f'tendai-{atlas}.png')
                fa.append({'clip':name,'frame':i,'source':'tendai-adult-v1','alphaBounds':bounds(im),'offset':{'x':0,'y':0},'groundPixel':bounds(im)[3]-168,'sourcePixelsSha256':hashlib.sha256(im.tobytes()).hexdigest(),'packedPixelsSha256':hashlib.sha256(tile.tobytes()).hexdigest()});index+=1
        for i,im in enumerate(images):im.save(out/f'tendai-{i}.png',optimize=True)
        manifest['pixelScale']=cell/192
        (out/'tendai.json').write_text(json.dumps(manifest,separators=(',',':')))
        if profile=='scene':
            shutil.copyfile(out/'tendai.json',ROOT/'src/art/tendai.json')
            for i in range(len(images)):shutil.copyfile(out/f'tendai-{i}.png',ROOT/f'scene/assets/art/tendai-{i}.png')
        report={'profile':profile,'clips':len(tiles),'frames':index,'atlases':len(images),'bytes':sum(p.stat().st_size for p in out.iterdir()),'uniformScale':cell/192,'status':'Adult integration candidate. Owner motion and native-client acceptance remain separate.','framesAudit':fa}
        (ROOT/f'review/alignment-{profile}.json').write_text(json.dumps(report,indent=2));reports.append({k:v for k,v in report.items() if k!='framesAudit'})
    shutil.copyfile(ASSET/'contacts.json',ROOT/'vendor/ruwa/data/tendai-adult-contacts-v1.json')
    shutil.copyfile(ASSET/'specials.json',ROOT/'vendor/ruwa/data/tendai-adult-specials-v1.json')
    provenance=json.loads((ROOT/'provenance.json').read_text());provenance['profiles']=reports
    provenance['activeArt']={'folder':'assets/animations/tendai-adult-v1','designApproval':'Owner approved adult concept on 2026-11-21','motionApproval':'pending','packing':'tools/pack-adult-tendai.py','contacts':'vendor/ruwa/data/tendai-adult-contacts-v1.json'}
    provenance['selectionOverrides']={};provenance['selectionReason']='All40 clips replaced together with the approved adult design; original Ruwa sources preserved.'
    fork='Opt-in adult Tendai contact and special-pose profiles; legacy profiles and action clocks preserved.'
    if fork not in provenance['forkChanges']:provenance['forkChanges'].append(fork)
    (ROOT/'provenance.json').write_text(json.dumps(provenance,indent=2));print(json.dumps(reports))
