# Third-party notices

Original Ruwa code and creative assets are proprietary. The following browser runtime components retain their own licenses. Build and test dependencies are identified in package-lock.json and retain the licenses shipped in their packages.

## phaser 4.2.1

The MIT License (MIT)

Copyright (c) 2026 Richard Davey, Phaser Studio Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## eventemitter3 5.0.4

The MIT License (MIT)

Copyright (c) 2014 Arnout Kazemier

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Generated art and audio

This playable preview includes PixelLab-generated character artwork at the owner's request. The preview atlas retains candidate IDs and content hashes in src/art/characters.json. It excludes the owner's rejected animations. Inclusion in the preview does not record production approval; the human visual and in-game gates remain required before a final demo release. Source job records and provider replies remain private.

Combat effects reuse the five ElevenLabs candidates generated during the project's
commercial-plan style test: light-hit → punch, kick-hit → kick, knockdown → slam,
medium-hit → block, and miss-swish → miss. Original prompts are retained in
data/style-test.json. Startup/menu tones and the unavailable-audio fallback are
original synthesized effects. No real witness likenesses or voice clones are used.

The background workshop includes three environment layers generated with the
built-in ChatGPT image-generation tool. Their exact prompts, original dimensions,
and layer layout are recorded in data/backgrounds/village-v1.json. Original PNGs
are preserved; exported panoramas are assembled from those images. These are
environment art previews and do not imply final visual approval.

The original four-character selection portrait strip was generated with the
built-in ChatGPT image-generation tool using this game's PixelLab sprite designs
as identity references. The prompt and provenance are recorded in
data/selection-portraits-v1.json. No reference-game artwork or audio was copied.


## Village equipment and Collector preview (4 October 2026)

The Collector reference and nine character-specific animation clips, plus twelve hero pickup/swing/throw clips, were generated through the existing PixelLab subscription workflow. `data/collector-reference.json`, `data/collector-preview.json` and `data/equipment-preview.json` retain prompts and bounded generation settings. The preview atlas records source IDs and content hashes. Initial unsuitable swing/fall candidates are explicitly excluded; corrected poses retain their skeleton inputs in `data/poses/combat`. Human production approval remains pending.

Small weapon/power-up props, camera-lane effects, HUD elements and pickup/break synthesizer cues are original project code. No Double Dragon, Contra, or other game's art, music or sounds were copied.
