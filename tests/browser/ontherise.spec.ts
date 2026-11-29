import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'

test('Double Trouble four contacts and back-to-back return against all enemies in both facings',async({page})=>{
 test.setTimeout(120000);const errors:string[]=[],receipts:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)})
 await page.goto('/ontherise.html');await page.waitForFunction(()=>(window as any).ontheriseReview?.().ready);await page.locator('#move').selectOption('double-trouble')
 await page.locator('#sound').click()
 const mounted=await page.evaluate(()=>(window as any).ontheriseReview().partner)
 expect(mounted.front).toBe(false);expect(mounted.mounted).toBe(true);expect(mounted.facing).toBe(-1)
 await page.screenshot({path:'review/ontherise-double-trouble-v2/mounted-behind.png'})
 for(const dir of ['right','left']){
  if(dir==='left')await page.locator('#mirror').click()
  for(const enemy of ['1','2','3']){
   await page.locator('#enemy').selectOption(enemy);await page.locator('#attack').click()
   const contacts:any[]=[]
   for(let strike=1;strike<=4;strike++){
    await page.waitForFunction(n=>{const r=(window as any).ontheriseReview();return r.events.filter((e:any)=>e.kind==='hit').length===n&&r.hitStop>0},strike)
    const hit=await page.evaluate(()=>(window as any).ontheriseReview());expect(hit.enemy.impact.zone).toBe(strike%2?'body':'head')
    expect(hit.enemy.impact.age).toBe(0);expect(hit.enemy.y).toBe(0)
    if(strike>=3){expect(hit.partner.mounted).toBe(false);expect(hit.partner.facing).toBe(hit.hero.facing)}
    contacts.push({strike,frame:hit.hero.attack.frame,partner:hit.partner,reaction:hit.enemyPose.clip,receipt:hit.events.at(-1)})
    await page.screenshot({path:`review/ontherise-double-trouble-v2/hit-${strike}-${enemy}-${dir}.png`})
   }
   await page.waitForFunction(()=>{const r=(window as any).ontheriseReview();return r.tick>170&&r.partner.mounted&&!r.hero.attack})
   const end=await page.evaluate(()=>(window as any).ontheriseReview());expect(end.enemy.hp).toBe(156);expect(end.characterFrames).toBe(10);expect(end.companionFrames).toBe(10);expect(end.played).toHaveLength(4);expect(end.partner.facing).toBe(-end.hero.facing)
   receipts.push({dir,enemy,contacts,mounted:end.partner,pose:end.enemyPose.clip})
  }
 }
 expect(errors).toEqual([]);expect(await page.evaluate(()=>(window as any).ontheriseReview().audioErrors)).toEqual([])
 writeFileSync('review/ontherise-double-trouble-v2/browser.json',JSON.stringify({errors,receipts},null,2))
})
test('Space activates after controls; miss/block and interrupted return remain readable',async({page})=>{
 await page.goto('/ontherise.html');await page.waitForFunction(()=>(window as any).ontheriseReview?.().ready);await page.locator('#move').selectOption('double-trouble')
 for(const response of ['block','miss','interrupt']){
  await page.locator('#response').selectOption(response);await page.locator('#stage').focus();await page.keyboard.press('Space')
  await page.waitForFunction(()=>{const r=(window as any).ontheriseReview();return r.tick>170&&r.partner.mounted&&!r.hero.attack})
  const r=await page.evaluate(()=>(window as any).ontheriseReview());expect(r.events.filter((e:any)=>e.kind==='hit')).toHaveLength(response==='interrupt'?3:0)
  expect(r.partner.facing).toBe(-r.hero.facing)
 }
 await page.locator('#response').selectOption('hit');await page.locator('#scrub').fill('37');await page.locator('#scrub').dispatchEvent('input')
 const paused=await page.evaluate(()=>(window as any).ontheriseReview());expect(paused.paused).toBe(true);expect(paused.hero.attack?.frame).toBeGreaterThan(15)
})
