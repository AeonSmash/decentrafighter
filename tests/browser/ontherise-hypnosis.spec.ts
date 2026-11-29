import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'
test('throne uses all three contextual Space commands and the new shared atlas',async({page})=>{
 test.setTimeout(45000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html?fighter=ontherise');await expect(page.locator('#start-throne-fight')).toBeEnabled()
 for(const [key,move] of [['a','hypnosis'],['s','double-trouble'],['','twin-tempest']]){
  await page.locator('#start-throne-fight').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting');await page.waitForTimeout(900)
  if(key)await page.keyboard.down(key);await page.keyboard.press('Space',{delay:80});if(key)await page.keyboard.up(key)
  await page.waitForFunction(move=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.kind==='action'&&e.move===move),move)
  if(move==='hypnosis'){
   await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.actors[0].attack?.frame>=20)
   const d=await page.evaluate(()=>(window as any).blockoutSnapshot().duel)
   expect(d.heroSprite.path).toContain('ontherise-hypnosis-v1/');expect(d.heroSprite.height).toBe(768)
   await page.screenshot({path:'review/ontherise-hypnosis-v1/throne.png'})
  }
 }
 await expect(page.locator('#fighter-move-guide')).toContainText('Back + Space')
 expect(errors).toEqual([])
})
test('Hypnosis connects, holds a visible reaction and remounts in both facings against the full cast',async({page})=>{
 test.setTimeout(90000);const errors:string[]=[],records:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 await page.goto('/ontherise.html');await page.waitForFunction(()=>(window as any).ontheriseReview?.().ready)
 await page.locator('#move').selectOption('hypnosis');await page.locator('#sound').click()
 for(const dir of ['right','left']){
  if(dir==='left')await page.locator('#mirror').click()
  for(const enemy of ['1','2','3']){
   await page.locator('#enemy').selectOption(enemy);await page.locator('#stage').focus()
   await page.keyboard.down(dir==='right'?'a':'d');await page.keyboard.press('Space',{delay:80});await page.keyboard.up(dir==='right'?'a':'d')
   await page.waitForFunction(()=>{const r=(window as any).ontheriseReview();return r.enemy.hypnosisTicks>0&&r.hitStop>0})
   const hit=await page.evaluate(()=>(window as any).ontheriseReview());expect(hit.enemy.hp).toBe(180);expect(hit.enemyPose.clip).toBe('Hit_Head')
   await page.screenshot({path:`review/ontherise-hypnosis-v1/contact-${enemy}-${dir}.png`})
   await page.waitForTimeout(700)
   await page.screenshot({path:`review/ontherise-hypnosis-v1/settle-${enemy}-${dir}.png`})
   await page.waitForFunction(()=>{const r=(window as any).ontheriseReview();return !r.hero.attack&&!r.enemy.hypnosisTicks&&r.partner.mounted})
   const end=await page.evaluate(()=>(window as any).ontheriseReview());expect(end.partner.facing).toBe(-end.hero.facing);expect(end.audioErrors).toEqual([])
   records.push({dir,enemy,hit:{frame:hit.hero.attack.frame,reaction:hit.enemyPose.clip,partner:hit.partner},end:{hp:end.enemy.hp,partner:end.partner},played:end.played})
  }
 }
 expect(errors).toEqual([]);writeFileSync('review/ontherise-hypnosis-v1/browser.json',JSON.stringify({errors,records},null,2))
})
test('contextual keyboard controls and rehearsal miss/block/interruption work without resets or hidden commands',async({page})=>{
 await page.goto('/ontherise.html');await page.waitForFunction(()=>(window as any).ontheriseReview?.().ready);await page.locator('#move').selectOption('hypnosis')
 await page.locator('#stage').focus();await page.keyboard.down('s');await page.keyboard.press('Space',{delay:80});await page.keyboard.up('s')
 await page.waitForFunction(()=>(window as any).ontheriseReview().hero.attack?.move==='double-trouble')
 await page.waitForTimeout(2500);await page.locator('#reset').click();await page.locator('#stage').focus();await page.keyboard.press('Space',{delay:80})
 await page.waitForFunction(()=>(window as any).ontheriseReview().events.some((e:any)=>e.kind==='action'&&e.move==='twin-tempest'))
 for(const response of ['block','low-block','miss','interrupt']){
  await page.locator('#response').selectOption(response);await page.locator('#hypnosis').click();await page.waitForTimeout(1500)
  const r=await page.evaluate(()=>(window as any).ontheriseReview());expect(r.enemy.hypnosisTicks??0).toBe(0);expect(r.partner.mounted).toBe(true)
  if(response==='block')expect(r.events.some((e:any)=>e.kind==='block'&&e.move==='hypnosis')).toBe(true)
  if(response==='interrupt')expect(r.hero.hp).toBeLessThan(r.hero.maxHp)
 }
})
