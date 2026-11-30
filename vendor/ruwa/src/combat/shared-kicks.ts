import contacts from '../../data/shared-kick-contacts.json'
import type {PilotFighter,MoveId} from './runtime'
export const AIR_KICK_TICKS=[3,3,3,3,3,3,3,3,4,4] as const
export function sharedKickName(f:PilotFighter,move:MoveId|undefined){
 if(!f.universalSpace)return
 if(f.character==='ember-dwarf')return move==='hk'?'dwarf-roundhouse':move==='air-hk'?'dwarf-air':undefined
 if(f.partnerStyle&&move==='air-hk')return 'ontherise-air'
 if(f.empressStyle&&move==='air-lk'&&f.attack?.spaceKick)return 'empress-air'
}
export function sharedKickContact(f:PilotFighter,move:MoveId){const name=sharedKickName(f,move);return name?contacts[name]:undefined}
export function airKickPose(tick:number){let t=Math.max(0,tick);for(let i=0;i<10;i++){if(t<AIR_KICK_TICKS[i])return i;t-=AIR_KICK_TICKS[i]}return 9}
