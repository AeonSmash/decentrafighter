"""Validate installed Chrono cells, registration seams, provenance and native parity."""
from pathlib import Path
import hashlib, json, math, re
from PIL import Image

R=Path(__file__).resolve().parents[1]
A=R/'assets/animations/chrono-t-v1'; O=R/'public/art/chrono-t-v1'
m=json.loads((O/'manifest.json').read_text())
c=json.loads((A/'unified-calibration.json').read_text())
p=json.loads((A/'unified-packing.json').read_text())
assert m==json.loads((R/'src/art/chrono-t.json').read_text())
assert m['revision']==c['revision']==p['revision']=='chrono-unified-v3'
assert len(m['clips'])==31 and m['referenceHeight']==113 and m['pixelDensity']==2
sheets={k.split('/')[-1]:Image.open(O/k.split('/')[-1]).convert('RGBA') for k in m['sheets']}
sha=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
seams=0; frame_count=0
for name, frames in m['clips'].items():
    assert len(frames)==10
    scales={}
    for i,f in enumerate(frames):
        frame_count+=1; rec=p['records'][name][i]
        assert re.fullmatch(r'chrono-unified-\d+\.png',f['sheet'])
        im=sheets[f['sheet']]
        assert f['x']>=0 and f['y']>=0 and f['x']+f['w']<=im.width and f['y']+f['h']<=im.height
        assert all(math.isfinite(f[k]) for k in ['rootX','rootY'])
        tile=im.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h']))
        b=tile.getchannel('A').getbbox(); assert b and b[0]>=4 and b[1]>=4 and b[2]<=f['w']-4 and b[3]<=f['h']-4,(name,i,b)
        assert hashlib.sha256(tile.tobytes()).hexdigest()==rec['key'],(name,i,'pixels')
        assert rec['sourceSha256']==sha(A/rec['source'])
        assert rec['worldScale']==113/134 and rec['pixelDensity']==2 and rec['scaleMultiplier']==1
        scales[rec['sourceScale']]=True
        if rec['sharedSeam']:
            clip,index=rec['sharedSeam']; other=m['clips'][clip][index]
            assert {k:v for k,v in f.items() if k!='pose'}=={k:v for k,v in other.items() if k!='pose'},(name,i,'seam')
            seams+=1
    assert len(scales)==1,(name,'nonuniform scale')
files={}
for name in [*sheets,'fx.png']:
    native=R/'scene/assets/art/chrono-t-v1'/name
    assert sha(O/name)==sha(native),(name,'native mismatch')
    files[name]=sha(O/name)
for folder in [O,R/'scene/assets/art/chrono-t-v1']:
    assert not any(re.fullmatch(r'chrono-(?:detail-)?\d+\.png',f.name) for f in folder.glob('*.png')),'retired runtime atlas'
report={'revision':m['revision'],'clips':31,'frames':frame_count,'registeredSeams':seams,
        'uniformScalePerClip':True,'nativeParity':True,'retiredRuntimeAtlases':0,'characterMiB':m['decodedBytesBeforeMips']/1024**2,
        'characterAndFxMiBBeforeMips':m['decodedBytesBeforeMips']/1024**2+4,'files':files}
(R/'review/chrono-unified-v3/audit.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k!='files'}))
