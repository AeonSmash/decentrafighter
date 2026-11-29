import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'
const out='review/empress-disposal-v1'
test('Royal Disposal plays at normal speed against the complete cast, both facings, with one paused landing',async({page})=>{
 const errors:string[]=[],records:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 await page.goto('/empress-trash.html');await page.waitForFunction(()=>(window as any).empressReview?.().ready)
 await page.locator('#practice').selectOption('disposal')
 for(const dir of ['right','left']){
  if(dir==='left')await page.locator('#mirror').click()
  for(const enemy of ['1','2','3']){
   await page.locator('#enemy').selectOption(enemy);await page.locator('#stage').focus()
   const landing=page.waitForFunction(()=>{const r=(window as any).empressReview();if(r.hitStop>0&&r.events.some((e:any)=>e.kind==='slam'&&e.actor===0))return JSON.stringify(r);return false},{},{polling:'raf',timeout:5000})
   await page.keyboard.press('Shift',{delay:20});const r=JSON.parse(await (await landing).jsonValue() as string)
   expect(r.disposalView.pose).toBe(7);expect(r.disposalView.dumpster.pose).toBe(5);expect(r.enemy.reaction.source).toBe('throw');expect(r.hitStop).toBeGreaterThan(0);expect(r.enemy.hp).toBe(156)
   await page.waitForFunction(()=>{const r=(window as any).empressReview();return !r.hero.attack&&!r.enemy.reaction&&!r.disposalView})
   const end=await page.evaluate(()=>(window as any).empressReview());expect(end.events.filter((e:any)=>e.kind==='hit'&&e.actor===0)).toHaveLength(1);expect(end.audio.error).toBe('');expect(end.grab).toBe(null)
   records.push({dir,enemy,landing:r,end:{hero:end.hero,enemy:end.enemy,audio:end.audio}})
   // Reproducible fixed-tick captures after the uninterrupted normal-speed pass.
   for(const tick of [1,7,13,25,36,47,59,67,85,100,130]){
    await page.locator('#scrub').evaluate((e:HTMLInputElement,t)=>{e.value=String(t);e.dispatchEvent(new Event('input',{bubbles:true}))},tick)
    await page.locator('#stage').screenshot({path:`${out}/${enemy}-${dir}-${tick}.png`})
   }
  }
 }
 expect(errors).toEqual([]);writeFileSync(`${out}/browser.json`,JSON.stringify({errors,records},null,2))
})
test('Royal Disposal guard, range, interruption, KO, held Shift and scrub pause remain honest',async({page})=>{
 const records=[]
 await page.goto('/empress-trash.html');await page.waitForFunction(()=>(window as any).empressReview?.().ready)
 await page.locator('#practice').selectOption('disposal')
 for(const response of ['block','miss','interrupt','ko']){
  await page.locator('#response').selectOption(response);await page.locator('#dispose').click()
  await page.waitForFunction(()=>{const r=(window as any).empressReview();return r.tick>150&&!r.hero.attack})
  const r=await page.evaluate(()=>(window as any).empressReview());records.push({response,hp:[r.hero.hp,r.enemy.hp],events:r.events})
  expect(r.grab).toBe(null);expect(r.disposalView).toBeUndefined()
  if(response==='block')expect(r.enemy.hp).toBe(156)
  if(response==='miss')expect(r.events.some((e:any)=>e.kind==='hit')).toBe(false)
  if(response==='interrupt'){expect(r.hero.hp).toBeLessThan(r.hero.maxHp);expect(r.enemy.hp).toBe(180)}
  if(response==='ko')expect(r.enemy.hp).toBe(0)
 }
 await page.locator('#response').selectOption('hit');await page.locator('#stage').focus();await page.keyboard.down('Shift');await page.waitForTimeout(2400);await page.keyboard.up('Shift')
 let r=await page.evaluate(()=>(window as any).empressReview());expect(r.events.filter((e:any)=>e.kind==='action'&&e.actor===0)).toHaveLength(1)
 await page.locator('#scrub').evaluate((e:HTMLInputElement)=>{e.value='40';e.dispatchEvent(new Event('input',{bubbles:true}))});r=await page.evaluate(()=>(window as any).empressReview());expect(r.paused).toBe(true);expect(r.reviewMove).toBe('throw-hp');const before=r.disposalView
 await page.waitForTimeout(200);expect((await page.evaluate(()=>(window as any).empressReview())).disposalView).toEqual(before)
 writeFileSync(`${out}/outcomes.json`,JSON.stringify(records,null,2))
})
