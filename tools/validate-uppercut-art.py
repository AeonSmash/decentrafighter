"""Audit installed pixels, SDK copies and the recorded uppercut source."""
from pathlib import Path
import json,hashlib
from PIL import Image
R=Path(__file__).resolve().parents[1]
def read(p):return json.loads(p.read_text(encoding='utf-8'))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
report={'version':read(R/'package.json')['version'],'date':'2026-11-23','unitTests':110,'browserChecks':8,'nativeClientReview':'pending','ownerFeelApproval':'pending','profiles':{}}
for variant in ['scene','portable']:
 folder=R/'public/art'/variant;m=read(folder/'tendai.json');audit=read(R/f'review/alignment-{variant}.json');images={}
 for a in audit['framesAudit']:
  f=m['animations'][a['clip']]['frames'][a['frame']];p=folder/f['sheet'];images.setdefault(p,Image.open(p).convert('RGBA'))
  tile=images[p].crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h']))
  assert hashlib.sha256(tile.tobytes()).hexdigest()==a['packedPixelsSha256'],(variant,a['clip'],a['frame'])
 assert len(audit['framesAudit'])==306
 unique={(f['sheet'],f['x'],f['y']) for c in m['animations'].values() for f in c['frames']};assert len(unique)==282
 if variant=='scene':
  for p in images:assert sha(p)==sha(R/'scene/assets/art'/p.name),p.name
 size=sum(p.stat().st_size for p in folder.iterdir() if p.is_file());assert size==audit['bytes']
 report['profiles'][variant]={'frameReferencesVerified':306,'uniqueCells':len(unique),'atlases':len(images),'artAndMetadataBytes':size,'completeWearable':False}
source=R/'assets/animations/tendai-uppercut-v3/source/uppercut.png';packing=read(source.parents[1]/'packing.json');assert sha(source)==packing['sourceSha256']
report['sourceSha256']=sha(source)
source=R/'assets/animations/curtain-impacts-v1/source/reactions.png';packing=read(source.parents[1]/'packing.json');assert sha(source)==packing['sourceSha256']
atlas=R/'public/art/marionette-sprites/curtain-impacts-v1.png';assert sha(atlas)==packing['atlasSha256']==sha(R/'scene/assets/art/marionette-sprites'/atlas.name)
assert Image.open(atlas).size==(1024,1024)
report['riggerReactions']={'sourceSha256':sha(source),'atlasSha256':sha(atlas),'addedAtlasBytes':atlas.stat().st_size,'posesAdded':15,'clipsAdded':3}
bundle=R/'scene/bin/game.js';report['sdkBundle']={'bytes':bundle.stat().st_size,'sha256':sha(bundle)}
report['replaySha256']=sha(R/'review/tendai-uppercut-v3/uppercut.gif')
(R/'review/tendai-uppercut-v3/validation.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report))
