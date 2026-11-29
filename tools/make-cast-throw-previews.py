"""Encode real browser rehearsal captures, preserving 20 fps timing."""
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
for name in ['curtain-rigger','counterweight-rigger','midnight-marionette']:
 paths=sorted((ROOT/'.cache/cast-throw-preview'/name).glob('*.png'))
 assert len(paths)==60,f'{name}: run tests/browser/cast-throws.spec.ts first'
 frames=[Image.open(p).convert('RGB').resize((880,432),Image.Resampling.NEAREST).quantize(colors=256) for p in paths]
 frames[0].save(ROOT/f'review/cast-throws-v2/{name}.gif',save_all=True,append_images=frames[1:],duration=50,loop=0,optimize=False,disposal=2)
 print(name)
