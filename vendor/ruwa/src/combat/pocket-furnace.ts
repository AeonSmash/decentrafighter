import type {PilotState,PilotFighter,PilotEvent} from './runtime'

export const FURNACE_COOLDOWN=300
export const FURNACE_KICK=44
export const FURNACE_END=86
export interface FurnacePair {attacker:number;target:number;frame:number;facing:1|-1;ax:number;bx:number;floor:number;released:boolean;actionId?:number;chainHits?:number}
export interface FurnaceMotion {role:'attacker'|'target';frame:number;facing:1|-1}
type Emit=(s:PilotState,e:Omit<PilotEvent,'id'|'frame'>)=>void
// Different costume sockets: rigger waistcoat, counterweight harness, master bodice.
export const FURNACE_SOCKETS={
 'curtain-rigger':{x:5,y:59},'counterweight-rigger':{x:3,y:55},'midnight-marionette':{x:7,y:64},tendai:{x:5,y:59},'ember-dwarf':{x:6,y:54}
} as const
export function furnaceSocket(f:PilotFighter){return FURNACE_SOCKETS[f.grappleStyle==='chrono-t'||f.grappleStyle==='ontherise'?'tendai':f.grappleStyle??'tendai']}
export function beginFurnace(s:PilotState,a:PilotFighter,b:PilotFighter,emit:Emit){
 if(s.furnace||s.grab||s.descent||a.stun||a.knockdown||a.hp<=0||b.grabbedBy!==null||b.y>(b.floorY??0)+1)return false
 const facing=a.attack!.facing
 s.furnace={attacker:a.id,target:b.id,frame:24,facing,ax:a.x,bx:b.x,floor:a.floorY??0,released:false,actionId:a.attack!.actionId}
 if(a.dwarfChain?.target===b.id){s.furnace.chainHits=a.dwarfChain.hits+1;delete a.dwarfChain}
 for(const f of [a,b]){f.vx=0;f.vy=0;f.buffer=null;f.specialBuffer=null;f.jumpBuffer=0;f.motion=[];f.guarding=false;f.crouching=false;delete f.recoil;delete f.reaction;delete f.clinchMotion;delete f.caughtMotion;delete f.throwMotion}
 b.attack=null;b.grabbedBy=a.id;b.stun=0;b.blockStun=0
 a.furnaceMotion={role:'attacker',frame:24,facing};b.furnaceMotion={role:'target',frame:24,facing:-facing as 1|-1}
 s.hitStop=Math.max(s.hitStop,4)
 emit(s,{kind:'grab',actor:a.id,target:b.id,move:'dwarf-furnace',actionId:s.furnace.actionId,x:b.x,y:b.y+furnaceSocket(b).y})
 return true
}
export function clearFurnace(s:PilotState){
 const p=s.furnace;if(!p)return
 for(const f of s.fighters){
  if(f.grabbedBy===p.attacker&&f.id===p.target)f.grabbedBy=null
  if(f.furnaceMotion){delete f.furnaceMotion;f.buffer=null;f.specialBuffer=null;f.jumpBuffer=0}
 }
 delete s.furnace
}
export function updateFurnace(s:PilotState,emit:Emit){
 const p=s.furnace;if(!p||s.hitStop)return
 const a=s.fighters.find(f=>f.id===p.attacker),b=s.fighters.find(f=>f.id===p.target)
 if(!a||!b||a.inactive||b.inactive||a.hp<=0||a.stun||a.knockdown||a.attack?.move!=='dwarf-furnace'||a.plane!==b.plane||!p.released&&b.hp<=0){clearFurnace(s);return}
 p.frame++;a.attack.frame=p.frame
 a.furnaceMotion={role:'attacker',frame:p.frame,facing:p.facing}
 // Crouch -> chamber -> planted front kick -> tuck -> open -> soft landing.
 // Only the holder follows this authored arc. The victim has independent physics after contact.
 const t=p.frame,air=Math.max(0,Math.min(1,(t-36)/40))
 a.y=p.floor+Math.sin(air*Math.PI)*40
 a.x=Math.max(20,Math.min((s.width??960)-20,p.ax-p.facing*Math.max(0,(t-48)/30)*34))
 a.vx=0;a.vy=0
 if(!p.released){
  b.x=p.bx;b.y=p.floor;b.facing=-p.facing as 1|-1
  b.furnaceMotion={role:'target',frame:t,facing:b.facing}
 }
 if(t===FURNACE_KICK){
  p.released=true;b.grabbedBy=null;delete b.furnaceMotion
  const damage=p.chainHits?Math.ceil(28*Math.max(.6,1-(p.chainHits-1)*.08)):28;b.hp=Math.max(0,b.hp-damage);b.hitsTaken=p.chainHits??b.hitsTaken+1;b.lastAttacker=a.id;a.combo=b.hitsTaken
  b.y=p.floor+.01;b.vy=b.hp===0?590:490;b.vx=p.facing*170;b.stun=42;b.knockdown=42;b.invulnerable=54
  b.reaction={kind:'knockdown',age:0,duration:42,heavy:true,groundAge:-1,facing:b.facing}
  s.hitStop=12
  emit(s,{kind:'hit',actor:a.id,target:b.id,move:'dwarf-furnace',actionId:p.actionId,x:b.x,y:p.floor+furnaceSocket(b).y,damage,combo:a.combo,direction:p.facing,...(p.chainHits?{chain:true}:{})})
  b.impact={id:s.eventSerial,age:0,zone:'launch',facing:b.facing}
  emit(s,{kind:'knockdown',actor:a.id,target:b.id,move:'dwarf-furnace',x:b.x,y:b.y})
 }
 if(t===76){a.y=p.floor;emit(s,{kind:'land',actor:a.id,move:'dwarf-furnace',x:a.x,y:a.y})}
 if(t>=FURNACE_END){a.attack=null;a.y=p.floor;a.facing=b.x>=a.x?1:-1;a.landing=6;a.landingDuration=6;clearFurnace(s)}
}
