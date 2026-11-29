# Code and creative content

The owner authorized public game code on 29 November 2026 while retaining the
original art, audio and all Aeonic Framework story components under a separate
reserved-rights license. This release uses two distinct licenses, not a choice
between two licenses for the same material.

| Material | Terms |
| --- | --- |
| Software logic in `src/`, `scene/src/`, `vendor/ruwa/src/` | [MIT](LICENSE-CODE) |
| Tests, build tools, technical configuration, functional combat and atlas data | [MIT](LICENSE-CODE) |
| Technical setup documentation and code examples | [MIT](LICENSE-CODE) |
| Original images, animation drawings, models, textures, music, sounds and voices | [Reserved rights](LICENSE-CONTENT) |
| Characters, original narrative, dialogue, lore, story documents and all Aeonic Framework story components | [Reserved rights](LICENSE-CONTENT) |
| Names, logos, branding, participant likenesses and characters | Respective rightsholders; no trademark, endorsement or likeness grant |
| Third-party dependencies/content | Their own licenses and notices |

Creative content remains separately licensed when embedded in a `.ts`, `.json`,
HTML or other file. This exclusion concerns the creative expression, not the
functional code, game rules, algorithms or data structures around it. The MIT
code may be reused, modified and distributed with replacement content.

The license applies to the game code actually distributed here, including the
bounded Ruwa combat/pilot copy and this game's modifications. It does not grant
rights to unpublished upstream code, other repositories, original Ruwa creative
assets, or other Aeonic Framework materials. Preserve third-party notices.

The public source release excludes private history, casting forms/contact data,
production references, master art/audio, narrative source documents and local
review captures. Runtime manifests identify assets; those references grant no
license to the assets. The authorized World is the playable jam submission.

`private: true` in npm manifests prevents accidental npm publication; it does
not make the public source repository private. Package license metadata points
to the root scope notice because the working game includes mixed-license content.
