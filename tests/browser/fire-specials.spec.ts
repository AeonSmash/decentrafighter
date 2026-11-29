import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'
test('render all receivers, corrected side tuck, mirrored flight and final launch',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/fire-specials.html');await page.waitForFunction(()=>(window as any).fireReview?.().ready)
 await page.locator('#move').selectOption('plant')
 for(const enemy of ['1','2','3']){
  await page.locator('#enemy').selectOption(enemy)
  await page.locator('#replay').click()
  await page.waitForFunction(()=>{const r=(window as any).fireReview();return r.pair?.frame===44&&r.enemy.hp===212})
  await page.locator('#pause').click();await page.screenshot({path:`review/pocket-furnace-v1/enemy-${enemy}-kick.png`})
  await page.locator('#pause').click()
  await page.waitForFunction(()=>{const p=(window as any).fireReview().pair;return p&&p.frame>=60&&p.frame<70})
  await page.locator('#pause').click();await page.screenshot({path:`review/pocket-furnace-v1/enemy-${enemy}-tuck.png`})
  await page.locator('#pause').click()
  await page.waitForFunction(()=>{const r=(window as any).fireReview();return !r.pair&&r.tick>130&&r.tick<240})
  const state=await page.evaluate(()=>(window as any).fireReview());expect(state.enemy.hp).toBe(212);expect(state.hero.y).toBe(0)
 }
 await page.locator('#mirror').click();await page.waitForTimeout(2000);await page.screenshot({path:'review/pocket-furnace-v1/mirrored.png'})
 for(const move of ['molotov','fireball','ko']){
  await page.locator('#move').selectOption(move);await page.locator('#replay').click()
  await page.waitForTimeout(1000);await page.screenshot({path:`review/pocket-furnace-v1/${move}.png`})
  await page.waitForTimeout(1500)
 }
 writeFileSync('review/pocket-furnace-v1/browser.json',JSON.stringify({errors,completed:true},null,2))
 expect(errors).toEqual([])
})
test('live throne loads the new dwarf sheet and accepts crouch-special through normal keyboard input',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html?fighter=ember-dwarf');await expect(page.locator('#start-throne-fight')).toBeEnabled()
 await page.locator('#start-throne-fight').click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 await page.keyboard.down('s');await page.keyboard.press('q');await page.keyboard.up('s')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.actors[0].attack?.move==='dwarf-furnace')
 await expect(page.locator('#duel-audio-status')).toContainText('Pocket Furnace:')
 await page.screenshot({path:'review/pocket-furnace-v1/live-throne-special.png'})
 await page.waitForTimeout(2000)
 const d=await page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 expect(d.audio.error).toBe('');expect(d.model.error).toBe('');expect(errors).toEqual([])
 expect(d.events.some((e:any)=>e.kind==='action'&&e.move==='dwarf-furnace')).toBe(true)
})
