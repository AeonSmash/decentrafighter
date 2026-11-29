from pathlib import Path
import json,hashlib
from PIL import Image
R=Path(__file__).resolve().parents[1];m=json.loads((R/'src/art/ember-dwarf.json').read_text(encoding='utf-8'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
frames=[]
for clip in ['skybreaker','air-punch','ground-finish']:
 cells=m['animations'][clip]['frames'];assert len(cells)==10;hashes=[]
 for c in cells:
  im=Image.open(R/'public/art/ember-dwarf-v1'/c['sheet']).convert('RGBA');assert im.size==(1024,1024)
  tile=im.crop((c['x'],c['y'],c['x']+192,c['y']+192));box=tile.getbbox();assert box and min(box[:2])>0 and max(box[2:])<192
  hashes.append(hashlib.sha256(tile.tobytes()).hexdigest())
 assert len(set(hashes))==10;frames.append({'clip':clip,'uniqueFrames':10,'hashes':hashes})
files=[]
for group in ['ember-dwarf-v1','chain-counter']:
 for p in sorted((R/'public/art'/group).glob('*.png')):
  assert p.read_bytes()==(R/'scene/assets/art'/group/p.name).read_bytes()
  files.append({'path':p.relative_to(R).as_posix(),'bytes':p.stat().st_size,'sha256':sha(p)})
scene=[p for p in (R/'scene/assets').rglob('*') if p.is_file()]
out={'version':'0.44.0','frames':frames,'files':files,'addedDecodedCharacterBytes':4194304,'addedDecodedUIBytes':1572864,'sceneAssetFileBytes':sum(p.stat().st_size for p in scene),'sceneFileCount':len(scene),'sceneNote':'On-disk scene files, not VRAM or crowd stress evidence.','nativeGameSha256':sha(R/'scene/bin/game.js')}
(R/'review/dwarf-aerial-v1/audit.json').write_text(json.dumps(out,indent=2)+'\n',encoding='utf-8');print(f'30 unique new poses; {len(files)} matching runtime textures; scene files {out["sceneAssetFileBytes"]:,} bytes.')
