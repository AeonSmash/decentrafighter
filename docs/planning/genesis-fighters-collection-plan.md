# Decentra Fighter II — Genesis Fighters

*Wearable collection development and promotional campaign plan*

Status: proposed collection and campaign plan; implementation and publication are not complete.

Source: [Design Decentra Wearables](chatgpt-conversation://6b10900e-d214-83e8-87ec-10e73fc0561d), saved on 2026-12-02. This document preserves the final exported plan and the selected four-item scope. Concept image searches are retained as textual references. The unavailable interactive roadmap is explicitly reconstructed below; the reward simulator is expressed as a table.

Repository source version at planning: **0.72.2**. This documentation-only addition does not change the game version.

## 1. Project objectives

- Promote the newly released Decentra Fighter II game.
- Encourage organic social media exposure through gameplay screenshots.
- Reward early players with exclusive Decentraland collectibles.
- Take advantage of the reduced publishing fees.
- Establish a recognizable Decentra Fighter brand.
- Create collectibles that could eventually have additional utility within the AeonSmash ecosystem.

## 2. Final collection

Concept reference: 3D game asset black red gold armored fingerless martial arts fighting gloves glowing energy seams retro arcade.

**Genesis Fighter Gauntlets**

Wearable · 40% drop rate

Concept reference: 3D game asset sleeveless black red gold futuristic martial arts fighter bomber jacket arcade fighting game fashion.

**Genesis Fighter Jacket**

Wearable · 30% drop rate

Concept reference: 3D fighting game avatar surrounded by powerful golden red orange pixelated energy aura rising particles arcade game power up.

**Fighter Aura**

Wearable · 20% drop rate

Concept reference: 3D arcade martial arts fighter performing victory uppercut glowing pixelated KO letters golden energy explosion.

**The Final Round**

Emote · 10% drop rate

## 3. Asset development specifications

### DFII-001 — Genesis Fighter Gauntlets

**Design:** Armored arcade combat gloves.

| Component | Specification |
|--------|--------|
| Base material | Dark leather or synthetic fabric |
| Armor | Metallic knuckle plates |
| Effects | Emissive energy channels |
| Branding | Small DFII emblem |
| Animation | Optional pulsing energy |
| Complexity | Low–medium |
| Gameplay functionality | None |

The gauntlets should look powerful without becoming excessively oversized.

### DFII-002 — Genesis Fighter Jacket

**Design:** Signature jacket of the Genesis Fighters.

| Component | Specification |
|--------|--------|
| Style | Sleeveless combat jacket |
| Back | Large Decentra Fighter II emblem |
| Front | Smaller embroidered emblem |
| Material | Leather and armored fabric |
| Effects | Optional emissive trim |
| Complexity | Medium |
| Gameplay functionality | None |

The jacket and gauntlets should share the same visual language.

### DFII-003 — Fighter Aura

**Design:** A continuously powered-up fighter energy field.

Concept reference: retro arcade pixelated fire energy aura surrounding martial artist; gold orange blue fighting game electric energy aura particles 3d avatar; stylized low poly triangular energy particles spiraling around game character.

| Component | Specification |
|--------|--------|
| Primary effect | Rising energy surrounding the avatar |
| Secondary effect | Orbiting pixelated particles |
| Accent effect | Intermittent energy pulses |
| Animation | Seamless continuous loop |
| Geometry | Lightweight particle-like meshes |
| Complexity | Medium |
| Gameplay functionality | None |

**Proposed animation behavior:**

- Energy rises from the avatar's feet.
- Small pixelated particles spiral around the torso.
- The aura periodically expands and contracts.
- Occasional energy streaks travel upward.
- The sequence loops seamlessly.

Avoid obscuring the avatar's face, clothing or nearby players.

The initial version should use conventional wearable-compatible effects wherever possible, rather than requiring smart wearable functionality.

### DFII-004 — The Final Round Emote

**Design:** A complete arcade fighting sequence compressed into 10 seconds.

Concept reference: 3d martial arts game character arcade fighting ready stance.

**0–2 seconds — READY**

Avatar assumes a fighting stance with an energy charge.

Concept reference: 3d arcade fighting character rapid punch kick combo orange pixel impact effects.

**2–5 seconds — COMBO**

Rapid punches and a powerful kick with stylized impact effects.

Concept reference: 3d arcade fighting character rising uppercut glowing KO pixel letters.

**5–7 seconds — K.O.**

Dramatic finishing uppercut with explosive arcade lettering.

Concept reference: arcade fighting game avatar raised fist champion victory pose golden pixel particles.

**7–10 seconds — VICTORY**

Signature victory pose, energy dissipates and DFII branding appears.

Include original arcade-inspired sound effects if supported by the final emote implementation.

## 4. Development roadmap

The source conversation's interactive production checklist did not export as text. The checklist below is reconstructed from its stated development priority and production requirements; it is a proposed execution sequence, not a recovered schedule. No production dates or durations were supplied.

- [ ] Confirm the collection name, game-derived palette, visual branding, proposed probabilities, campaign duration and eligibility limits.
- [ ] Verify current Decentraland wearable/emote constraints, compatible categories, effects, animation/audio support, supply choices and publishing fees before production.
- [ ] Develop Genesis Fighter Gauntlets first: concept, geometry, textures, rigging and optimization.
- [ ] Develop Genesis Fighter Jacket second with matching materials and branding; check the combined look with the gauntlets.
- [ ] Develop Fighter Aura third as a non-interactive cosmetic, using lightweight wearable-compatible effects and a seamless loop.
- [ ] Develop The Final Round emote fourth: READY, COMBO, K.O. and VICTORY stages over 10 seconds; validate any props and original sound effects.
- [ ] Validate GLBs and optimized assets through Aeonic Forge; test the collection in Decentraland Creator Hub, including visibility, fit and combined wear.
- [ ] Prepare collection submission, confirm the publishing budget, submit for review and resolve approval feedback.
- [ ] Prepare the screenshot campaign, verification workflow, wallet/submission ledger and random reward selection using the agreed probabilities.
- [ ] Publish approved collectibles and distribute one random collectible to each verified eligible participant.
- [ ] Track delivery status and campaign analytics; document reusable production techniques for future collections.

Production priority: **Gauntlets → Jacket → Fighter Aura → The Final Round emote**. Decentra Fighter I smart wearable work is deferred and must not delay this collection.

## 5. Aeonic Forge integration

Use this collection as a practical test of the wearable development pipeline within Aeonic Forge.

| Development operation | Tool |
|--------|--------|
| Concept development | AI-assisted design |
| Geometry generation | Blender / Aeonic Forge |
| Geometry optimization | Aeonic Forge |
| Texture optimization | Aeonic Forge |
| Rigging | Blender |
| Animation development | Blender / Codex-assisted scripting |
| GLB validation | Aeonic Forge |
| Final testing | Decentraland Creator Hub |

Document reusable materials, animation techniques, effects and optimization procedures. These can accelerate future AeonSmash wearable collections.

## 6. Randomized reward system

Every verified participant receives one randomly selected collectible.

### Proposed reward distribution

| Collectible | Proposed probability | Expected rewards for N verified participants |
|---|---:|---:|
| Genesis Fighter Gauntlets | 40% | 0.40 × N |
| Genesis Fighter Jacket | 30% | 0.30 × N |
| Fighter Aura | 20% | 0.20 × N |
| The Final Round Emote | 10% | 0.10 × N |

Total expected rewards: **N**, one per verified participant. The original simulator's participant input was unavailable. These are expected proportions, not guaranteed results from independent random draws, and are not official Decentraland rarity tiers.

Participation requires a gameplay screenshot only: play, take a screenshot, share it on X, tag @AeonSmash and include #DecentraFighterII. No video, high score or competition is required.

Suggested campaign rules: one reward per verified player or wallet, no purchase required, no high-score requirement and no gameplay video requirement.

Maintain a distribution ledger containing submission links, wallet addresses, selected rewards and distribution status.

## 7. Promotional campaign

**Campaign slogan: PLAY. SNAP. SHARE. GET LOOT.**

### Draft announcement
🥊 **DECENTRA FIGHTER II — GENESIS FIGHTERS**

The fight has begun!

Play Decentra Fighter II and earn one of four exclusive Decentraland collectibles.

🎮 Play Decentra Fighter II.
📸 Take a gameplay screenshot.
📢 Share it on X and tag @AeonSmash.
🔥 Include #DecentraFighterII.

Every eligible participant will receive one randomly selected collectible:

• Genesis Fighter Gauntlets
• Genesis Fighter Jacket
• Fighter Aura
• The Final Round Emote

No high scores. No competitions. Just play, share and get rewarded.

Rewards will be distributed following collection approval.

**PLAY. SNAP. SHARE. GET LOOT.**

Are you ready for the next round?

## 8. Budget

Estimated publishing budget: **4 collectibles × $5 per item = $20.00**.

This assumes the $5 publishing fee remains available at submission. Development expenses and any additional distribution costs are excluded.

## 9. Campaign analytics

Track the following to determine whether this approach is worth repeating for future AeonSmash game releases.

| Metric | Purpose |
|--------|--------|
| Unique game players | Measure game exposure |
| Gameplay sessions | Measure engagement |
| Screenshot submissions | Measure campaign participation |
| Social media impressions | Measure marketing reach |
| Unique reward recipients | Measure collectible adoption |
| Returning players | Measure retention |
| Cost per acquired player | Measure promotional efficiency |
| Secondary marketplace activity | Measure collectible interest |

## 10. Future expansion — Decentra Fighter I

Keep this as a separate development project.

The longer-term vision is a **playable fighting-game smart wearable** that allows two wearable owners to challenge one another in Decentraland.

Potential functionality includes:

- Portable miniature fighting game.
- Single-player matches against AI.
- Two-player wearable-to-wearable combat.
- Fighter selection.
- Multiplayer synchronization.
- Exclusive skins for Genesis Fighters collectible holders.
- AIP-based ownership verification.
- Cross-game cosmetic unlocks.
- Future tournaments and collectible rewards.

None of these features should delay the current collection.

## 11. Project completion criteria

The Genesis Fighters project is complete when all four collectibles are approved, tested, published and available for distribution, the promotional campaign is operational, and participant rewards are being successfully delivered.

## 12. Decisions remaining

| Decision | Proposed default |
|--------|--------|
| Collection name | Genesis Fighters |
| Color palette | Derived from the existing game |
| Drop probabilities | 40 / 30 / 20 / 10 |
| Campaign duration | 30 days |
| Reward eligibility | One per verified participant |
| Fighter Aura type | Non-interactive cosmetic |
| Smart wearable functionality | Deferred to Decentra Fighter I |
| Future AIP integration | Planned, not required |

The probabilities, campaign duration and eligibility limits are proposed rather than finalized. The visual references are conceptual, and current Decentraland technical constraints still need verification before production.

**The guiding principle is to maximize promotional impact while minimizing development time.** This collection should promote Decentra Fighter II now while laying the groundwork for a much more ambitious wearable-based fighting game later.
