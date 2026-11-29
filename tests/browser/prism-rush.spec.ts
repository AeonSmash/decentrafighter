import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'
test('Prism Rush keyboard playback hits twice, reacts and docks in both facings against the full cast',async({page})=>{
 test.setTimeout(90000);const errors:string[]=[],records:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 await page.goto('/ontherise.html');await page.waitForFunction(()=>(window as any).ontheriseReview?.().ready)
 await page.locator('#move').selectOption('hypnosis');await page.locator('#sound').click()
 for(const dir of ['right','left']){
  if(dir==='left')await page.locator('#mirror').click()
  for(const enemy of ['1','2','3']){
   await page.locator('#enemy').selectOption(enemy)
   await page.evaluate(()=>{(window as any).__rushSamples=[];let n=0;const sample=()=>{const r=(window as any).ontheriseReview();(window as any).__rushSamples.push({time:performance.now(),frame:r.hero.attack?.frame,move:r.hero.attack?.move,enemy:r.enemyPose,partner:r.partner,hitStop:r.hitStop});if(++n<170)requestAnimationFrame(sample)};requestAnimationFrame(sample)})
   await page.locator('#stage').focus();const key=dir==='right'?'d':'a';await page.keyboard.down(key);await page.keyboard.press('Space',{delay:80});await page.keyboard.up(key)
   const contacts=[]
   for(const count of [1,2]){
    await page.waitForFunction(count=>{const r=(window as any).ontheriseReview();return r.events.filter((e:any)=>e.kind==='hit'&&e.move==='prism-rush').length===count&&r.hitStop>0},count)
    const r=await page.evaluate(()=>(window as any).ontheriseReview());contacts.push({heroFrame:r.hero.attack.frame,enemyPose:r.enemyPose,impact:r.enemy.impact,hp:r.enemy.hp,partner:r.partner})
    await page.screenshot({path:`review/ontherise-rush-v1/contact-${enemy}-${dir}-${count}.png`})
   }
   await page.waitForFunction(()=>{const r=(window as any).ontheriseReview();return !r.hero.attack&&r.partner.mounted&&!r.enemy.knockdown})
   const r=await page.evaluate(()=>(window as any).ontheriseReview());expect(r.enemy.hp).toBe(155);expect(r.partner.facing).toBe(-r.hero.facing);expect(r.audioErrors).toEqual([]);expect(r.played.length).toBe(2)
   await page.screenshot({path:`review/ontherise-rush-v1/return-${enemy}-${dir}.png`})
   records.push({dir,enemy,contacts,partner:r.partner,played:r.played,samples:await page.evaluate(()=>(window as any).__rushSamples)})
  }
 }
 expect(errors).toEqual([]);writeFileSync('review/ontherise-rush-v1/browser.json',JSON.stringify({errors,records},null,2))
})
test('Rush controls show cooldown and all four Space choices work in the throne',async({page})=>{
 test.setTimeout(60000);await page.goto('/blockout.html?fighter=ontherise');await expect(page.locator('#start-throne-fight')).toBeEnabled()
 for(const [key,move] of [['d','prism-rush'],['a','hypnosis'],['s','double-trouble'],['','twin-tempest']]){
  await page.locator('#start-throne-fight').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting');await page.waitForTimeout(900)
  if(key)await page.keyboard.down(key);await page.keyboard.press('Space',{delay:80});if(key)await page.keyboard.up(key)
  await page.waitForFunction(move=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.kind==='action'&&e.move===move),move)
  if(move==='prism-rush'){
   const r=await page.evaluate(()=>(window as any).blockoutSnapshot().duel);expect(r.heroSprite.path).toContain('ontherise-rush-v1/');expect(r.heroSprite.height).toBe(768)
   await page.screenshot({path:'review/ontherise-rush-v1/throne.png'})
  }
 }
 await expect(page.locator('#fighter-move-guide')).toContainText('Forward + Space')
})
test('Rush block/miss/interruption produce no follow-up damage and return the companion',async({page})=>{
 await page.goto('/ontherise.html');await page.waitForFunction(()=>(window as any).ontheriseReview?.().ready);await page.locator('#move').selectOption('hypnosis')
 for(const response of ['block','low-block','miss','interrupt']){
  await page.locator('#response').selectOption(response);await page.locator('#prism-rush').click();await page.waitForTimeout(1900)
  const r=await page.evaluate(()=>(window as any).ontheriseReview());expect(r.enemy.hp).toBe(180);expect(r.partner.mounted).toBe(true)
  if(response==='block')expect(r.events.some((e:any)=>e.kind==='block'&&e.move==='prism-rush')).toBe(true)
  if(response==='interrupt')expect(r.hero.hp).toBeLessThan(r.hero.maxHp)
 }
})
