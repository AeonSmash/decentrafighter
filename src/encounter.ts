import {createCombat,stepCombat,clearPilotInputs,NO_INPUT,MOVES,moveFor,attackRecovery, type CombatState,type PilotInput,type PilotFighter} from '../vendor/ruwa/src/combat/runtime'

export const ROSTER=['tendai','blessing','rie','elias'] as const
export const HERO=0, BOSS=1, PUPPET=2
export type Outcome='playing'|'victory'|'defeat'
export interface Director {stage:'approach'|'guard'|'riposte'|'tell'|'release'|'recover'|'stagger'; ticks:number; turn:number; aim:1|-1}
export type PracticeGuard='idle'|'high'|'low'
export interface Encounter {
  combat:CombatState; outcome:Outcome; elapsed:number; paused:boolean; practice:boolean;
  practiceGuard:PracticeGuard; punishes:number;
  boss:Director; puppet:Director; launch:null|{ticks:number;vx:number;vy:number;hit:boolean};
  puppetReturn:number; lastEvent:number; counterHits:number; bestCombo:number; message:string; messageTicks:number
}
export function createEncounter(practice=false):Encounter {
  const encounter:Encounter={combat:createCombat([
    {id:HERO,character:'tendai',team:0,x:270,hp:140},
    {id:BOSS,character:'tendai',presentation:'training',team:1,x:660,hp:240},
    {id:PUPPET,character:'tendai',presentation:'training',team:1,x:490,hp:46},
  ],{width:960,comboSlowdown:0,inputBufferTicks:3}),outcome:'playing',elapsed:0,paused:false,practice,practiceGuard:'idle',punishes:0,
  boss:{stage:'approach',ticks:55,turn:0,aim:-1},puppet:{stage:'approach',ticks:110,turn:0,aim:-1},
  launch:null,puppetReturn:0,lastEvent:0,counterHits:0,bestCombo:0,message:'Space your attacks. Guard away, then punish his recovery.',messageTicks:240}
  encounter.combat.fighters.find(f=>f.id===HERO)!.artProfile='adult-tendai-v1'
  encounter.combat.fighters.find(f=>f.id===HERO)!.artRevision='unified-v1'
  return encounter
}
export const actor=(e:Encounter,id:number)=>e.combat.fighters.find(f=>f.id===id)!
function able(f:PilotFighter){return f.hp>0&&!f.inactive&&!f.stun&&!f.knockdown&&!f.blockStun&&f.grabbedBy===null}
function direct(e:Encounter,id:number,d:Director):PilotInput {
  const f=actor(e,id), hero=actor(e,HERO), big=id===BOSS
  const delta=hero.x-f.x,distance=Math.abs(delta),toward=delta>=0?1:-1
  f.stationaryGuard=true
  if(e.practice)return big&&e.practiceGuard!=='idle'?{...NO_INPUT,x:-toward,down:e.practiceGuard==='low'}:{...NO_INPUT}
  // Guard height and side are committed before the player's next input. No input reading.
  const guard={...NO_INPUT,x:-d.aim,down:d.turn%3===1}
  if(f.blockStun)return guard
  if(!able(f)||f.attack)return {...NO_INPUT}
  if(d.ticks>0){d.ticks--;return d.stage==='guard'?guard:{...NO_INPUT}}
  if(d.stage==='stagger'||d.stage==='recover'){d.stage='approach';return {...NO_INPUT}}
  const other=big?e.puppet:e.boss
  const occupied=other.stage==='tell'||other.stage==='release'||other.stage==='riposte'
  if(d.stage==='riposte'){
    if(occupied){d.stage='guard';d.ticks=18;return guard}
    d.stage='release';d.ticks=0
    return {...NO_INPUT,lp:true}
  }
  if(d.stage==='guard'){
    if(occupied){d.ticks=12;return guard}
    d.stage='tell';d.ticks=big?18:14;d.aim=toward;d.turn++
    return {...NO_INPUT}
  }
  if(d.stage==='tell'){
    d.stage='release';d.ticks=0
    // Normal command input drives all collision, block, hitstop and recovery.
    // Telegraph locks the side; no invisible attack follows a player crossing behind.
    f.facing=d.aim
    if(toward!==d.aim){d.stage='recover';d.ticks=12;return {...NO_INPUT}}
    return {...NO_INPUT,hk:big&&d.turn%2===0,hp:big&&d.turn%2!==0,lk:!big,down:!big&&d.turn%2===0}
  }
  // The core already owns attack recovery; don't add another second of idle time.
  if(d.stage==='release'){d.stage='recover';d.ticks=6;return {...NO_INPUT}}
  f.stationaryGuard=false
  if(distance>(big?94:70))return {...NO_INPUT,x:toward*(big?.6:.72)}
  d.stage='guard';d.ticks=big?30:22;d.aim=toward;f.stationaryGuard=true
  return {...NO_INPUT,x:-toward,down:d.turn%3===1}
}
function announce(e:Encounter,text:string,ticks=100){e.message=text;e.messageTicks=ticks}
export function pauseEncounter(e:Encounter,paused:boolean){e.paused=paused;clearPilotInputs(e.combat)}
export function stepEncounter(e:Encounter,input:PilotInput){
  if(e.paused||e.outcome!=='playing')return
  e.elapsed++
  const s=e.combat, frozen=s.hitStop>0, boss=actor(e,BOSS),puppet=actor(e,PUPPET),hero=actor(e,HERO)
  // Ruwa retains a stable focus for a crowd. A duel should reacquire the nearest
  // threat between actions, then retain the actual confirmed target through a combo.
  if(!hero.attack&&!hero.combo&&!hero.stun){
    hero.focusId=s.fighters.filter(f=>f.team!==hero.team&&f.hp>0&&!f.inactive).sort((a,b)=>Math.abs(a.x-hero.x)-Math.abs(b.x-hero.x)||a.id-b.id)[0]?.id??null
  }
  const bossInput=frozen?NO_INPUT:direct(e,BOSS,e.boss)
  const puppetInput=frozen||e.launch||e.puppetReturn?NO_INPUT:direct(e,PUPPET,e.puppet)
  const recovering=new Set(s.fighters.filter(f=>{
    if(!f.attack)return false
    const next=f.attack.frame+1,m=moveFor(f,f.attack.move),endActive=m.startup+m.active
    return next>=endActive&&next<endActive+attackRecovery(f.attack)
  }).map(f=>f.id))
  stepCombat(s,{[HERO]:input,[BOSS]:bossInput,[PUPPET]:puppetInput})
  if(!frozen){
    e.messageTicks=Math.max(0,e.messageTicks-1)
    if(e.launch){
      const flight=e.launch;flight.ticks--;puppet.x+=flight.vx/60;flight.vy-=1200/60;puppet.y=Math.max(0,puppet.y+flight.vy/60)
      if(!flight.hit&&boss.hp>0&&Math.abs(puppet.x-boss.x)<48&&puppet.y<115){
        flight.hit=true;boss.hp=Math.max(0,boss.hp-34);boss.attack=null;boss.stun=95;boss.knockdown=0;boss.vx=0;boss.buffer=null;boss.specialBuffer=null
        e.boss={stage:'stagger',ticks:40,turn:e.boss.turn,aim:boss.facing};s.hitStop=8;e.counterHits++
        s.events.push({id:++s.eventSerial,frame:s.frame,kind:'slam',actor:HERO,target:BOSS,x:boss.x,y:55,damage:34,combo:hero.combo})
        announce(e,'STRING BREAK — punish the opening!',150)
      }
      if(flight.ticks<=0||puppet.x<20||puppet.x>940){e.launch=null;puppet.inactive=true;e.puppetReturn=210;puppet.hp=0;puppet.y=0}
    }else if(e.puppetReturn>0){
      if(--e.puppetReturn===0&&boss.hp>0){
        const fresh=createCombat([{id:PUPPET,character:'tendai',presentation:'training',team:1,x:boss.x+(hero.x<boss.x?-125:125),hp:46}]).fighters[0]
        Object.assign(puppet,fresh);e.puppet={stage:'approach',ticks:60,turn:0,aim:hero.x<puppet.x?-1:1}
        announce(e,'He pulls the same puppet back onto the stage.',100)
      }
    }else if(puppet.hp<=0){puppet.inactive=true;e.puppetReturn=240}
  }
  for(const event of s.events.filter(event=>event.id>e.lastEvent)){
    if(event.kind==='block'&&event.actor===HERO){
      announce(e,'BLOCKED — reset your spacing; heavy attacks leave you open.',85)
      if(!e.practice&&event.target!==undefined&&['hp','hk','low-hp','low-hk'].includes(event.move??'')){
        const d=event.target===BOSS?e.boss:e.puppet
        const other=event.target===BOSS?e.puppet:e.boss
        if(!['tell','release','riposte'].includes(other.stage)){d.stage='riposte';d.ticks=0;d.aim=actor(e,event.target).facing}
      }
    }
    if(event.kind==='hit'&&event.target===HERO&&recovering.has(HERO))announce(e,'PUNISHED — your attack had not recovered. Try a light check.',100)
    if(event.kind==='hit'&&event.actor===HERO){
      announce(e,(event.combo??1)>1?'COMBO — keep following the confirmed hits.':'HIT — confirm before continuing; reset if it is blocked.',70)
      if(event.target!==undefined&&recovering.has(event.target)){e.punishes++;announce(e,'PUNISH — you caught the recovery!',90)}
      if(event.target!==undefined&&!hero.combo){hero.focusId=event.target;hero.combo=actor(e,event.target).hitsTaken}
      e.bestCombo=Math.max(e.bestCombo,event.combo??1)
      if(event.target===PUPPET&&['hk','air-hk','low-hk'].includes(event.move??'')&&!e.launch){
        const dir=hero.attack?.facing??hero.facing
        e.launch={ticks:48,vx:dir*500,vy:220,hit:false};puppet.inactive=true;puppet.attack=null;puppet.hp=Math.max(1,puppet.hp);puppet.y=12;e.puppetReturn=0
        announce(e,'Puppet launched!',60)
      }
    }
  }
  e.lastEvent=s.eventSerial
  if(hero.hp<=0){e.outcome='defeat';announce(e,'The curtain falls. Try again.',9999);clearPilotInputs(s)}
  else if(boss.hp<=0){e.outcome='victory';announce(e,'CURTAIN CALL — you broke his performance.',9999);clearPilotInputs(s)}
}
/** Fixed simulation steps; no render-rate-dependent damage or post-tab catch-up burst. */
export class FightClock {
  accumulator=0; droppedSeconds=0; steps=0
  advance(seconds:number,step:()=>void){
    if(!Number.isFinite(seconds)||seconds<0)return
    const dt=Math.min(seconds,5/60);this.droppedSeconds+=Math.max(0,seconds-dt);this.accumulator+=dt
    while(this.accumulator+1e-9>=1/60){step();this.accumulator-=1/60;this.steps++}
  }
  reset(){this.accumulator=0}
}
