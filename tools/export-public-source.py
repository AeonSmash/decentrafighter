"""Export an allowlisted source snapshot; never export private Git history/media."""
from pathlib import Path
import hashlib, json, re, shutil

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT.parent / 'decentra-fighter-source'
assert DEST.resolve().parent == ROOT.parent.resolve()
TEXT_EXT = {'.ts', '.tsx', '.js', '.mjs', '.cjs', '.py', '.ps1', '.json', '.css', '.html'}
files = set()
for directory in ('src', 'scene/src', 'scene/tools', 'vendor/ruwa/src', 'vendor/ruwa/data', 'vendor/ruwa/tests', 'tests', 'tools'):
    for p in (ROOT / directory).rglob('*'):
        if p.is_file() and p.suffix in TEXT_EXT and not any(x in p.parts for x in ('__pycache__', 'node_modules')):
            files.add(p.relative_to(ROOT).as_posix())
for p in ROOT.iterdir():
    if p.is_file() and (p.suffix in ('.html', '.css') or p.name in ('package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts', 'playwright.config.ts', 'LICENSE', 'LICENSE-CODE', 'LICENSE-CONTENT', 'LICENSING.md', 'THIRD_PARTY_NOTICES.md')):
        files.add(p.name)
for p in ('scene/package.json', 'scene/package-lock.json', 'scene/tsconfig.json', 'scene/scene.json', 'scene/.dclignore', 'vendor/ruwa/LICENSE', 'vendor/ruwa/THIRD_PARTY_NOTICES.md', 'public/THREE-LICENSE.txt'):
    if (ROOT / p).is_file(): files.add(p)

# Functional calibration/baseline JSON imported by the source or typechecked tests.
# No drawings, prose production notes, casting records or source reference images.
files.update((
    'assets/animations/marionette-sprites-v1/manifest.json',
    'assets/animations/cast-attack-inbetweens-v1/baseline-base.json',
    'assets/animations/cast-attack-inbetweens-v1/baseline-counterweight.json',
    'assets/animations/cast-attack-inbetweens-v1/baseline-marionette.json',
    'assets/animations/tendai-identity-v2/baseline-scene.json',
    'assets/animations/tendai-normal-inbetweens-v1/baseline-scene.json',
    'assets/animations/tendai-normal-inbetweens-v1/baseline-contacts.json',
    'assets/animations/tendai-locomotion-v2/baseline/manifest.json',
    'assets/animations/tendai-locomotion-v2/packing.json',
))

# Audit only names/locations on failure; never echo suspected credentials.
patterns = [r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----', r'gh[pousr]_[A-Za-z0-9]{30,}', r'github_pat_[A-Za-z0-9_]{40,}', r'AKIA[A-Z0-9]{16}', r'\bsk-[A-Za-z0-9_-]{32,}', r'[A-Za-z0-9._%+-]+@(?:gmail|hotmail|outlook|yahoo)\.com', r'contactConsent|noticeVersion|Wallet address \(unverified\)']
def public_text(rel):
    text = (ROOT / rel).read_text(encoding='utf-8-sig')
    if rel == 'scene/scene.json':
        scene = json.loads(text)
        # Hub contact/beneficiary metadata is not needed to inspect the code.
        scene.pop('contact', None)
        scene.pop('creator', None)
        text = json.dumps(scene, indent=2, ensure_ascii=False) + '\n'
    return text
violations=[]
for rel in sorted(files):
    source=public_text(rel)
    if rel != 'tools/export-public-source.py' and any(re.search(p,source) for p in patterns): violations.append(rel)
if violations: raise SystemExit('Public export blocked by private-content scan: '+', '.join(violations))

DEST.mkdir(exist_ok=True)
records=[]
for rel in sorted(files):
    p=DEST / rel;p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(public_text(rel),encoding='utf-8',newline='\n')
    records.append({'path':rel,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'sourceSha256':hashlib.sha256((ROOT / rel).read_bytes()).hexdigest()})
(DEST/'README.md').write_text('''# Decentra Fighter II: The Big Boss Fight

[Play the authorized World](https://decentraland.org/jump?realm=decentrafighter.dcl.eth)

Public source release for Game Over 2026. World: **decentrafighter.dcl.eth**.
Repository: https://github.com/AeonSmash/decentrafighter
Five fighters, two underlings and Midnight Marionette in a theatrical arcade fight.
The five-minute run includes arrival, selection, combat and the ending.

## License

**Game code: MIT. Original art, audio, characters and all Aeonic Framework story
components: reserved rights.** See [scope](LICENSE), [MIT code license](LICENSE-CODE),
[creative-content terms](LICENSE-CONTENT) and [licensing map](LICENSING.md).
Creative content embedded in a code/data file remains separately licensed; the
software logic and functional data remain reusable under MIT. Participant character
permissions for this game do not grant public likeness/character rights.

This is a clean source snapshot, not the private development repository's history.
Master and runtime media, casting/contact data, reference screenshots, original story
documents and private production/review records are excluded. Runtime manifests are
included so reviewers can inspect the complete rendering and combat implementation.
The live World is the playable submission; this source-only checkout is not a
standalone playable art bundle. No dependency on private source-code packages.
Source version: **SOURCE_VERSION**. World publication is verified separately from source
publication; this checkout alone is not evidence that a particular build is live.

## Build and inspect

Use Node.js 22 and npm. The locked versions are authoritative.

```sh
npm ci
npm run build
npm --prefix scene ci
npm --prefix scene run build
```

These compile the browser rehearsal and SDK7 scene code. Running either with full
graphics/audio requires a separately licensed asset pack in `public/` and
`scene/assets/`, or your own replacements matching the atlas/asset manifests.
Asset-production tools expect private source artwork and are included as code for
inspection; they do not regenerate the artwork without those inputs.

Pure combat checks (no art bundle required):

```sh
node node_modules/tsx/dist/cli.mjs --test vendor/ruwa/tests/combat-runtime.test.ts vendor/ruwa/tests/pilot.test.ts tests/fighter-controls.test.ts
```

The full test suite additionally checks local image files and browser/native media;
those checks need the asset pack. `source-manifest.json` records the SHA-256 of each
exported source file. Build output and dependencies are not committed.

## Controls

Take the throne, browse with WASD/arrows and press Space, or click a fighter to start. Music is chosen randomly. Control begins with the fight; there is no Pause button.
WASD/arrows move, jump and crouch. Hold away to guard. **1/2** light/heavy punch,
**E/F** light/heavy kick, **Space** contextual special, **3/4** direct specials,
**Shift** grab/escape. Airborne Space is a flying sidekick, back + Space a roundhouse,
and forward + Space a close grab (release direction, then A/D selects the throw).
Standing/crouching Space keeps the character chain or special; directional 3 selects
additional specials. Follow the on-screen
prompts for timed chains and the optional finisher. All five fighters share the keys.

The native mobile adapter supplies matching held-touch controls, safe-area menus,
queue/cheers and portrait arena framing. SPECIAL corresponds to Space, S1/S2 to
3/4, and GRAB to Shift. The mobile candidate still requires real-device performance
and multi-touch acceptance; compiling the adapter is not mobile certification.

## Credits and AI disclosure

Developed by AeonSmash. Community character contributors include OnTheRise,
Chrono T and Empress Trash, used with permission for this game. Original characters,
story and setting retain their respective rights. See THIRD_PARTY_NOTICES.md.

AI tools assisted code, artwork and audio production, including OpenAI/Codex,
ChatGPT image generation, PixelLab, ElevenLabs and existing Suno music masters. Human direction, supplied avatar
references, selection, alignment, gameplay integration and review shaped the release.
AI assistance does not imply exclusive rights over unprotectable material or waive
third-party rights. Original creative content is not offered under the MIT license.

## Implementation

`vendor/ruwa/src/combat/` owns the deterministic 60 Hz combat core. `src/` contains
shared game/presentation logic and browser rehearsals; `scene/src/` is the Decentraland
SDK7 adapter. Source sprite pixels, fixed pivots, contact timing, hit pause and enemy
reactions are independent of the renderer. All three encounters share the core.
'''.replace('SOURCE_VERSION',json.loads((ROOT/'package.json').read_text())['version']),encoding='utf-8')
(DEST/'.gitignore').write_text('node_modules/\ndist/\nbin/\n.cache/\n.dcl/\n.env*\n*.log\n__pycache__/\ntest-results/\nplaywright-report/\nreview/\n',encoding='utf-8')
(DEST/'.gitattributes').write_text('* text=auto eol=lf\n',encoding='utf-8')
(DEST/'source-manifest.json').write_text(json.dumps({'version':json.loads((ROOT/'package.json').read_text())['version'],'files':records,'excluded':'Private history, media, story documents, casting/contact data, references, review captures and local tooling state.'},indent=2)+'\n',encoding='utf-8')
print(json.dumps({'destination':str(DEST),'sourceFiles':len(records),'bytes':sum((DEST / r['path']).stat().st_size for r in records),'privateContentFindings':violations}))
