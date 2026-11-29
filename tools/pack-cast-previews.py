"""Assemble captured WebGL animation frames into viewable GIF artifacts."""
from pathlib import Path
import json,shutil
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
for folder in (ROOT/'.cache/cast-frames').iterdir():
 receipt=json.loads((folder/'receipt.json').read_text());frames=[Image.open(p).convert('RGB') for p in sorted(folder.glob('*.png'))]
 assert len(frames)==receipt['frames'];out=ROOT/'review/marionette-cast-v1'/(folder.name+'-motion.gif')
 frames[0].save(out,save_all=True,append_images=frames[1:],duration=receipt['frameMilliseconds'],loop=0,optimize=True)
 shutil.copy2(folder/'receipt.json',out.with_suffix('.json'))
 print(out.name,out.stat().st_size)
