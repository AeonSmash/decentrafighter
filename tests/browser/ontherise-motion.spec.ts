import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'

test('movement, guards, real reactions and return with mounted Ganana in both facings',async({page})=>{
 test.setTimeout(120000);const errors:string[]=[],observations:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)})
 await page.goto('/ontherise.html');await page.waitForFunction(()=>(window as any).ontheriseReview?.().ready)
 await page.locator('#move').selectOption('movement');await page.locator('#sound').click()
 for(const dir of [1,-1]){
  if(dir<0)await page.locator('#mirror').click()
  await page.locator('#stage').focus()
  await page.keyboard.down(dir>0?'d':'a');await page.waitForTimeout(180)
  expect(await page.evaluate(()=>(window as any).ontheriseReview().heroPose.clip)).toBe('advance')
  await page.screenshot({path:`review/ontherise-motion-v1/advance-${dir}.png`});await page.keyboard.up(dir>0?'d':'a')
  await page.keyboard.down(dir>0?'a':'d');await page.waitForTimeout(350)
  expect(await page.evaluate(()=>(window as any).ontheriseReview().heroPose.clip)).toBe('retreat');await page.keyboard.up(dir>0?'a':'d')
  await page.keyboard.down('s');await page.waitForFunction(()=>(window as any).ontheriseReview().heroPose.frame.pose===9)
  await page.screenshot({path:`review/ontherise-motion-v1/crouch-${dir}.png`});await page.keyboard.up('s')
  await page.waitForFunction(()=>(window as any).ontheriseReview().heroPose.clip==='idle')
  await page.keyboard.press('w');await page.waitForFunction(()=>(window as any).ontheriseReview().hero.y>60)
  await page.screenshot({path:`review/ontherise-motion-v1/jump-${dir}.png`});await page.waitForFunction(()=>(window as any).ontheriseReview().heroPose.clip==='idle')
  for(const kind of ['body','head','sweep']){
   await page.locator('#test-'+kind).click()
   await page.waitForFunction(()=>{const r=(window as any).ontheriseReview();return r.hero.stun>0&&r.hitStop>0})
   const r=await page.evaluate(()=>(window as any).ontheriseReview());observations.push({dir,kind,pose:r.heroPose,partner:r.partner,impact:r.hero.impact,hp:r.hero.hp})
   expect(r.partner.mounted).toBe(true);expect(r.heroPose.clip).toBe(kind==='sweep'?'knockdown':'hit-'+kind)
   await page.screenshot({path:`review/ontherise-motion-v1/${kind}-${dir}.png`})
   if(kind==='sweep'){await page.waitForFunction(()=>(window as any).ontheriseReview().heroPose.clip==='get-up');await page.screenshot({path:`review/ontherise-motion-v1/get-up-${dir}.png`})}
   await page.waitForFunction(()=>(window as any).ontheriseReview().heroPose.clip==='idle')
  }
  for(const low of [false,true]){
   await page.keyboard.down(dir>0?'a':'d');if(low)await page.keyboard.down('s')
   await page.waitForTimeout(350);const hp=await page.evaluate(()=>(window as any).ontheriseReview().hero.hp)
   await page.locator(low?'#test-sweep':'#test-body').click()
   await page.waitForFunction(()=>(window as any).ontheriseReview().hero.blockStun>0)
   const r=await page.evaluate(()=>(window as any).ontheriseReview());expect(r.hero.hp).toBe(hp);expect(r.heroPose.clip).toBe(low?'block-low':'block-high')
   await page.screenshot({path:`review/ontherise-motion-v1/block-${low?'low':'high'}-${dir}.png`})
   await page.keyboard.up(dir>0?'a':'d');if(low)await page.keyboard.up('s')
   await page.waitForFunction(()=>(window as any).ontheriseReview().heroPose.clip==='idle')
  }
  await page.locator('#reset').click()
 }
 expect(errors).toEqual([]);expect(await page.evaluate(()=>(window as any).ontheriseReview().audioErrors)).toEqual([])
 writeFileSync('review/ontherise-motion-v1/browser.json',JSON.stringify({errors,observations},null,2))
})
