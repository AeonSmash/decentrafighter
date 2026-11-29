"""Mechanical export only: preserve image_gen masters; cap game textures at 1024.
No redraw, recoloring or generated replacements. PNG encoding is lossless.
"""
from pathlib import Path
from PIL import Image
import hashlib, json

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'assets/environment/theater-v1'
rows = []
for name in ['stone','timber','trim','velvet','ornament']:
    source = BASE / 'source' / (name + '.png')
    size = 512 if name == 'velvet' else 1024
    with Image.open(source) as image:
        assert image.width == image.height, f'Expected square source: {source}'
        exported = image.convert('RGB').resize((size, size), Image.Resampling.LANCZOS)
    paths = []
    for folder in ['public/theater-v1', 'scene/assets/theater-v1']:
        dest = ROOT / folder / (name + '.png')
        dest.parent.mkdir(parents=True, exist_ok=True)
        exported.save(dest, optimize=True)
        paths.append(dest)
    assert paths[0].read_bytes() == paths[1].read_bytes()
    rows.append(dict(name=name, width=size, height=size, bytes=paths[0].stat().st_size,
                     sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),
                     sha256=hashlib.sha256(paths[0].read_bytes()).hexdigest()))
(BASE / 'texture-packing.json').write_text(json.dumps(dict(textures=rows, rgbaMiB=sum(r['width']**2*4 for r in rows)/2**20), indent=2)+'\n')
print(json.dumps(dict(textures=len(rows), bytes=sum(r['bytes'] for r in rows), rgbaMiB=17)))
