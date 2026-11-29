"""Final art:dwarf step: install identical approved pixels/audio in both throne viewers."""
from pathlib import Path
import json,hashlib,shutil
root=Path(__file__).resolve().parents[1]
def save(p,a):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(a,indent=2)+'\n',encoding='utf-8')
manifest=root/'src/art/ember-dwarf.json';art=json.loads(manifest.read_text(encoding='utf-8'))
art['status']='playable-throne-base-kit'
art['counts']['loadedInBossRun']=True
version='0.44.1' if art.get('frontSlamRevision') else '0.44.0' if art.get('aerialRevision') else '0.43.0' if art.get('specialChainRevision') else '0.42.0' if art.get('pocketFurnaceRevision') else '0.40.0'
art['integration']={'version':version,'selection':'Tendai or Ember Dwarf; preserved through Retry and all three encounters','core':'vendor/ruwa/src/combat/runtime.ts','airAttacks':False,'aerialChain':bool(art.get('aerialRevision')),'hypeVariants':False,'pocketFurnace':bool(art.get('pocketFurnaceRevision'))}
save(manifest,art);save(root/'public/art/ember-dwarf-v1/manifest.json',art)
records=[]
for p in sorted((root/'public/art/ember-dwarf-v1').glob('*.png')):
 dest=root/'scene/assets/art/ember-dwarf-v1'/p.name;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
 records.append({'file':p.name,'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
audio=[]
for p in sorted((root/'public/audio/ember-dwarf-v1').glob('*.ogg')):
 name='dwarf-'+p.name
 for d in ['public/audio/duel','scene/assets/audio/duel']:shutil.copy2(p,root/d/name)
 audio.append({'name':Path(name).stem,'format':'ogg-vorbis','bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'source':'public/audio/ember-dwarf-v1/'+p.name,'integration':'Approved rehearsal audio reused; no new generation.'})
receipt=root/'assets/audio/duel-provenance.json';a=json.loads(receipt.read_text(encoding='utf-8'));a['sounds']=[x for x in a['sounds'] if not x['name'].startswith('dwarf-')]+audio;a['totalBytesPerEdition']=sum(x['bytes'] for x in a['sounds']);save(receipt,a)
save(root/('review/dwarf-front-slam-v1/runtime-assets.json' if version=='0.44.1' else 'review/dwarf-aerial-v1/runtime-assets.json' if version=='0.44.0' else 'review/dwarf-specials-v2/runtime-assets.json' if version=='0.43.0' else 'review/pocket-furnace-v1/runtime-assets.json' if version=='0.42.0' else 'review/dwarf-throne-v1/assets.json'),{'version':version,'art':records,'audio':audio,'textureBytes':sum(x['bytes'] for x in records),'decodedRGBAWithoutMips':len(records)*1024*1024*4,'audioBytes':sum(x['bytes'] for x in audio),'scope':'Incremental dwarf resources, not total scene VRAM or a multiplayer/native stress result. Browser loads sheets on selection; native references dwarf sheets only while selected.'})
