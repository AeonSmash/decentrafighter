import {dwarfCell} from './dwarf-fighter-art'
import type {PilotFighter} from '../vendor/ruwa/src/combat/runtime'
import {grapplePose} from './grapple-art'
import {unifiedPairedPose} from './tendai-unified-selection'
export interface SpritePart {x:number;y:number;w:number;h:number;depth:number}
const whole:SpritePart[]=[{x:0,y:0,w:192,h:192,depth:0}]
/** Cut geometry/UVs, not artwork. The far restraint arm passes behind the
 * captive; the torso and near striking fist keep their original foreground. */
export function grappleLayers(f:PilotFighter):SpritePart[]{
 if(f.character==='ember-dwarf'&&(f.clinchMotion?.role==='holder'&&f.clinchMotion.frame<144||f.throwMotion&&!f.attack?.confirmed&&f.throwMotion.frame<25)){
  const g=dwarfCell(f).grip,x=Math.max(0,Math.min(176,96+g.x-8)),y=Math.max(0,Math.min(174,168-g.y-9))
  return [{x:0,y:0,w:192,h:y,depth:2},{x:0,y,w:x,h:18,depth:2},{x:x+16,y,w:176-x,h:18,depth:2},{x:0,y:y+18,w:192,h:174-y,depth:2},{x,y,w:16,h:18,depth:0}]
 }
 if(f.artRevision==='unified-v1'&&f.clinchMotion?.role==='holder'&&f.clinchMotion.frame<138){
  const pose=unifiedPairedPose(f)!.frame,cut=pose===4||pose===6?137:110
  return [{x:0,y:0,w:192,h:64,depth:0},
   {x:0,y:64,w:110,h:13,depth:0},{x:110,y:64,w:82,h:13,depth:2},
   {x:0,y:77,w:cut,h:13,depth:0},{x:cut,y:77,w:192-cut,h:13,depth:2},
   {x:0,y:90,w:192,h:102,depth:0}]
 }
 const pose=grapplePose(f)
 if(f.grappleStyle!=='tendai'||f.clinchMotion?.role!=='holder'||f.clinchMotion.frame>=138||pose===null||pose>3)return whole
 // Packed-cell boundaries follow the far shoulder/forearm. A higher cut for
 // the rising punch preserves the near fist in front of the receiver.
 const cuts=pose===3?[130,136]:[122,112]
 return [{x:0,y:0,w:192,h:68,depth:0},
  {x:0,y:68,w:cuts[0],h:18,depth:0},{x:cuts[0],y:68,w:192-cuts[0],h:18,depth:2},
  {x:0,y:86,w:cuts[1],h:18,depth:0},{x:cuts[1],y:86,w:192-cuts[1],h:18,depth:2},
  {x:0,y:104,w:192,h:88,depth:0}]
}
