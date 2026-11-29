import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'

test('eight real basics, three cast opponents, both facings, and readable hit/block/miss feedback',async({page})=>{
 test.setTimeout(180000);const errors:string[]=[],observations:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)})
 await page.goto('/ontherise.html');await page.waitForFunction(()=>(window as any).ontheriseReview?.().ready)
 await page.locator('#move').selectOption('basics');await page.locator('#sound').click()
 for(const enemy of ['1','2','3'])for(const dir of [1,-1]){
  await page.locator('#enemy').selectOption(enemy)
  if(await page.evaluate(()=>(window as any).ontheriseReview().hero.facing)!==dir)await page.locator('#mirror').click()
  for(const low of [false,true])for(const [key,button] of [['1','lp'],['2','hp'],['e','lk'],['f','hk']]){
   await page.locator('#reset').click();await page.locator('#stage').focus()
   if(low){await page.keyboard.down('s');await page.waitForTimeout(300)}
   await page.keyboard.press(key)
   await page.waitForFunction(()=>{const r=(window as any).ontheriseReview();return r.events.some((e:any)=>e.kind==='hit'&&e.actor===0)})
   const r=await page.evaluate(()=>(window as any).ontheriseReview());const hit=r.events.find((e:any)=>e.kind==='hit'&&e.actor===0)
   expect(hit.move).toBe((low?'low-':'')+button);expect(r.partner.mounted).toBe(true);expect(r.partner.front).toBe(!low&&button==='hk');expect(r.partner.facing).toBe(-dir)
   expect(r.partner.mountedView).toBe(!low&&button==='hk'?'front':'rear')
   expect(r.normalPose.frame.pose).toBe(4);expect(r.enemy.impact.age).toBe(0);expect(r.played).toContain(hit.id)
   observations.push({enemy,dir,move:hit.move,pose:r.normalPose,partner:r.partner,impact:r.enemy.impact,hitStop:r.hitStop,receipt:hit})
   if(enemy==='1'){
    await page.keyboard.press('p');await page.screenshot({path:`review/ontherise-normals-v1/${hit.move}-${dir}.png`});await page.keyboard.press('p')
   }
   await page.keyboard.up('s');await page.waitForFunction(()=>!(window as any).ontheriseReview().hero.attack)
  }
 }
 for(const [response,key,low,kind] of [['block','2',false,'block'],['block','e',false,'hit'],['low-block','e',false,'block'],['low-block','f',false,'miss'],['low-block','2',true,'block'],['miss','2',false,'miss']] as const){
  await page.locator('#response').selectOption(response);await page.locator('#stage').focus();if(low){await page.keyboard.down('s');await page.waitForTimeout(300)}
  await page.keyboard.press(key);await page.waitForTimeout(900);await page.keyboard.up('s')
  const r=await page.evaluate(()=>(window as any).ontheriseReview());expect(r.events.some((e:any)=>e.actor===0&&e.kind===kind)).toBe(true)
  if(kind!=='hit')expect(r.enemy.hp).toBe(180)
 }
 expect(errors).toEqual([]);expect(await page.evaluate(()=>(window as any).ontheriseReview().audioErrors)).toEqual([])
 writeFileSync('review/ontherise-normals-v1/browser.json',JSON.stringify({errors,observations},null,2))
})
