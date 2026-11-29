import type {PilotFighter} from '../vendor/ruwa/src/combat/runtime'
import {prismRushFrame} from '../vendor/ruwa/src/combat/prism-rush'
import type {PartnerPose} from './ontherise-partner'
export {default as rushArt} from './art/ontherise-rush.json'
/** One physical companion: hop over the shoulder, strike, arc home. No homing. */
export function rushPartner(f:PilotFighter):PartnerPose|undefined{
 const a=f.attack;if(a?.move!=='prism-rush'||a.frame<14)return
 if(a.frame>=74)return {x:f.x-a.facing*9,y:f.y+103,frame:0,front:false,mounted:true,facing:-a.facing as 1|-1}
 const keys=[[14,-9,103],[22,-5,139],[30,20,145],[38,30,104],[42,30,92],[46,30,92],[54,20,115],[64,0,140],[74,-9,103]]
 let x=-9,y=103
 for(let i=1;i<keys.length;i++){if(a.frame<=keys[i][0]){const p=keys[i-1],q=keys[i],t=(a.frame-p[0])/(q[0]-p[0]),u=t*t*(3-2*t);x=p[1]+(q[1]-p[1])*u;y=p[2]+(q[2]-p[2])*u;break}}
 // The final two source poses already turn left; retain canonical sprite facing.
 return {x:f.x+a.facing*x,y:f.y+y,frame:0,rushPose:prismRushFrame(a.frame),front:a.frame>=38&&a.frame<58,mounted:false,facing:a.facing}
}
