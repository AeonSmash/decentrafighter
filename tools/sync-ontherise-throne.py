"""Install approved rehearsal pixels unchanged; record actual atlas dimensions."""
from pathlib import Path
from PIL import Image
import hashlib,json,shutil
root=Path(__file__).resolve().parents[1]
folders=['ontherise-v2','ontherise-chain-v1','ontherise-motion-v1','ontherise-normals-v1','ontherise-grapple-v1','ontherise-hypnosis-v1','ontherise-rush-v1']
sizes={};records=[]
for folder in folders:
 for source in sorted((root/'public/art'/folder).glob('*.png')):
  path=folder+'/'+source.name;im=Image.open(source)
  sizes[path]={'width':im.width,'height':im.height}
  dest=root/'scene/assets/art'/path;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(source,dest)
  records.append({'path':path,**sizes[path],'bytes':source.stat().st_size,'sha256':hashlib.sha256(source.read_bytes()).hexdigest()})
# Technical crop of the existing approved character study, no new character art.
source=root/'assets/concepts/ontherise-ganana-v1/character-study.png'
portrait=Image.open(source).crop((110,75,510,475)).resize((512,512),Image.Resampling.LANCZOS)
for folder in ['public/art/fighter-select-v1','scene/assets/art/fighter-select-v1']:
 dest=root/folder/'ontherise.png';dest.parent.mkdir(parents=True,exist_ok=True);portrait.save(dest)
(root/'src/art/ontherise-sheets.json').write_text(json.dumps(sizes,indent=2)+'\n',encoding='utf-8')
review=root/'review/ontherise-throne-v1';review.mkdir(parents=True,exist_ok=True)
(review/'assets.json').write_text(json.dumps({'art':records,'decodedRGBAWithoutMips':sum(x['width']*x['height']*4 for x in records),'bytes':sum(x['bytes'] for x in records),'portrait':{'source':str(source.relative_to(root)),'crop':[110,75,510,475],'size':[512,512]},'scope':'Selected OTR assets only; not total scene memory or a crowd stress test.'},indent=2)+'\n',encoding='utf-8')
print(f'Installed {len(records)} atlases; {sum(x["width"]*x["height"]*4 for x in records)/1048576:g} MiB decoded, plus 1 MiB portrait.')
