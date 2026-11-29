import {FighterArt,art} from './art'
import {DwarfFighterArt,dwarfArt} from './dwarf-fighter-art'
import type {PilotFighter} from '../vendor/ruwa/src/combat/runtime'
export type PlayableFighter='tendai'|'ember-dwarf'|'ontherise'|'chrono-t'|'empress-trash'
export const fighterName=(fighter:PlayableFighter)=>fighter==='empress-trash'?'EMPRESS TRASH':fighter==='chrono-t'?'CHRONO T':fighter==='ontherise'?'ONTHERISE':fighter==='ember-dwarf'?'EMBER DWARF':'TENDAI'
export function configurePlayable(f:PilotFighter,character:PlayableFighter,contextual=true){
 f.character=character==='empress-trash'||character==='ontherise'||character==='chrono-t'?'tendai':character;f.grappleStyle=character==='empress-trash'?undefined:character;f.contextualControls=character==='empress-trash'?false:contextual
 delete f.partnerStyle;delete f.partnerCombo;delete f.chronoStyle;delete f.empressStyle
 if(character==='empress-trash')f.empressStyle=true
 if(character==='chrono-t')f.chronoStyle=true
 if(character==='ontherise'){f.partnerStyle='ganana';f.partnerCombo=true}
 if(character==='tendai'){f.artProfile='adult-tendai-v1';f.artRevision='unified-v1'}
 else {delete f.artProfile;delete f.artRevision}
}
export function playerCell(f:PilotFighter,clip:string,index:number){
 if(f.character==='ember-dwarf')return dwarfArt.animations[clip as keyof typeof dwarfArt.animations].frames[index]
 return art.animations[clip as keyof typeof art.animations].frames[index]
}
export const playerSheet=(f:PilotFighter,sheet:string)=>f.character==='ember-dwarf'?`ember-dwarf-v1/${sheet}`:sheet
export class PlayableArt {
 private tendai=new FighterArt();private dwarf=new DwarfFighterArt()
 sample(f:PilotFighter,tick:number,frozen=false){return f.character==='ember-dwarf'?this.dwarf.sample(f,tick,frozen):this.tendai.sample(f,tick,frozen)}
}
export function dwarfGuide(native=true){return [
 'A/D or arrows: move · S/down: crouch · W/up: jump',
 '1: jab · 2: body hook · E: low kick · F: heavy kick',
 'Hold away to guard. Down + away guards low.',
 '3: cigar smoke — close stun; duck or guard counters it.',
 '4: Molotov — cigar-light, arc, fire knockdown.',
 'S + Space: Pocket Furnace — plant, jump-kick, backflip. 5s recharge.',
 'Standing Space: chain starter. Mix attacks; hit 6 launches. Tap Space to chase, then tap punches up to 12.',
 'Forward + Space: Cinder Ram · Back + Space: Backdraft fire breath.',
 'Chain opener: 7s recharge. Ram: 3.5s. Breath: 4.5s. Hold away to block; jump or duck the breath.',
 'Shift: Caskbreaker grab. A short walk into close range also grabs.',
 'While holding: release, then tap Space to toss behind you. Watch the CASKBREAKER cue.',
 'Skybreaker: two descending punches → grab/front-flip slam → ground punches. Tap Shift at BREAK FREE to escape.'
 ]}
