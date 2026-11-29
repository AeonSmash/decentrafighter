from pathlib import Path
import json,shutil,hashlib
from PIL import Image
R=Path(__file__).resolve().parents[1]
files=[]
for group in ['royalty','normals','movement','disposal','chain','specials']:
 src=R/f'public/art/empress-{group}-v1';dst=R/f'scene/assets/art/empress-{group}-v1';dst.mkdir(parents=True,exist_ok=True)
 for p in src.glob('*.png'):
  shutil.copyfile(p,dst/p.name);files.append({'path':str(p.relative_to(R/'public/art')).replace('\\','/'),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
# Technical portrait crop of the approved new guard drawing, no new painting.
source=R/'assets/animations/empress-chain-v1/source/knee.png';im=Image.open(source).convert('RGBA');crop=im.crop((41,12,287,315));scale=min(440/crop.width,500/crop.height);crop=crop.resize((round(crop.width*scale),round(crop.height*scale)),Image.Resampling.LANCZOS)
# Retain the native alpha channel; RGB underneath transparent pixels is irrelevant.
portrait=Image.new('RGBA',(512,512));portrait.paste(crop,((512-crop.width)//2,512-crop.height))
for path in ['public/art/fighter-select-v1/empress-trash.png','scene/assets/art/fighter-select-v1/empress-trash.png']:portrait.save(R/path,optimize=True)
(R/'assets/animations/empress-chain-v1/native-assets.json').write_text(json.dumps({'files':files,'portrait':{'source':str(source.relative_to(R)),'crop':[41,12,287,315],'size':[512,512]}},indent=2)+'\n',encoding='utf-8')
print(json.dumps({'atlases':len(files),'bytes':sum(f['bytes'] for f in files)}))
