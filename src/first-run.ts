import {empressGuide} from './empress-live'
import {chronoGuide} from './chrono-live'
import {dwarfGuide,type PlayableFighter} from './playable-fighter'
import {riseGuide} from './ontherise-live'
/** Shared welcome copy; all fighters and editions share Tendai’s physical key bindings. */
export function quickGuide(native=true,fighter:PlayableFighter='tendai'){
 if(fighter==='empress-trash')return ['Beat both riggers to reveal the Midnight Marionette.',...empressGuide(native)]
 if(fighter==='chrono-t')return ['Beat both riggers to reveal the Midnight Marionette.',...chronoGuide(native)]
 if(fighter==='ontherise')return ['Beat both riggers to reveal the Midnight Marionette.',...riseGuide(native)]
 if(fighter==='ember-dwarf')return ['Beat both riggers to reveal the Midnight Marionette.',...dwarfGuide(native),'After the boss falls: tap Space to break the strings.']
 return [
  'Beat both riggers to reveal the Midnight Marionette. Defeat the master to free the theatre.',
  'A/D: move. S: crouch. W/Up: jump. Hold away to guard; S + away guards low.',
  '1: light punch. 2: heavy punch. E: light kick. F: heavy kick.',
  'S + Space: uppercut. Forward + Space or 4: palm. Back + Space or 3: fireball.',
  'After an uppercut launches: release S and Space, then tap Space at the gold cue for 3 aerial hits, a ground punch and jump-off.',
  'S + E: low kick. Combo: tap 1, then 1, then 2 as each punch hits.',
  'Walk into close range to grab. Release A/D, then A/D throws. S + punch: body; W + punch: head. Shift breaks free at the cue.',
  'Land hits, guard and punish to earn Hype. At 100, your next 3 specials power up automatically.',
  'After the boss falls: release, then tap Space at BREAK THE STRINGS for your finisher.',
 ]
}
/** Loading is excluded. Time starts when the welcome screen becomes interactive. */
export class ArrivalClock {
 private origin:number|null=null
 begin(now=Date.now()){if(this.origin===null)this.origin=now}
 seconds(now=Date.now()){return this.origin===null?0:Math.max(0,(now-this.origin)/1000)}
 reset(now=Date.now()){this.origin=now}
}
