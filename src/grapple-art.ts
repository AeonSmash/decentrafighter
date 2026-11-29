import {dwarfCell} from './dwarf-fighter-art'
import manifest from './art/grapple-strikes.json'
import pairedReceivers from './art/paired-throws.json'
import unified from './art/tendai-unified.json'
import {unifiedPairedPose} from './tendai-unified-selection'
import {CLINCH_HITS} from '../vendor/ruwa/src/combat/clinch'
import {grappleContact} from './grapple-presentation'
import type {PilotFighter} from '../vendor/ruwa/src/combat/runtime'
export const grappleArt=manifest.characters
export function grapplePose(f:PilotFighter):number|null{
 const m=f.clinchMotion
 if(!m)return null
 const t=m.frame
 if(t>=144)return m.role==='holder'&&t<152?4:7
 const contact=grappleContact(t)
 if(m.role==='target'){
  // Each receipt restarts the full recoil, including the repeated head strike.
  if(contact&&contact.age<8)return contact.index===0?5:6
  if(contact&&contact.age<14)return 7
  return 0
 }
 if(t>=138)return 4
 // No contact pose before damage: load, snap, shared hold, retract, restraint.
 if(contact&&contact.age<4)return contact.index===0?2:3
 if(contact&&contact.age<10)return 1
 const next=CLINCH_HITS.find(hit=>hit>t)
 return next!==undefined&&next-t<=12?1:0
}
export function grappleFrame(f:PilotFighter){
 if(f.chronoStyle||f.grappleStyle==='ontherise')return null
 if(f.character==='ember-dwarf')return f.clinchMotion?dwarfCell(f):null
 if(f.clinchMotion?.style==='ember-dwarf'&&f.clinchMotion.role==='target'&&f.clinchMotion.frame<144&&f.grappleStyle&&f.grappleStyle!=='chrono-t'&&f.grappleStyle!=='ember-dwarf')return pairedReceivers.characters[f.grappleStyle].frames[9]
 if(f.artRevision==='unified-v1'&&f.clinchMotion){const p=unifiedPairedPose(f)!;return unified.animations[p.clip as keyof typeof unified.animations].frames[p.frame]}
 const pose=grapplePose(f)
 return pose===null||!f.grappleStyle?null:grappleArt[f.grappleStyle as keyof typeof grappleArt].frames[pose]
}
