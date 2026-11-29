import {createThroneDuel,stepThroneDuel,advanceThroneRunClock,duelHero,duelRigger,type ThroneDuel} from '../src/throne-duel'
import {NO_INPUT,type PilotInput,moveFor} from '../vendor/ruwa/src/combat/runtime'
import {twinCue} from '../vendor/ruwa/src/combat/twin-tempest'
/** Deterministic keyboard policy, ordinary HP and damage. This verifies reachability,
 * not novice difficulty: the policy reads public telegraphs and taps cues exactly. */
export function chronoPolicy(d:ThroneDuel):PilotInput{
 const h=duelHero(d),e=duelRigger(d),p={...NO_INPUT},s=d.combat,gap=Math.abs(e.x-h.x),toward=Math.sign(e.x-h.x),cd=h.chronoCooldowns??{},pair=s.twinPair
 if(d.phase==='finisher'){p.uppercut=!!d.finale?.released;return p}
 if(d.phase!=='fighting'||s.hitStop)return p
 if(pair){p.uppercut=twinCue(pair).open&&!pair.pending&&!h.previous.uppercut;return p}
 if(s.grab?.interactive&&s.grab.attacker===h.id){if(s.grab.interactive.idle>=13)p.x=toward;return p}
 if(h.grabbedBy!==null){p.grab=!h.previous.grab;return p}
 if(h.attack||h.stun||h.blockStun||h.knockdown||h.landing)return p
 if(e.hp<=0)return p
 const dangerous=e.attack&&e.attack.frame<moveFor(e,e.attack.move).startup+moveFor(e,e.attack.move).active
 if(d.slamTarget!==null&&(d.director.stage==='tell'||dangerous)&&Math.abs(h.x-d.slamTarget)<55){p.x=h.x<180?1:-1;return p}
 if(d.enemyThrow?.stage==='tell'&&gap<64){p.lp=true;return p}
 if(s.projectiles.some(v=>v.owner===e.id)||dangerous){p.x=-toward;p.down=d.director.move==='floorbreaker'||d.director.move==='curtain-scythe'||d.director.move==='sweep';return p}
 if(e.knockdown||e.invulnerable){if(gap>65)p.x=toward;return p}
 if(gap<=68&&!e.guarding&&!cd['chrono-chain']){p.uppercut=!h.previous.uppercut;return p}
 if(gap>84&&!cd['chrono-warp']){p.x=toward;p.uppercut=!h.previous.uppercut;return p}
 if(gap>110&&d.director.stage==='recover'&&!cd['chrono-meteor']){p.down=true;p.uppercut=!h.previous.uppercut;return p}
 if(gap>61){p.x=toward;return p}
 if(e.guarding){p.down=!e.crouching;p.lk=!h.previous.lk;return p}
 if(!cd['chrono-stop']&&d.director.stage==='tell'){p.x=-toward;p.uppercut=!h.previous.uppercut;return p}
 p.hp=!h.previous.hp;return p
}
export function probeChronoRun(onboardingSeconds=20,observe?:(d:ThroneDuel)=>void){
 const d=createThroneDuel(false,'run',onboardingSeconds,'chrono-t'),stages:number[]=[],actions:Record<string,number>={};let serial=0
 for(let tick=0;tick<18180&&!['victory','defeat'].includes(d.phase);tick++){
  advanceThroneRunClock(d,tick/60);if(!stages.includes(d.encounter))stages.push(d.encounter)
  stepThroneDuel(d,chronoPolicy(d));for(const e of d.combat.events)if(e.id>serial&&e.kind==='action'&&e.actor===0)actions[e.move!]=(actions[e.move!]??0)+1;serial=d.combat.eventSerial;observe?.(d)
 }
 return {phase:d.phase,seconds:d.elapsedSeconds,hp:duelHero(d).hp,enemyHp:duelRigger(d).hp,stages,completed:d.completedRiggers,finisher:d.finale?.cast??false,actions}
}
if(process.argv[1]?.endsWith('probe-chrono-run.ts'))console.log(JSON.stringify(probeChronoRun(),null,2))
