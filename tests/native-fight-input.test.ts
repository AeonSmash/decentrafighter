import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {NativeFightInput} from '../src/native-fight-input'
import {fightTexturePaths} from '../src/fight-textures'
import {SELECT_FIGHTERS} from '../src/fighter-select'
import {createThroneDuel,advanceThroneRunClock,stepThroneDuel,duelHero} from '../src/throne-duel'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
const down={down:true,held:true,up:false},held={down:false,held:true,up:false}

test('READY owns keyboard input, including the first FIGHT tick, without cursor capture',()=>{
 const input=new NativeFightInput(),d=createThroneDuel(true,'run',0,'chrono-t')
 input.start();assert.equal(input.suspended,false)
 for(let n=0;n<180;n++)input.countdownSample()
 advanceThroneRunClock(d,3);input.countdownSample()
 assert.equal(input.observe({lp:down}),true);stepThroneDuel(d,input.consume())
 assert.equal(duelHero(d).attack?.move,'lp')
})
test('changing cursor mode clears stale held commands but keeps keyboard combat enabled',()=>{
 const input=new NativeFightInput();input.start();input.observe({});input.observe({right:down});assert.equal(input.consume().x,1)
 input.cursorChanged();assert.equal(input.suspended,false)
 input.observe({right:held,lp:down});input.observe({right:held});assert.deepEqual(input.consume(),NO_INPUT)
 input.observe({hk:down});assert.equal(input.consume().hk,true)
 input.stop();input.observe({lp:down});assert.deepEqual(input.consume(),NO_INPUT)
})
test('every selected fighter primes existing native art for all three enemies and paired receivers',()=>{
 for(const fighter of SELECT_FIGHTERS){
  const paths=fightTexturePaths(fighter);assert.equal(new Set(paths).size,paths.length)
  for(const path of paths)assert.ok(fs.existsSync('scene/'+path),`${fighter}: ${path}`)
  for(const id of ['roster-detail-v1/curtain-','roster-detail-v1/counterweight-','roster-detail-v1/marionette-'])assert.ok(paths.some(p=>p.includes(id)),`${fighter}: ${id}`)
 }
})
