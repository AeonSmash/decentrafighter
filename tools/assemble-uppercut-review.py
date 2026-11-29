from pathlib import Path
from PIL import Image
paths=[Path('.cache/uppercut-v3-frames')/f'{i:03}.png' for i in range(0,160,3)]
frames=[Image.open(p).convert('RGB') for p in paths]
# A diagnostic playback artifact; runtime atlases and source pixels are untouched.
frames[0].save('review/tendai-uppercut-v3/uppercut.gif',save_all=True,append_images=frames[1:],duration=[50]*53+[20],loop=0,optimize=True)
print('Rendered 54 samples of the actual 160-tick simulation at 20 fps.')
