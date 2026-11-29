from pathlib import Path
import json,hashlib
from PIL import Image
R=Path(__file__).resolve().parents[1];D=R/'review/dwarf-front-slam-v1'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
m=json.loads((R/'src/art/ember-dwarf.json').read_text(encoding='utf-8'))
hashes=[]
for c in m['animations']['front-slam']['frames']:
 im=Image.open(R/'public/art/ember-dwarf-v1'/c['sheet']).convert('RGBA');assert im.size==(1024,1024)
 tile=im.crop((c['x'],c['y'],c['x']+192,c['y']+192));b=tile.getbbox();assert b and min(b[:2])>0 and max(b[2:])<192
 hashes.append(hashlib.sha256(tile.tobytes()).hexdigest())
assert len(set(hashes))==10
base=json.loads((D/'assets.json').read_text())
old=Image.open(R/'public/art/ember-dwarf-v1/ember-dwarf-10.png').convert('RGBA').crop((0,0,960,768))
assert hashlib.sha256(old.tobytes()).hexdigest()==base['previousOccupiedCellsSha256']
files=[]
for p in sorted((R/'public/art/ember-dwarf-v1').glob('*.png')):
 assert p.read_bytes()==(R/'scene/assets/art/ember-dwarf-v1'/p.name).read_bytes()
 files.append({'path':p.relative_to(R).as_posix(),'bytes':p.stat().st_size,'sha256':sha(p)})
assert len(files)==12
scene=[p for p in (R/'scene/assets').rglob('*') if p.is_file()]
out={'version':'0.44.1','uniqueNewPoses':10,'frameHashes':hashes,'matchingRuntimeFiles':files,'addedDecodedBytesBeforeMips':4194304,'sceneAssetBytesOnDisk':sum(p.stat().st_size for p in scene),'sceneFileCount':len(scene),'nativeGameSha256':sha(R/'scene/bin/game.js'),'note':'On-disk resources, not scene VRAM or crowd stress evidence.'}
(D/'audit.json').write_text(json.dumps(out,indent=2)+'\n',encoding='utf-8')
print(f'Ten unique poses,12 matching browser/native atlases; scene files {out["sceneAssetBytesOnDisk"]:,} bytes.')
