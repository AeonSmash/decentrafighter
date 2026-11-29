import contacts from '../../data/empress-normal-contacts.json'
import airContacts from '../../data/empress-air-contacts.json'
/** Authored ground normals. Pose five owns contact; all ten exposures play at 60 Hz. */
export const EMPRESS_NORMALS={
 lp:{clip:'jab',label:'Royal jab',ticks:[1,1,2,1,3,2,2,2,2,3],height:'mid'},
 hp:{clip:'cross',label:'Crown cross',ticks:[2,2,3,2,4,3,3,3,3,4],height:'mid'},
 lk:{clip:'front-kick',label:'Front snap kick',ticks:[2,2,2,1,3,2,2,3,3,3],height:'mid'},
 hk:{clip:'roundhouse',label:'Turning high kick',ticks:[3,3,3,3,4,3,3,4,4,4],height:'mid'},
 'low-lp':{clip:'crouch-jab',label:'Crouching body jab',ticks:[1,1,2,1,3,2,2,2,2,3],height:'mid'},
 'low-hp':{clip:'crouch-cross',label:'Crouching body cross',ticks:[2,2,2,2,4,3,3,3,4,4],height:'mid'},
 'low-lk':{clip:'crouch-kick',label:'Crouching shin kick',ticks:[1,2,2,1,3,2,2,3,3,3],height:'low'},
 'low-hk':{clip:'crouch-heel',label:'Low heel drive',ticks:[3,3,3,2,4,3,4,4,4,4],height:'low'}
} as const
export type EmpressNormal=keyof typeof EMPRESS_NORMALS
export const EMPRESS_AIR_NORMALS={
 'air-lp':{clip:'air-jab',label:'Black Heart air jab',ticks:[1,1,2,1,3,2,2,2,2,3],height:'overhead'},
 'air-hp':{clip:'air-cross',label:'Crown descending cross',ticks:[2,2,2,2,4,2,2,2,2,3],height:'overhead'},
 'air-lk':{clip:'air-kick',label:'Royal airborne snap',ticks:[1,2,2,1,3,2,2,2,2,3],height:'overhead'},
 'air-hk':{clip:'air-heel',label:'Royal heel drop',ticks:[2,2,2,2,4,2,2,2,2,3],height:'overhead'}
} as const
export type EmpressAirNormal=keyof typeof EMPRESS_AIR_NORMALS
export function empressAirNormal(move?:string){
 if(!move||!Object.hasOwn(EMPRESS_AIR_NORMALS,move))return undefined
 const n=EMPRESS_AIR_NORMALS[move as EmpressAirNormal],c=airContacts[n.clip]
 return {...n,x:c.point[0],y:c.point[1],r:c.radius}
}
export function empressAttack(move?:string){return empressNormal(move)??empressAirNormal(move)}
export function empressNormal(move?:string){
 if(!move||!Object.hasOwn(EMPRESS_NORMALS,move))return undefined
 const n=EMPRESS_NORMALS[move as EmpressNormal],c=contacts[n.clip]
 return {...n,x:c.point[0],y:c.point[1],r:c.radius}
}
export function empressNormalFrame(ticks:readonly number[],frame:number){
 let t=Math.max(0,frame)
 for(const [i,n] of ticks.entries()){if(t<n)return i;t-=n}
 return 9
}
