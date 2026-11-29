"""Technical atlas packing only: unchanged drawings, one scale per source sheet."""
from pathlib import Path
import hashlib
import json
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

R = Path(__file__).resolve().parents[1]
A = R / 'assets/animations/empress-royalty-v1'
O = R / 'public/art/empress-royalty-v1'
D = R / 'review/empress-royalty-v1'
for p in (O, D):
    p.mkdir(parents=True, exist_ok=True)
atlas = Image.new('RGBA', (1024, 768))
manifest = {'sheet': 'royalty.png', 'cell': 192, 'root': [96, 168], 'clips': {},
            'bodyHeight': 113, 'status': 'rehearsal', 'decodedBytesBeforeMips': 1024*768*4}
records = {}
for name, scale, root in [('empress', 113/430, [96,168]), ('raccoon', 0.18, [96,96])]:
    path = A / 'source' / (name+'.png')
    source = Image.open(path).convert('RGBA')
    records[name] = []
    frames = []
    review = Image.new('RGB', (1920, 218), '#292235')
    for i in range(10):
        box = tuple(round(v) for v in (i%5*source.width/5, i//5*source.height/2,
                    (i%5+1)*source.width/5, (i//5+1)*source.height/2))
        crop = source.crop(box)
        pixels = np.array(crop)
        # Remove sub-visible alpha fog only; preserve original antialiased edges.
        pixels[:,:,3] = np.where(pixels[:,:,3]>=16, pixels[:,:,3], 0)
        labels,_=ndimage.label(pixels[:,:,3]>=128)
        sizes=np.bincount(labels.ravel());sizes[0]=0
        keep=ndimage.binary_dilation(labels==sizes.argmax(),iterations=2)
        pixels[:,:,3]=np.where(keep,pixels[:,:,3],0)
        crop = Image.fromarray(pixels)
        bounds = crop.getbbox()
        assert bounds
        if name == 'empress':
            # Bottom boot silhouette, with no per-frame size changes.
            sole = bounds[3]
            mask = pixels[max(0,sole-12):sole,:,3] >= 128
            xx = np.where(mask.any(axis=0))[0]
            anchor = [(float(xx.min())+float(xx.max())+1)/2, sole]
        else:
            # Body/shoulder anchors from original poses; tail is excluded.
            anchor = [(192,342),(196,329),(200,294),(202,313),(207,331),
                      (178,329),(198,345),(185,342),(151,340),(137,342)][i]
        cut = crop.crop(bounds)
        small = cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
        dx = round(root[0]-(anchor[0]-bounds[0])*scale)
        dy = round(root[1]-(anchor[1]-bounds[1])*scale)
        assert dx>1 and dy>1 and dx+small.width<191 and dy+small.height<191, (name,i,dx,dy,small.size)
        tile = Image.new('RGBA',(192,192));tile.paste(small,(dx,dy))
        slot=i+(10 if name=='raccoon' else 0);x=slot%5*192;y=slot//5*192
        atlas.paste(tile,(x,y))
        record={'pose':i,'sourceCell':box,'sourceAnchor':anchor,'scale':scale,
                'root':root,'bounds':tile.getbbox(),'sha256':hashlib.sha256(tile.tobytes()).hexdigest()}
        records[name].append(record)
        frames.append({'x':x,'y':y,'w':192,'h':192,'pose':i})
        review.paste(tile,(i*192,0),tile)
        draw=ImageDraw.Draw(review);draw.line((i*192,root[1],(i+1)*192,root[1]),fill='#796d85')
        draw.text((i*192+6,200),str(i+1),fill='white')
    assert len(set(p['sha256'] for p in records[name]))==10
    manifest['clips'][name]=frames
    review.save(D/(name+'-aligned.png'))
atlas.save(O/'royalty.png',optimize=True)
manifest['pngBytes']=(O/'royalty.png').stat().st_size
manifest['raccoonPaw']=[17,-2]
for path,value in [(R/'src/art/empress-royalty.json',manifest),(O/'manifest.json',manifest),
                   (A/'packing.json',records),
                   (A/'source-hashes.json',{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (A/'source').glob('*.png')})]:
    path.write_text(json.dumps(value,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'frames':20,'pngBytes':manifest['pngBytes'],'decodedMiB':3,'nativeAddedBytes':0}))
