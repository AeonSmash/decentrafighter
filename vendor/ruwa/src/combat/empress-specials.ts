import contacts from '../../data/empress-special-contacts.json'
import {empressNormalFrame} from './empress-kit'
export type EmpressSpecial='rainbow-riot'|'glitch-queen'
export const EMPRESS_SPECIALS={
 'rainbow-riot':{ticks:[3,3,4,4,4,3,3,3,3,4],startup:14,active:4,recovery:16,cooldown:180,damage:16},
 'glitch-queen':{ticks:[3,3,4,18,4,3,3,3,3,4],startup:28,active:4,recovery:16,cooldown:210,damage:20},
} as const
export function isEmpressSpecial(move:string):move is EmpressSpecial{return move==='rainbow-riot'||move==='glitch-queen'}
export function empressSpecialContact(move:EmpressSpecial){const c=contacts[move];return {x:c.point[0],y:c.point[1],r:c.radius}}
export function empressSpecialPose(move:EmpressSpecial,frame:number){return empressNormalFrame(EMPRESS_SPECIALS[move].ticks,frame)}
export function glitchWindow(frame:number){return frame>=10&&frame<24}
