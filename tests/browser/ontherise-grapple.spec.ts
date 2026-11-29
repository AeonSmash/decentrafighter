import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'
test('Prism Clinch: every contact, directional slam, escape and back-to-back recovery',async({page})=>{
 test.setTimeout(150000);const errors:string[]=[],observations:any[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)})
 await page.goto('/ontherise.html');await page.waitForFunction(()=>(window as any).ontheriseReview?.().ready);await page.locator('#move').selectOption('grapples');await page.locator('#sound').click()
 for(const enemy of ['1','2','3'])for(const dir of [1,-1]){
  await page.locator('#enemy').selectOption(enemy);if(await page.evaluate(()=>(window as any).ontheriseReview().hero.facing)!==dir)await page.locator('#mirror').click()
  await page.locator('#grab').click();await page.waitForFunction(()=>{const r=(window as any).ontheriseReview();return r.grab?.interactive?.idle>=12})
  for(let hit=1;hit<=2;hit++){
   await page.locator('#normal-lp').click();await page.waitForFunction((n)=>{const r=(window as any).ontheriseReview();return r.grab?.hits===n&&r.hitStop>0},hit)
   await page.keyboard.press('p');const r=await page.evaluate(()=>(window as any).ontheriseReview());observations.push({enemy,dir,hit,view:r.grapplePose,partner:r.partner});expect(r.played.length).toBe(hit)
   await page.screenshot({path:`review/ontherise-grapple-v1/hit-${enemy}-${dir}-${hit}.png`});await page.keyboard.press('p')
   await page.waitForFunction(()=>{const r=(window as any).ontheriseReview();return r.grab?.interactive?.idle>=12&&!r.grab.interactive.strike&&!r.hitStop})
  }
  await page.locator(dir===1?'#throw-left':'#throw-right').click();await page.waitForFunction(()=>{const r=(window as any).ontheriseReview();return r.hero.throwMotion?.frame>=22})
  await page.keyboard.press('p');await page.screenshot({path:`review/ontherise-grapple-v1/lift-${enemy}-${dir}.png`});await page.keyboard.press('p')
  await page.waitForFunction(()=>{const r=(window as any).ontheriseReview();return r.events.some((e:any)=>e.kind==='slam')&&r.hitStop>0})
  await page.keyboard.press('p');await page.screenshot({path:`review/ontherise-grapple-v1/slam-${enemy}-${dir}.png`});await page.keyboard.press('p')
  await page.waitForFunction(()=>{const r=(window as any).ontheriseReview();return !r.hero.attack&&r.partner.mounted})
  const r=await page.evaluate(()=>(window as any).ontheriseReview());expect(r.enemy.hp).toBe(158);expect(r.partner.facing).toBe(-r.hero.facing);expect(r.partner.mountedView).toBe('rear');expect(r.events.filter((e:any)=>e.kind==='slam')).toHaveLength(1)
 }
 await page.locator('#reset').click();await page.locator('#grab').click();await expect(page.locator('#timing')).toHaveText('BREAK FREE!');await page.locator('#break-free').click();await page.waitForFunction(()=>!(window as any).ontheriseReview().grab);expect(await page.evaluate(()=>(window as any).ontheriseReview().enemy.hp)).toBe(180)
 expect(errors).toEqual([]);expect(await page.evaluate(()=>(window as any).ontheriseReview().audioErrors)).toEqual([]);writeFileSync('review/ontherise-grapple-v1/browser.json',JSON.stringify({errors,observations},null,2))
})
