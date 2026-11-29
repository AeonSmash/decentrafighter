import data from '../../data/tendai-unified-contacts-v1.json'
import type {PilotFighter} from './runtime'
/** Atlas-space surfaces. No time, travel, damage or input decisions live here. */
export function unifiedContact(f:PilotFighter,strike?:number){
 if(f.artRevision!=='unified-v1'||f.character!=='tendai'||!f.attack)return null
 const m=f.attack.move
 const b=m.startsWith('uppercut')?(strike===undefined?undefined:data.uppercutPixels[strike]):data.normalPixels[m as keyof typeof data.normalPixels]
 if(!b)return null
 return {near:b[0]-98,far:b[2]-94,bottom:166-b[3],top:170-b[1],x:(b[0]+b[2])/2-96,y:168-(b[1]+b[3])/2}
}
export {data as unifiedTendaiContacts}
