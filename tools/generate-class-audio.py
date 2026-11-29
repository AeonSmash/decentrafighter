"""Bounded class auditions. Preserves selected voices and existing runtime audio."""
import importlib.util
from pathlib import Path
R=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('arcade',R/'tools/generate-arcade-personalities.py')
arcade=importlib.util.module_from_spec(spec);spec.loader.exec_module(arcade)
arcade.O=R/'assets/audio/class-personalities-v1'
arcade.VOICES={
 'rie':{
  'description':'An original adult female martial artist and practical mechanic, about 27. Rich grounded contralto with a clear natural female identity, muscular breath support and a little warm rasp. Competitive, direct, spirited and wry. Compact explosive martial arts efforts, clearly different light efforts and forceful heavy releases. Strong 1990s arcade fighting performance with clear English. Dry close studio voice, no music, no effects, no imitation of a named actor or character.',
  'text':"[confident] My turn. Keep your guard up. [shouting] HUT! HAH! HEY! [determined] Thunderclap! [shouting] DOWN! [grunts] Ngh! [confident] Still here. [laughs] Now that was a fight!"},
 'blessing':{
  'description':'An original adult male wind martial artist, about 27. Clear gentle mid tenor, relaxed centered breathing, quiet confidence and quick precise articulation. Smooth lyrical speaking voice transforms into short dry focused explosive attack exhalations. Agile and composed rather than aggressive. English language, energetic 1990s arcade fighter performance. Natural dry studio recording with no music, effects or imitation of an existing character.',
  'text':"[calm] Breathe. Watch your balance. [shouting] HUT! HEY! HAH! [determined] Turn! Crescent! [grunts] Ngh! [confident] Not this time. [calm] Find your feet. We go again."},
 'elias':{
  'description':'An original adult male acrobatic kick fighter, about 27. Bright ringing upper baritone with a slightly rough athletic edge. Playful self-assurance, rhythmic clipped consonants, fearless springy energy. Fast short kick efforts and a longer forceful finishing shout. Clear English, heightened 1990s arcade performance. Natural human dry close studio recording, no music or sound effects and no imitation of a known voice.',
  'text':"[playful] Try to keep up! [shouting] HUT! HAH! HEY! [determined] Dragon kick! [shouting] DOWN! [grunts] Ngh! [confident] Back on my feet. [playful] Your turn. Let's go again!"}
}
arcade.EFFECTS={
 'wind-snap':('One tight martial arts open-palm air cut: tactile linen snap and a compact spiral gust. Very fast physical attack, hollow airy release under half a second. Clearly articulated and powerful without a bass explosion.',.65),
 'thunder-clap':('One forceful martial arts thunderclap: explosive flat hand slap with dense padded body weight and a short dry wooden-floor resonance. Athletic physical hit first, a restrained low thunder tail second. No long thunderstorm.',.65),
 'tidal-heel':('One sharp martial arts heel-kick impact: taut leather shoe crack over a deep compact padded thock, ending in a tiny tonal rush like water through a narrow channel. Strong distinct fast transient, no splash ambience.',.65),
 'rigger-string':('One tense theatre-puppet cord abruptly plucked and snapped taut: compact high-mid twang, dry silk whip, tiny hollow wooden joint click. Playful agile lethal precision, one closely grouped event.',.55),
 'counterweight-lock':('One heavy brass puppet mechanism locking on a martial arts blow: dense muted brass clack over a solid padded thump, tiny low chain rattle that dies immediately. Heavy physical mass, no long metal ring.',.65),
 'marionette-thread':('One elegant sinister theatrical puppet strike: razor thin silk whip, crisp intact porcelain tick and a brief descending tightly damped string resonance. Sophisticated precise physical attack with a short eerie tail. No shattering.',.7)
}
if __name__=='__main__':arcade.main()
