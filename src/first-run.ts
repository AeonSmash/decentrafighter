import type {PlayableFighter} from './playable-fighter'
/** Loading is excluded. Time starts when the welcome screen becomes interactive. */
export class ArrivalClock {
 private origin:number|null=null
 begin(now=Date.now()){if(this.origin===null)this.origin=now}
 seconds(now=Date.now()){return this.origin===null?0:Math.max(0,(now-this.origin)/1000)}
 reset(now=Date.now()){this.origin=now}
}

export function quickGuide(native=true,fighter:PlayableFighter='tendai'){
 const unique:Record<PlayableFighter,string[]>={
  tendai:['Space / S + Space: rising uppercut. 3: fireball. 4: burning palm.'],
  'ember-dwarf':['Standing Space: chain. S + Space: Pocket Furnace. 3: smoke. 4: Molotov.','Forward + 3: Cinder Ram. Back + 3: Backdraft fire breath.'],
  ontherise:['Standing Space: Twin Tempest. S + Space or 3: Double Trouble.','Forward + 3: Prism Rush. Back + 3 or 4: Hypnosis.'],
  'chrono-t':['Standing Space: Chrono Cascade. S + Space or 4: Meteor. 3: Wonder Wall.','Forward + 3: Warp behind the enemy and kick. Back + 3: Time Stop.'],
  'empress-trash':['Standing Space or 4: Black Heart. S + Space or 3: Raccoon Royalty.','Forward + 3: Rainbow Riot. Back + 3: Glitch Queen; release 3, then tap 3 on its counter cue. Shift: Royal Disposal.'],
 }
 return ['Beat both riggers, then the Midnight Marionette.',
  'A / D: move. W: jump. S: crouch. Hold away to guard; S + away guards low.',
  '1: light punch. 2: heavy punch. E: light kick. F: heavy kick.',
  'In the air: tap Space for a flying side kick. Back + Space: roundhouse.',
  'Forward + Space: grab close. RELEASE direction, then A throws left / D throws right.',
  'Forward means toward the enemy; back means away. These swap when you change sides.',
  ...unique[fighter],
  'Release between taps. Active partner/air combo timing cues take priority over the ordinary air kick.',
  'Shift at BREAK FREE: escape. '+(native?'Esc frees the mouse for PAUSE. ':'')+'PAUSE stops combat; the five-minute run clock continues.',
  'After the boss falls: tap Space at BREAK THE STRINGS for your finishing move.']
}
