"""Validate installed corrections against the immutable pre-audit git baseline."""
from pathlib import Path
from io import BytesIO
import json, hashlib, subprocess
import numpy as np
from PIL import Image
R=Path(__file__).resolve().parents[1];D=R/'review/tendai-response-v1'
baseline='b1b7fda88164fd14921c94306c4622ef1a2aa4c1'
read=lambda p:json.loads(p.read_text())
m=read(R/'src/art/tendai-unified.json');packing=read(R/'assets/animations/tendai-response-v1/packing.json')
inventory=read(D/'inventory.json');sheets=sorted({f['sheet'] for c in m['animations'].values() for f in c['frames']});report={}
assert len(sheets)==19 and len(m['animations'])==51
for sheet in sheets:
    current=R/'public/art/scene'/sheet;data=current.read_bytes()
    assert data==(R/'scene/assets/art'/sheet).read_bytes()==(R/'public/art/tendai-unified-v1'/sheet).read_bytes()
    before=Image.open(BytesIO(subprocess.check_output(['git','show',baseline+':public/art/scene/'+sheet],cwd=R))).convert('RGBA')
    after=Image.open(current).convert('RGBA');assert after.size==before.size==(1024,1024)
    allowed=np.zeros((1024,1024),bool)
    for clip in packing:
        for f in m['animations'][clip]['frames']:
            if f['sheet']==sheet:allowed[f['y']:f['y']+f['h'],f['x']:f['x']+f['w']]=True
    changed=np.any(np.asarray(before)!=np.asarray(after),axis=2)
    outside=int(np.count_nonzero(changed&~allowed));assert outside==0,(sheet,outside)
    report[sheet]={'sha256':hashlib.sha256(data).hexdigest(),'changedPixels':int(changed.sum()),'outsideNamedCorrectionCells':outside}
for clip in inventory['clips']:
    assert clip['frames']==clip['unique']==10,clip['clip']
    assert all(b and b[0]>=0 and b[1]>=0 and b[2]<=192 and b[3]<=192 for b in clip['bounds'])
for name,record in packing.items():
    assert len({f['scale'] for f in record['frames']})==1,name
    for f in record['frames']:assert hashlib.sha256((R/f['source']).read_bytes()).hexdigest()==f['sourceSha256']
result={'baselineCommit':baseline,'correctedClips':list(packing),'clips':51,'distinctDrawings':m['counts']['uniqueDrawings'],'atlases':19,'atlasSize':[1024,1024],'allNamedClipsHaveTenDistinctFrames':True,'sourceHashesValid':True,'perSequenceUniformScale':True,'nativeBrowserParity':True,'unchangedOutsideCorrectedCells':True,'sheets':report}
(D/'integrity.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k!='sheets'},indent=2))
