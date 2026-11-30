import {quickGuide} from './first-run'
import {FighterArt,art} from './art'
import {DwarfFighterArt,dwarfArt} from './dwarf-fighter-art'
import type {PilotFighter} from '../vendor/ruwa/src/combat/runtime'
export type PlayableFighter='tendai'|'ember-dwarf'|'ontherise'|'chrono-t'|'empress-trash'
export const fighterName=(fighter:PlayableFighter)=>fighter==='empress-trash'?'EMPRESS TRASH':fighter==='chrono-t'?'CHRONO T':fighter==='ontherise'?'ONTHERISE':fighter==='ember-dwarf'?'EMBER DWARF':'TENDAI'
export function configurePlayable(f:PilotFighter,character:PlayableFighter,contextual=true){
 f.universalSpace=contextual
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
export const playerSheet=(f:PilotFighter,sheet:string)=>sheet==='dwarf-air.png'||sheet==='dwarf-roundhouse.png'?`shared-kicks-v1/${sheet}`:f.character==='ember-dwarf'?`ember-dwarf-v1/${sheet}`:sheet
export class PlayableArt {
 private tendai=new FighterArt();private dwarf=new DwarfFighterArt()
 sample(f:PilotFighter,tick:number,frozen=false){return f.character==='ember-dwarf'?this.dwarf.sample(f,tick,frozen):this.tendai.sample(f,tick,frozen)}
}
export function dwarfGuide(native=true){return quickGuide(native,'ember-dwarf')}
