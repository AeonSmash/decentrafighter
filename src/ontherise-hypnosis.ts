import type {PilotFighter} from '../vendor/ruwa/src/combat/runtime'
import {hypnosisFrame} from '../vendor/ruwa/src/combat/hypnosis'
import type {PartnerPose} from './ontherise-partner'
export {default as hypnosisArt} from './art/ontherise-hypnosis.json'
/** Ganana rises above the upper back without covering OTR's face, then docks. */
export function hypnosisPartner(f:PilotFighter):PartnerPose|undefined{
 const a=f.attack;if(a?.move!=='hypnosis'||a.frame<6)return
 if(a.frame>=54)return {x:f.x-a.facing*9,y:f.y+103,frame:0,front:false,mounted:true,facing:-a.facing as 1|-1}
 const t=a.frame,u=Math.min(1,(t-6)/12,(54-t)/12),lift=u*u*(3-2*u)
 return {x:f.x+a.facing*(-9-8*lift),y:f.y+103+45*lift,frame:0,hypnosisPose:hypnosisFrame(t),front:false,mounted:false,facing:a.facing}
}
