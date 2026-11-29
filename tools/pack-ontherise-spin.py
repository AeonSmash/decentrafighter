"""Pack original paired art at existing runtime density; no per-pose scaling."""
from pathlib import Path
import hashlib, json
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

R = Path(__file__).resolve().parents[1]
A = R / 'assets/animations/ontherise-double-trouble-v2'
O = R / 'public/art/ontherise-v2'
D = R / 'review/ontherise-double-trouble-v2'
for p in [O, D]: p.mkdir(parents=True, exist_ok=True)
atlas = Image.new('RGBA', (1024, 1024))
manifest = {'sheet': 'double-trouble.png', 'cell': 192, 'root': [96, 168], 'clips': {}}
records = []
for name, scale, root in [('ontherise', 132 / 410, [96, 168]), ('ganana', 50 / 350, [96, 96])]:
    source = Image.open(A / 'source' / (name + '.png')).convert('RGBA')
    row = Image.new('RGB', (1920, 218), '#292235')
    frames = []
    for i in range(10):
        selected = Image.open(A/'source/hook-height.png').convert('RGBA') if name=='ontherise' and i==4 else source
        box = tuple(round(v) for v in (i % 5 * selected.width / 5, i // 5 * selected.height / 2,
                                      (i % 5 + 1) * selected.width / 5, (i // 5 + 1) * selected.height / 2))
        crop = selected.crop(box)
        a = np.array(crop)
        labels, _ = ndimage.label(a[:, :, 3] >= 200)
        sizes = np.bincount(labels.ravel()); sizes[0] = 0
        core = labels == sizes.argmax()
        # Preserve genuine alpha near the connected figure, excluding disconnected
        # colored fringe from the generator. Source PNG remains immutable.
        keep = ndimage.binary_dilation(core, iterations=2)
        a[:, :, 3] = np.where(keep, a[:, :, 3], 0)
        clean = Image.fromarray(a)
        yy, xx = np.where(core)
        if name == 'ontherise':
            sole_y = int(yy.max()) + 1
            feet = core[max(0, sole_y - 30):sole_y].any(axis=0)
            runs, n = ndimage.label(feet)
            centres = [float(np.where(runs == j)[0].mean()) for j in range(1, n + 1)
                       if (runs == j).sum() > 8]
            # A heeled boot has separate heel/toe islands. Register the whole
            # support span instead of mistaking each island for another foot.
            sole_x = np.where(feet)[0]
            anchor = [(int(sole_x.min()) + int(sole_x.max()) + 1) / 2, sole_y]
        else:
            # Register the eye line, not the silhouette bounds: an extended
            # punch must not pull the companion's entire body backward.
            eye = (a[:,:,0] < 95) & (a[:,:,1] > 100) & (a[:,:,2] > 130) & core
            eye[:180] = False; eye[280:] = False
            ey, ex = np.where(eye)
            assert len(ex) > 20, (i, 'missing eye anchor')
            anchor = [(float(ex.min()) + float(ex.max())) / 2, float(np.median(ey))]
        bounds = clean.getbbox()
        cut = clean.crop(bounds)
        small = cut.resize((round(cut.width * scale), round(cut.height * scale)), Image.Resampling.LANCZOS)
        dx = round(root[0] - (anchor[0] - bounds[0]) * scale)
        dy = round(root[1] - (anchor[1] - bounds[1]) * scale)
        assert dx > 1 and dy > 1 and dx + small.width < 191 and dy + small.height < 191
        tile = Image.new('RGBA', (192, 192)); tile.paste(small, (dx, dy))
        slot = i + (10 if name == 'ganana' else 0)
        x, y = slot % 5 * 192, slot // 5 * 192
        atlas.paste(tile, (x, y))
        frames.append({'x': x, 'y': y, 'w': 192, 'h': 192})
        record = {'clip': name, 'pose': i, 'sourceFile': 'hook-height.png' if name=='ontherise' and i==4 else name+'.png', 'sourceCell': box, 'sourceAnchor': anchor,
                  'scale': scale, 'root': root, 'bounds': tile.getbbox(),
                  'sha256': hashlib.sha256(tile.tobytes()).hexdigest()}
        records.append(record)
        row.paste(tile, (i * 192, 0), tile)
        draw = ImageDraw.Draw(row); draw.line((i*192, root[1], (i+1)*192, root[1]), fill='#887355')
        draw.text((i*192+7, 199), f'{i+1}', fill='white')
    manifest['clips'][name] = frames
    row.save(D / (name + '-aligned.png'))
atlas.save(O / 'double-trouble.png', optimize=True)
manifest['decodedBytesBeforeMips'] = 1024 * 1024 * 4
manifest['pngBytes'] = (O / 'double-trouble.png').stat().st_size
for path, value in [(R/'src/art/ontherise.json', manifest), (O/'manifest.json', manifest), (A/'packing.json', records)]:
    path.write_text(json.dumps(value, indent=2)+'\n', encoding='utf-8')
print(f'Packed 10 + 10 original poses, one 1024 atlas, {manifest["pngBytes"]} bytes; 4 MiB decoded before mipmaps.')
