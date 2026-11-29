from pathlib import Path
import json,hashlib
from PIL import Image
R=Path(__file__).resolve().parents[1]
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def record(p):
 im=Image.open(p);w,h=im.size
 return {'path':str(p.relative_to(R)),'width':w,'height':h,'bytes':p.stat().st_size,'decodedRGBAWithoutMips':w*h*4,'sha256':sha(p)}
old=record(R/'public/art/effects/fire-smoke.png');new=record(R/'public/art/effects/fire-v3.png');dwarf=record(R/'public/art/ember-dwarf-v1/ember-dwarf-8.png')
audio=json.loads((R/'assets/audio/fire-v3/provenance.json').read_text())
sceneFiles=[p for p in (R/'scene').rglob('*') if p.is_file() and p.relative_to(R/'scene').parts[0] in ['assets','bin']]
receipt={'version':'0.42.0','activeTextureReplacement':{'previous':old,'current':new},'additionalDwarfAtlas':dwarf,'netActiveDecodedTextureIncrease':dwarf['decodedRGBAWithoutMips']+new['decodedRGBAWithoutMips']-old['decodedRGBAWithoutMips'],'additionalAudioBytes':sum(x['bytes'] for x in audio['clips'].values()),'maximumEffectEntities':32,'runtimeCharacterCell':192,'localSceneAssetsAndBinBytes':sum(p.stat().st_size for p in sceneFiles),'localSceneFileCount':len(sceneFiles),'sceneBundleSha256':sha(R/'scene/bin/game.js'),'notes':['Byte total is local assets/bin, includes retained historical unused files; not a deployment server manifest or measured runtime residency.','No native graphics/crowd stress benchmark performed.','One shared active FX atlas; browser explicitly disables its mipmaps. Native renderer mipmap allocation is not measured.']}
assert (R/'public/art/effects/fire-v3.png').read_bytes()==(R/'scene/assets/art/effects/fire-v3.png').read_bytes()
assert (R/'public/art/ember-dwarf-v1/ember-dwarf-8.png').read_bytes()==(R/'scene/assets/art/ember-dwarf-v1/ember-dwarf-8.png').read_bytes()
A=R/'assets/animations/ember-dwarf-pocket-furnace-v1'
source=Image.open(A/'source/initial.png').convert('RGBA');composite=Image.open(A/'source/approved-composite.png').convert('RGBA');cw,ch=source.width//5,source.height//2
for i in range(10):
 box=(i%5*cw,i//5*ch,(i%5+1)*cw,(i//5+1)*ch)
 assert (source.crop(box).tobytes()==composite.crop(box).tobytes())==(i!=7)
receipt['nineUneditedSourceCellsVerified']=True
(R/'review/pocket-furnace-v1/resources.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8')
(A/'source-hashes.json').write_text(json.dumps({str(p.relative_to(A)):sha(p) for folder in ['source','prompts'] for p in (A/folder).glob('*') if p.is_file()},indent=2)+'\n')
p=R/'provenance.json';v=json.loads(p.read_text());entry=v['fighterExtensions'][-1];entry['sha256']={n:sha(R/'vendor/ruwa'/n) for n in entry['paths']};p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
p=R/'README.md';s=p.read_text(encoding='utf-8');s=s.replace('Current build **0.41.5**','Current build **0.42.0**')
intro='Fire/special pass: dwarf **S + Space** plants a bottle, jump-kicks and backflips (5s cooldown). Forward/back + Space use smoke/Molotov; Tendai uses palm/fireball. New animated fire effects and final-hit launch/landing are installed in both throne viewers. [Fire special rehearsal](fire-specials.html) uses the shared combat core; browser equivalent is **S + Q**. [Review and limits](review/pocket-furnace-v1/REVIEW.txt).\n\n'
if intro not in s:s=s.replace('Current build **0.42.0**',intro+'Current build **0.42.0**')
p.write_text(s,encoding='utf-8')
p=R/'AGENTS.md';s=p.read_text(encoding='utf-8');line='\nAs of 0.42.0, Pocket Furnace is dwarf crouch+Space (browser S+Q): visible 24-tick plant, guarded/evadable/interrupted entry, one 28-damage kick at tick44, 12-tick hold, independent victim flight, side-view backflip and facing-safe recovery. Cooldown300 unfrozen ticks. Shared pocket-furnace.ts owns pairing and cleanup. The owner corrected frame8 yaw; pack-pocket-furnace.py preserves the other nine source cells and the eight prior atlases, adding one 1024 atlas at existing192px cells. Run it after grapple and before sync-dwarf-throne. The new fire-v3 atlas replaces the active fire-smoke reference; keep32 FX entities and no extra fire damage. Five Ogg mixes reuse authorized Foley. Actual lethal contacts launch once and settle before encounter replacement; keep the five-minute wall clock and prior finale. Directional Space aliases: Tendai forward palm/back fireball; dwarf forward or neutral smoke/back Molotov. Existing keys, held toss and air follow-up keep priority. See review/pocket-furnace-v1 and production README for references, hashes, limitations and pending native/owner/crowd review.\n'
if 'As of 0.42.0, Pocket Furnace' not in s:p.write_text(s+line,encoding='utf-8')
print(json.dumps({'netDecodedIncrease':receipt['netActiveDecodedTextureIncrease'],'audioBytes':receipt['additionalAudioBytes'],'sceneFilesBytes':receipt['localSceneAssetsAndBinBytes']}))
