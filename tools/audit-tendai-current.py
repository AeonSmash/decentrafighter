"""Read-only runtime atlas audit; contact boards are review artifacts, never game art."""
from pathlib import Path
import json, hashlib
from PIL import Image, ImageDraw, ImageOps

R=Path(__file__).resolve().parents[1]
D=R/'review/tendai-response-v1'
D.mkdir(parents=True,exist_ok=True)
m=json.loads((R/'src/art/tendai-unified.json').read_text())
cache={}; rows=[]; seen=set(); inventory=[]
for name,c in m['animations'].items():
    frames=[]; hashes=[]; bounds=[]
    for f in c['frames']:
        p=R/'public/art/scene'/f['sheet']
        if p not in cache: cache[p]=Image.open(p).convert('RGBA')
        tile=cache[p].crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h']))
        frames.append(tile);hashes.append(hashlib.sha256(tile.tobytes()).hexdigest());bounds.append(tile.getbbox())
    inventory.append({'clip':name,'source':c['source'],'frames':len(frames),'unique':len(set(hashes)),'bounds':bounds,'hashes':hashes})
    key=tuple(hashes)
    if key in seen:continue
    seen.add(key)
    row=Image.new('RGB',(1920,214),'#282035');draw=ImageDraw.Draw(row)
    for i,tile in enumerate(frames):
        row.paste(tile,(i*192,0),tile)
        draw.line((i*192,168,(i+1)*192,168),fill='#75677e')
        draw.text((i*192+3,195),f'{name} {i+1}',fill='white')
    rows.append(row)
for start in range(0,len(rows),5):
    board=Image.new('RGB',(1920,214*len(rows[start:start+5])),'#282035')
    for i,row in enumerate(rows[start:start+5]):board.paste(row,(0,i*214))
    board.save(D/f'audit-{start//5}.png')
(D/'inventory.json').write_text(json.dumps({'clips':inventory,'uniqueSequences':len(rows),'atlases':len(cache),'atlasHashes':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in cache}},indent=2)+'\n')
print(json.dumps({'clips':len(inventory),'uniqueSequences':len(rows),'atlases':len(cache),'boards':(len(rows)+4)//5}))
