"""Independent installed-atlas, key-contact, exposure and registration audit."""
from pathlib import Path
import hashlib,json
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'assets/animations/marionette-sprites-v2';OLD=ROOT/'assets/animations/marionette-sprites-v1'
m=json.loads((BASE/'manifest.json').read_text());old=json.loads((OLD/'manifest.json').read_text())
cache={p.name:Image.open(p).convert('RGBA') for p in (BASE/'packed').glob('*.png')}
def tile(f,base=BASE):
    im=cache[f['sheet']] if base==BASE else Image.open(base/'packed'/f['sheet']).convert('RGBA')
    return im.crop((f['x'],f['y'],f['x']+192,f['y']+192))
def at(c,t):
    for f in c['frames']:
        if t<f['ticks']:return f
        t-=f['ticks']
    raise AssertionError('tick outside clip')
for p in (BASE/'packed').glob('*.png'):
    assert cache[p.name].size==(1024,1024)
    for target in ['public/art/marionette-sprites','scene/assets/art/marionette-sprites']:assert p.read_bytes()==(ROOT/target/p.name).read_bytes()
clips=[];anchors=[];sheet_scales={}
for name,data in m['characters'].items():
    for clip,c in data['animations'].items():
        prev=old['characters'][name]['animations'][clip]
        assert sum(f['ticks'] for f in c['frames'])==c['duration']==prev['duration']
        for f in c['frames']:
            assert isinstance(f['ticks'],int) and f['ticks']>0
            a=np.asarray(tile(f))[:,:,3];ys,xs=np.where(a>=128)
            assert len(xs)>100 and xs.min()>0 and xs.max()<191 and ys.min()>0 and ys.max()<191
        clips.append({'character':name,'clip':clip,'oldExposures':len(prev['frames']),'newExposures':len(c['frames']),'duration':c['duration']})
    for r in json.loads((BASE/f'{name}-packing.json').read_text()):
        sheet_scales.setdefault(r['source'],set()).add(r['uniformSheetScale'])
        a=r['anchor'];err=max(abs(x-y) for x,y in zip(a['after'],a['target']));assert err<=.5
        assert hashlib.sha256((ROOT/r['source']).read_bytes()).hexdigest()==r['sha256']
        # Measure installed pixels again, not only the recorded translation.
        pix=np.asarray(tile(r['atlas']))[:,:,3]>=128;ys,xs=np.where(pix)
        if name!='midnight-marionette':assert ys.max()+1==168,(name,r['pose'],ys.max())
        anchors.append({'character':name,'pose':r['atlas']['pose'],'role':a['role'],'roundingError':err,'bottom':int(ys.max()+1)})
assert all(len(values)==1 for values in sheet_scales.values())
contacts=[]
for name,start,active,reach,bottom,top in [('Jab',4,3,60,48,81),('Sweep',12,5,67,8,24),('Lunge',11,8,74,35,88)]:
    c=m['characters']['curtain-rigger']['animations'][name];prev=old['characters']['curtain-rigger']['animations'][name]
    f=at(c,start);original=tile(at(prev,start),OLD)
    assert at(c,start-1)['pose']!=f['pose'] and at(c,start+active)['pose']!=f['pose']
    for t in range(start,start+active):assert tile(at(c,t)).tobytes()==original.tobytes()
    a=np.asarray(tile(f))[:,:,3]>=128;ys,xs=np.where(a);far=int(xs.max());tip=np.where(a[:,far-5:far+1].any(axis=1))[0];height=[168-int(tip.max()),168-int(tip.min())];measured=far-96
    assert abs(measured-reach)<=5 and height[0]<=top and height[1]>=bottom
    contacts.append({'clip':name,'activeTicks':[start,start+active-1],'originalContactPixelsIdentical':True,'distalReach':measured,'coreReach':reach,'difference':measured-reach,'distalHeight':height,'coreHeight':[bottom,top]})
report={'contacts':contacts,'atlases':{p.name:{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in (BASE/'packed').glob('*.png')},'runtimeCopiesIdentical':True,'allFramesInsideCells':True,'selectedPoses':sum(d['poses'] for d in m['characters'].values()),'clips':len(clips),'timingComparison':clips,'anchors':anchors,'limitations':['Original active contact tolerances remain: jab partly above core top, sweep 3px short, lunge 5px long.','Registration verifies pixel roots and ground height, not biomechanical perfection or constant foot velocity.','Guard_Low intentionally held; other clips share poses and reversed walking. Heavy/boss remain rehearsal-only.','Mirroring also mirrors asymmetric accessories.']}
(BASE/'validation.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k not in ['anchors','timingComparison']},indent=2))
