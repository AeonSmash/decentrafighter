import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {curtainMotion} from '../src/cast-motion'
import {createThroneDuel,duelRigger} from '../src/throne-duel'
import {MOVES} from '../vendor/ruwa/src/combat/runtime'

test('cast renderer selects core attack frames, freezes and mirrors without changing simulation',()=>{
 const d=createThroneDuel(),f=duelRigger(d)
 for(const facing of [-1,1] as const)for(const [move,clip] of [['lp','Jab'],['low-hk','Sweep'],['palm-hp','Lunge']] as const){
  f.attack={move,frame:MOVES[move].startup,connected:false,confirmed:false,facing,missed:false};const before=JSON.stringify(d),p=curtainMotion(d)
  assert.equal(p.clip,clip);assert.equal(p.frame,MOVES[move].startup);assert.equal(p.facing,facing);assert.equal(JSON.stringify(d),before)
 }
 d.paused=true;assert.equal(curtainMotion(d).frozen,true);d.paused=false;d.combat.hitStop=4;assert.equal(curtainMotion(d).frozen,true)
})
test('mask and boss cannot appear through the first-rigger visual selector',()=>{
 const d=createThroneDuel(),f=duelRigger(d);f.hp=0;d.finishTicks=72
 assert.equal(curtainMotion(d).clip,'Defeat');assert.equal(curtainMotion(d).frame,72)
})
test('reimported fist and shoe contacts match the unchanged active attack boxes',()=>{
 const records=JSON.parse(readFileSync('assets/models/marionette-cast-v1/reimport-motion-review.json','utf8')),r=records.find((r:any)=>r.id==='curtain-rigger')
 for(const [clip,move] of [['Jab','lp'],['Sweep','low-hk'],['Lunge','palm-hp']] as const){const s=r.samples[clip],m=MOVES[move];assert.ok(Math.abs(s.contactFarCombatUnits-m.reach)<4,`${clip} reach mismatch`);assert.ok(s.contactHeightCombatUnits[0]>=m.bottom-1&&s.contactHeightCombatUnits[1]<=m.top+1,`${clip} height mismatch`);assert.ok(Math.abs(s.footMinimum)<.02)}
})
