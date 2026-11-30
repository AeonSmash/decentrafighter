import test from 'node:test'
import assert from 'node:assert/strict'
import {FIGHTER_KEYS,NORMAL_KEYS} from '../src/fighter-controls'
import {SELECT_FIGHTERS} from '../src/fighter-select'
import {quickGuide} from '../src/first-run'
import {createThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT} from '../vendor/ruwa/src/combat/runtime'

test('Tendai keys select the same four normals for every fighter, crouching and mirrored',()=>{
 for(const fighter of SELECT_FIGHTERS)for(const facing of [-1,1] as const)for(const down of [false,true])for(const [key,action] of Object.entries(NORMAL_KEYS)){
  const d=createThroneDuel(true,'run',0,fighter),[h,e]=d.combat.fighters
  h.x=180;e.x=180+facing*100;h.facing=facing;e.facing=-facing as 1|-1
  stepCombat(d.combat,{0:{...NO_INPUT,down,[FIGHTER_KEYS[key]]:true},2:{...NO_INPUT}})
  assert.equal(h.attack?.move,(down&&fighter!=='ember-dwarf'?'low-':'')+action,`${fighter} ${key} crouch=${down} facing=${facing}`)
 }
})
test('World and browser guides describe identical bindings for every fighter',()=>{
 for(const fighter of SELECT_FIGHTERS){
  const browser=quickGuide(false,fighter),native=quickGuide(true,fighter)
  assert.ok(native.some(line=>line.includes('Esc frees the mouse for PAUSE.')))
  assert.ok(browser.every(line=>!line.includes('Esc frees the mouse for PAUSE.')))
  assert.deepEqual(browser,native.map(line=>line.replace('Esc frees the mouse for PAUSE. ','')))
 }
 assert.equal(FIGHTER_KEYS.KeyE,'lk');assert.equal(FIGHTER_KEYS.Digit3,'fireball');assert.equal(FIGHTER_KEYS.Digit4,'palm')
})
