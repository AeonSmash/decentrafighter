"""Pack original grapple sheet with one scale per character; preserve source alpha."""
from pathlib import Path
from PIL import Image
import json, hashlib

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'assets/animations/grapple-strikes-v1/source/grapples.png'
im = Image.open(SOURCE).convert('RGBA')
ids = ['tendai', 'curtain-rigger', 'counterweight-rigger', 'midnight-marionette']
manifest = {'source': str(SOURCE.relative_to(ROOT)), 'sourceSha256': hashlib.sha256(SOURCE.read_bytes()).hexdigest(), 'characters': {}}
for row, name in enumerate(ids):
    cells = [im.crop((round(col*im.width/8), round(row*im.height/4), round((col+1)*im.width/8), round((row+1)*im.height/4))) for col in range(8)]
    # Constant sole line and horizontal origin across all eight drawings.
    sole = max(c.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox()[3] for c in cells)
    top = cells[0].getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox()[1]
    scale = [112, 118, 112, 118][row] / (sole-top)
    atlas = Image.new('RGBA', (1024, 1024))
    frames = []
    for index, cell in enumerate(cells):
        resized = cell.resize((round(cell.width*scale), round(cell.height*scale)), Image.Resampling.LANCZOS)
        x,y=(index%5)*192,(index//5)*192
        atlas.alpha_composite(resized, (x+96-round(cell.width/2*scale), y+168-round(sole*scale)))
        frames.append({'sheet':name+'-grapple-v1.png','x':x,'y':y,'w':192,'h':192,'pose':index,'ticks':4,'durationMs':1000/15})
    dest=ROOT/'assets/animations/grapple-strikes-v1'/frames[0]['sheet'];atlas.save(dest,optimize=True)
    paths = ['public/art/scene','scene/assets/art'] if row==0 else ['public/art/marionette-sprites','scene/assets/art/marionette-sprites']
    for path in paths: (ROOT/path/dest.name).write_bytes(dest.read_bytes())
    manifest['characters'][name]={'frames':frames,'scale':scale,'sole':sole,'sourceCellOriginX':cells[0].width/2,'sha256':hashlib.sha256(dest.read_bytes()).hexdigest()}
(ROOT/'src/art/grapple-strikes.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
print('Packed four original grapple atlases.')
