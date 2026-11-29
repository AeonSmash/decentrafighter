"""Replace only six effects and fill two spare tiles; preserve every character pixel."""
from pathlib import Path
import json,hashlib
from PIL import Image,ImageDraw
import numpy as np
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/ember-dwarf-fire-v2';D=R/'review/ember-dwarf-fire-v2';O=R/'public/art/ember-dwarf-v1'
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
save=lambda p,j:p.write_text(json.dumps(j,indent=2)+'\n',encoding='utf-8')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
m=read(A/'baseline/manifest.json');atlas=Image.open(A/'baseline/ember-dwarf-3.png').convert('RGBA');before=np.array(atlas)
source=Image.open(A/'source/round-burst.png').convert('RGBA');assert source.size==(1536,1024)
strip=Image.new('RGB',(1152,210),'#272132');draw=ImageDraw.Draw(strip);audit=[]
for i,c in enumerate(m['molotovBurst']):
 crop=source.crop((i%3*512,i//3*512,i%3*512+512,i//3*512+512)).resize((160,160),Image.Resampling.LANCZOS)
 tile=Image.new('RGBA',(192,192));tile.paste(crop,(16,16));atlas.paste(tile,(c['x'],c['y']));c['origin']={'x':96,'y':96}
 strip.paste(tile,(192*i,0),tile);draw.text((192*i+5,195),f'Round burst {i+1}/6',fill='white')
 audit.append({'tile':92+i,'pixelSha256':hashlib.sha256(tile.tobytes()).hexdigest()})
# Two original body flame drawings omit glass, the floor and smoke during combustion.
body=Image.open(A/'source/body-flame.png').convert('RGBA');half=body.width//2;flames=[]
parts=[body.crop((i*half,0,(i+1)*half,body.height)) for i in range(2)]
parts=[p.crop(p.getbbox()) for p in parts];scale=104/max(p.height for p in parts)
for i in range(2):
 part=parts[i].resize((round(parts[i].width*scale),round(parts[i].height*scale)),Image.Resampling.LANCZOS)
 tile=Image.new('RGBA',(192,192));tile.paste(part,(96-part.width//2,119-part.height));slot=23+i
 atlas.paste(tile,(slot%5*192,slot//5*192));flames.append({'sheet':'ember-dwarf-3.png','x':slot%5*192,'y':slot//5*192,'w':192,'h':192,'origin':{'x':96,'y':119}})
m['bodyFlame']=flames
allowed=np.zeros(before.shape[:2],bool)
for slot in range(17,25):allowed[slot//5*192:slot//5*192+192,slot%5*192:slot%5*192+192]=True
assert not np.any(np.any(before!=np.array(atlas),axis=2)&~allowed)
atlas.save(O/'ember-dwarf-3.png',optimize=True);strip.save(D/'round-burst-frames.png')
m['counts']['runtimeBytes']=sum((O/f'ember-dwarf-{i}.png').stat().st_size for i in range(4));m['effectRevision']='round-burn-v2'
save(O/'manifest.json',m);save(R/'src/art/ember-dwarf.json',m)
save(A/'packing.json',{'sourceSha256':sha(A/'source/round-burst.png'),'bodyFlameSha256':sha(A/'source/body-flame.png'),'baselineSha256':sha(A/'baseline/ember-dwarf-3.png'),'atlasSha256':sha(O/'ember-dwarf-3.png'),'tiles':audit,'oldCharacterCellsUnchanged':True,'bodyFlameTiles':[98,99],'bodyFlameScale':scale,'counts':m['counts']})
print(json.dumps(m['counts']))
