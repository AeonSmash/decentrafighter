"""Validate the installed dwarf special cells, mirrored assets and budget receipt."""
from pathlib import Path
import json,hashlib
from PIL import Image
R=Path(__file__).resolve().parents[1]
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
m=json.loads((R/'src/art/ember-dwarf.json').read_text(encoding='utf-8'))
frames=[]
for name in ['brawlers-call','cinder-ram','backdraft']:
 cells=m['animations'][name]['frames'];assert len(cells)==10
 hashes=[]
 for cell in cells:
  im=Image.open(R/'public/art/ember-dwarf-v1'/cell['sheet']).convert('RGBA')
  assert im.size==(1024,1024)
  tile=im.crop((cell['x'],cell['y'],cell['x']+192,cell['y']+192));box=tile.getbbox()
  assert box and box[0]>0 and box[1]>0 and box[2]<192 and box[3]<192
  hashes.append(hashlib.sha256(tile.tobytes()).hexdigest())
 assert len(set(hashes))==10
 frames.append({'clip':name,'uniqueFrames':10,'tileHashes':hashes})
files=[]
for group in ['ember-dwarf-v1','chain-counter']:
 for p in sorted((R/'public/art'/group).glob('*.png')):
  native=R/'scene/assets/art'/group/p.name;assert p.read_bytes()==native.read_bytes()
  with Image.open(p) as im:size=list(im.size)
  files.append({'path':str(p.relative_to(R)).replace('\\','/'),'bytes':p.stat().st_size,'size':size,'sha256':sha(p)})
scene_files=[p for p in (R/'scene/assets').rglob('*') if p.is_file()]
review=R/'review/dwarf-specials-v2';review.mkdir(parents=True,exist_ok=True)
report={'version':'0.43.0','frames':frames,'files':files,'newCharacterDecodedBytes':4194304,'newUIDecodedBytes':1572864,'sceneAssetFileCount':len(scene_files),'sceneAssetFileBytes':sum(p.stat().st_size for p in scene_files),'sceneNote':'On-disk assets only, not VRAM or proof of simultaneous residency/performance.','nativeGameSha256':sha(R/'scene/bin/game.js') if (R/'scene/bin/game.js').exists() else None}
(review/'audit.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
print(f"Validated 30 unique poses, {len(files)} identical browser/native textures; scene assets {report['sceneAssetFileBytes']:,} bytes (not VRAM).")
