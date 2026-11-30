"""Lossless deployment compression. Original drawings are never rewritten.

Requires Pillow and pyoxipng (9.1.1 used in the mobile pass).
Run after art packing: python tools/optimize-runtime-png.py inventory.json --apply
The default is a dry run. Report and byte-for-byte originals live outside uploads.
"""
import argparse
import hashlib
import io
import json
from pathlib import Path
import sys
import zipfile

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / '.cache/png-tools'))
import oxipng
from PIL import Image

def decoded(data):
    with Image.open(io.BytesIO(data)) as image:
        return image.size, image.convert('RGBA').tobytes()

def main():
    parser = argparse.ArgumentParser(__doc__)
    parser.add_argument('inventory', type=Path)
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--out', type=Path, default=ROOT / 'review/mobile-readiness-v1/png-compression.json')
    args = parser.parse_args()
    inventory = json.loads(args.inventory.read_text(encoding='utf-8'))
    entries = [f for f in inventory['published']['inventory'] if f['path'].endswith('.png')]
    # These small UI assets retain an existing byte-level provenance contract.
    fixed_manifest = json.loads((ROOT / 'assets/ui/fighter-select-v1/manifest.json').read_text(encoding='utf-8'))
    fixed = {'assets/art/fighter-select-v1/'+f['file'] for f in fixed_manifest['files']}
    args.out.parent.mkdir(parents=True, exist_ok=True)
    backup = args.out.with_suffix('.originals.zip')
    records = []
    for entry in entries:
        rel = entry['path']
        path = (ROOT / 'scene' / rel).resolve()
        if not path.is_relative_to(ROOT / 'scene/assets'):
            raise ValueError(f'Unexpected runtime image path: {rel}')
        before = path.read_bytes()
        after = before if rel in fixed else oxipng.optimize_from_memory(before, level=4)
        size, pixels = decoded(before)
        if decoded(after) != (size, pixels):
            raise ValueError(f'Pixel identity check failed: {rel}')
        if len(after) >= len(before):
            after = before
        changed = len(after) < len(before)
        # Public/browser runtime mirrors must agree before we replace either.
        # Art-source/reference directories are not considered mirrors.
        mirror = ROOT / 'public' / rel.removeprefix('assets/')
        copies = [path]
        if mirror.exists():
            if decoded(mirror.read_bytes()) != (size, pixels):
                raise ValueError(f'Native/browser pixel mismatch: {rel}')
            copies.append(mirror)
        if args.apply and changed:
            with zipfile.ZipFile(backup, 'a', zipfile.ZIP_STORED) as archive:
                names = set(archive.namelist())
                for target in copies:
                    original = target.read_bytes()
                    name = hashlib.sha256(original).hexdigest() + '.png'
                    if name not in names:
                        archive.writestr(name, original)
                        names.add(name)
            for target in copies:
                target.write_bytes(after)
                if decoded(target.read_bytes()) != (size, pixels):
                    raise ValueError(f'Written pixels differ: {target}')
        records.append(dict(path=rel, before=len(before), after=len(after), size=size,
                            pixelSha256=hashlib.sha256(pixels).hexdigest(),
                            originalSha256=hashlib.sha256(before).hexdigest(),
                            optimizedSha256=hashlib.sha256(after).hexdigest(),
                            pixelIdentical=True, applied=args.apply and changed,
                            mirrors=[p.relative_to(ROOT).as_posix() for p in copies]))
        if len(records) % 20 == 0:
            print(f'Checked {len(records)}/{len(entries)} PNGs', flush=True)
    report = dict(applied=args.apply, optimizer='pyoxipng 9.1.1 / level 4',
                  preserved='RGBA bytes, dimensions, transparency; no quantization, resizing or alpha rewriting',
                  files=len(records), savedBytes=sum(r['before']-r['after'] for r in records), records=records)
    args.out.write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')
    print(json.dumps({k:v for k,v in report.items() if k!='records'}), flush=True)

if __name__ == '__main__':
    main()
