import {empressChainCue} from './empress-live'
import {chronoChainCue} from './chrono-live'
import {riseChainCue} from './ontherise-live'
import type {ThroneDuel} from './throne-duel'
import {aerialCanBuffer} from '../vendor/ruwa/src/combat/dwarf-aerial'
export function dwarfChainCue(d:ThroneDuel,native=true){
 if(d.paused||d.phase!=='fighting')return null
 if(d.fighter==='empress-trash'){const cue=empressChainCue(d);return cue?{...cue,key:cue.open?(d.combat.fighters[0].universalSpace&&d.combat.fighters[0].attack?.move==='glitch-queen'?'3':'SPACE'):''}:null}
 if(d.fighter==='chrono-t'||d.fighter==='ontherise'){
  const cue=d.fighter==='chrono-t'?chronoChainCue(d):riseChainCue(d)
  return cue?{...cue,key:cue.open?'SPACE':''}:null
 }
 if(d.fighter!=='ember-dwarf')return null
 const h=d.combat.fighters.find(f=>f.id===0)!,c=h.dwarfChain,p=d.combat.dwarfAerial
 const e=[...d.combat.events].reverse().find(e=>e.actor===h.id&&e.kind==='hit'&&e.chain)
 if(!e)return null
 const target=d.combat.fighters.find(f=>f.id===e.target),age=target?.impact?.id===e.id?target.impact.age+d.finishTicks:d.combat.frame-e.frame
 if(!c&&!p&&age>66)return null
 if(p){
  const launch=p.stage==='launch',choice=p.hits<12&&(target?.hp??0)>0&&aerialCanBuffer(p),space='SPACE',punch='1 / 2'
  return {count:Math.min(12,p.hits),scale:1+Math.max(0,1-age/12)*.24,open:launch||choice,
   key:launch?space:choice?('1 / 2'):'',
   remaining:launch?1-p.t/48:choice?1-(p.stage==='wait'?p.t:0)/60:0,
   title:launch?`TAP ${space} — CHASE!`:choice?(p.hits===8?'TAP PUNCH — GRAB & SLAM!':`TAP PUNCH — HIT ${p.hits+1}!`):p.hits===12?'12 HITS! SKYBREAKER!':p.stage==='strike'&&p.beat===9&&p.t<32?'GRAB → FRONT FLIP → SLAM!':'IMPACT!',
   detail:launch?`Release, then tap ${space}`:choice?`${punch} · one fresh tap per hit`:p.stage==='flip'?'Backflip clear — face your opponent':p.hits>=9?'Ground punches':p.beat===9?'Hold tight — bring them down!':'Two punches on the way down'}
 }
 return {count:Math.min(12,e.combo??1),scale:1+Math.max(0,1-age/12)*.24,open:!!c,
  key:c?('1 / 2 / E / F'):'',
  remaining:c?c.remaining/(c.hits===1?52:42):0,
  title:c?(c.hits===5?'NEXT HIT LAUNCHES!':'CHAIN! TAP A DIFFERENT ATTACK'):e.combo===12?'12 HITS! SKYBREAKER!':e.move==='dwarf-ram'||e.move==='dwarf-breath'||e.move==='dwarf-furnace'?'HEAVY FINISH!':'CHAIN ENDED',
  detail:c?('1 / 2 punches · E / F kicks'):(e.combo??1)>1?'Keep your guard up.':'Find the next opening.'}
}
