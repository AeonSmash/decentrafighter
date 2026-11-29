import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const out='review/empress-normals-v1'
const moves=[['lp','1'],['hp','2'],['lk','e'],['hk','f'],['low-lp','1'],['low-hp','2'],['low-lk','e'],['low-hk','f']]
test('Normal-speed keyboard normals connect once, show recoil and return to guard across three enemies and both facings',async({page})=>{
 mkdirSync(out,{recursive:true});const errors:string[]=[],records:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 await page.goto('/empress-trash.html');await page.waitForFunction(()=>(window as any).empressReview?.().ready)
 for(const dir of ['right','left']){
  if(dir==='left')await page.locator('#mirror').click()
  for(const enemy of ['1','2','3'])for(const [move,key] of moves){
   await page.locator('#enemy').selectOption(enemy);await page.locator('#stage').focus()
   if(move.startsWith('low-'))await page.keyboard.down('s')
   // Observe before sending input: a short light-hit pause can end while the
   // keyboard command's acknowledgement is travelling back from Chrome.
   const contact=page.waitForFunction(freeze=>{const r=(window as any).empressReview();if(r.hitStop>0&&r.events.some((e:any)=>e.kind==='hit'&&e.actor===0&&e.id===r.enemy.impact?.id)){const snapshot=JSON.stringify(r);if(freeze)document.getElementById('pause')!.click();return snapshot}return false},enemy==='1',{polling:'raf',timeout:5000})
   await page.keyboard.press(key,{delay:20})
   const r=JSON.parse(await (await contact).jsonValue() as string)
   expect(r.hero.attack.move).toBe(move);expect(r.normalPose.pose).toBe(4);expect(r.enemyPose.clip).toMatch(/^Hit_/)
   expect(r.enemy.impact.age).toBe(0);expect(r.hitStop).toBeGreaterThan(0)
   if(enemy==='1'){
    await page.locator('#stage').screenshot({path:`${out}/contact-${move}-${dir}.png`})
    await page.locator('#pause').click()
   }
   await page.waitForFunction(() => !(window as any).empressReview().hero.attack)
   const end=await page.evaluate(()=>(window as any).empressReview());expect(end.events.filter((e:any)=>e.kind==='hit'&&e.actor===0)).toHaveLength(1);expect(end.audio.error).toBe('');expect(end.normalPose.pose).toBe(9)
   records.push({dir,enemy,move,contact:{pose:r.normalPose,reaction:r.enemyPose.clip,hitStop:r.hitStop,event:r.events.find((e:any)=>e.id===r.enemy.impact?.id)},audio:end.audio})
   await page.keyboard.up('s')
  }
 }
 expect(errors).toEqual([]);writeFileSync(`${out}/browser.json`,JSON.stringify({errors,records},null,2))
})
test('Rehearsal guard, miss, interruption, KO, audio, held input and paused review obey combat',async({page})=>{
 const records=[]
 await page.goto('/empress-trash.html');await page.waitForFunction(()=>(window as any).empressReview?.().ready)
 for(const response of ['block','miss','interrupt','ko']){
  await page.locator('#response').selectOption(response);await page.locator('#hp').click()
  await page.waitForFunction(()=>{const r=(window as any).empressReview();return r.tick>90&&!r.hero.attack})
  const r=await page.evaluate(()=>(window as any).empressReview());records.push({response,hp:[r.hero.hp,r.enemy.hp],events:r.events})
  if(response==='block')expect(r.events.filter((e:any)=>e.kind==='block')).toHaveLength(1)
  if(response==='miss')expect(r.events.some((e:any)=>e.kind==='hit')).toBe(false)
  if(response==='interrupt'){expect(r.hero.hp).toBeLessThan(r.hero.maxHp);expect(r.enemy.hp).toBe(180)}
  if(response==='ko')expect(r.enemy.hp).toBe(0)
 }
 await page.locator('#response').selectOption('hit');await page.locator('#crouch').check();await page.locator('#lk').click()
 await page.waitForFunction(()=>{const r=(window as any).empressReview();return r.tick>85&&!r.hero.attack})
 let r=await page.evaluate(()=>(window as any).empressReview());expect(r.events.find((e:any)=>e.kind==='hit'&&e.actor===0).move).toBe('low-lk')
 await page.locator('#scrub').evaluate((e:HTMLInputElement)=>{e.value='10';e.dispatchEvent(new Event('input',{bubbles:true}))});r=await page.evaluate(()=>(window as any).empressReview());expect(r.paused).toBe(true);expect(r.reviewMove).toBe('low-lk');const before=r.normalPose
 await page.waitForTimeout(150);expect((await page.evaluate(()=>(window as any).empressReview())).normalPose).toEqual(before)
 await page.locator('#crouch').uncheck();await page.locator('#reset').click();await page.locator('#stage').focus();await page.keyboard.down('1');await page.waitForTimeout(1500);await page.keyboard.up('1')
 r=await page.evaluate(()=>(window as any).empressReview());expect(r.events.filter((e:any)=>e.kind==='action'&&e.actor===0)).toHaveLength(1)
 writeFileSync(`${out}/outcomes.json`,JSON.stringify(records,null,2))
})
