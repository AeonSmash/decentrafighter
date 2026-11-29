"""Crop and uniformly resize original generated lettering; preserve its alpha."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'assets/ui/fight-countdown-v1/source.png'
image = Image.open(SOURCE).convert('RGBA')
# The selected sheet places the wider word across more of the bottom row.
regions = {'3': (0, 0, 768, 512), '2': (768, 0, 1536, 512),
           '1': (0, 512, 560, 1024), 'fight': (560, 512, 1536, 1024)}
for name, box in regions.items():
    tile = image.crop(box)
    tile = tile.crop(tile.getchannel('A').getbbox())
    size = (512, 256) if name == 'fight' else (512, 512)
    tile.thumbnail((size[0]-24, size[1]-24), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', size)
    canvas.alpha_composite(tile, ((size[0]-tile.width)//2, (size[1]-tile.height)//2))
    for folder in ['assets/ui/fight-countdown-v1/packed', 'public/art/countdown', 'scene/assets/art/countdown']:
        target = ROOT / folder
        target.mkdir(parents=True, exist_ok=True)
        canvas.save(target / f'{name}.png', optimize=True)
