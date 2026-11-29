import {mkdirSync,writeFileSync} from 'node:fs'
import {createThroneDuel,stepThroneDuel,advanceThroneRunClock,type ThroneDuel} from '../src/throne-duel'
import {NO_INPUT,moveFor} from '../vendor/ruwa/src/combat/runtime'
import {dwarfChainCue} from '../src/dwarf-chain-presentation'
import {journeyKeys} from './player-journey-policy'
import {SELECT_FIGHTERS} from '../src/fighter-select'
import {empressChainCue} from '../src/empress-live'
export function journeySnapshot(d:ThroneDuel){return {...d,grab:d.combat.grab,hitStop:d.combat.hitStop,blackHeartPair:d.combat.blackHeartPair,blackHeartCue:empressChainCue(d),twinPair:d.combat.twinPair,twinCue:dwarfChainCue(d,false),projectiles:d.combat.projectiles,actors:d.combat.fighters.map(f=>({...f,recovering:f.landing>0||!!f.attack&&f.attack.frame>=moveFor(f,f.attack.move).startup+moveFor(f,f.attack.move).active}))}}
export function probeJourney(fighter:typeof SELECT_FIGHTERS[number]){
 const d=createThroneDuel(false,'run',20,fighter),trace:any[]=[],actions=new Set<string>();let held=new Set<string>(),last='',maxHits=0
 for(let tick=0;tick<18180&&!['victory','defeat'].includes(d.phase);tick++){
  advanceThroneRunClock(d,tick/60)
  const keys=journeyKeys(journeySnapshot(d),held),p={...NO_INPUT,x:Number(keys.has('KeyD'))-Number(keys.has('KeyA')),down:keys.has('KeyS'),jump:keys.has('KeyW'),lp:keys.has('Digit1'),hp:keys.has('Digit2'),lk:keys.has('KeyE'),hk:keys.has('KeyF'),uppercut:keys.has('Space'),fireball:keys.has('Digit3'),palm:keys.has('Digit4'),grab:keys.has('ShiftLeft')}
  stepThroneDuel(d,p);held=keys;maxHits=Math.max(maxHits,d.combat.twinPair?.hits??0,d.combat.blackHeartPair?.hits??0)
  for(const e of d.combat.events)if(e.actor===0&&e.kind==='action'&&e.move)actions.add(e.move)
  const state=`${d.encounter}:${d.phase}`;if(last!==state){trace.push({state,seconds:d.elapsedSeconds,hp:d.combat.fighters[0].hp});last=state}
 }
 return {fighter,phase:d.phase,seconds:d.elapsedSeconds,hp:d.combat.fighters[0].hp,enemyHP:d.combat.fighters[1].hp,completedRiggers:d.completedRiggers,finisher:d.finale?.cast??false,maxHits,trace,actions:[...actions]}
}
if(process.argv[1]?.endsWith('probe-player-journey.ts')){
 const results=SELECT_FIGHTERS.map(probeJourney),dir='review/player-journey-v1';mkdirSync(dir,{recursive:true})
 writeFileSync(dir+'/core-runs.json',JSON.stringify({note:'Five ordinary-input deterministic policies; 20 seconds arrival/selection included. No health, damage or phase edits. Not a human playtest.',results},null,2)+'\n')
 console.log(JSON.stringify(results,null,2))
}
