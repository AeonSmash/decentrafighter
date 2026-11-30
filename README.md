# Decentra Fighter II: The Big Boss Fight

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
Source version: **0.72.2**. World publication is verified separately from source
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
